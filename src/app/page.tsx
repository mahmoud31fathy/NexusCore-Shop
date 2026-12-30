"use client";

import Link from "next/link";
import { useState } from "react";
import { Art, Icon } from "@/components/art";
import { Basket, fillFor } from "@/components/basket";
import { Logo } from "@/components/logo";
import { PrefsButtons, useT } from "@/components/prefs";
import { Money } from "@/components/ui";
import { brand } from "@/lib/brand";
import { categories, combos, featuredProducts, stores } from "@/lib/catalog";
import { cartCount, deliveryFor, useApp, useOrders } from "@/lib/state";

const filters = {
  top: { label: "الأعلى تقييمًا", list: () => [...stores].sort((a, b) => b.rating - a.rating) },
  fast: { label: "سريع", list: () => [...stores].sort((a, b) => a.minutes[1] - b.minutes[1]) },
  combo: { label: "سلة مجمعة", list: () => stores.filter((s) => combos.some((c) => c.stores.includes(s))) },
};
type Filter = keyof typeof filters;

export default function Home() {
  const { profile, cart } = useApp();
  const { orders } = useOrders();
  const t = useT();
  const [filter, setFilter] = useState<Filter>("top");
  const active = orders?.some((o) => o.status === "active");
  return (
    <main className="home">
      <div className="hero">
        <header className="home-top">
          <Link className="round avatar" href="/account" aria-label={t("حسابي")}><Icon name="user" /></Link>
          <PrefsButtons />
          <Link className="round" href="/orders" aria-label={t(active ? "طلباتي، الباسكت في السكة" : "طلباتي")}><Icon name="bell" />{active && <i className="dot" />}</Link>
          <Link className="address" href="/account" aria-label={t("التوصيل إلى {0}", t(profile.address))}><b>{t(profile.address)}</b><Icon name="pin" /></Link>
        </header>
        <div className="home-search">
          <a className="round" href="#shops" aria-label={t("فلترة المتاجر")}><Icon name="sliders" size={20} /></a>
          <Link className="searchbox" href="/search"><span>{t("ابحث عن مطاعم، سوبرماركت، صيدلية..")}</span><Icon name="search" size={20} /></Link>
        </div>
        <nav className="chips" aria-label={t("الأقسام")}>
          {categories.map((c) => <Link key={c.id} href={`/category/${c.id}`}><Art name={c.art} />{t(c.name)}</Link>)}
        </nav>
        <Link className="banner" href="/offers">
          <span className="banner-art" aria-hidden="true">
            <i><Art name="kofta" /></i><i><Art name="box" /></i><i><Art name="latte" /></i>
            <svg viewBox="0 0 120 40"><path d="M18 4Q20 28 52 36M60 0V34M102 4Q100 28 68 36" /></svg>
            <Basket light fill={fillFor(cartCount(cart))} />
          </span>
          <div className="banner-text">
            <h1>{t(brand.headline[0])}<br />{t(brand.headline[1])}</h1>
            <span>{t("توصيل واحد • حساب واحد • وفّر في التوصيل")}</span>
            <span className="saving">{t("خصم يصل لـ 40 جنيه للتوصيل المجمع")}</span>
            <span className="cta">{t("جرّب السلة المجمعة")}<Icon name="forward" size={16} weight={2.6} /></span>
          </div>
        </Link>
      </div>

      <section>
        <h2>{t("عروض السلة الثنائية (كومبو)")}</h2>
        <div className="row combos">
          {combos.map((c) => (
            <Link key={c.id} className="combo" href={`/offers#${c.id}`}>
              <span className="between"><small>{t("توصيلة واحدة")}</small><span className="pair-logos">{c.stores.map((s) => <Logo key={s.id} id={s.id} />)}</span></span>
              <h3>{c.stores.map((s) => t(s.name)).join(" + ")}</h3>
              <p>{t(c.about)}</p>
              <span className="between"><span>{t("توصيل")} <Money minor={deliveryFor(c.products.map((p) => p.id))} /> • <bdi>{t("{0} دقيقة", Math.max(...c.stores.map((s) => s.minutes[1])))}</bdi></span><Rating value={c.stores.reduce((sum, s) => sum + s.rating, 0) / c.stores.length} /></span>
            </Link>
          ))}
        </div>
      </section>

      <section id="shops">
        <h2>{t("المتاجر المفضلة في مدينتي والشروق")}</h2>
        <div className="chips">
          {Object.entries(filters).map(([id, f]) => <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id as Filter)}>{t(f.label)}</button>)}
          <Link href="/offers">{t("عروض")}</Link>
        </div>
        <div className="row places" key={filter}>
          {filters[filter].list().map((s) => (
            <Link key={s.id} className="place" href={`/store/${s.id}`}>
              <span className="photo"><Art name={featuredProducts(s)[0].art} /><Logo id={s.id} /></span>
              <h3>{t(s.name)}</h3>
              <Rating value={s.rating} />
              <p><bdi>{t("{0} دقيقة", s.minutes[1])}</bdi> • {t("توصيل")} <Money minor={deliveryFor([s.featured[0]])} /></p>
              <p>{t(s.kind)}</p>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}

function Rating({ value }: { value: number }) {
  const t = useT();
  return value > 0 && <span className="rating"><Icon name="star" size={15} weight={0} /><span className="sr">{t("تقييم")} </span>{value.toFixed(1)}</span>;
}
