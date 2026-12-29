import type { Metadata } from "next";
import { Noto_Sans_Georgian, Inter, Press_Start_2P } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import { getCurrentSessionUser } from "@/actions/auth";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AuthModal from "@/components/AuthModal";
import PurchaseModal from "@/components/PurchaseModal";
import { Suspense } from "react";
import ToastContainer from "@/components/ToastContainer";
import FloatingSupportButton from "@/components/FloatingSupportButton";
import PageLoader, { BrandLoader } from "@/components/PageLoader";

const notoGeorgian = Noto_Sans_Georgian({
  subsets: ["georgian", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-noto-georgian",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-inter",
  display: "swap",
});

const pressStart = Press_Start_2P({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-press-start",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Hive Modded MC — ქართული მოდირებული Minecraft სერვერი",
  description:
    "შემოუერთდი Hive Modded MC-ს — აღმოაჩინე უნიკალური მოდპაკები, Create, მაგია, RPG და მეგობრული ქართული საზოგადოება.",
  openGraph: {
    title: "Hive Modded MC",
    description: "Official Georgian Modded Minecraft Server Network",
    images: ["/images/hero-bg.jpg"],
    type: "website",
  },
  icons: {
    icon: "/images/icon.png",
    apple: "/images/icon.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let initialUser = null;
  try {
    initialUser = await getCurrentSessionUser();
  } catch {
    initialUser = null;
  }

  return (
    <html
      lang="ka"
      className={`${notoGeorgian.variable} ${inter.variable} ${pressStart.variable}`}
    >
      <body className="min-h-screen bg-[#0D0D0F] text-white antialiased">
        <AppProvider initialUser={initialUser}>
          <Navbar />
          <main className="min-h-[70vh]"><Suspense fallback={<BrandLoader />}><PageLoader>{children}</PageLoader></Suspense></main>
          <Footer />
          <AuthModal />
          <PurchaseModal />
          <ToastContainer />
          <FloatingSupportButton />
        </AppProvider>
      </body>
    </html>
  );
}
