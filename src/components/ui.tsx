"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { Product, Store } from "@/lib/catalog";
import { MAX_QTY, setQty, useApp } from "@/lib/state";
import { pounds } from "@/lib/words";
import { Art, Icon } from "./art";
import { Logo } from "./logo";
import { useT } from "./prefs";

export const Money = ({ minor }: { minor: number }) => <span className="money"><bdi>{pounds(minor)}</bdi> {useT()("ج.م")}</span>;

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
  if (!qty) return <button className="add" onClick={() => setQty(product.id, 1)} aria-label={t("ضيف {0}", t(product.name))}><Icon name="plus" size={20} weight={2.6} /></button>;
  return (
    <div className="stepper" role="group" aria-label={t("كمية {0}", t(product.name))}>
      <button onClick={() => setQty(product.id, qty + 1)} disabled={qty >= MAX_QTY} aria-label={t("زوّد")}><Icon name="plus" size={18} weight={2.6} /></button>
      <b aria-live="polite">{qty}</b>
      <button onClick={() => setQty(product.id, qty - 1)} aria-label={t("قلّل")}><Icon name="minus" size={18} weight={2.6} /></button>
    </div>
  );
}

/** The way to the written list. */
export function ToList() {
  const t = useT();
  return <Link className="tolist" href="/list"><Icon name="receipt" /><span className="grow"><b>{t("اكتب لستتك")}</b><small>{t("وإحنا نلاقيها ونحطها في الباسكت")}</small></span><Icon name="forward" size={18} /></Link>;
}

/** Small upright product, for the rows on the home page. */
export function ProductTile({ product }: { product: Product }) {
  const t = useT();
  return (
    <article className="product">
      <div className="picture"><Art name={product.art} /><Stepper product={product} /></div>
      <h3>{t(product.name)}</h3>
      <Money minor={product.priceMinor} />
    </article>
  );
}

/** Full product with its description, for a shop's page and search. */
export function ProductRow({ product, from }: { product: Product; from?: string }) {
  const t = useT();
  return (
    <article className="product wide">
      <div className="picture"><Art name={product.art} /><Stepper product={product} /></div>
      <div>
        <h3>{t(product.name)}</h3>
        <p>{t(product.about)}</p>
        {from && <p>{t("من {0}", t(from))}</p>}
        <Money minor={product.priceMinor} />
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
  return <p className="facts"><span><bdi>{t("{0} دقيقة", store.minutes.join("-"))}</bdi></span><Rating value={store.rating} count={store.ratings} /></p>;
}

export function Empty({ title, text, href = "/", action, main, children }: { title: string; text: string; /** The message is the page itself, with no top bar above it. */ main?: boolean; href?: string; action?: string; children?: ReactNode }) {
  const t = useT();
  const Title = main ? "h1" : "h2";
  return (
    <div className="empty">
      {children ?? <Line stops={["reef", "hoda", "zawya"]} />}
      <Title>{title}</Title>
      <p>{text}</p>
      <Link className="btn" href={href}>{action ?? t("روح للرئيسية")}</Link>
    </div>
  );
}
