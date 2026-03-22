import type { SupabaseClient } from '@supabase/supabase-js';
import type { NewBookingPayload, Booking } from '@/types/booking';

const MIN_DAYS_ADVANCE = parseInt(process.env.MIN_BOOKING_DAYS_ADVANCE ?? '7', 10);
const MAX_DAILY_GUESTS = parseInt(process.env.MAX_DAILY_GUESTS ?? '500', 10);

/** Returns an error message if the date is invalid, or null if OK */
export function validateEventDate(isoDate: string): string | null {
  const date = new Date(isoDate);
  if (isNaN(date.getTime())) return 'That date doesn\'t look right. Please use DD/MM/YYYY format.';

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const minDate = new Date(today);
  minDate.setDate(minDate.getDate() + MIN_DAYS_ADVANCE);

  if (date < minDate) {
    return `We need at least ${MIN_DAYS_ADVANCE} days notice. The earliest available date is ${minDate.toLocaleDateString('en-GB')}.`;
  }

  return null;
}

/**
 * Atomically attempt to book a date.
 * Uses a Postgres advisory lock via try_book_date() RPC to prevent race conditions.
 */
export async function attemptBookingCreation(
  supabase: SupabaseClient,
  payload: NewBookingPayload,
): Promise<{ booking: Booking | null; error: string | null }> {
  // Check capacity and acquire advisory lock
  const { data: canBook, error: lockError } = await supabase.rpc('try_book_date', {
    p_date: payload.event_date,
    p_guest_count: payload.guest_count,
    p_max_daily: MAX_DAILY_GUESTS,
  });

  if (lockError) {
    console.error('[Availability] Lock error:', lockError);
    return { booking: null, error: 'Unable to check availability. Please try again.' };
  }

  if (!canBook) {
    return {
      booking: null,
      error: `We're sorry — we're fully booked on ${formatDate(payload.event_date)}. Could you choose another date?`,
    };
  }

  // Generate booking reference
  const { data: bookingRef, error: refError } = await supabase.rpc('generate_booking_ref');
  if (refError || !bookingRef) {
    console.error('[Availability] Ref error:', refError);
    return { booking: null, error: 'Failed to generate booking reference. Please try again.' };
  }

  // Insert booking
  const { data: booking, error: insertError } = await supabase
    .from('bookings')
    .insert({
      ...payload,
      booking_ref: bookingRef,
      status: 'confirmed',
      confirmed_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (insertError || !booking) {
    console.error('[Availability] Insert error:', insertError);
    return { booking: null, error: 'Failed to create booking. Please try again.' };
  }

  return { booking: booking as Booking, error: null };
}

/** Upsert a customer record and return their ID */
export async function upsertCustomer(
  supabase: SupabaseClient,
  phoneNumber: string,
  name?: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from('customers')
    .upsert(
      { phone_number: phoneNumber, name: name ?? null },
      { onConflict: 'phone_number', ignoreDuplicates: false },
    )
    .select('id')
    .single();

  if (error || !data) {
    console.error('[Customer] Upsert error:', error);
    return null;
  }

  return (data as { id: string }).id;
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
