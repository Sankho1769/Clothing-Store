import type { Metadata } from "next";
import { Playfair_Display, Inter } from "next/font/google";
import "./globals.css";
import { AnnouncementBar } from "@/components/header/AnnouncementBar";
import { NavbarWrapper } from "@/components/header/NavbarWrapper";
import { Footer } from "@/components/footer/Footer";
import { BagDrawer } from "@/components/cart/BagDrawer";
import { UndoToast } from "@/components/ui/UndoToast";
import { MarketSelectorModal } from "@/components/ui/MarketSelectorModal";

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
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${playfair.variable} ${inter.variable}`}>
      <body className="min-h-screen bg-white text-brand-black antialiased font-sans flex flex-col selection:bg-brand-softPink selection:text-brand-black">
        <AnnouncementBar />
        <NavbarWrapper />
        
        <main className="flex-1 w-full">{children}</main>
        
        <Footer />
        <BagDrawer />
        <UndoToast />
        <MarketSelectorModal />
      </body>
    </html>
  );
}
