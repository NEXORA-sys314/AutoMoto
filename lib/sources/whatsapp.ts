import type { SourceAdapter } from "./index";

/**
 * The official WhatsApp Cloud API can't read groups. Instead, users forward
 * car posts from their groups to the bot's WhatsApp number; Meta calls our
 * webhook (/api/ingest/whatsapp) and we extract + store the listing.
 */
export const whatsappSource: SourceAdapter = {
  id: "whatsapp",
  name: "WhatsApp",
  mode: "push",
  enabled: () => Boolean(process.env.WHATSAPP_VERIFY_TOKEN),
  howItWorks: "Forward car posts from WhatsApp groups to the bot number; they're parsed automatically.",
};
