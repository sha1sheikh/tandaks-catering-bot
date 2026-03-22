import type { ConversationState } from '@/types/conversation';

/** Valid transitions from each state */
export const VALID_TRANSITIONS: Record<ConversationState, ConversationState[]> = {
  INITIAL:            ['COLLECTING_NAME', 'SHOWING_MENU', 'ESCALATED', 'CANCEL_BOOKING'],
  COLLECTING_NAME:    ['COLLECTING_DATE', 'ESCALATED'],
  COLLECTING_DATE:    ['COLLECTING_TYPE', 'ESCALATED'],
  COLLECTING_TYPE:    ['COLLECTING_GUESTS', 'ESCALATED'],
  COLLECTING_GUESTS:  ['SHOWING_MENU', 'ESCALATED'],
  SHOWING_MENU:       ['COLLECTING_MENU', 'ESCALATED'],
  COLLECTING_MENU:    ['COLLECTING_ADDRESS', 'SHOWING_MENU', 'ESCALATED'],
  COLLECTING_ADDRESS: ['COLLECTING_DIETARY', 'ESCALATED'],
  COLLECTING_DIETARY: ['SHOWING_QUOTE', 'ESCALATED'],
  SHOWING_QUOTE:      ['AWAITING_CONFIRM', 'COLLECTING_MENU', 'COLLECTING_DATE', 'ESCALATED'],
  AWAITING_CONFIRM:   ['CONFIRMED', 'COLLECTING_MENU', 'INITIAL', 'ESCALATED'],
  CONFIRMED:          ['MODIFY_BOOKING', 'CANCEL_BOOKING', 'COMPLETED'],
  MODIFY_BOOKING:     ['SHOWING_QUOTE', 'CONFIRMED', 'ESCALATED'],
  CANCEL_BOOKING:     ['COMPLETED', 'CONFIRMED'],
  ESCALATED:          ['INITIAL'],
  COMPLETED:          ['INITIAL'],
  EXPIRED:            ['INITIAL'],
};

export function isValidTransition(
  from: ConversationState,
  to: ConversationState,
): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

export function validateTransition(
  current: ConversationState,
  proposed: ConversationState,
): ConversationState {
  if (isValidTransition(current, proposed)) return proposed;
  // Graceful fallback — stay in current state rather than crashing
  console.warn(`[States] Invalid transition ${current} → ${proposed}, staying in ${current}`);
  return current;
}
