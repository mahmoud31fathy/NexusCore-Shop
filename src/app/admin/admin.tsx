"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type InputHTMLAttributes, type ReactNode, useState } from "react";
import { Art, artNames, Icon } from "@/components/art";
import { Logo } from "@/components/logo";
import { offline } from "@/components/office";
import { useT } from "@/components/prefs";
import { Money } from "@/components/ui";
import { categories, type Product, type Store } from "@/lib/catalog";
import { checkProduct, checkStore, lengths } from "@/lib/shop-form";

export function Admin({ stores, products, shop }: { stores: Store[]; products: Product[]; shop: string }) {
  const t = useT();
  const store = stores.find((s) => s.id === shop);
  const own = products.filter((p) => p.storeId === shop);
  const open = !!store || shop === "new";
  const figures = [
    ["محلات ظاهرة للعملاء", stores.filter((s) => s.available).length],
    ["محلات مخفية", stores.filter((s) => !s.available).length],
    ["أصناف متاحة", products.filter((p) => p.available).length],
    ["أصناف مش متاحة", products.filter((p) => !p.available).length],
  ] as const;
  const state = (s: Store) => {
    const count = products.filter((p) => p.storeId === s.id && p.available).length;
    return !s.available ? <span className="pill off">{t("مخفي")}</span> : count ? <span className="soft">{t("{0} صنف", count)}</span> : <span className="pill off">{t("مفيش أصناف متاحة")}</span>;
  };
  return (
    <div className={open ? "admin open" : "admin"}>
      <nav className="sheet shop-list" aria-label={t("المحلات")}>
        <Link className="btn" href="/admin?shop=new"><Icon name="plus" size={18} weight={2.6} />{t("محل جديد")}</Link>
        {categories.map((c) => {
          const shops = stores.filter((s) => s.categoryId === c.id);
          return shops.length > 0 && (
            <section key={c.id}>
              <h2>{t(c.name)}</h2>
              {shops.map((s) => <Link key={s.id} href={`/admin?shop=${s.id}`} aria-current={s.id === shop ? "page" : undefined}><Logo id={s.id} /><b className="grow">{t(s.name)}</b>{state(s)}</Link>)}
            </section>
          );
        })}
      </nav>
      {open ? (
        // The key gives each shop fresh fields.
        <div className="editor" key={shop}>
          <Link className="link to-list" href="/admin">{t("كل المحلات")}</Link>
          <StoreForm store={store} />
          {store && (
            <section className="sheet">
              <div className="between"><h2>{t("الأصناف")}</h2><span className="soft">{t("{0} صنف", own.length)}</span></div>
              <ProductRow key="new" storeId={store.id} products={products}><span className="thumb"><Icon name="plus" weight={2.4} /></span><b className="grow">{t("ضيف صنف جديد")}</b></ProductRow>
              {own.map((p) => (
                <ProductRow key={p.id} storeId={store.id} product={p} featured={store.featured.includes(p.id)} products={products}>
                  <span className="thumb"><Art name={p.art} /></span>
                  <span className="grow"><b>{t(p.name)}</b>{(!p.available || store.featured.includes(p.id)) && <span className="tags">{!p.available && <span className="pill off">{t("مش متاح")}</span>}{store.featured.includes(p.id) && <span className="pill">{t("في أول المحل")}</span>}</span>}</span>
                  <Money minor={p.priceMinor} />
                </ProductRow>
              ))}
            </section>
          )}
        </div>
      ) : (
        <div className="overview">
          <dl className="figures">{figures.map(([label, count]) => <div key={label} className="sheet"><dt>{t(label)}</dt><dd>{count}</dd></div>)}</dl>
          <p className="sheet pick">{t("اختار محل من القايمة عشان تعدّل بياناته وأصنافه وأسعاره.")}</p>
        </div>
      )}
    </div>
  );
}

type Check = (typed: Record<string, unknown>) => { errors: Record<string, string> };

/** Checks the fields, sends them, and shows what went wrong beside each one. */
function SaveForm({ url, check, extra, label, onSaved, children }: { url: string; check: Check; extra: Record<string, unknown>; label: string; onSaved?: (id: string, form: HTMLFormElement) => void; children: (errors: Record<string, string>) => ReactNode }) {
  const t = useT();
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [saved, setSaved] = useState(false);
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const typed = { ...Object.fromEntries(new FormData(form)), ...extra };
    const { errors } = check(typed);
    setErrors(errors);
    setProblem("");
    const [first] = Object.keys(errors);
    if (first) return (form.elements.namedItem(first) as HTMLElement | null)?.focus();
    setBusy(true);
    const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(typed) }).catch(() => null);
    const id = response?.ok ? ((await response.json().catch(() => ({}))) as { id?: string }).id : undefined;
    setBusy(false);
    setSaved(!!id);
    if (id) onSaved?.(id, form);
    else setProblem(response && response.status < 500 ? "التعديل ماتحفظش. حدّث الصفحة وجرّب تاني." : offline);
    // Shows the saved values, or the sign-in when this device was signed out.
    if (id || response?.status === 404) router.refresh();
  }
  return (
    <form className="panel" onSubmit={submit} onChange={() => setSaved(false)} noValidate>
      {children(errors)}
      {problem && <p className="error" role="alert">{t(problem)}</p>}
      <div className="save"><button className="btn" disabled={busy}>{t(label)}</button><p role="status">{saved && t("اتحفظ.")}</p></div>
    </form>
  );
}

function Field({ name, label, errors, ...input }: { name: string; label: string; errors: Record<string, string> } & InputHTMLAttributes<HTMLInputElement>) {
  const t = useT();
  return (
    <label className="field">
      <span>{t(label)}</span>
      <input name={name} autoComplete="off" aria-invalid={!!errors[name]} {...input} />
      {errors[name] && <span className="error">{t(errors[name])}</span>}
    </label>
  );
}
const Check = ({ name, label, on }: { name: string; label: string; on: boolean }) => <label className="check"><input type="checkbox" name={name} defaultChecked={on} /><span>{useT()(label)}</span></label>;

function StoreForm({ store }: { store?: Store }) {
  const t = useT();
  const router = useRouter();
  return (
    <section className="sheet">
      <div className="intro">{store && <Logo id={store.id} />}<h2>{store ? t(store.name) : t("محل جديد")}</h2></div>
      <SaveForm url="/api/admin/stores" check={checkStore} extra={{ id: store?.id }} label={store ? "احفظ المحل" : "ضيف المحل"} onSaved={(id) => !store && router.replace(`/admin?shop=${id}`)}>
        {(errors) => (
          <>
            <div className="fields">
              <Field name="name" label="اسم المحل" errors={errors} defaultValue={store?.name} maxLength={lengths.name} />
              <Field name="kind" label="بيبيع إيه" errors={errors} defaultValue={store?.kind} maxLength={lengths.kind} />
              <label className="field"><span>{t("القسم")}</span><select name="categoryId" defaultValue={store?.categoryId}>{categories.map((c) => <option key={c.id} value={c.id}>{t(c.name)}</option>)}</select></label>
              <div className="pair">
                <Field name="min" label="أسرع وقت (دقيقة)" errors={errors} defaultValue={store?.minutes[0]} inputMode="numeric" maxLength={3} />
                <Field name="max" label="أبطأ وقت (دقيقة)" errors={errors} defaultValue={store?.minutes[1]} inputMode="numeric" maxLength={3} />
              </div>
            </div>
            <div className="checks"><Check name="hot" label="أكل سخن، والمندوب يستلمه في الآخر" on={!!store?.hot} /><Check name="available" label="ظاهر للعملاء" on={store?.available ?? true} /></div>
          </>
        )}
      </SaveForm>
      {!store && <p className="soft">{t("المحل بيظهر للعملاء بعد ما تضيف له أول صنف.")}</p>}
    </section>
  );
}

/** A closed line that opens into the product's fields. */
function ProductRow({ storeId, product, featured = false, products, children }: { storeId: string; product?: Product; featured?: boolean; products: Product[]; children: ReactNode }) {
  const t = useT();
  return (
    <details className="item">
      <summary>{children}{product && <Icon name="sliders" size={18} />}</summary>
      <SaveForm url="/api/admin/products" check={checkProduct} extra={{ id: product?.id, storeId }} label={product ? "احفظ الصنف" : "ضيف الصنف"} onSaved={(_, form) => { if (!product) { form.reset(); form.closest("details")!.open = false; } }}>
        {(errors) => (
          <>
            <div className="fields">
              <Field name="name" label="اسم الصنف" errors={errors} defaultValue={product?.name} maxLength={lengths.name} />
              <Field name="price" label="السعر بالجنيه" errors={errors} defaultValue={product && product.priceMinor / 100} inputMode="decimal" maxLength={8} />
            </div>
            <Field name="about" label="وصف قصير (اختياري)" errors={errors} defaultValue={product?.about} maxLength={lengths.about} />
            <fieldset className="arts">
              <legend>{t("الرسمة")}</legend>
              {/* A drawing has no name of its own, so it is called after a product that uses it. */}
              {artNames.map((name, i) => <label key={name}><input type="radio" name="art" value={name} defaultChecked={product ? product.art === name : i === 0} aria-label={t(products.find((p) => p.art === name)?.name ?? name)} /><Art name={name} /></label>)}
            </fieldset>
            <div className="checks"><Check name="available" label="متاح للبيع" on={product?.available ?? true} /><Check name="featured" label="يظهر في أول المحل" on={featured} /></div>
          </>
        )}
      </SaveForm>
    </details>
  );
}
