import type { BookingDraft } from './booking';

export type ConversationState =
  | 'INITIAL'
  | 'COLLECTING_NAME'
  | 'COLLECTING_DATE'
  | 'COLLECTING_TYPE'
  | 'COLLECTING_GUESTS'
  | 'SHOWING_MENU'
  | 'COLLECTING_MENU'
  | 'COLLECTING_ADDRESS'
  | 'COLLECTING_DIETARY'
  | 'SHOWING_QUOTE'
  | 'AWAITING_CONFIRM'
  | 'CONFIRMED'
  | 'MODIFY_BOOKING'
  | 'CANCEL_BOOKING'
  | 'ESCALATED'
  | 'COMPLETED'
  | 'EXPIRED';

export interface ClaudeMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ConversationRecord {
  id: string;
  phone_number: string;
  state: ConversationState;
  context: ConversationContext;
  message_history: ClaudeMessage[];
  booking_draft: BookingDraft | null;
  last_message_at: string;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

export interface ConversationContext {
  retryCount: number;
  lastIntent?: string;
  existingBookingRef?: string;
}

export interface ConversationResult {
  replyText: string;
  nextState: ConversationState;
  updatedDraft: BookingDraft;
  updatedHistory: ClaudeMessage[];
  requiresEscalation: boolean;
  shouldCreateBooking: boolean;
  escalationReason?: string;
}

/** Structured JSON Claude must return in every response */
export interface ClaudeStructuredResponse {
  message: string;
  extractedData: Partial<{
    customerName: string | null;
    eventDate: string | null;         // YYYY-MM-DD
    eventType: string | null;
    guestCount: number | null;
    selectedPackageId: string | null;
    selectedItems: Array<{ menu_item_id: string; name: string; price_per_head: number }> | null;
    venueAddress: string | null;
    venueCity: string | null;
    dietaryRequirements: string[] | null;
    specialNotes: string | null;
  }>;
  nextState: ConversationState;
  confidence: number;
  requiresEscalation: boolean;
  escalationReason: string | null;
}
