"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { Again } from "@/components/again";
import { Art, Icon } from "@/components/art";
import { Basket, fillFor } from "@/components/basket";
import { Logo } from "@/components/logo";
import { PrefsButtons, useT } from "@/components/prefs";
import { Slider } from "@/components/slider";
import { Ticket } from "@/components/ticket";
import { Money, Off, placeOf, Price, Rating, ToList } from "@/components/ui";
import { brand } from "@/lib/brand";
import { type Store, areaById, biggest, categories, combos, deals, featuredProducts, productById } from "@/lib/catalog";
import { cartCount, deliveryFor, useApp, useOrders } from "@/lib/state";

const sectionIcons: Record<string, ComponentProps<typeof Icon>["name"]> = { restaurants: "fork", supermarkets: "cart", cafes: "cup", bakeries: "bread", pharmacies: "health" };

function Facts({ store }: { store: Store }) {
  const t = useT();
  return <span className="between"><Rating value={store.rating} count={store.ratings} /><small><Icon name="clock" size={14} /><bdi>{t("{0} دقيقة", store.minutes[1])}</bdi></small></span>;
}

export default function Home() {
  const { profile, cart } = useApp();
  const { orders } = useOrders();
  const t = useT();
  const active = orders?.some((o) => o.status === "active");
  const last = orders?.find((o) => o.status === "delivered" && o.lines.some((l) => productById(l.productId)));
  const offers = deals();
  const ads = offers.slice(0, 3).map(({ product, store, off }) => (
    <Link key={store.id} className="banner ad" href={`/store/${store.id}`}>
      <Art name={product.art} className="ad-art" />
      <div className="banner-text">
        <span className="tag">{t("عرض خاص")}</span>
        <b className="ad-title">{t("خصم {0}%", off)}</b>
        <span>{t(product.name)}<br />{t("من {0}", t(store.name))}</span>
        <span className="cta">{t("اطلب الآن")}<Icon name="forward" size={16} weight={2.6} /></span>
      </div>
    </Link>
  ));
  return (
    <main className="home">
      <div className="hero">
        <div className="home-head">
        <header className="home-top">
          <Link className="address" href="/account"><Icon name="pin" /><span><small>{t("التوصيل إلى")}</small><b>{placeOf(t, { area: areaById(profile.area)?.id, address: profile.address })}</b></span></Link>
          <PrefsButtons />
          <Link className="round" href="/orders" aria-label={t(active ? "طلباتي، السلة في الطريق" : "طلباتي")}><Icon name="bell" />{active && <i className="dot" />}</Link>
        </header>
        <Link className="searchbox" href="/search"><Icon name="search" size={20} /><span>{t("ابحث عن مطاعم، سوبرماركت، صيدلية..")}</span></Link>
        </div>
        {/* shortcut: the ads are the app's own banner and the biggest discounts. Give admins a place to add paid ads when their price is agreed. */}
        <Slider label={t("إعلانات وعروض")}>
          {ads[0]}
          <Link className="banner" href="/offers">
            <span className="banner-art" aria-hidden="true">
              <i><Art name="kofta" /></i><i><Art name="box" /></i><i><Art name="latte" /></i>
              <svg viewBox="0 0 120 40"><path d="M18 4Q20 28 52 36M60 0V34M102 4Q100 28 68 36" /></svg>
              <Basket light fill={fillFor(cartCount(cart))} />
            </span>
            <div className="banner-text">
              <h1>{t(brand.headline[0])}<br />{t(brand.headline[1])}</h1>
              <span>{t("توصيلة واحدة • حساب واحد • وفّر في التوصيل")}</span>
              <span className="saving">{t("خصم يصل إلى 40 جنيهًا على التوصيل المجمّع")}</span>
              <span className="cta">{t("جرّب السلة المجمّعة")}<Icon name="forward" size={16} weight={2.6} /></span>
            </div>
          </Link>
          {ads.slice(1)}
        </Slider>
      </div>

      <nav className="sections" aria-label={t("الأقسام")}>
        {categories.map((c) => (
          <Link key={c.id} href={`/category/${c.id}`}>
            <i><Icon name={sectionIcons[c.id]} size={28} /></i>
            <b>{t(c.name)}</b>
          </Link>
        ))}
      </nav>
      {offers.length > 0 && (
        <section className="deals">
          <div className="between"><h2>{t("عروض كاتشي")}</h2><Link className="more" href="/offers">{t("كل العروض")}</Link></div>
          <div className="row places">
            {offers.map(({ product, store }) => (
              <Link key={store.id} className="place" href={`/store/${store.id}`}>
                <span className="photo"><Off product={product} /><Art name={product.art} /><Logo id={store.id} /></span>
                <h3>{t(store.name)}</h3>
                <p>{t(product.name)}</p>
                <Price product={product} />
                <Facts store={store} />
              </Link>
            ))}
          </div>
        </section>
      )}
      <section><ToList /></section>
      {last && <section><h2>{t("طلبك السابق")}</h2><div className="past"><Ticket order={last} /><Again order={last} /></div></section>}
      <section>
        <h2>{t("عروض السلة الثنائية (كومبو)")}</h2>
        <div className="row combos">
          {combos.map((c) => (
            <Link key={c.id} className="combo" href={`/offers#${c.id}`}>
              <span className="between"><small>{t("توصيلة واحدة")}</small><span className="pair-logos">{c.stores.map((s) => <Logo key={s.id} id={s.id} />)}</span></span>
              <h3>{c.stores.map((s) => t(s.name)).join(" + ")}</h3>
              <p>{t(c.about)}</p>
              <span className="between"><span>{t("توصيل")} <Money minor={deliveryFor(c.products.map((p) => p.id), profile.area)} /> • <bdi>{t("{0} دقيقة", Math.max(...c.stores.map((s) => s.minutes[1])))}</bdi></span><Rating value={c.stores.reduce((sum, s) => sum + s.rating, 0) / c.stores.length} /></span>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2>{t("المتاجر الكبرى")}</h2>
        <div className="big-shops">
          {biggest().slice(0, 6).map((s) => (
            <Link key={s.id} className="place" href={`/store/${s.id}`}>
              <span className="photo">{featuredProducts(s).slice(0, 2).map((p) => <Art key={p.id} name={p.art} />)}<Logo id={s.id} /></span>
              <h3>{t(s.name)}</h3>
              <p>{t(s.kind)}</p>
              <Facts store={s} />
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
