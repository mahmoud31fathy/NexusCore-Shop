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
  full: "هذه السلة مكتملة: 10 أشخاص كحد أقصى.",
  too_late: "طُلبت هذه السلة بالفعل.",
  too_many: "محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.",
};
const problemOf = (error = "") => problems[error] ?? "تعذّر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.";
const results = { active: "السلة في الطريق", delivered: "وصلت السلة!", cancelled: "أُلغي الطلب" };

function NameForm({ action, onName }: { action: string; onName: (name: string) => Promise<string | undefined> }) {
  const t = useT();
  const { profile } = useApp();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name")).trim();
    if (!name) return setProblem("اكتب اسمك ليعرفك الآخرون.");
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
      <div><h2>{t("السلة المشتركة")}</h2><p className="soft">{t("أرسل رابطًا ليضيف كل شخص ما يريده من هاتفه. توصيلة واحدة تُقسَّم تكلفتها عليكم.")}</p></div>
      <NameForm action="إنشاء رابط" onName={async (name) => {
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
      <div><h2>{t("ادعُ الآخرين")}</h2><p className="soft">{t("يمكن لأي شخص لديه الرابط الانضمام والإضافة.")}</p></div>
      <div className="pair">
        <a className="btn" href={`https://wa.me/?text=${encodeURIComponent(`${t("أضف طلبك معي في سلة واحدة:")} ${link}`)}`} target="_blank" rel="noreferrer">{t("إرسال عبر واتساب")}</a>
        <button className="btn quiet" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopied(true), () => {})}>{t(copied ? "تم النسخ" : "نسخ الرابط")}</button>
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
      <div className="between"><h2>{person.name} {person.you && <small>{t("أنت")}</small>} {person.host && <small>{t("صاحب السلة")}</small>}</h2><Money minor={person.share.total} /></div>
      {lines.length > 0 ? (
        <ul>
          {lines.map((l) => {
            const product = person.you && open ? productById(l.productId) : undefined;
            return (
              <li key={l.productId} className="line">
                <div className="grow"><h3>{l.gone ? <s>{t(l.name)}</s> : t(l.name)}</h3>{l.gone ? <span className="soft">{t("نفد، ولم يُحتسب")}</span> : <Money minor={l.priceMinor * l.qty} />}</div>
                {product ? <Stepper product={product} /> : <bdi>× {l.qty}</bdi>}
              </li>
            );
          })}
        </ul>
      ) : <p className="soft">{t("لا توجد أصناف بعد.")}</p>}
      {person.share.total > 0 && <p className="soft">{t("يشمل {0} ج.م للتوصيل و{1} ج.م للخدمة", pounds(person.share.delivery), pounds(person.share.service))}</p>}
      {onOut && <button className="link" onClick={onOut}>{t("إزالة {0}", person.name)}</button>}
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

  const top = <TopBar title={basket?.host ? t("سلة {0}", basket.host) : t("السلة المشتركة")} />;
  if (!ready || !basket)
    return (
      <>{top}<main className="page">
        {ready && trouble === "not_found" && <Empty title={t("لم تعد هذه السلة موجودة")} text={t("ربما ألغاها صاحبها. اطلب منه رابطًا جديدًا.")}><Basket fill={0} /></Empty>}
        {ready && trouble && trouble !== "not_found" && <p className="error" role="alert">{t(problemOf(trouble))}</p>}
      </main></>
    );
  if (!basket.joined)
    return (
      <>{top}<main className="page">
        {basket.order ? <Empty title={t("طُلبت هذه السلة بالفعل.")} text={t("يمكنك إنشاء سلة جديدة ودعوة الآخرين.")} href="/cart" action={t("الذهاب إلى السلة")}><Basket fill={1} /></Empty> : (
          <section className="panel invite">
            <Basket fill={0.5} />
            <div><h2>{t("دعوة من {0} إلى سلة واحدة", basket.host)}</h2><p className="soft">{t("أضف ما تريده من أي متجر، ويصل كل شيء دفعة واحدة. وإن كانت في سلتك أصناف، فستنضم معك.")}</p></div>
            <NameForm action="انضمام" onName={(name) => joinShared(id, name)} />
          </section>
        )}
      </main></>
    );

  const you = basket.people.find((p) => p.you)!;
  async function out(person: Person) {
    const own = person === you;
    if (!confirm(own ? t(you.host ? "هل تريد إلغاء السلة المشتركة؟ ستختفي لدى الجميع." : "هل تريد الخروج من السلة؟ ستبقى أصنافك معك.") : t("هل تريد إزالة {0} من السلة؟ ستُزال الأصناف أيضًا.", person.name))) return;
    const error = await leaveShared(id, person.id);
    if (error) return setProblem(problemOf(error));
    if (own) router.push("/cart");
  }
  return (
    <>
      {top}
      <main className="page">
        {basket.order ? (
          <div className="eta" role="status"><h2>{t(results[basket.order])}</h2>{!you.host && basket.order !== "cancelled" && you.share.total > 0 && <p>{t("المستحق عليك لـ {0}:", basket.host)} <Money minor={you.share.total} /></p>}</div>
        ) : <Invite id={id} />}
        {trouble && <p className="error" role="alert">{t(problemOf(trouble))}</p>}
        {[you, ...basket.people.filter((p) => p !== you)].map((p) => <Part key={p.id} person={p} basket={basket} onOut={you.host && p !== you && !basket.order ? () => out(p) : undefined} />)}
        {basket.pricing && <Bill pricing={basket.pricing} saved={basket.order ? 0 : savedOnDelivery(allProducts(basket), basket.pricing, basket.area)} />}
        <p className="note">{t("يُقسَّم التوصيل بالتساوي على من طلبوا، ويدفع كل شخص ثمن أصنافه.")}</p>
        {!basket.order && <button className="link center" onClick={() => out(you)}>{t(you.host ? "إلغاء السلة المشتركة" : "الخروج من السلة")}</button>}
        {problem && <p className="error" role="alert">{t(problem)}</p>}
      </main>
      {!basket.order && (
        <footer className="bar">
          {you.host && basket.pricing ? (
            <div className="pair"><Link className="btn quiet" href="/">{t("أضف من المتاجر")}</Link><Link className="btn" href="/checkout">{t("اطلب للجميع")}</Link></div>
          ) : <><Link className="btn wide" href="/"><span>{t("أضف من المتاجر")}</span></Link>{!you.host && <p className="note">{t("عند انتهائكم، يرسل {0} الطلب.", basket.host)}</p>}</>}
        </footer>
      )}
    </>
  );
}
