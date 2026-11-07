import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow Next assets when tunneling via ngrok during local webhook testing
  allowedDevOrigins: ["*.ngrok-free.dev", "*.ngrok-free.app", "*.trycloudflare.com"],
};

export default nextConfig;
