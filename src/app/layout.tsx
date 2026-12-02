import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vidya Niketan School — Admissions",
  description:
    "Admissions 2027-28 for Vidya Niketan School, Vijay Nagar, Indore — seat check, campus visit and counselor help on WhatsApp.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
