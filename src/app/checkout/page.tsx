"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bill } from "@/components/bill";
import { Basket } from "@/components/basket";
import { focusFirstError, ProfileFields, readProfile } from "@/components/profile-fields";
import { useT } from "@/components/prefs";
import { Empty, Money, TopBar } from "@/components/ui";
import { demo } from "@/lib/catalog";
import type { IfMissing } from "@/lib/orders";
import type { Errors } from "@/lib/profile";
import { newId, placeOrder, priceCart, savedOnDelivery, setArea, useApp, useReady } from "@/lib/state";
import { allProducts, sync, useShared } from "@/lib/together-state";

const missing: [IfMissing, string][] = [
  ["remove", "احذفوه ولا تحتسبوا ثمنه"],
  ["replace", "أحضروا أقرب بديل بالسعر نفسه"],
  ["call", "اتصلوا بي (سيرى المتجر رقمي)"],
];

const problems: Record<string, string> = {
  too_many: "محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.",
  sign_in: "لديك طلبان لم يصلا بعد. سجّل الدخول لترسل طلبًا آخر، أو انتظر وصول أحدهما.",
  closed: "أحد المتاجر مغلق الآن. احذف أصنافه من السلة، أو اطلب عندما يفتح.",
  out_of_stock: "الكمية المتاحة من أحد الأصناف لا تكفي. راجع السلة ثم أرسل مرة أخرى.",
  prices_changed: "تغيّرت بعض الأسعار أو الأصناف. راجع الإجمالي ثم أرسل مرة أخرى.",
};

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
  // The basket may have been started for another area.
  const [home, shared] = [app.profile.area, basket?.area];
  useEffect(() => {
    if (home && shared && home !== shared) sync();
  }, [home, shared]);
  const pricing = app.group ? basket?.pricing : priceCart(app);
  if (!ready || sent || (app.group && !basket)) return <><TopBar title={t("العنوان والدفع")} back="/cart" /><main className="page" /></>;
  if (!pricing) return <><TopBar title={t("العنوان والدفع")} back="/cart" /><main className="page"><Empty title={t("السلة فارغة")} text={t("اختر شيئًا من المتاجر أولًا.")}><Basket fill={0} /></Empty></main></>;
  if (basket && !basket.people.some((p) => p.you && p.host)) return <><TopBar title={t("العنوان والدفع")} back="/cart" /><main className="page"><Empty title={t("سلة {0}", basket.host)} text={t("عند انتهائكم، يرسل {0} الطلب.", basket.host)} href="/cart" action={t("الذهاب إلى السلة")}><Basket fill={0.5} /></Empty></main></>;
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
    setProblem(problems[result.error === "too_late" || result.error === "not_found" ? "prices_changed" : (result.error ?? "")] ?? "لم يُرسل الطلب. تحقق من الإنترنت وحاول مرة أخرى.");
    // Brings the current shops and prices.
    if (result.error) router.refresh();
  }
  return (
    <form className="fill" onSubmit={submit} onChange={(e) => { const { name, value } = e.target as unknown as { name: keyof Errors; value: string }; if (name === "area") setArea(value); if (errors[name]) setErrors({ ...errors, [name]: undefined }); }} noValidate>
      <TopBar title={t("العنوان والدفع")} back="/cart" />
      <main className="page">
        <section className="panel"><h2>{t("لمن وإلى أين نوصّل الطلب؟")}</h2><ProfileFields profile={app.profile} errors={errors} /></section>
        <fieldset className="panel">
          <legend><h2>{t("ماذا نفعل إذا نفد أحد الأصناف؟")}</h2></legend>
          {missing.map(([value, label], i) => <label key={value} className="check"><input type="radio" name="ifMissing" value={value} defaultChecked={!i} /><span>{t(label)}</span></label>)}
        </fieldset>
        <section className="panel">
          <h2>{t("الدفع نقدًا عند الاستلام")}</h2>
          {demo && app.walletMinor > 0 && (
            <label className="check"><input type="checkbox" checked={useWallet} onChange={(e) => setUseWallet(e.target.checked)} /><span>{t("استخدم رصيد المحفظة")} (<Money minor={app.walletMinor} />)</span></label>
          )}
        </section>
        <Bill pricing={pricing} wallet={wallet} saved={savedOnDelivery(basket ? allProducts(basket) : app.cart, pricing, basket?.area ?? app.profile.area)} />
        {problem && <p className="error" role="alert">{t(problem)}</p>}
      </main>
      <footer className="bar"><button className="btn wide" disabled={sending}><span>{t("أرسل الطلب")}</span><Money minor={pricing.totals.total - wallet} /></button></footer>
    </form>
  );
}
