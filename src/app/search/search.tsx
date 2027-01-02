"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Art, Icon } from "@/components/art";
import { Logo } from "@/components/logo";
import { useT } from "@/components/prefs";
import { ProductRow, StoreFacts, ToList, TopBar } from "@/components/ui";
import { categories, categoryById, products, storeById, stores, topRated } from "@/lib/catalog";
import { dishes, find } from "@/lib/search";
import { forgetSearches, rememberSearch, useApp, useReady } from "@/lib/state";

const sectionName = (s: { categoryId: string }) => categoryById(s.categoryId)!.name;
/** Helps the "most searched" list. Losing one does not matter. */
const count = (name: string) => void fetch("/api/searches", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }), keepalive: true }).catch(() => {});

export function Search({ popular }: { popular: string[] }) {
  const t = useT();
  const params = useSearchParams();
  const [text, setText] = useState(params.get("q") ?? "");
  const [section, setSection] = useState(categoryById(params.get("in") ?? "")?.id ?? "");
  const { searched } = useApp();
  const ready = useReady();
  // The words and the tab stay in the address, so coming back from a shop keeps the results.
  const show = (q: string, tab = section) => {
    setText(q);
    setSection(tab);
    const address = new URLSearchParams({ ...(q && { q }), ...(tab && { in: tab }) });
    window.history.replaceState(null, "", address.size ? `?${address}` : "/search");
  };
  const open = (name: string) => {
    show(t(name));
    rememberSearch(t(name));
    count(name);
  };
  const shops = stores.filter((s) => !section || s.categoryId === section);
  const here = { stores: shops, products: products.filter((p) => shops.some((s) => s.id === p.storeId)) };
  const found = find(text, here, sectionName);
  const results = found.stores.length + found.products.length;
  const q = text.trim();
  const picked = (name: string) => {
    rememberSearch(q);
    count(name);
  };
  const kinds = dishes.filter((d) => find(d.name, here, sectionName).products.length);
  const shopList = (list: typeof stores, onOpen?: (name: string) => void) => (
    <div className="shoplist">{list.map((s) => <Link key={s.id} href={`/store/${s.id}`} onClick={() => onOpen?.(s.name)}><i className="stop"><Logo id={s.id} /></i><div><b>{t(s.name)}</b><p className="soft">{t(s.kind)}</p><StoreFacts store={s} /></div></Link>)}</div>
  );
  return (
    <>
      <TopBar title={t("بحث")} />
      <main className="page wide search">
        <form role="search" onSubmit={(e) => { e.preventDefault(); if (results) rememberSearch(q); (document.activeElement as HTMLElement | null)?.blur(); }}>
          <label className="field"><span>{t("عمّ تبحث؟")}</span><input type="search" value={text} onChange={(e) => show(e.target.value)} autoComplete="off" maxLength={60} placeholder={t("كفتة، حليب، قهوة")} enterKeyHint="search" /></label>
        </form>
        <div className="chips" role="group" aria-label={t("الأقسام")}>
          {[{ id: "", name: "الكل" }, ...categories].map((c) => <button key={c.id} aria-pressed={section === c.id} onClick={() => show(text, c.id)}>{t(c.name)}</button>)}
        </div>
        <p className="sr" role="status">{q ? t("{0} نتيجة", results) : ""}</p>
        {!q && (
          <>
            {ready && searched.length > 0 && (
              <section>
                <div className="between"><h2>{t("عمليات البحث الأخيرة")}</h2><button className="link" onClick={forgetSearches}>{t("مسح")}</button></div>
                <div className="tags words">{searched.map((s) => <button key={s} onClick={() => show(s)}><Icon name="clock" size={16} />{s}</button>)}</div>
              </section>
            )}
            {kinds.length > 0 && (
              <section>
                <h2>{t("ماذا تشتهي؟")}</h2>
                <div className="kinds">{kinds.map((d) => <button key={d.name} onClick={() => open(d.name)}><i><Art name={d.art} /></i>{t(d.name)}</button>)}</div>
              </section>
            )}
            {!section && popular.length > 0 && (
              <section>
                <h2>{t("الأكثر بحثًا")}</h2>
                <div className="tags words">{popular.map((name) => <button key={name} onClick={() => open(name)}><Icon name="search" size={16} />{t(name)}</button>)}</div>
              </section>
            )}
            <section><h2>{t("أفضل المتاجر")}</h2>{shopList(topRated(shops).slice(0, 6))}</section>
            <ToList />
          </>
        )}
        {found.stores.length > 0 && shopList(found.stores, picked)}
        {found.products.length > 0 && (
          <div className="list">
            {found.products.map((p) => (
              // Adding a product tells that the search found it.
              <div key={p.id} onClickCapture={(e) => (e.target as Element).closest(".add") && picked(p.name)}><ProductRow product={p} from={storeById(p.storeId)?.name} /></div>
            ))}
          </div>
        )}
        {q && !results && <div className="empty"><h2>{t("لم نجد «{0}»", q)}</h2><p>{t("جرّب كلمة أقصر، أو اختر متجرًا من الرئيسية.")}</p>{section ? <button className="btn" onClick={() => show(text, "")}>{t("ابحث في كل الأقسام")}</button> : <Link className="btn" href="/">{t("العودة إلى الرئيسية")}</Link>}</div>}
      </main>
    </>
  );
}
