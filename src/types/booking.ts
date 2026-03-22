import type { SelectedMenuItem } from './menu';

export type EventType = 'wedding' | 'birthday' | 'corporate' | 'festival' | 'graduation' | 'other';

export type DietaryRequirement = 'halal' | 'vegan' | 'vegetarian' | 'nut_free' | 'gluten_free' | 'dairy_free';

export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'deposit_paid'
  | 'in_preparation'
  | 'completed'
  | 'cancelled';

export interface QuoteLineItem {
  name: string;
  pricePerHead: number;
  subtotal: number;       // pricePerHead * guestCount
}

export interface QuoteBreakdown {
  lineItems: QuoteLineItem[];
  guestCount: number;
  baseAmount: number;
  vatAmount: number;      // 20% UK VAT on catering
  totalAmount: number;
  depositRequired: number; // 25% advance deposit
}

export interface BookingDraft {
  customerName?: string;
  eventDate?: string;            // ISO YYYY-MM-DD
  eventType?: EventType;
  guestCount?: number;
  selectedPackageId?: string;
  selectedPackageName?: string;
  selectedItems?: SelectedMenuItem[];
  venueAddress?: string;
  venueCity?: string;
  dietaryRequirements?: DietaryRequirement[];
  specialNotes?: string;
  calculatedQuote?: QuoteBreakdown;
}

export interface Booking {
  id: string;
  booking_ref: string;
  customer_id: string;
  conversation_id: string | null;
  event_date: string;
  event_time: string | null;
  event_type: EventType;
  guest_count: number;
  venue_address: string;
  venue_city: string;
  special_notes: string | null;
  dietary_requirements: DietaryRequirement[] | null;
  package_id: string | null;
  selected_items: SelectedMenuItem[] | null;
  base_amount: number;
  vat_amount: number;
  discount_amount: number;
  total_amount: number;
  deposit_amount: number | null;
  status: BookingStatus;
  cancellation_reason: string | null;
  cancelled_at: string | null;
  confirmed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface NewBookingPayload {
  customer_id: string;
  conversation_id: string;
  event_date: string;
  event_type: EventType;
  guest_count: number;
  venue_address: string;
  venue_city: string;
  special_notes: string | null;
  dietary_requirements: DietaryRequirement[] | null;
  package_id: string | null;
  selected_items: SelectedMenuItem[] | null;
  base_amount: number;
  vat_amount: number;
  discount_amount: number;
  total_amount: number;
  deposit_amount: number;
}
