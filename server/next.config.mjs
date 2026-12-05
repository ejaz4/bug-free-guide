/** @type {import('next').NextConfig} */
export default {
  // Let the kiosk / phone reach the dev server through a Cloudflare quick tunnel or Tailscale.
  allowedDevOrigins: ["merchant.ceccun.cloud", "**.trycloudflare.com", "**.ts.net", "100.*.*.*"],
};
