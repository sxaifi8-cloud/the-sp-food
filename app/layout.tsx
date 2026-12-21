// app/layout.tsx
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { CartProvider } from "@/context/CartContext";
import OneSignalInit from "@/components/OneSignalInit";
import "leaflet/dist/leaflet.css";
import WhatsAppButton from "@/components/WhatsAppButton";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "The SP Food | Signature Plates Delivered Fast in Faisalabad",
  description:
    "Order fresh meals from top local kitchens across D Ground, Kohinoor, People's Colony 1 & 2, Satiana Road, Canal Road, Madina Town, and Samanabad in Faisalabad.",
  manifest: "/manifest.json",
  icons: {
    icon: "/logo.png?v=3",
    shortcut: "/logo.png?v=3",
    apple: "/logo.png?v=3",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF6EE" },
    { media: "(prefers-color-scheme: dark)", color: "#1C2029" },
  ],
  colorScheme: "light dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="light"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body
        className="min-h-full flex flex-col bg-[#1C2029] text-white selection:bg-[#FF6B2B]/35 selection:text-[#FFD43B]"
        suppressHydrationWarning
      >
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("sp_food_theme");document.documentElement.setAttribute("data-theme",t==="dark"?"dark":"light");}catch(e){}})();`,
          }}
        />
        <OneSignalInit />
        <CartProvider>{children}</CartProvider>
        <WhatsAppButton />
      </body>
    </html>
  );
}