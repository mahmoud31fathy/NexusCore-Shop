"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { Art } from "@/components/art";
import { useT } from "@/components/prefs";
import { Money, TopBar } from "@/components/ui";
import { products, storeById, type Product } from "@/lib/catalog";
import { readList } from "@/lib/list";
import { addToCart } from "@/lib/state";
import { pounds } from "@/lib/words";

export default function ListPage() {
  const t = useT();
  return <Suspense fallback={<TopBar title={t("اكتب قائمتك")} />}><List /></Suspense>;
}

function List() {
  const t = useT();
  const router = useRouter();
  const [text, setText] = useState(useSearchParams().get("q") ?? "");
  /** What you picked in place of the first match, by the words of its line. Empty: leave it out. */
  const [picked, setPicked] = useState<Record<string, string>>({});
  // The list stays in the address, so coming back from a search keeps it.
  const type = (value: string) => {
    setText(value);
    window.history.replaceState(null, "", value ? `?q=${encodeURIComponent(value)}` : "/list");
  };
  const wanted = useMemo(() => readList(text, products), [text]);
  const rows = wanted.map((w) => ({ ...w, product: picked[w.text] === "" ? undefined : (w.options.find((p) => p.id === picked[w.text]) ?? w.options[0]) }));
  const chosen = rows.flatMap(({ product, qty }) => (product ? [{ product, qty }] : []));
  const missing = rows.filter((r) => !r.options.length);
  const label = (p: Product) => `${t(p.name)}، ${t(p.about)} · ${t(storeById(p.storeId)!.name)} · ${t("{0} ج.م", pounds(p.priceMinor))}`;
  return (
    <>
      <TopBar title={t("اكتب قائمتك")} />
      <main className="page">
        <label className="field"><span>{t("ماذا تحتاج اليوم؟")}</span><textarea rows={5} maxLength={1000} value={text} onChange={(e) => type(e.target.value)} placeholder={t("2 حليب، خبز بلدي، طماطم، قهوة تركية")} aria-describedby="list-help" autoFocus /></label>
        <p className="soft" id="list-help">{t("اكتبها كما ترسلها عبر واتساب، أو أملِها بميكروفون لوحة المفاتيح. سنبحث في كل المتاجر.")}</p>
        <p className="sr" role="status">{rows.length ? t("وجدنا {0} من {1}", rows.length - missing.length, rows.length) : ""}</p>
        {rows.length > missing.length && (
          <section className="panel">
            <h2>{t("راجع ما وجدناه")}</h2>
            <ul>
              {rows.map(({ text: line, qty, product, options }, i) => options.length > 0 && (
                <li key={i} className="line found">
                  <span className="picture">{product && <Art name={product.art} />}</span>
                  <div className="grow">
                    <h3>{product ? t(product.name) : <s>{line}</s>} {product && <bdi>× {qty}</bdi>}</h3>
                    {product && <p className="soft">{t(product.about)} · {t(storeById(product.storeId)!.name)}</p>}
                    <div className="swap"><span aria-hidden="true">{t("تغيير")}</span>
                      <select aria-label={t("اختيارات «{0}»", line)} value={product?.id ?? ""} onChange={(e) => setPicked({ ...picked, [line]: e.target.value })}>
                        {options.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}
                        <option value="">{t("لا أريده")}</option>
                      </select>
                    </div>
                  </div>
                  {product && <Money minor={product.priceMinor * qty} />}
                </li>
              ))}
            </ul>
          </section>
        )}
        {missing.length > 0 && (
          <section className="panel">
            <h2>{t("لم نجد هذه الأصناف")}</h2>
            <ul>{missing.map((m, i) => <li key={i} className="line"><span className="grow">{m.text}</span><Link className="link" href={`/search?q=${encodeURIComponent(m.text)}`}>{t("ابحث بنفسك")}</Link></li>)}</ul>
          </section>
        )}
      </main>
      {chosen.length > 0 && (
        <footer className="bar">
          <button className="btn wide" onClick={() => { addToCart(chosen.map(({ product, qty }) => [product.id, qty])); router.push("/cart"); }}><span>{t("أضف الكل إلى السلة")}</span><Money minor={chosen.reduce((sum, c) => sum + c.product.priceMinor * c.qty, 0)} /></button>
        </footer>
      )}
    </>
  );
}
