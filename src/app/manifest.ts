import type { MetadataRoute } from "next";
import { brand } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return { name: brand.name, short_name: brand.name, description: brand.description, lang: "ar", dir: "rtl", start_url: "/", display: "standalone", background_color: brand.colors.bg, theme_color: brand.colors.brand, icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }] };
}
