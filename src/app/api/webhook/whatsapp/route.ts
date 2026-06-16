/**
 * POST /api/webhook/whatsapp
 *
 * Primary Twilio WhatsApp webhook handler.
 * Returns 200 immediately; heavy work runs in waitUntil() to avoid Twilio timeouts.
 */
export const runtime = 'edge';
export const dynamic = 'force-dynamic';

import type { TwilioWebhookPayload } from '@/types/webhook';
import type { ConversationRecord } from '@/types/conversation';
import type { MenuItem, MenuPackage } from '@/types/menu';
import { verifyTwilioSignature, parseTwilioBody, normalizePhone } from '@/lib/twilio/verify';
import { sendWhatsAppMessage, truncateForWhatsApp } from '@/lib/twilio/send-message';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { handleConversation } from '@/lib/claude/conversation-handler';
import { calculateQuote, formatQuoteMessage } from '@/lib/booking/calculator';
import { attemptBookingCreation, upsertCustomer } from '@/lib/booking/availability';
import { notifyAdmins } from '@/lib/booking/notifier';

export async function POST(request: Request): Promise<Response> {
  // Return 200 immediately — Twilio will retry if we take >15s
  const ctx = (request as unknown as { waitUntil?: (p: Promise<unknown>) => void });

  if (ctx.waitUntil) {
    ctx.waitUntil(processWebhook(request.clone()));
  } else {
    // Fallback for local dev (no Cloudflare context)
    void processWebhook(request);
  }

  return new Response('', { status: 200 });
}

async function processWebhook(request: Request): Promise<void> {
  try {
    const bodyText = await request.text();
    const params = parseTwilioBody(bodyText);
    const payload = params as unknown as TwilioWebhookPayload;

    // ── 1. Verify Twilio signature ──────────────────────────────────────────
    const authToken = process.env.TWILIO_AUTH_TOKEN ?? '';
    const signature = request.headers.get('x-twilio-signature') ?? '';
    const url = `${process.env.NEXT_PUBLIC_APP_URL}/api/webhook/whatsapp`;

    const isValid = await verifyTwilioSignature(authToken, signature, url, params);
    if (!isValid && process.env.NODE_ENV === 'production') {
      console.warn('[Webhook] Invalid Twilio signature — rejected');
      return;
    }

    const messageSid = payload.MessageSid;
    const rawFrom = payload.From ?? '';
    const messageBody = (payload.Body ?? '').trim();

    if (!messageSid || !rawFrom) {
      console.warn('[Webhook] Missing MessageSid or From');
      return;
    }

    // ── 2. Deduplicate (Twilio sometimes retries) ───────────────────────────
    const supabase = getSupabaseAdmin();
    const { error: dupError } = await supabase
      .from('processed_messages')
      .insert({ message_sid: messageSid });

    if (dupError?.code === '23505') {
      // Unique violation — already processed
      console.info('[Webhook] Duplicate message, skipping:', messageSid);
      return;
    }

    // ── 3. Handle media-only messages ───────────────────────────────────────
    if (!messageBody && payload.NumMedia && parseInt(payload.NumMedia) > 0) {
      const phone = normalizePhone(rawFrom);
      await sendWhatsAppMessage(
        phone,
        "Hi! I can only read text messages at the moment 😊 Please type your message and I'll be happy to help with your catering enquiry.",
      );
      return;
    }

    if (!messageBody) return;

    const phone = normalizePhone(rawFrom);

    // ── 4. Expire old conversations ─────────────────────────────────────────
    try {
      await supabase.rpc('expire_conversations');
    } catch {
      // ignore expiry errors
    }

    // ── 5. Load or create conversation ─────────────────────────────────────
    const conversation = await getOrCreateConversation(supabase, phone);

    // ── 6. Load menu data ───────────────────────────────────────────────────
    const [menuItems, packages] = await Promise.all([
      loadMenuItems(supabase),
      loadMenuPackages(supabase),
    ]);

    // ── 7. Handle expired conversation restart ──────────────────────────────
    if (conversation.state === 'EXPIRED') {
      const reactivated = await reactivateConversation(supabase, conversation.id);
      if (!reactivated) return;
      conversation.state = 'INITIAL';
      conversation.message_history = [];
      conversation.booking_draft = null;
    }

    // ── 8. Run conversation through Claude ──────────────────────────────────
    const result = await handleConversation(messageBody, conversation, menuItems, packages);

    // ── 9. If we're about to show a quote, calculate it server-side ─────────
    let replyText = result.replyText;
    let finalDraft = result.updatedDraft;

    if (result.nextState === 'SHOWING_QUOTE' || result.nextState === 'AWAITING_CONFIRM') {
      const quote = calculateQuote(finalDraft, menuItems, packages);
      if (quote) {
        finalDraft = { ...finalDraft, calculatedQuote: quote };
        replyText = formatQuoteMessage(quote, finalDraft);
      }
    }

    // ── 10. Create booking if confirmed ─────────────────────────────────────
    if (result.shouldCreateBooking) {
      const bookingResult = await createConfirmedBooking(
        supabase,
        phone,
        conversation.id,
        finalDraft,
      );

      if (bookingResult.booking) {
        replyText = buildConfirmationMessage(bookingResult.booking.booking_ref, finalDraft);
        // Notify admins asynchronously
        void notifyAdmins({
          type: 'new_booking',
          booking: bookingResult.booking,
          customerPhone: phone,
          customerName: finalDraft.customerName,
        });
      } else {
        // Booking failed (e.g. date full) — go back to SHOWING_QUOTE
        result.nextState = 'SHOWING_QUOTE';
        replyText = bookingResult.error ?? 'Sorry, something went wrong. Please try again.';
      }
    }

    // ── 11. Handle escalation ─────────────────────────────────────────────
    if (result.requiresEscalation) {
      void notifyAdmins({
        type: 'escalation',
        customerPhone: phone,
        customerName: finalDraft.customerName,
        extra: { reason: result.escalationReason },
      });
    }

    // ── 12. Persist updated conversation ────────────────────────────────────
    await supabase
      .from('conversations')
      .update({
        state: result.nextState,
        message_history: result.updatedHistory,
        booking_draft: finalDraft,
        last_message_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      })
      .eq('id', conversation.id);

    // ── 13. Send reply ───────────────────────────────────────────────────────
    await sendWhatsAppMessage(phone, truncateForWhatsApp(replyText));
  } catch (err) {
    console.error('[Webhook] Unhandled error:', err);
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function getOrCreateConversation(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  phone: string,
): Promise<ConversationRecord> {
  const { data: existing } = await supabase
    .from('conversations')
    .select('*')
    .eq('phone_number', phone)
    .single();

  if (existing) return existing as ConversationRecord;

  const { data: created, error } = await supabase
    .from('conversations')
    .insert({ phone_number: phone })
    .select()
    .single();

  if (error || !created) {
    throw new Error(`Failed to create conversation for ${phone}: ${error?.message}`);
  }

  return created as ConversationRecord;
}

async function reactivateConversation(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  id: string,
): Promise<boolean> {
  const { error } = await supabase
    .from('conversations')
    .update({
      state: 'INITIAL',
      message_history: [],
      booking_draft: null,
      context: { retryCount: 0 },
      expires_at: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
    })
    .eq('id', id);

  return !error;
}

async function loadMenuItems(
  supabase: ReturnType<typeof getSupabaseAdmin>,
): Promise<MenuItem[]> {
  const { data } = await supabase
    .from('menu_items')
    .select('*')
    .eq('is_available', true)
    .order('category')
    .order('sort_order');
  return (data ?? []) as MenuItem[];
}

async function loadMenuPackages(
  supabase: ReturnType<typeof getSupabaseAdmin>,
): Promise<MenuPackage[]> {
  const { data } = await supabase
    .from('menu_packages')
    .select('*')
    .eq('is_available', true)
    .order('sort_order');
  return (data ?? []) as MenuPackage[];
}

async function createConfirmedBooking(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  phone: string,
  conversationId: string,
  draft: import('@/types/booking').BookingDraft,
): Promise<{ booking: import('@/types/booking').Booking | null; error: string | null }> {
  if (
    !draft.eventDate ||
    !draft.eventType ||
    !draft.guestCount ||
    !draft.venueAddress ||
    !draft.calculatedQuote
  ) {
    return { booking: null, error: 'Missing required booking details. Please start again.' };
  }

  const customerId = await upsertCustomer(supabase, phone, draft.customerName);
  if (!customerId) {
    return { booking: null, error: 'Failed to save customer details. Please try again.' };
  }

  return attemptBookingCreation(supabase, {
    customer_id: customerId,
    conversation_id: conversationId,
    event_date: draft.eventDate,
    event_type: draft.eventType,
    guest_count: draft.guestCount,
    venue_address: draft.venueAddress,
    venue_city: draft.venueCity ?? 'UK',
    special_notes: draft.specialNotes ?? null,
    dietary_requirements: draft.dietaryRequirements ?? null,
    package_id: draft.selectedPackageId ?? null,
    selected_items: draft.selectedItems ?? null,
    base_amount: draft.calculatedQuote.baseAmount,
    vat_amount: draft.calculatedQuote.vatAmount,
    discount_amount: 0,
    total_amount: draft.calculatedQuote.totalAmount,
    deposit_amount: draft.calculatedQuote.depositRequired,
  });
}

function buildConfirmationMessage(bookingRef: string, draft: import('@/types/booking').BookingDraft): string {
  return [
    `✅ *Booking Confirmed!*`,
    '',
    `Your reference: *${bookingRef}*`,
    '',
    `📅 ${formatDate(draft.eventDate ?? '')}`,
    `👥 ${draft.guestCount} guests`,
    `📍 ${draft.venueAddress}`,
    '',
    `💰 Deposit due: *£${draft.calculatedQuote?.depositRequired.toFixed(2) ?? 'TBC'}*`,
    '',
    `The Tandak's Catering team will be in touch shortly with payment details. 🙏`,
    '',
    `Questions? Reply here or call us. Thank you for choosing Tandak's Catering! 🍛`,
  ].join('\n');
}

function formatDate(isoDate: string): string {
  try {
    return new Date(isoDate).toLocaleDateString('en-GB', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return isoDate;
  }
}
