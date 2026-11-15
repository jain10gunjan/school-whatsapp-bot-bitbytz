import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bank Fincorp — Live Demo Class",
  description: "₹99 WhatsApp CTWA live demo enrollment for Bank Fincorp",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
