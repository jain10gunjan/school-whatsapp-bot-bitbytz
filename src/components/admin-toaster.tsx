"use client";

import { Toaster } from "react-hot-toast";

export function AdminToaster() {
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        className: "text-sm",
        style: {
          background: "#ffffff",
          color: "#1d283a",
          border: "1px solid #e1e7ef",
          boxShadow: "0 8px 40px -8px hsl(211 64% 24% / 0.16)",
        },
        success: { iconTheme: { primary: "#163c64", secondary: "#ffffff" } },
        error: { iconTheme: { primary: "#ef4444", secondary: "#ffffff" } },
      }}
    />
  );
}
