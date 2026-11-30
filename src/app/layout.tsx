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
import { SmoothScrollProvider } from "@/components/providers/SmoothScrollProvider";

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
  title: "Zequee | International Luxury Fashion Flagship",
  applicationName: "Zequee",
  description: "Direct-to-consumer luxury fashion atelier. Architectural drapery, contemporary tailoring, and pure form across Women, Men, and Kids.",
  keywords: "luxury clothing, silk trench, men tailoring, women couture, kids atelier, zequee fashion",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Zequee",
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
    <html lang="en" className={`${playfair.variable} ${inter.variable} overflow-x-clip`}>
      <body className="min-h-screen bg-white text-brand-black antialiased font-sans flex flex-col selection:bg-brand-softPink selection:text-brand-black overflow-x-clip">
        <SmoothScrollProvider>
          <PwaRegister />
          <AnnouncementBar />
          <NavbarWrapper />
          
          <main className="flex-1 w-full">{children}</main>
          
          <Footer />
          <BagDrawer />
          <UndoToast />
          <MarketSelectorModal />
        </SmoothScrollProvider>
      </body>
    </html>
  );
}
