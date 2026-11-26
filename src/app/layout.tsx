import type { Metadata } from "next";
import { Playfair_Display, Inter } from "next/font/google";
import "./globals.css";
import { AnnouncementBar } from "@/components/header/AnnouncementBar";
import { NavbarWrapper } from "@/components/header/NavbarWrapper";
import { Footer } from "@/components/footer/Footer";
import { BagDrawer } from "@/components/cart/BagDrawer";
import { UndoToast } from "@/components/ui/UndoToast";
import { MarketSelectorModal } from "@/components/ui/MarketSelectorModal";
import { PwaRegister } from "@/components/pwa/PwaRegister";

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PINK & LEMON | International Luxury Fashion Flagship",
  description: "Direct-to-consumer luxury fashion atelier. Architectural drapery, Mulberry silk, and modern tailoring across Women, Men, and Kids.",
  keywords: "luxury clothing, silk trench, men tailoring, women couture, kids atelier, pink and lemon fashion",
  manifest: "/manifest.webmanifest",
  themeColor: "#111111",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Pink & Lemon",
  },
  icons: {
    icon: "/icons/icon-192.svg",
    apple: "/icons/icon-512.svg",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${playfair.variable} ${inter.variable}`}>
      <body className="min-h-screen bg-white text-brand-black antialiased font-sans flex flex-col selection:bg-brand-softPink selection:text-brand-black overflow-x-hidden">
        <PwaRegister />
        <AnnouncementBar />
        <NavbarWrapper />
        
        <main className="flex-1 w-full overflow-x-hidden">{children}</main>
        
        <Footer />
        <BagDrawer />
        <UndoToast />
        <MarketSelectorModal />
      </body>
    </html>
  );
}
