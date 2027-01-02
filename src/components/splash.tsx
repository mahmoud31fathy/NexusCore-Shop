"use client";

import { usePathname } from "next/navigation";
import { Scooter } from "./art";
import { useT } from "./prefs";
import { Wordmark } from "./wordmark";

// Runs before the page is painted, so the opening screen shows once per visit and never flashes again.
const once = "try{if(sessionStorage.opened)document.currentScript.previousElementSibling.hidden=true;sessionStorage.opened=1}catch{}";

/** The opening screen on phones. It fades out by itself and never holds the page back. */
export function Splash() {
  const t = useT();
  const path = usePathname();
  if (path.startsWith("/staff") || path.startsWith("/admin")) return null;
  return (
    <>
      <div className="splash" aria-hidden="true" suppressHydrationWarning><Wordmark height={74} /><p>{t("اطلب • تتبّع • استمتع")}</p><Scooter /></div>
      <script dangerouslySetInnerHTML={{ __html: once }} />
    </>
  );
}
