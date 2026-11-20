import "./globals.css";
import { SiteHeader } from "@/components/site-header";

export const metadata = {
  title: {
    default: "Campus",
    template: "%s | Campus",
  },
  description: "Campus MVP for Mumbai University BSc CS & BSc IT (logic-first, Phase 2 scaffolding)",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased">
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}

