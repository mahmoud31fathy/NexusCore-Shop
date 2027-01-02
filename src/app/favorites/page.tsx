"use client";

import { useT } from "@/components/prefs";
import { Empty, ShopList, TopBar } from "@/components/ui";
import { storeById } from "@/lib/catalog";
import { useApp, useReady } from "@/lib/state";

export default function Favorites() {
  const t = useT();
  const ready = useReady();
  const shops = useApp().favorites.flatMap((id) => storeById(id) ?? []);
  return (
    <>
      <TopBar title={t("المفضلة")} />
      <main className="page wide">
        {ready && (shops.length ? <ShopList stores={shops} /> : <Empty title={t("لا توجد متاجر مفضلة بعد")} text={t("اضغط على القلب في صفحة أي متجر لتجده هنا.")} />)}
      </main>
    </>
  );
}
