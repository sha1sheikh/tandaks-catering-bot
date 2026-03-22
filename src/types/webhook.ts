/** Twilio WhatsApp webhook POST body (application/x-www-form-urlencoded) */
export interface TwilioWebhookPayload {
  MessageSid: string;
  AccountSid: string;
  From: string;           // e.g. "whatsapp:+447700000001"
  To: string;             // e.g. "whatsapp:+447700000000"
  Body: string;           // Message text
  ProfileName?: string;   // WhatsApp display name
  NumMedia?: string;      // Number of media attachments
  MediaContentType0?: string;
  MediaUrl0?: string;
  WaId?: string;          // WhatsApp ID (phone without whatsapp: prefix)
  SmsStatus?: string;
  MessageStatus?: string;
}
