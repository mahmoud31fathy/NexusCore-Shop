"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bill } from "@/components/bill";
import { Basket } from "@/components/basket";
import { focusFirstError, ProfileFields, readProfile } from "@/components/profile-fields";
import { useT } from "@/components/prefs";
import { Empty, Money, TopBar } from "@/components/ui";
import { demo } from "@/lib/catalog";
import type { IfMissing } from "@/lib/orders";
import type { Errors } from "@/lib/profile";
import { newId, placeOrder, priceCart, savedOnDelivery, useApp, useReady } from "@/lib/state";
import { allProducts, useShared } from "@/lib/together-state";

const missing: [IfMissing, string][] = [
  ["remove", "شيلها، وماتحسبهاش عليا"],
  ["replace", "هات أقرب بديل بنفس السعر"],
  ["call", "كلموني (المحل هيشوف رقمي)"],
];

export default function Checkout() {
  const app = useApp();
  const t = useT();
  const ready = useReady();
  const router = useRouter();
  const [errors, setErrors] = useState<Errors>({});
  const [useWallet, setUseWallet] = useState(false);
  const [requestId] = useState(newId);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState("");
  const { basket } = useShared(app.group);
  const pricing = app.group ? basket?.pricing : priceCart(app);
  if (!ready || sent || (app.group && !basket)) return <><TopBar title={t("العنوان والدفع")} back="/cart" /><main className="page" /></>;
  if (!pricing) return <><TopBar title={t("العنوان والدفع")} back="/cart" /><main className="page"><Empty title={t("الباسكت فاضي")} text={t("اختار حاجة من المحلات الأول.")}><Basket fill={0} /></Empty></main></>;
  if (basket && !basket.people.some((p) => p.you && p.host)) return <><TopBar title={t("العنوان والدفع")} back="/cart" /><main className="page"><Empty title={t("باسكت {0}", basket.host)} text={t("لما تخلصوا، الطلب هيتبعت من عند {0}.", basket.host)} href="/cart" action={t("روح للباسكت")}><Basket fill={0.5} /></Empty></main></>;
  const wallet = useWallet ? Math.min(app.walletMinor, pricing.totals.total) : 0;

  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const { profile, errors } = readProfile(form);
    setErrors(errors);
    if (Object.keys(errors).length) return focusFirstError(e.currentTarget, errors);
    setSending(true);
    setProblem("");
    const result = await placeOrder(requestId, profile, useWallet, form.get("ifMissing") as IfMissing, () => setSent(true));
    setSending(false);
    if (result.id) return router.replace(`/order/${result.id}`);
    setProblem(result.tooMany ? "محاولات كتير. استنى شوية وجرّب تاني." : result.changed ? "في أسعار أو أصناف اتغيرت. راجع الإجمالي وابعت تاني." : "الطلب ماتبعتش. اتأكد من النت وجرّب تاني.");
    // Brings the current shops and prices.
    if (result.changed) router.refresh();
  }
  return (
    <form className="fill" onSubmit={submit} onChange={(e) => { const name = (e.target as unknown as HTMLInputElement).name as keyof Errors; if (errors[name]) setErrors({ ...errors, [name]: undefined }); }} noValidate>
      <TopBar title={t("العنوان والدفع")} back="/cart" />
      <main className="page">
        <section className="panel"><h2>{t("يوصل لمين وفين؟")}</h2><ProfileFields profile={app.profile} errors={errors} /></section>
        <fieldset className="panel">
          <legend><h2>{t("لو في حاجة خلصانة؟")}</h2></legend>
          {missing.map(([value, label], i) => <label key={value} className="check"><input type="radio" name="ifMissing" value={value} defaultChecked={!i} /><span>{t(label)}</span></label>)}
        </fieldset>
        <section className="panel">
          <h2>{t("الدفع كاش عند الاستلام")}</h2>
          {demo && app.walletMinor > 0 && (
            <label className="check"><input type="checkbox" checked={useWallet} onChange={(e) => setUseWallet(e.target.checked)} /><span>{t("استخدم رصيد المحفظة")} (<Money minor={app.walletMinor} />)</span></label>
          )}
        </section>
        <Bill pricing={pricing} wallet={wallet} saved={savedOnDelivery(basket ? allProducts(basket) : app.cart, pricing)} />
        {problem && <p className="error" role="alert">{t(problem)}</p>}
      </main>
      <footer className="bar"><button className="btn wide" disabled={sending}><span>{t("هات الباسكت")}</span><Money minor={pricing.totals.total - wallet} /></button></footer>
    </form>
  );
}
