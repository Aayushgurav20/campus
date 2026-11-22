import "./globals.css";
import { Press_Start_2P, Nunito } from "next/font/google";
import { SiteHeader } from "@/components/site-header";

const pixel = Press_Start_2P({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-pixel",
});

const bodyFont = Nunito({
  subsets: ["latin"],
  variable: "--font-body",
});

export const metadata = {
  title: {
    default: "Campus",
    template: "%s | Campus",
  },
  description: "Syllabus, exam planning, and private notes for Mumbai University BSc CS & BSc IT students.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${pixel.variable} ${bodyFont.variable}`}>
      <body className="min-h-screen text-[color:var(--foreground)] antialiased">
        <SiteHeader />
        <div className="pb-10">{children}</div>
      </body>
    </html>
  );
}


