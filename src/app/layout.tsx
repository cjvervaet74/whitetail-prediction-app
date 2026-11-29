import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PwaManager } from "@/components/PwaManager";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#059669",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://miwhitetails.com"),
  title: "Michigan Whitetail Predictor",
  description:
    "10-day whitetail deer movement, rut phase, and stand forecast for Michigan.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Michigan Whitetail Predictor",
    description:
      "10-day whitetail deer movement, rut phase, and stand forecast for Michigan.",
    url: "https://miwhitetails.com",
    siteName: "MI Whitetails — Whitetail Movement & Stand Predictor",
    type: "website",
    images: [
      {
        url: "/icon-512.png",
        width: 512,
        height: 512,
        alt: "MI Whitetails — Whitetail Movement & Stand Predictor",
      },
    ],
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Whitetail Predictor",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/icon-192.png",
    apple: "/icon-192.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-screen flex flex-col bg-stone-950 text-stone-100">
        <Navbar />
        <div className="flex-1 flex flex-col">{children}</div>
        <Footer />
        <PwaManager />
      </body>
    </html>
  );
}
