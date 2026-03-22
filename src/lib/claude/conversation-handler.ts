import type { ConversationRecord, ConversationResult, ClaudeStructuredResponse, ClaudeMessage } from '@/types/conversation';
import type { MenuItem, MenuPackage } from '@/types/menu';
import type { BookingDraft } from '@/types/booking';
import { getClaudeClient, CLAUDE_MODEL } from './client';
import { buildSystemPrompt } from './prompts/system-prompt';
import { validateTransition } from '@/lib/conversation/states';

const MAX_HISTORY_MESSAGES = 20; // Keep last 20 messages to control context size

/**
 * Core conversation handler.
 * Claude handles natural language understanding.
 * All financial calculations and state validation happen here (server-side).
 */
export async function handleConversation(
  incomingText: string,
  conversation: ConversationRecord,
  menuItems: MenuItem[],
  packages: MenuPackage[],
): Promise<ConversationResult> {
  const client = getClaudeClient();

  // Trim history to last N messages
  const history = conversation.message_history.slice(-MAX_HISTORY_MESSAGES);

  // Append incoming user message
  const updatedHistory: ClaudeMessage[] = [
    ...history,
    { role: 'user', content: incomingText },
  ];

  // Build system prompt with current state and menu
  const systemPrompt = buildSystemPrompt(
    conversation.state,
    conversation.booking_draft,
    menuItems,
    packages,
  );

  // Call Claude with adaptive thinking for complex conversation handling
  let rawResponse: string;
  try {
    const response = await client.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 2048,
      thinking: { type: 'adaptive' },
      system: systemPrompt,
      messages: updatedHistory.map((m) => ({ role: m.role, content: m.content })),
    });

    // Extract text block (thinking blocks are before text blocks)
    const textBlock = response.content.find((b) => b.type === 'text');
    rawResponse = textBlock && 'text' in textBlock ? textBlock.text : '';
  } catch (err) {
    console.error('[Claude] API error:', err);
    return buildErrorResult(conversation, updatedHistory);
  }

  // Parse Claude's structured JSON response
  const parsed = parseClaudeResponse(rawResponse);

  if (!parsed) {
    console.error('[Claude] Failed to parse response:', rawResponse.slice(0, 200));
    return buildErrorResult(conversation, updatedHistory);
  }

  // Validate state transition
  const nextState = validateTransition(conversation.state, parsed.nextState);

  // Merge extracted data into booking draft
  const updatedDraft = mergeDraft(conversation.booking_draft ?? {}, parsed.extractedData);

  // Append Claude's reply to history
  const finalHistory: ClaudeMessage[] = [
    ...updatedHistory,
    { role: 'assistant', content: parsed.message },
  ];

  return {
    replyText: parsed.message,
    nextState,
    updatedDraft,
    updatedHistory: finalHistory,
    requiresEscalation: parsed.requiresEscalation ?? false,
    shouldCreateBooking: nextState === 'CONFIRMED' && conversation.state === 'AWAITING_CONFIRM',
    escalationReason: parsed.escalationReason ?? undefined,
  };
}

/** Safely parse Claude's JSON response with multiple fallback strategies */
function parseClaudeResponse(raw: string): ClaudeStructuredResponse | null {
  // Strategy 1: direct JSON parse
  try {
    return JSON.parse(raw) as ClaudeStructuredResponse;
  } catch {
    // Strategy 2: extract JSON from markdown code block
    const match = raw.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (match) {
      try {
        return JSON.parse(match[1]) as ClaudeStructuredResponse;
      } catch {
        // fall through
      }
    }

    // Strategy 3: find first { ... } block
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]) as ClaudeStructuredResponse;
      } catch {
        // fall through
      }
    }

    return null;
  }
}

/** Merge Claude-extracted data into the existing booking draft */
function mergeDraft(
  existing: BookingDraft,
  extracted: ClaudeStructuredResponse['extractedData'],
): BookingDraft {
  const draft = { ...existing };

  if (extracted.customerName) draft.customerName = extracted.customerName;
  if (extracted.eventDate) draft.eventDate = extracted.eventDate;
  if (extracted.eventType) {
    draft.eventType = extracted.eventType as BookingDraft['eventType'];
  }
  if (extracted.guestCount && extracted.guestCount >= 10) {
    draft.guestCount = extracted.guestCount;
  }
  if (extracted.selectedPackageId) {
    draft.selectedPackageId = extracted.selectedPackageId;
    draft.selectedItems = undefined; // package takes precedence
  }
  if (extracted.selectedItems && extracted.selectedItems.length > 0 && !extracted.selectedPackageId) {
    draft.selectedItems = extracted.selectedItems;
    draft.selectedPackageId = undefined;
  }
  if (extracted.venueAddress) draft.venueAddress = extracted.venueAddress;
  if (extracted.venueCity) draft.venueCity = extracted.venueCity;
  if (extracted.dietaryRequirements) {
    draft.dietaryRequirements = extracted.dietaryRequirements as BookingDraft['dietaryRequirements'];
  }
  if (extracted.specialNotes) draft.specialNotes = extracted.specialNotes;

  return draft;
}

/** Fallback result when Claude fails or returns unparseable output */
function buildErrorResult(
  conversation: ConversationRecord,
  history: ClaudeMessage[],
): ConversationResult {
  const errorMessage =
    "I'm sorry, I'm having a little trouble at the moment. 🙏 Please try again, or contact us directly at info@tandakscatering.co.uk";

  return {
    replyText: errorMessage,
    nextState: conversation.state, // stay in current state
    updatedDraft: conversation.booking_draft ?? {},
    updatedHistory: [
      ...history,
      { role: 'assistant', content: errorMessage },
    ],
    requiresEscalation: false,
    shouldCreateBooking: false,
  };
}
