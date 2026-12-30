"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { productById } from "@/lib/catalog";
import { cartLines, savedOnDelivery, useApp, useReady } from "@/lib/state";
import type { Person, SharedBasket } from "@/lib/together";
import { allProducts, forgetOrdered, joinShared, leaveShared, startShared, useShared } from "@/lib/together-state";
import { pounds } from "@/lib/words";
import { Basket } from "./basket";
import { Bill } from "./bill";
import { useT } from "./prefs";
import { Empty, Money, Stepper, TopBar } from "./ui";

const problems: Record<string, string> = {
  full: "الباسكت ده كامل: 10 أشخاص بالكتير.",
  too_late: "الباسكت ده اتطلب خلاص.",
  too_many: "محاولات كتير. استنى شوية وجرّب تاني.",
};
const problemOf = (error = "") => problems[error] ?? "ماقدرناش نوصل. اتأكد من النت وجرّب تاني.";
const results = { active: "الباسكت في السكة", delivered: "الباسكت وصل!", cancelled: "الطلب اتلغى" };

function NameForm({ action, onName }: { action: string; onName: (name: string) => Promise<string | undefined> }) {
  const t = useT();
  const { profile } = useApp();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name")).trim();
    if (!name) return setProblem("اكتب اسمك عشان الباقي يعرفوك.");
    setBusy(true);
    const error = await onName(name);
    setBusy(false);
    setProblem(error ? problemOf(error) : "");
  }
  return (
    <form className="promo" onSubmit={submit} noValidate>
      <label className="field"><span>{t("اسمك")}</span><input name="name" defaultValue={profile.name} maxLength={40} autoComplete="given-name" aria-invalid={!!problem} aria-describedby={problem ? "together-error" : undefined} /></label>
      <button className="btn" disabled={busy}>{t(action)}</button>
      {problem && <p className="error" id="together-error" role="alert">{t(problem)}</p>}
    </form>
  );
}

/** Turns your basket into a shared one. */
export function StartTogether() {
  const t = useT();
  const router = useRouter();
  return (
    <section className="panel invite">
      <div><h2>{t("باسكت العيلة")}</h2><p className="soft">{t("ابعت لينك، وكل واحد يضيف اللي عايزه من موبايله. توصيل واحد متقسّم عليكم.")}</p></div>
      <NameForm action="اعمل لينك" onName={async (name) => {
        const { basket, error } = await startShared(name);
        if (basket) router.push(`/together/${basket.id}`);
        return basket ? undefined : (error ?? "offline");
      }} />
    </section>
  );
}

function Invite({ id }: { id: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/together/${id}`;
  return (
    <section className="panel invite">
      <div><h2>{t("اعزم الباقي")}</h2><p className="soft">{t("أي حد معاه اللينك يقدر يدخل ويضيف.")}</p></div>
      <div className="pair">
        <a className="btn" href={`https://wa.me/?text=${encodeURIComponent(`${t("ضيف طلبك معايا في باسكت واحد:")} ${link}`)}`} target="_blank" rel="noreferrer">{t("ابعت واتساب")}</a>
        <button className="btn quiet" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopied(true), () => {})}>{t(copied ? "اتنسخ" : "انسخ اللينك")}</button>
      </div>
      <bdi className="soft url" dir="ltr">{link}</bdi>
    </section>
  );
}

function Part({ person, basket, onOut }: { person: Person; basket: SharedBasket; onOut?: () => void }) {
  const t = useT();
  const app = useApp();
  const open = !basket.order;
  // Your own changes show at once, before the server answers.
  const lines = person.you && open ? cartLines(app.cart) : person.lines;
  return (
    <section className="panel person">
      <div className="between"><h2>{person.name} {person.you && <small>{t("إنت")}</small>} {person.host && <small>{t("صاحب الباسكت")}</small>}</h2><Money minor={person.share.total} /></div>
      {lines.length > 0 ? (
        <ul>
          {lines.map((l) => {
            const product = person.you && open ? productById(l.productId) : undefined;
            return (
              <li key={l.productId} className="line">
                <div className="grow"><h3>{l.gone ? <s>{t(l.name)}</s> : t(l.name)}</h3>{l.gone ? <span className="soft">{t("خلصت، ومش محسوبة")}</span> : <Money minor={l.priceMinor * l.qty} />}</div>
                {product ? <Stepper product={product} /> : <bdi>× {l.qty}</bdi>}
              </li>
            );
          })}
        </ul>
      ) : <p className="soft">{t("لسه مفيش أصناف.")}</p>}
      {person.share.total > 0 && <p className="soft">{t("منه {0} ج.م توصيل و{1} ج.م خدمة", pounds(person.share.delivery), pounds(person.share.service))}</p>}
      {onOut && <button className="link" onClick={onOut}>{t("شيل {0}", person.name)}</button>}
    </section>
  );
}

/** Everyone's items and what each one pays. The host orders for all. */
export function Together({ id }: { id: string }) {
  const t = useT();
  const router = useRouter();
  const ready = useReady();
  const { basket, trouble } = useShared(id);
  const [problem, setProblem] = useState("");
  useEffect(() => () => void forgetOrdered(), []);

  const top = <TopBar title={basket?.host ? t("باسكت {0}", basket.host) : t("باسكت العيلة")} />;
  if (!ready || !basket)
    return (
      <>{top}<main className="page">
        {ready && trouble === "not_found" && <Empty title={t("الباسكت ده مابقاش موجود")} text={t("ممكن صاحبه لغاه. اطلب منه لينك جديد.")}><Basket fill={0} /></Empty>}
        {ready && trouble && trouble !== "not_found" && <p className="error" role="alert">{t(problemOf(trouble))}</p>}
      </main></>
    );
  if (!basket.joined)
    return (
      <>{top}<main className="page">
        {basket.order ? <Empty title={t("الباسكت ده اتطلب خلاص.")} text={t("تقدر تعمل باسكت جديد وتعزم الباقي.")} href="/cart" action={t("روح للباسكت")}><Basket fill={1} /></Empty> : (
          <section className="panel invite">
            <Basket fill={0.5} />
            <div><h2>{t("عزومة من {0} على باسكت واحد", basket.host)}</h2><p className="soft">{t("ضيف اللي عايزه من أي محل، وكله يوصل مرة واحدة. لو في أصناف في الباسكت بتاعك هتدخل معاك.")}</p></div>
            <NameForm action="ادخل" onName={(name) => joinShared(id, name)} />
          </section>
        )}
      </main></>
    );

  const you = basket.people.find((p) => p.you)!;
  async function out(person: Person) {
    const own = person === you;
    if (!confirm(own ? t(you.host ? "تلغي الباسكت المشترك؟ هيختفي عند الكل." : "تخرج من الباسكت؟ أصنافك هتفضل معاك.") : t("تشيل {0} من الباسكت؟ الأصناف هتتشال كمان.", person.name))) return;
    const error = await leaveShared(id, person.id);
    if (error) return setProblem(problemOf(error));
    if (own) router.push("/cart");
  }
  return (
    <>
      {top}
      <main className="page">
        {basket.order ? (
          <div className="eta" role="status"><h2>{t(results[basket.order])}</h2>{!you.host && basket.order !== "cancelled" && you.share.total > 0 && <p>{t("عليك لـ {0}:", basket.host)} <Money minor={you.share.total} /></p>}</div>
        ) : <Invite id={id} />}
        {trouble && <p className="error" role="alert">{t(problemOf(trouble))}</p>}
        {[you, ...basket.people.filter((p) => p !== you)].map((p) => <Part key={p.id} person={p} basket={basket} onOut={you.host && p !== you && !basket.order ? () => out(p) : undefined} />)}
        {basket.pricing && <Bill pricing={basket.pricing} saved={basket.order ? 0 : savedOnDelivery(allProducts(basket), basket.pricing)} />}
        <p className="note">{t("التوصيل متقسّم بالتساوي على اللي طلبوا، وكل واحد يدفع حق أصنافه.")}</p>
        {!basket.order && <button className="link center" onClick={() => out(you)}>{t(you.host ? "الغي الباسكت المشترك" : "اخرج من الباسكت")}</button>}
        {problem && <p className="error" role="alert">{t(problem)}</p>}
      </main>
      {!basket.order && (
        <footer className="bar">
          {you.host && basket.pricing ? (
            <div className="pair"><Link className="btn quiet" href="/">{t("ضيف من المحلات")}</Link><Link className="btn" href="/checkout">{t("اطلب للكل")}</Link></div>
          ) : <><Link className="btn wide" href="/"><span>{t("ضيف من المحلات")}</span></Link>{!you.host && <p className="note">{t("لما تخلصوا، الطلب هيتبعت من عند {0}.", basket.host)}</p>}</>}
        </footer>
      )}
    </>
  );
}
