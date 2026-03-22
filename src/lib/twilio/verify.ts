/**
 * Verify a Twilio webhook signature using the Web Crypto API.
 * Compatible with Cloudflare Workers edge runtime (no Node.js crypto).
 *
 * Twilio's algorithm:
 * 1. Sort POST params alphabetically by key
 * 2. Concatenate: URL + key1 + value1 + key2 + value2 ...
 * 3. HMAC-SHA1 the result with the auth token
 * 4. Base64 encode and compare (timing-safe)
 */
export async function verifyTwilioSignature(
  authToken: string,
  twilioSignature: string,
  url: string,
  params: Record<string, string>,
): Promise<boolean> {
  if (!twilioSignature) return false;

  // Build the string to sign
  const sortedKeys = Object.keys(params).sort();
  let stringToSign = url;
  for (const key of sortedKeys) {
    stringToSign += key + (params[key] ?? '');
  }

  // Import key using Web Crypto API
  const keyData = new TextEncoder().encode(authToken);
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  );

  // Sign
  const messageData = new TextEncoder().encode(stringToSign);
  const signatureBuffer = await crypto.subtle.sign('HMAC', cryptoKey, messageData);

  // Base64 encode
  const signatureBase64 = btoa(String.fromCharCode(...new Uint8Array(signatureBuffer)));

  // Timing-safe comparison
  return timingSafeEqual(signatureBase64, twilioSignature);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

/** Parse Twilio's application/x-www-form-urlencoded body into a plain object */
export function parseTwilioBody(body: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const pair of body.split('&')) {
    const [key, value] = pair.split('=');
    if (key) {
      params[decodeURIComponent(key.replace(/\+/g, ' '))] =
        decodeURIComponent((value ?? '').replace(/\+/g, ' '));
    }
  }
  return params;
}

/** Normalize WhatsApp phone number to E.164 format */
export function normalizePhone(raw: string): string {
  // Strip "whatsapp:" prefix if present
  return raw.replace(/^whatsapp:/i, '').trim();
}
