/** @type {import('next').NextConfig} */
const nextConfig = {
  // The publishable key is meant to be public (row-level security protects the data);
  // expose it to the browser for sign-up and log-in.
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.SUPABASE_URL ?? "",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY ?? "",
  },
  // The home page's 3D car is ~9–15 MB: let browsers and the CDN keep it, so a return visit doesn't download it again.
  async headers() {
    return [{ source: "/models/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" }] }];
  },
};
export default nextConfig;
