/** Public site address, for canonical URLs, the sitemap and social previews. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://automoto-three.vercel.app").replace(/\/$/, "");
export const SITE_NAME = "AutoMoto";

/** URL-safe slugs for make/model landing pages: "Toyota" -> "toyota", "Model 3" -> "model-3". */
export const slug = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9א-ת]+/g, "-").replace(/^-|-$/g, "");
