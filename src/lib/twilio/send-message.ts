/**
 * Send a WhatsApp message via Twilio REST API.
 * Uses fetch directly (no Node.js Twilio SDK) for edge runtime compatibility.
 */
export async function sendWhatsAppMessage(
  to: string,
  body: string,
): Promise<{ success: boolean; messageSid?: string; error?: string }> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_NUMBER;

  if (!accountSid || !authToken || !from) {
    return { success: false, error: 'Missing Twilio env vars' };
  }

  // Ensure 'to' has the whatsapp: prefix
  const toWhatsApp = to.startsWith('whatsapp:') ? to : `whatsapp:${to}`;
  const fromWhatsApp = from.startsWith('whatsapp:') ? from : `whatsapp:${from}`;

  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;

  const credentials = btoa(`${accountSid}:${authToken}`);

  const formBody = new URLSearchParams({
    To: toWhatsApp,
    From: fromWhatsApp,
    Body: body,
  });

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formBody.toString(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[Twilio] Send failed:', response.status, errorText);
      return { success: false, error: `HTTP ${response.status}` };
    }

    const data = (await response.json()) as { sid: string };
    return { success: true, messageSid: data.sid };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[Twilio] Send error:', message);
    return { success: false, error: message };
  }
}

/** Format a reply that won't exceed WhatsApp's 4096 character limit */
export function truncateForWhatsApp(text: string, maxLength = 4000): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
}
