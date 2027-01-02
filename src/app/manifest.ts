import type { MetadataRoute } from "next";
import { brand } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return { name: brand.name, short_name: brand.name, description: brand.description, lang: "ar", dir: "rtl", start_url: "/", display: "standalone", background_color: brand.colors.brand, theme_color: brand.colors.brand, icons: [{ src: "/icon.png", sizes: "512x512", type: "image/png" }, { src: "/apple-icon.png", sizes: "512x512", type: "image/png", purpose: "maskable" }] };
}
