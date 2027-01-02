"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type InputHTMLAttributes, type ReactNode, useState } from "react";
import { Art, artNames, Icon } from "@/components/art";
import { Logo } from "@/components/logo";
import { offline } from "@/components/auth";
import { useT } from "@/components/prefs";
import { Money } from "@/components/ui";
import { type Area, categories, type Product, type Store } from "@/lib/catalog";
import type { StoreKey } from "@/lib/merchant";
import { find } from "@/lib/search";
import { checkProduct, checkStore, lengths } from "@/lib/shop-form";
import { clock } from "@/lib/words";

export function Admin({ stores, products, areas, keys, shop }: { stores: Store[]; products: Product[]; areas: Area[]; keys: StoreKey[]; shop: string }) {
  const t = useT();
  const store = stores.find((s) => s.id === shop);
  const [wanted, setWanted] = useState("");
  const q = wanted.trim();
  const found = find(q, { stores, products }, (s) => categories.find((c) => c.id === s.categoryId)?.name ?? "");
  const hits = q ? products.filter((p) => found.products.includes(p) || p.sku?.toLowerCase() === q.toLowerCase()) : [];
  const listed = q ? stores.filter((s) => found.stores.includes(s) || hits.some((p) => p.storeId === s.id)) : stores;
  const all = products.filter((p) => p.storeId === shop);
  const matching = hits.filter((p) => p.storeId === shop);
  const own = matching.length ? matching : all;
  const open = !!store || shop === "new";
  const figures = [
    ["متاجر ظاهرة للعملاء", stores.filter((s) => s.available).length],
    ["متاجر مخفية", stores.filter((s) => !s.available).length],
    ["أصناف متاحة", products.filter((p) => p.available).length],
    ["أصناف غير متاحة", products.filter((p) => !p.available).length],
  ] as const;
  const state = (s: Store) => {
    const count = products.filter((p) => p.storeId === s.id && p.available).length;
    return !s.available ? <span className="pill off">{t("مخفي")}</span> : count ? <span className="soft">{t("{0} صنف", count)}</span> : <span className="pill off">{t("لا توجد أصناف متاحة")}</span>;
  };
  return (
    <div className={open ? "admin open" : "admin"}>
      <nav className="sheet shop-list" aria-label={t("المتاجر")}>
        <Link className="btn" href="/admin?shop=new"><Icon name="plus" size={18} weight={2.6} />{t("متجر جديد")}</Link>
        <label className="field"><span>{t("ابحث عن متجر أو صنف")}</span><input type="search" value={wanted} onChange={(e) => setWanted(e.target.value)} autoComplete="off" maxLength={60} /></label>
        {!listed.length && <p className="soft">{t("لا توجد نتائج مطابقة.")}</p>}
        {categories.map((c) => {
          const shops = listed.filter((s) => s.categoryId === c.id);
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
          <Link className="link to-list" href="/admin">{t("كل المتاجر")}</Link>
          <StoreForm store={store} areas={areas} />
          {store && (
            <section className="sheet">
              <div className="between"><h2>{t("الأصناف")}</h2>{own.length < all.length ? <button className="link" onClick={() => setWanted("")}>{t("عرض كل الأصناف")}</button> : <span className="soft">{t("{0} صنف", all.length)}</span>}</div>
              <ProductRow key="new" storeId={store.id} products={products}><span className="thumb"><Icon name="plus" weight={2.4} /></span><b className="grow">{t("إضافة صنف جديد")}</b></ProductRow>
              {own.map((p) => (
                <ProductRow key={p.id} storeId={store.id} product={p} featured={store.featured.includes(p.id)} products={products}>
                  <span className="thumb"><Art name={p.art} /></span>
                  <span className="grow"><b>{t(p.name)}</b>{(!p.available || p.stock === 0 || store.featured.includes(p.id)) && <span className="tags">{!p.available && <span className="pill off">{t("غير متاح")}</span>}{p.stock === 0 && <span className="pill off">{t("نفد")}</span>}{store.featured.includes(p.id) && <span className="pill">{t("في مقدمة المتجر")}</span>}</span>}</span>
                  <Money minor={p.priceMinor} />
                </ProductRow>
              ))}
            </section>
          )}
          {store && <Connection storeId={store.id} keys={keys.filter((k) => k.storeId === store.id)} />}
        </div>
      ) : (
        <div className="overview">
          <dl className="figures">{figures.map(([label, count]) => <div key={label} className="sheet"><dt>{t(label)}</dt><dd>{count}</dd></div>)}</dl>
          <p className="sheet pick">{t("اختر متجرًا من القائمة لتعديل بياناته وأصنافه وأسعاره.")}</p>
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
    else if (response?.status === 409) setErrors({ sku: "هذا الكود مستخدم لصنف آخر في المتجر." });
    else setProblem(response && response.status < 500 ? "لم يُحفظ التعديل. حدّث الصفحة وحاول مرة أخرى." : offline);
    // Shows the saved values, or the sign-in when this device was signed out.
    if (id || response?.status === 404) router.refresh();
  }
  return (
    <form className="panel" onSubmit={submit} onChange={() => setSaved(false)} noValidate>
      {children(errors)}
      {problem && <p className="error" role="alert">{t(problem)}</p>}
      <div className="save"><button className="btn" disabled={busy}>{t(label)}</button><p role="status">{saved && t("تم الحفظ.")}</p></div>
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

function StoreForm({ store, areas }: { store?: Store; areas: Area[] }) {
  const t = useT();
  const router = useRouter();
  return (
    <section className="sheet">
      <div className="intro">{store && <Logo id={store.id} />}<h2>{store ? t(store.name) : t("متجر جديد")}</h2></div>
      <SaveForm url="/api/admin/stores" check={checkStore} extra={{ id: store?.id }} label={store ? "حفظ المتجر" : "إضافة المتجر"} onSaved={(id) => !store && router.replace(`/admin?shop=${id}`)}>
        {(errors) => (
          <>
            <div className="fields">
              <Field name="name" label="اسم المتجر" errors={errors} defaultValue={store?.name} maxLength={lengths.name} />
              <Field name="kind" label="ماذا يبيع" errors={errors} defaultValue={store?.kind} maxLength={lengths.kind} />
              <label className="field"><span>{t("القسم")}</span><select name="categoryId" defaultValue={store?.categoryId}>{categories.map((c) => <option key={c.id} value={c.id}>{t(c.name)}</option>)}</select></label>
              <div className="pair">
                <Field name="min" label="أسرع وقت (دقيقة)" errors={errors} defaultValue={store?.minutes[0]} inputMode="numeric" maxLength={3} />
                <Field name="max" label="أبطأ وقت (دقيقة)" errors={errors} defaultValue={store?.minutes[1]} inputMode="numeric" maxLength={3} />
              </div>
              <label className="field"><span>{t("المنطقة")}</span><select name="areaId" defaultValue={store?.areaId}>{areas.map((a) => <option key={a.id} value={a.id}>{t(a.name)}</option>)}</select></label>
              <div className="pair">
                <Field name="opens" type="time" label="يفتح (اختياري)" errors={errors} defaultValue={store?.hours ? clock(store.hours[0]) : ""} />
                <Field name="closes" type="time" label="يغلق (اختياري)" errors={errors} defaultValue={store?.hours ? clock(store.hours[1]) : ""} />
              </div>
            </div>
            <div className="checks"><Check name="hot" label="طعام ساخن، يستلمه المندوب أخيرًا" on={!!store?.hot} /><Check name="available" label="ظاهر للعملاء" on={store?.available ?? true} /></div>
          </>
        )}
      </SaveForm>
      {!store && <p className="soft">{t("يظهر المتجر للعملاء بعد إضافة أول صنف له.")}</p>}
    </section>
  );
}

/** A closed line that opens into the product's fields. */
function ProductRow({ storeId, product, featured = false, products, children }: { storeId: string; product?: Product; featured?: boolean; products: Product[]; children: ReactNode }) {
  const t = useT();
  const [art, setArt] = useState(product?.art ?? artNames[0]);
  return (
    <details className="item">
      <summary>{children}{product && <Icon name="sliders" size={18} />}</summary>
      <SaveForm url="/api/admin/products" check={checkProduct} extra={{ id: product?.id, storeId, stockWas: product?.stock }} label={product ? "حفظ الصنف" : "إضافة الصنف"} onSaved={(_, form) => { if (!product) { form.reset(); setArt(artNames[0]); form.closest("details")!.open = false; } }}>
        {(errors) => (
          <>
            <div className="fields">
              <Field name="name" label="اسم الصنف" errors={errors} defaultValue={product?.name} maxLength={lengths.name} />
              <Field name="price" label="السعر بالجنيه" errors={errors} defaultValue={product && product.priceMinor / 100} inputMode="decimal" maxLength={8} />
              <Field name="was" label="السعر قبل الخصم (اختياري)" errors={errors} defaultValue={product?.wasMinor ? product.wasMinor / 100 : undefined} inputMode="decimal" maxLength={8} />
              {/* The key shows a number that orders changed in the meantime. */}
              <Field key={product?.stock} name="stock" label="الكمية المتاحة (اختياري)" errors={errors} defaultValue={product?.stock ?? undefined} inputMode="numeric" maxLength={6} />
              <Field name="sku" label="كود الصنف لدى المتجر (اختياري)" errors={errors} defaultValue={product?.sku ?? undefined} maxLength={64} dir="ltr" />
            </div>
            <Field name="about" label="وصف قصير (اختياري)" errors={errors} defaultValue={product?.about} maxLength={lengths.about} />
            <details className="drawing">
              <summary><span className="thumb"><Art name={art} /></span><span>{t("الرسم")}</span><span className="link">{t("تغيير")}</span></summary>
              <fieldset className="arts" aria-label={t("الرسم")}>
                {/* A drawing has no name of its own, so it is called after a product that uses it. */}
                {artNames.map((name, i) => <label key={name}><input type="radio" name="art" value={name} defaultChecked={product ? product.art === name : i === 0} onChange={() => setArt(name)} aria-label={t(products.find((p) => p.art === name)?.name ?? name)} /><Art name={name} /></label>)}
              </fieldset>
            </details>
            <div className="checks"><Check name="available" label="متاح للبيع" on={product?.available ?? true} /><Check name="featured" label="يظهر في مقدمة المتجر" on={featured} /></div>
          </>
        )}
      </SaveForm>
    </details>
  );
}

/** Keys that let the shop's own system send products, prices and stock, and read its orders. */
function Connection({ storeId, keys }: { storeId: string; keys: StoreKey[] }) {
  const t = useT();
  const router = useRouter();
  const [fresh, setFresh] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  async function send(method: string, body: object) {
    setBusy(true);
    setProblem("");
    const response = await fetch("/api/admin/keys", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const { key } = ((await response?.json().catch(() => null)) ?? {}) as { key?: string };
    setBusy(false);
    setFresh(key ?? "");
    if (!response?.ok) return setProblem(offline);
    router.refresh();
  }
  return (
    <section className="sheet">
      <div><h2>{t("الربط مع نظام المتجر")}</h2><p className="soft">{t("مفتاح يتيح لنظام المتجر إرسال الأصناف والأسعار والكميات، واستقبال طلباته تلقائيًا.")}</p></div>
      {fresh && <div className="panel" role="status"><code className="key" dir="ltr" translate="no">{fresh}</code><p>{t("انسخ المفتاح الآن وأرسله إلى مسؤول النظام. لن يظهر مرة أخرى.")}</p></div>}
      {problem && <p className="error" role="alert">{t(problem)}</p>}
      <ul>{keys.map((k) => <li key={k.id} className="member"><div className="grow"><b>{k.name}</b><p className="soft">{k.usedAt ? <>{t("آخر استخدام:")} <bdi>{new Date(k.usedAt).toLocaleString("en-GB", { timeZone: "Africa/Cairo", dateStyle: "short", timeStyle: "short" })}</bdi></> : t("لم يُستخدم بعد")}</p></div><button className="link" disabled={busy} onClick={() => confirm(t("سيتوقف نظام المتجر عن العمل بهذا المفتاح فورًا. هل تريد إزالته؟")) && send("DELETE", { id: k.id })}>{t("إزالة")}</button></li>)}</ul>
      <form className="promo" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; send("POST", { storeId, name: new FormData(form).get("name") }).then(() => form.reset()); }}>
        <label className="field"><span>{t("اسم النظام")}</span><input name="name" required minLength={2} maxLength={lengths.name} autoComplete="off" placeholder="Foodics, Odoo" /></label>
        <button className="btn quiet" disabled={busy}>{t("إنشاء مفتاح")}</button>
      </form>
    </section>
  );
}
