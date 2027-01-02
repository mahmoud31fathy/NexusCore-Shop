import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic, Inter } from "next/font/google";
import type { CSSProperties } from "react";
import { CatalogProvider } from "@/components/catalog";
import { PrefsProvider } from "@/components/prefs";
import { Nav, TripBar } from "@/components/shell";
import { Splash } from "@/components/splash";
import { brand } from "@/lib/brand";
import { loadCatalog } from "@/lib/db";
import { getPrefs, getT } from "@/lib/prefs-server";
import "./globals.css";

const font = IBM_Plex_Sans_Arabic({ subsets: ["arabic"], weight: ["400", "500", "600", "700"], variable: "--font" });
// As in the company file: Inter draws the digits and Latin letters, Plex the Arabic.
const digits = Inter({ subsets: ["latin"], variable: "--digits", adjustFontFallback: false });

export const generateMetadata = async (): Promise<Metadata> => ({ title: { default: brand.name, template: `%s · ${brand.name}` }, description: (await getT())(brand.description) });
export const viewport: Viewport = { themeColor: brand.colors.brand, viewportFit: "cover" };

const cssColors = Object.fromEntries(Object.entries(brand.colors).map(([name, value]) => [`--${name}`, value])) as CSSProperties;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const prefs = await getPrefs();
  const catalog = await loadCatalog();
  return (
    <html lang={prefs.lang} dir={prefs.lang === "ar" ? "rtl" : "ltr"} className={`${font.variable} ${digits.variable}`} style={cssColors}>
      <body>
        <PrefsProvider value={prefs}><CatalogProvider catalog={catalog}><Splash /><div className="app">
          <Nav />
          {children}
          <TripBar />
        </div></CatalogProvider></PrefsProvider>
      </body>
    </html>
  );
}
