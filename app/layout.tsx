import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Neo Jobs — your AI job hunting agent",
  description:
    "AI-powered job application assistant. Upload your resume, get matched to roles, and apply in seconds.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen gradient-bg">{children}</body>
    </html>
  );
}
