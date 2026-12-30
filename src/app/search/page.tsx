"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useT } from "@/components/prefs";
import { ProductRow, StoreFacts, ToList, TopBar } from "@/components/ui";
import { categoryById, products, storeById, stores } from "@/lib/catalog";
import { en } from "@/lib/en";
import { normalize } from "@/lib/engine";
import { Logo } from "@/components/logo";

// Both languages match, whichever one is on screen.
const words = (...texts: string[]) => normalize(texts.flatMap((text) => [text, en[text]]).join(" "));

export default function SearchPage() {
  const t = useT();
  return <Suspense fallback={<TopBar title={t("بحث")} />}><Search /></Suspense>;
}

function Search() {
  const t = useT();
  const [text, setText] = useState(useSearchParams().get("q") ?? "");
  // The words stay in the address, so coming back from a shop keeps the results.
  const type = (value: string) => {
    setText(value);
    window.history.replaceState(null, "", value ? `?q=${encodeURIComponent(value)}` : "/search");
  };
  const q = normalize(text);
  const shops = q ? stores.filter((s) => words(s.name, s.kind, categoryById(s.categoryId)!.name).includes(q)) : [];
  const goods = q ? products.filter((p) => words(p.name, p.about).includes(q)) : [];
  return (
    <>
      <TopBar title={t("بحث")} />
      <main className="page wide">
        <label className="field"><span>{t("بتدوّر على إيه؟")}</span><input type="search" value={text} onChange={(e) => type(e.target.value)} autoComplete="off" placeholder={t("كفتة، لبن، قهوة")} autoFocus enterKeyHint="search" /></label>
        <p className="sr" role="status">{q ? t("{0} نتيجة", shops.length + goods.length) : ""}</p>
        {!q && <ToList />}
        {shops.length > 0 && <div className="shoplist">{shops.map((s) => <Link key={s.id} href={`/store/${s.id}`}><i className="stop"><Logo id={s.id} /></i><div><b>{t(s.name)}</b><p className="soft">{t(s.kind)}</p><StoreFacts store={s} /></div></Link>)}</div>}
        {goods.length > 0 && <div className="list">{goods.map((p) => <ProductRow key={p.id} product={p} from={storeById(p.storeId)?.name} />)}</div>}
        {q && !shops.length && !goods.length && <div className="empty"><h2>{t("ملقيناش «{0}»", text.trim())}</h2><p>{t("جرّب كلمة أقصر، أو اختار محل من الرئيسية.")}</p><Link className="btn" href="/">{t("روح للرئيسية")}</Link></div>}
      </main>
    </>
  );
}
