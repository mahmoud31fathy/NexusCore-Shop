import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic, Inter } from "next/font/google";
import type { CSSProperties } from "react";
import { CatalogProvider } from "@/components/catalog";
import { PrefsProvider } from "@/components/prefs";
import { Nav, TripBar } from "@/components/shell";
import { brand } from "@/lib/brand";
import { loadCatalog } from "@/lib/db";
import type { Theme } from "@/lib/i18n";
import { getPrefs, getT } from "@/lib/prefs-server";
import "./globals.css";

const font = IBM_Plex_Sans_Arabic({ subsets: ["arabic"], weight: ["400", "500", "600", "700"], variable: "--font" });
// As in the company file: Inter draws the digits and Latin letters, Plex the Arabic.
const digits = Inter({ subsets: ["latin"], variable: "--digits", adjustFontFallback: false });

export const generateMetadata = async (): Promise<Metadata> => ({ title: { default: brand.name, template: `%s · ${brand.name}` }, description: (await getT())(brand.description) });
export const generateViewport = async (): Promise<Viewport> => ({ themeColor: colorsFor((await getPrefs()).theme).bg, viewportFit: "cover" });

const colorsFor = (theme: Theme) => ({ ...brand.colors, ...(theme === "dark" && brand.dark) });
const cssColors = (theme: Theme) => Object.fromEntries(Object.entries(colorsFor(theme)).map(([name, value]) => [`--${name}`, value])) as CSSProperties;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const prefs = await getPrefs();
  const catalog = await loadCatalog();
  return (
    <html lang={prefs.lang} dir={prefs.lang === "ar" ? "rtl" : "ltr"} data-theme={prefs.theme} className={`${font.variable} ${digits.variable}`} style={cssColors(prefs.theme)}>
      <body>
        <PrefsProvider value={prefs}><CatalogProvider catalog={catalog}><div className="app">
          <Nav />
          {children}
          <TripBar />
        </div></CatalogProvider></PrefsProvider>
      </body>
    </html>
  );
}
