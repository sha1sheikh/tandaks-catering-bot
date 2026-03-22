/**
 * POST /api/bookings/:id/cancel — Cancel a booking and notify the customer
 */
export const runtime = 'edge';

import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { sendWhatsAppMessage } from '@/lib/twilio/send-message';
import { notifyAdmins } from '@/lib/booking/notifier';
import type { Booking } from '@/types/booking';

function isAuthorized(request: Request): boolean {
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret) return false;
  return request.headers.get('x-admin-secret') === secret;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;

  if (!isAuthorized(request)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json() as { reason?: string };
  const reason = body.reason ?? 'Cancelled by administrator';

  const supabase = getSupabaseAdmin();

  // Get booking + customer
  const { data: booking, error: fetchError } = await supabase
    .from('bookings')
    .select(`*, customers (name, phone_number)`)
    .eq('id', id)
    .single();

  if (fetchError || !booking) {
    return Response.json({ error: 'Booking not found' }, { status: 404 });
  }

  if ((booking as Booking).status === 'cancelled') {
    return Response.json({ error: 'Booking is already cancelled' }, { status: 400 });
  }

  // Cancel booking
  const { error: updateError } = await supabase
    .from('bookings')
    .update({
      status: 'cancelled',
      cancellation_reason: reason,
      cancelled_at: new Date().toISOString(),
    })
    .eq('id', id);

  if (updateError) {
    return Response.json({ error: updateError.message }, { status: 500 });
  }

  const b = booking as Booking & { customers: { name: string; phone_number: string } };

  // Notify customer via WhatsApp
  const customerMsg = [
    `We're sorry to let you know that booking *${b.booking_ref}* has been cancelled.`,
    '',
    reason !== 'Cancelled by administrator' ? `Reason: ${reason}` : '',
    '',
    `If you paid a deposit, our team will be in touch regarding a refund.`,
    `Please contact us at info@tandakscatering.co.uk for any queries.`,
  ]
    .filter(Boolean)
    .join('\n');

  void sendWhatsAppMessage(b.customers.phone_number, customerMsg);

  // Notify admins
  void notifyAdmins({
    type: 'cancellation',
    booking: b as unknown as Booking,
    customerPhone: b.customers.phone_number,
    customerName: b.customers.name,
    extra: { reason },
  });

  return Response.json({ success: true, booking_ref: b.booking_ref });
}
