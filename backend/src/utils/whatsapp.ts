// WhatsApp Business (Meta Cloud API). Off until WHATSAPP_TOKEN and
// WHATSAPP_PHONE_ID are set. Messages a business starts must use a template Meta
// has approved: one with three body variables, gym name, title and message.
const token = () => process.env.WHATSAPP_TOKEN?.trim() ?? '';
const phoneId = () => process.env.WHATSAPP_PHONE_ID?.trim() ?? '';

export const whatsappEnabled = () => Boolean(token() && phoneId());

// Templates refuse line breaks, tabs and long runs of spaces inside a variable.
const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, 900);

// 9876543210 and +91 98765 43210 both become 919876543210.
export const whatsappNumber = (phone: string) => {
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '');
  return digits.length === 10 ? `91${digits}` : digits;
};

export const templateMessage = (to: string, parts: string[]) => ({
  messaging_product: 'whatsapp',
  to: whatsappNumber(to),
  type: 'template',
  template: {
    name: process.env.WHATSAPP_TEMPLATE || 'gym_update',
    language: { code: process.env.WHATSAPP_LANGUAGE || 'en' },
    components: [{ type: 'body', parameters: parts.map((text) => ({ type: 'text', text: oneLine(text) })) }],
  },
});

export const sendWhatsApp = async (to: string, parts: string[]) => {
  if (!whatsappEnabled() || process.env.NODE_ENV === 'test') return;
  const res = await fetch(`https://graph.facebook.com/v23.0/${phoneId()}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(templateMessage(to, parts)),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`WhatsApp ${res.status}: ${(await res.text()).slice(0, 300)}`);
};
