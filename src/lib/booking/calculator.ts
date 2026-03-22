import type { BookingDraft, QuoteBreakdown, QuoteLineItem } from '@/types/booking';
import type { MenuItem, MenuPackage } from '@/types/menu';

const UK_VAT_RATE = 0.20;       // 20% standard VAT on catering in the UK
const DEPOSIT_RATE = 0.25;      // 25% advance deposit required

/**
 * Calculate a quote for a booking draft.
 * This is the authoritative source of truth for pricing — Claude is never trusted for amounts.
 */
export function calculateQuote(
  draft: BookingDraft,
  menuItems: MenuItem[],
  packages: MenuPackage[],
): QuoteBreakdown | null {
  const guestCount = draft.guestCount;
  if (!guestCount || guestCount < 10) return null;

  const lineItems: QuoteLineItem[] = [];
  let baseAmount = 0;

  if (draft.selectedPackageId) {
    const pkg = packages.find((p) => p.id === draft.selectedPackageId);
    if (!pkg) return null;

    if (guestCount < pkg.min_guests) return null;

    const subtotal = round2(pkg.price_per_head * guestCount);
    baseAmount = subtotal;
    lineItems.push({
      name: `${pkg.name} (package)`,
      pricePerHead: pkg.price_per_head,
      subtotal,
    });
  } else if (draft.selectedItems && draft.selectedItems.length > 0) {
    for (const selection of draft.selectedItems) {
      const item = menuItems.find((i) => i.id === selection.menu_item_id);
      if (!item || !item.is_available) continue;

      const subtotal = round2(item.price_per_head * guestCount);
      baseAmount += subtotal;
      lineItems.push({
        name: item.name,
        pricePerHead: item.price_per_head,
        subtotal,
      });
    }
  } else {
    return null;
  }

  if (lineItems.length === 0) return null;

  const vatAmount = round2(baseAmount * UK_VAT_RATE);
  const totalAmount = round2(baseAmount + vatAmount);
  const depositRequired = round2(totalAmount * DEPOSIT_RATE);

  return {
    lineItems,
    guestCount,
    baseAmount,
    vatAmount,
    totalAmount,
    depositRequired,
  };
}

/** Format a QuoteBreakdown as a readable WhatsApp message */
export function formatQuoteMessage(quote: QuoteBreakdown, draft: BookingDraft): string {
  const lines = [
    `📋 *Quote for ${draft.customerName ?? 'your event'}*`,
    `📅 ${formatDate(draft.eventDate ?? '')} | ${draft.eventType ?? 'Event'}`,
    `👥 ${quote.guestCount} guests`,
    `📍 ${draft.venueCity ?? 'UK'}`,
    '',
    '*Menu:*',
    ...quote.lineItems.map(
      (li) => `• ${li.name} — £${li.pricePerHead.toFixed(2)}pp = £${li.subtotal.toFixed(2)}`,
    ),
    '',
    `Subtotal: £${quote.baseAmount.toFixed(2)}`,
    `VAT (20%): £${quote.vatAmount.toFixed(2)}`,
    `*Total: £${quote.totalAmount.toFixed(2)}*`,
    `Deposit required (25%): *£${quote.depositRequired.toFixed(2)}*`,
  ];

  if (draft.dietaryRequirements?.length) {
    lines.push('', `⚠️ Dietary: ${draft.dietaryRequirements.join(', ')}`);
  }

  lines.push('', 'Shall I confirm this booking? Reply *YES* to confirm or *CHANGE* to amend.');
  return lines.join('\n');
}

/** Format ISO date as "Monday, 25 August 2026" */
function formatDate(isoDate: string): string {
  if (!isoDate) return 'TBC';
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

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
