/** @type {import('next').NextConfig} */
const nextConfig = {
  // The publishable key is meant to be public (row-level security protects the data);
  // expose it to the browser for sign-up and log-in.
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.SUPABASE_URL ?? "",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY ?? "",
  },
};
export default nextConfig;
