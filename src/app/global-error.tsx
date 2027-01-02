"use client";

import { brand } from "@/lib/brand";

/** Shown when the server or its database does not answer. It stands alone: no styles, language choice or shops reach it. */
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="ar" dir="rtl">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeContent: "center", gap: 16, padding: 24, boxSizing: "border-box", textAlign: "center", fontFamily: "system-ui, sans-serif", colorScheme: "light" }}>
        <title>{brand.name}</title>
        <img src="/icon.png" alt={brand.name} width="72" height="72" style={{ margin: "0 auto" }} />
        <h1 style={{ margin: 0, fontSize: 24 }}>حدثت مشكلة لدينا</h1>
        <p style={{ margin: 0 }}>حاول مرة أخرى بعد دقيقة. طلباتك محفوظة.</p>
        <p lang="en" dir="ltr" style={{ margin: 0 }}>Something went wrong on our side. Try again in a minute. Your orders are safe.</p>
        <button onClick={retry} style={{ minHeight: 52, border: 0, borderRadius: 16, background: brand.colors.primary, color: brand.colors["on-primary"], font: "inherit", fontWeight: 600, cursor: "pointer" }}>حاول مرة أخرى · Try again</button>
      </body>
    </html>
  );
}
