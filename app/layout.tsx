import type { Metadata, Viewport } from "next";
import { Bebas_Neue, IBM_Plex_Mono } from "next/font/google";
import { SchemaMarkup } from "@/components/schema-markup";
import "./globals.css";

const bebasNeue = Bebas_Neue({
  weight: "400",
  variable: "--font-display",
  subsets: ["latin"],
});

const ibmPlexMono = IBM_Plex_Mono({
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_APP_URL || "https://ma-bot.example.com";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#a3a3a3",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "MA Trading Bot | Automated Hyperliquid Trading",
    template: "%s | MA Trading Bot",
  },
  description:
    "Automated moving average trading bot for Hyperliquid perpetuals. Execute algorithmic trading strategies with configurable leverage, margin allocation, and daily automated execution.",
  keywords: [
    "trading bot",
    "hyperliquid",
    "cryptocurrency",
    "automated trading",
    "moving average",
    "perpetuals",
    "algorithmic trading",
    "crypto trading",
    "defi",
  ],
  authors: [{ name: "MA Trading Bot" }],
  creator: "MA Trading Bot",
  publisher: "MA Trading Bot",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: "/icon.svg",
    apple: "/apple-icon.svg",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "MA Trading Bot",
    title: "MA Trading Bot | Automated Hyperliquid Trading",
    description:
      "Automated moving average trading bot for Hyperliquid perpetuals. Execute algorithmic trading strategies with configurable leverage and daily automated execution.",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "MA Trading Bot - Automated Hyperliquid Trading",
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "MA Trading Bot | Automated Hyperliquid Trading",
    description:
      "Automated moving average trading bot for Hyperliquid perpetuals. Execute algorithmic trading strategies with configurable leverage.",
  },
  alternates: {
    canonical: siteUrl,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <SchemaMarkup />
      </head>
      <body
        className={`${bebasNeue.variable} ${ibmPlexMono.variable} font-mono antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
