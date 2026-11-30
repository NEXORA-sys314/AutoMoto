import type { SourceAdapter } from "./index";

/**
 * Facebook Marketplace has no public listings API and blocks scraping. The
 * workable path is user-driven: paste a post's text (and link) into the app,
 * and Claude extracts the structured listing. A browser extension that sends
 * the open Marketplace page to /api/ingest is a natural next step.
 */
export const facebookSource: SourceAdapter = {
  id: "facebook",
  name: "Facebook Marketplace",
  mode: "paste",
  enabled: () => true,
  howItWorks: "Paste a Marketplace post (text + link) in “Add a listing”; the bot extracts the details.",
};
