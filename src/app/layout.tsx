import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Toaster } from "sonner";

// Self-hosted so production builds don't depend on fetching Google Fonts.
const playfair = localFont({
  src: [
    {
      path: "./fonts/playfair-latin-normal.woff2",
      weight: "400 900",
      style: "normal",
    },
    {
      path: "./fonts/playfair-latin-italic.woff2",
      weight: "400 900",
      style: "italic",
    },
  ],
  variable: "--font-playfair",
  display: "swap",
});

const manrope = localFont({
  src: "./fonts/manrope-latin-normal.woff2",
  weight: "200 800",
  style: "normal",
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Crispo Cookies — Baked with Love, Delivered Fresh",
  description:
    "Premium artisan cookies baked fresh daily. Classic chocolate chip, buttery crunch, oatmeal delights and more. Order online for fast delivery.",
  icons: {
    icon: [{ url: "/logo-icon.png", type: "image/png", sizes: "512x512" }],
    shortcut: "/logo-icon.png",
    apple: [{ url: "/logo-icon.png", type: "image/png", sizes: "512x512" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body
        className={`${playfair.variable} ${manrope.variable} font-body antialiased`}
      >
        {children}
        <Toaster
          position="bottom-right"
          richColors
          toastOptions={{
            style: {
              background: "#2A2116",
              color: "#F7F2EA",
              border: "1px solid #C99528",
              fontWeight: 500,
            },
          }}
        />
      </body>
    </html>
  );
}
