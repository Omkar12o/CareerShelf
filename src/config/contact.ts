// ---------------------------------------------------------------------------
// Single source of truth for the public WhatsApp contact number.
// Every "Chat on WhatsApp" link on the site builds its URL from here, so the
// number only ever needs to be changed in one place.
//
// Note: src/config/payment.ts also holds a whatsappNumber for the checkout
// flow. Keep both in sync (same 10 digits).
// ---------------------------------------------------------------------------

/** 10-digit Indian mobile number, without country code. */
export const WHATSAPP_NUMBER = '9146601241'

/** wa.me expects the country code + number, no '+', spaces or dashes. */
const WHATSAPP_DESTINATION = `91${WHATSAPP_NUMBER}`

export function whatsappUrl(message: string): string {
  return `https://wa.me/${WHATSAPP_DESTINATION}?text=${encodeURIComponent(message)}`
}
