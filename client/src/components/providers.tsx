"use client";

import { Toaster } from "sonner";
import { AuthProvider } from "@/components/auth-provider";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      {children}
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            borderRadius: "18px",
            border: "1px solid #e8e1d5",
            background: "#fffdf9",
            color: "#1c2a23",
            fontFamily: "var(--font-jakarta), sans-serif",
          },
        }}
      />
    </AuthProvider>
  );
}
