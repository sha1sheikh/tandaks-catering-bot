import type { Booking } from '@/types/booking';
import { sendWhatsAppMessage } from '@/lib/twilio/send-message';
import { getSupabaseAdmin } from '@/lib/supabase/admin';

export type NotificationType = 'new_booking' | 'cancellation' | 'modification' | 'escalation';

interface NotifyAdminsParams {
  type: NotificationType;
  booking?: Booking;
  customerPhone: string;
  customerName?: string;
  extra?: Record<string, unknown>;
}

/**
 * Send WhatsApp notifications to all admin numbers and log them.
 * Uses Promise.allSettled so one failure doesn't block others.
 */
export async function notifyAdmins({
  type,
  booking,
  customerPhone,
  customerName,
  extra,
}: NotifyAdminsParams): Promise<void> {
  const adminNumbersRaw = process.env.ADMIN_WHATSAPP_NUMBERS ?? '';
  const adminNumbers = adminNumbersRaw
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean);

  if (adminNumbers.length === 0) {
    console.warn('[Notifier] No admin numbers configured');
    return;
  }

  const message = formatAdminMessage(type, booking, customerPhone, customerName, extra);

  const results = await Promise.allSettled(
    adminNumbers.map((number) => sendWhatsAppMessage(number, message)),
  );

  // Log notifications to DB (fire and forget — don't await to block main flow)
  void logNotification(type, booking?.id, message, adminNumbers).catch((err) =>
    console.error('[Notifier] Log error:', err),
  );

  results.forEach((result, i) => {
    if (result.status === 'rejected') {
      console.error(`[Notifier] Failed to notify admin ${adminNumbers[i]}:`, result.reason);
    }
  });
}

function formatAdminMessage(
  type: NotificationType,
  booking: Booking | undefined,
  customerPhone: string,
  customerName?: string,
  extra?: Record<string, unknown>,
): string {
  const displayName = customerName ?? 'Unknown';
  const displayPhone = customerPhone;

  switch (type) {
    case 'new_booking':
      if (!booking) return '⚠️ New booking alert (details unavailable)';
      return [
        `🎉 *NEW BOOKING — ${booking.booking_ref}*`,
        `👤 ${displayName} | ${displayPhone}`,
        `📅 ${formatDate(booking.event_date)} (${booking.event_type})`,
        `👥 ${booking.guest_count} guests`,
        `📍 ${booking.venue_address}, ${booking.venue_city}`,
        booking.package_id ? `🍽️ Package selected` : `🍽️ À la carte selection`,
        `💰 Total: £${booking.total_amount.toFixed(2)} | Deposit: £${(booking.deposit_amount ?? 0).toFixed(2)}`,
        booking.dietary_requirements?.length
          ? `⚠️ Dietary: ${booking.dietary_requirements.join(', ')}`
          : '',
        booking.special_notes ? `📝 Notes: ${booking.special_notes}` : '',
      ]
        .filter(Boolean)
        .join('\n');

    case 'cancellation':
      return [
        `❌ *CANCELLATION — ${booking?.booking_ref ?? 'N/A'}*`,
        `👤 ${displayName} | ${displayPhone}`,
        booking ? `📅 ${formatDate(booking.event_date)} | ${booking.guest_count} guests` : '',
        extra?.reason ? `Reason: ${extra.reason}` : '',
        `Please arrange deposit refund if applicable.`,
      ]
        .filter(Boolean)
        .join('\n');

    case 'modification':
      return [
        `✏️ *MODIFICATION REQUEST — ${booking?.booking_ref ?? 'N/A'}*`,
        `👤 ${displayName} | ${displayPhone}`,
        extra?.changes ? `Changes requested: ${JSON.stringify(extra.changes)}` : '',
      ]
        .filter(Boolean)
        .join('\n');

    case 'escalation':
      return [
        `🚨 *CUSTOMER NEEDS HELP*`,
        `👤 ${displayName} | ${displayPhone}`,
        extra?.reason ? `Reason: ${extra.reason}` : 'Customer requested to speak with a person.',
        `Please WhatsApp this customer directly.`,
      ]
        .filter(Boolean)
        .join('\n');
  }
}

async function logNotification(
  type: NotificationType,
  bookingId: string | undefined,
  message: string,
  sentTo: string[],
): Promise<void> {
  const supabase = getSupabaseAdmin();
  await supabase.from('admin_notifications').insert({
    id: crypto.randomUUID(),
    booking_id: bookingId ?? null,
    notification_type: type,
    message,
    sent_to: sentTo,
    sent_at: new Date().toISOString(),
  });
}

function formatDate(isoDate: string): string {
  try {
    return new Date(isoDate).toLocaleDateString('en-GB', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return isoDate;
  }
}
