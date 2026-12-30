"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/art";
import { Basket } from "@/components/basket";
import { Logo } from "@/components/logo";
import { Bill } from "@/components/bill";
import { useT } from "@/components/prefs";
import { StartTogether, Together } from "@/components/together";
import { Empty, Money, Stepper, ToList, TopBar } from "@/components/ui";
import { demo, productById, storeById } from "@/lib/catalog";
import { applyPromo, cartLines, priceCart, savedOnDelivery, useApp, useReady } from "@/lib/state";

export default function Cart() {
  const app = useApp();
  const t = useT();
  const ready = useReady();
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(false);
  const pricing = priceCart(app);
  const lines = cartLines(app.cart);
  const shared = app.group ?? (!pricing && app.basket?.order ? app.basket.id : null);
  if (ready && shared) return <Together id={shared} />;
  if (!pricing)
    return <><TopBar title={t("الباسكت")} /><main className="page">{ready && <Empty title={t("الباسكت فاضي")} text={t("ضيف من أي محل، ومن كذا محل كمان، وكله يجيلك مرة واحدة.")}><Basket fill={0} /></Empty>}{ready && <ToList />}{ready && <StartTogether />}</main></>;
  return (
    <>
      <TopBar title={t("الباسكت")} />
      <main className="page">
        <div className="stops">
        {pricing.subOrders.map((sub) => {
          const store = storeById(sub.storeId)!;
          return (
            <section key={sub.storeId} className="parcel">
              <i className="stop"><Logo id={store.id} /></i>
              <Link className="shop-head" href={`/store/${store.id}`}><h2>{t(store.name)}</h2><span className="more">{t("زوّد حاجة")}</span></Link>
              {lines.filter((l) => l.storeId === sub.storeId).map((l) => (
                <div key={l.productId} className="line">
                  <div className="grow"><h3>{t(l.name)}</h3><Money minor={l.priceMinor * l.qty} /></div>
                  <Stepper product={productById(l.productId)!} />
                </div>
              ))}
              <div className="share"><span>{t("نصيبه من التوصيل")}</span><Money minor={sub.delivery} /></div>
            </section>
          );
        })}
          <div className="parcel"><i className="stop end"><Icon name="home" size={20} weight={2.2} /></i><h2>{t("بيتك")}</h2><p className="soft">{t(app.profile.address)}</p></div>
        </div>
        {demo && (app.promo ? (
          <div className="promo on"><b>{t("كود «{0}» شغّال", app.promo)}</b><button className="link" onClick={() => applyPromo("")}>{t("شيله")}</button></div>
        ) : (
          <form className="promo" onSubmit={(e) => { e.preventDefault(); setWrong(!applyPromo(code)); }}>
            <label className="field"><span>{t("كود الخصم")}</span><input value={code} onChange={(e) => { setCode(e.target.value); setWrong(false); }} aria-invalid={wrong} aria-describedby={wrong ? "promo-error" : undefined} autoComplete="off" spellCheck={false} placeholder={t("أهلًا")} /></label>
            <button className="btn quiet">{t("طبّق")}</button>
            {wrong && <p className="error" id="promo-error" role="alert">{t("الكود ده مش صحيح.")}</p>}
          </form>
        ))}
        <Bill pricing={pricing} saved={savedOnDelivery(app.cart, pricing)} />
        <StartTogether />
      </main>
      <footer className="bar"><Link className="btn wide" href="/checkout"><span>{t("كمّل للعنوان والدفع")}</span><Money minor={pricing.totals.total} /></Link></footer>
    </>
  );
}
