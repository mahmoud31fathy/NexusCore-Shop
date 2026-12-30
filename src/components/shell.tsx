"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { brand } from "@/lib/brand";
import { productById } from "@/lib/catalog";
import { cartCount, priceCart, useApp } from "@/lib/state";
import { useShared } from "@/lib/together-state";
import { membersCount, storesCount } from "@/lib/words";
import { Icon } from "./art";
import { Basket, fillFor } from "./basket";
import { PrefsButtons, useT } from "./prefs";
import { Money } from "./ui";

const tabs = [
  { href: "/", label: "الرئيسية", icon: "home" },
  { href: "/offers", label: "عروض", icon: "tag" },
  { href: "/cart", label: "السلة المجمعة", icon: "bag" },
  { href: "/search", label: "استكشف", icon: "search" },
  { href: "/account", label: "حسابي", icon: "user" },
] as const;

/** Tabs at the bottom of a phone, a header on a laptop. Inner pages and the basket, which has its own bar, hide them on phones. */
export function Nav() {
  const path = usePathname();
  const t = useT();
  const count = cartCount(useApp().cart);
  if (path.startsWith("/staff") || path.startsWith("/admin")) return null;
  return (
    <div className={path !== "/cart" && tabs.some((tab) => tab.href === path) ? "nav" : "nav inner"}>
      <Link className="wordmark" href="/" translate="no"><img src="/icon.svg" alt="" width="36" height="36" />{brand.name}</Link>
      <nav aria-label={t("التنقل")}>
        {tabs.map((tab) => (
          <Link key={tab.href} href={tab.href} aria-current={path === tab.href ? "page" : undefined}>
            <Icon name={tab.icon} />
            {tab.href === "/cart" && count > 0 && <b className="badge"><span aria-hidden="true">{count}</span><span className="sr">{t("{0} صنف", count)}</span></b>}
            {t(tab.label)}
          </Link>
        ))}
      </nav>
      <PrefsButtons />
    </div>
  );
}

/** The basket so far. It stays while you move between shops, so it visibly fills as you add. */
export function TripBar() {
  const path = usePathname();
  const t = useT();
  const app = useApp();
  const cart = priceCart(app);
  const here = path === "/" || path === "/offers" || path === "/search" || path.startsWith("/category/") || path.startsWith("/store/");
  const { basket } = useShared(here ? app.group : null);
  // The host may order while you are still looking around.
  const shared = basket ?? (app.basket?.order ? app.basket : null);
  if (here && shared && (app.group || !cart))
    return (
      <Link className="tripbar" href={`/together/${shared.id}`}>
        <Basket light fill={fillFor(cartCount(app.cart))} goods={Object.keys(app.cart).flatMap((id) => productById(id)?.art ?? [])} />
        <span className="grow"><b>{t("باسكت {0}", shared.host)}</b><small>{shared.order ? t("اتطلب! شوف حصتك") : membersCount(shared.count, t.lang)}</small></span>
        {shared.pricing && <Money minor={shared.order ? (shared.people.find((p) => p.you)?.share.total ?? 0) : shared.pricing.totals.total} />}
      </Link>
    );
  if (!cart || !here) return null;
  return (
    <Link className="tripbar" href="/cart" aria-label={t("الباسكت، {0}", storesCount(cart.subOrders.length, t.lang))}>
      <Basket light fill={fillFor(cartCount(app.cart))} goods={Object.keys(app.cart).flatMap((id) => productById(id)?.art ?? [])} />
      <span className="grow"><b>{t("الباسكت")}</b><small>{storesCount(cart.subOrders.length, t.lang)}</small></span>
      <Money minor={cart.totals.total} />
    </Link>
  );
}
