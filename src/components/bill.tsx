import { type Pricing, servicePercent } from "@/lib/engine";
import { pounds, ridersCount } from "@/lib/words";
import { useT } from "./prefs";
import { Money } from "./ui";

export function Bill({ pricing, wallet = 0, saved = 0 }: { pricing: Pricing; wallet?: number; /** Delivery saved by ordering together. */ saved?: number }) {
  const t = useT();
  const totals = pricing.totals;
  return (
    <>
    <dl className="bill">
      <div><dt>{t("المنتجات")}</dt><dd><Money minor={totals.items} /></dd></div>
      <div><dt>{t("التوصيل ({0})", ridersCount(pricing.trips.length, t.lang))}</dt><dd><Money minor={totals.delivery} /></dd></div>
      <div><dt>{t("رسوم الخدمة ({0}% من المنتجات)", servicePercent)}</dt><dd><Money minor={totals.service} /></dd></div>
      {totals.discount > 0 && <div className="less"><dt>{t("الخصم")}</dt><dd>- <Money minor={totals.discount} /></dd></div>}
      {wallet > 0 && <div className="less"><dt>{t("من المحفظة")}</dt><dd>- <Money minor={wallet} /></dd></div>}
      <div className="sum"><dt>{t(wallet > 0 ? "المطلوب نقدًا" : "الإجمالي")}</dt><dd><Money minor={totals.total - wallet} /></dd></div>
    </dl>
    {saved > 0 && <p className="saved">{t("وفّرت {0} ج.م من التوصيل لأن كل شيء في سلة واحدة.", pounds(saved))}</p>}
    </>
  );
}
