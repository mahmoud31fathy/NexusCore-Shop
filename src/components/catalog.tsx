"use client";

import { load, type Catalog } from "@/lib/catalog";

/** Hands the shops and products from the database to every screen, before any of them draws. */
export function CatalogProvider({ catalog, children }: { catalog: Catalog; children: React.ReactNode }) {
  load(catalog);
  return children;
}
