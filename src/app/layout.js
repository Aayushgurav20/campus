import "./globals.css";

export const metadata = {
  title: "Campus",
  description: "Campus MVP foundation (Phase 1, logic-first)",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-gray-900 antialiased">
        {children}
      </body>
    </html>
  );
}
