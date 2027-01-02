"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { areaName, percentOff, type Product, type Store, storeById } from "@/lib/catalog";
import { deliveryFor, mostOf, setQty, toggleFavorite, useApp } from "@/lib/state";
import { clock, pounds } from "@/lib/words";
import { Art, Icon } from "./art";
import { Logo } from "./logo";
import { useT } from "./prefs";

export const Money = ({ minor }: { minor: number }) => <span className="money"><bdi>{pounds(minor)}</bdi> {useT()("ج.م")}</span>;

/** The area and the address in one line. */
export const placeOf = (t: ReturnType<typeof useT>, { area, address }: { area?: string; address: string }) => [t(areaName(area)), t(address)].filter(Boolean).join(t.lang === "ar" ? "، " : ", ");
/** The same for server pages, which cannot call it. */
export const Place = ({ profile }: { profile: { area?: string; address: string } }) => placeOf(useT(), profile);

/** What it costs now, and before a discount. */
export function Price({ product }: { product: Product }) {
  const t = useT();
  return <span className="price"><Money minor={product.priceMinor} />{percentOff(product) > 0 && <s><span className="sr">{t("قبل الخصم")} </span><bdi>{pounds(product.wasMinor!)}</bdi></s>}{!!product.stock && product.stock <= 5 && <small className="few">{t("بقي {0} فقط", product.stock)}</small>}</span>;
}
export function Off({ product }: { product: Product }) {
  const t = useT();
  const off = percentOff(product);
  return off > 0 && <b className="off-tag">{t("خصم {0}%", off)}</b>;
}

/** Shops as stops on one line that ends at home. */
export function Line({ stops }: { stops: string[] }) {
  // Five stops fit a small phone; past that, four and a count.
  const shown = stops.length > 5 ? stops.slice(0, 4) : stops;
  return (
    <span className="lineup" aria-hidden="true">
      {shown.map((id) => <i key={id} className="stop"><Logo id={id} /></i>)}
      {shown.length < stops.length && <i className="stop count" dir="ltr">+{stops.length - shown.length}</i>}
      <i className="stop end"><Icon name="home" size={16} weight={2.4} /></i>
    </span>
  );
}

export function TopBar({ title, back = "/" }: { title: string; back?: string }) {
  return (
    <header className="topbar">
      <Link className="back" href={back} aria-label={useT()("رجوع")}><Icon name="back" weight={2.4} /></Link>
      <h1>{title}</h1>
    </header>
  );
}

export function Stepper({ product }: { product: Product }) {
  const t = useT();
  const qty = useApp().cart[product.id] ?? 0;
  if (!qty && storeById(product.storeId)?.closed) return <span className="shut">{t("مغلق الآن")}</span>;
  if (!qty) return <button className="add" onClick={() => setQty(product.id, 1)} aria-label={t("أضف {0}", t(product.name))}><Icon name="plus" size={20} weight={2.6} /></button>;
  return (
    <div className="stepper" role="group" aria-label={t("كمية {0}", t(product.name))}>
      <button onClick={() => setQty(product.id, qty + 1)} disabled={qty >= mostOf(product.id)} aria-label={t("زيادة")}><Icon name="plus" size={18} weight={2.6} /></button>
      <b aria-live="polite">{qty}</b>
      <button onClick={() => setQty(product.id, qty - 1)} aria-label={t("تقليل")}><Icon name="minus" size={18} weight={2.6} /></button>
    </div>
  );
}

/** The way to the written list. */
export function ToList() {
  const t = useT();
  return <Link className="tolist" href="/list"><Icon name="receipt" /><span className="grow"><b>{t("اكتب قائمتك")}</b><small>{t("نجدها ونضعها في السلة")}</small></span><Icon name="forward" size={18} /></Link>;
}

/** Small upright product, for the rows on the home page. */
export function ProductTile({ product }: { product: Product }) {
  const t = useT();
  return (
    <article className="product">
      <div className="picture"><Off product={product} /><Art name={product.art} /><Stepper product={product} /></div>
      <h3>{t(product.name)}</h3>
      <Price product={product} />
    </article>
  );
}

/** Full product with its description, for a shop's page and search. */
export function ProductRow({ product, from }: { product: Product; from?: string }) {
  const t = useT();
  return (
    <article className="product wide">
      <div className="picture"><Off product={product} /><Art name={product.art} /></div>
      <div>
        <h3>{t(product.name)}</h3>
        <p>{t(product.about)}</p>
        {from && <p>{t("من {0}", t(from))}</p>}
        <div className="between"><Price product={product} /><Stepper product={product} /></div>
      </div>
    </article>
  );
}

export function Rating({ value, count = 0 }: { value: number; /** How many customers it comes from. */ count?: number }) {
  const t = useT();
  return value > 0 && <span className="rating"><Icon name="star" size={15} weight={0} /><span className="sr">{t("تقييم")} </span>{value.toFixed(1)}{count > 0 && <bdi className="soft">({count})</bdi>}</span>;
}

export function StoreFacts({ store }: { store: Store }) {
  const t = useT();
  const { area } = useApp().profile;
  return <p className="facts">{store.closed && <span className="shut">{t("مغلق الآن، يفتح {0}", clock(store.hours![0]))}</span>}<span><bdi>{t("{0} دقيقة", store.minutes.join("-"))}</bdi></span><span>{t("توصيل")} <Money minor={deliveryFor([store.featured[0]], area)} /></span><Rating value={store.rating} count={store.ratings} /></p>;
}

/** Shops one under the other, each with what matters before entering it. */
export function ShopList({ stores, onOpen }: { stores: Store[]; onOpen?: (name: string) => void }) {
  const t = useT();
  return <div className="shoplist">{stores.map((s) => <Link key={s.id} href={`/store/${s.id}`} onClick={() => onOpen?.(s.name)}><i className="stop"><Logo id={s.id} /></i><div><b>{t(s.name)}</b><p className="soft">{t(s.kind)}</p><StoreFacts store={s} /></div></Link>)}</div>;
}

export function Heart({ store }: { store: string }) {
  const on = useApp().favorites.includes(store);
  return <button className="heart" aria-pressed={on} aria-label={useT()("المفضلة")} onClick={() => toggleFavorite(store)}><Icon name="heart" /></button>;
}

export function Empty({ title, text, href = "/", action, main, children }: { title: string; text: string; /** The message is the page itself, with no top bar above it. */ main?: boolean; href?: string; action?: string; children?: ReactNode }) {
  const t = useT();
  const Title = main ? "h1" : "h2";
  return (
    <div className="empty">
      {children ?? <Line stops={["reef", "hoda", "zawya"]} />}
      <Title>{title}</Title>
      <p>{text}</p>
      <Link className="btn" href={href}>{action ?? t("العودة إلى الرئيسية")}</Link>
    </div>
  );
}
