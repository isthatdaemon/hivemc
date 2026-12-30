import type { Metadata } from "next";
import { Noto_Sans_Georgian, Inter, Press_Start_2P } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import { ChristmasProvider } from "@/context/ChristmasContext";
import { getCurrentSessionUser } from "@/actions/auth";
import { getChristmasEventEnabled, getDiscordInviteSetting } from "@/actions/siteSettings";
import { DEFAULT_DISCORD_INVITE } from "@/lib/discord";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AuthModal from "@/components/AuthModal";
import PurchaseModal from "@/components/PurchaseModal";
import { Suspense } from "react";
import ToastContainer from "@/components/ToastContainer";
import FloatingSupportButton from "@/components/FloatingSupportButton";
import PageLoader, { BrandLoader } from "@/components/PageLoader";
import Snowfall from "@/components/christmas/Snowfall";
import ChristmasDecorations from "@/components/christmas/ChristmasDecorations";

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
  let initialChristmas = false;
  let initialDiscordUrl = DEFAULT_DISCORD_INVITE;

  try {
    const [userRes, xmasRes, discRes] = await Promise.all([
      getCurrentSessionUser(),
      getChristmasEventEnabled(),
      getDiscordInviteSetting(),
    ]);
    initialUser = userRes;
    initialChristmas = xmasRes;
    initialDiscordUrl = discRes.url;
  } catch {
    initialUser = null;
    initialChristmas = false;
  }

  return (
    <html
      lang="en"
      data-christmas={initialChristmas ? "true" : undefined}
      className={`${notoGeorgian.variable} ${inter.variable} ${pressStart.variable}`}
    >
      <body className="min-h-screen bg-[#0D0D0F] text-white antialiased">
        <AppProvider initialUser={initialUser} initialDiscordUrl={initialDiscordUrl}>
          <ChristmasProvider initialEnabled={initialChristmas}>
            <Snowfall />
            <Navbar />
            <main className="min-h-[70vh]">
              <Suspense fallback={<BrandLoader />}>
                <PageLoader>{children}</PageLoader>
              </Suspense>
            </main>
            <Footer />
            <ChristmasDecorations />
            <AuthModal />
            <PurchaseModal />
            <ToastContainer />
            <FloatingSupportButton />
          </ChristmasProvider>
        </AppProvider>
      </body>
    </html>
  );
}
