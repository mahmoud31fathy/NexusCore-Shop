"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/art";
import { offline } from "@/components/auth";
import { focusFirstError, ProfileFields, readProfile } from "@/components/profile-fields";
import { PrefsButtons, useT } from "@/components/prefs";
import { Money, placeOf } from "@/components/ui";
import { demo } from "@/lib/catalog";
import type { Errors, Profile } from "@/lib/profile";
import { saveProfile, useApp, useReady } from "@/lib/state";
import { SignOut } from "./sign-out";

/** `saved` is what the account keeps. Without an account the details stay on this device. */
export function Account({ email, saved, canSignIn }: { email?: string; saved?: Profile; canSignIn: boolean }) {
  const { profile, walletMinor } = useApp();
  const t = useT();
  const ready = useReady();
  const router = useRouter();
  const [errors, setErrors] = useState<Errors>({});
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (saved) saveProfile(saved);
  }, [saved]);

  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const { profile, errors } = readProfile(new FormData(e.currentTarget));
    setErrors(errors);
    setProblem("");
    if (Object.keys(errors).length) return focusFirstError(e.currentTarget, errors);
    if (email) {
      setBusy(true);
      const response = await fetch("/api/account", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(profile) }).catch(() => null);
      setBusy(false);
      if (!response?.ok) return setProblem(response?.status === 404 ? "سجّل الدخول مرة أخرى ثم احفظ." : response?.status === 429 ? "محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى." : offline);
      router.refresh();
    }
    saveProfile(profile);
    setEditing(false);
    setDone(true);
  }
  if (!ready) return <main className="page"><header className="head purple"><h1>{t("حسابي")}</h1></header></main>;
  const { name, phone } = profile;
  return (
    <main className="page">
      <header className="head purple intro">
        <span className="round avatar face" aria-hidden="true">{name ? [...name][0].toUpperCase() : <Icon name="user" />}</span>
        <div className="grow"><h1>{name || t("حسابي")}</h1><p className="soft">{email ? <bdi>{email}</bdi> : t("دون حساب")}</p></div>
        <PrefsButtons />
      </header>
      {demo && <Link className="till purse" href="/wallet"><Icon name="wallet" size={28} /><span className="grow"><small>{t("المحفظة")}</small><Money minor={walletMinor} /></span><Icon name="forward" size={18} /></Link>}
      <nav className="rows" aria-label={t("حسابي")}>
        <Link href="/orders"><Icon name="receipt" /><b>{t("طلباتي")}</b><Icon name="forward" size={18} /></Link>
        <a href="#details"><Icon name="pin" /><b>{t("العنوان")}</b><Icon name="forward" size={18} /></a>
        <Link href="/favorites"><Icon name="heart" /><b>{t("المفضلة")}</b><Icon name="forward" size={18} /></Link>
        <Link href="/offers"><Icon name="tag" /><b>{t("عروض")}</b><Icon name="forward" size={18} /></Link>
      </nav>
      {canSignIn && !email && (
        <section className="panel">
          <p className="soft">{t("ستجد طلباتك وعنوانك على أي هاتف تستخدمه.")}</p>
          <Link className="btn" href="/register">{t("إنشاء حساب")}</Link>
          <Link className="btn quiet" href="/login">{t("تسجيل الدخول للمتابعة")}</Link>
        </section>
      )}
      <section className="panel" aria-labelledby="details">
        <div className="between">
          <h2 id="details">{t("بياناتك وعنوانك")}</h2>
          {name && !editing && <button className="link" onClick={() => { setEditing(true); setDone(false); }}>{t("تعديل")}</button>}
        </div>
        {name && !editing ? (
          <dl className="facts-list">
            <div><dt>{t("رقم الهاتف المحمول")}</dt><dd><bdi>{phone}</bdi></dd></div>
            <div><dt>{t("العنوان")}</dt><dd>{placeOf(t, profile)}</dd></div>
          </dl>
        ) : (
          <form className="panel" onSubmit={submit} onChange={(e) => { const field = (e.target as unknown as HTMLInputElement).name as keyof Errors; if (errors[field]) setErrors({ ...errors, [field]: undefined }); }} noValidate>
            <ProfileFields profile={profile} errors={errors} />
            {problem && <p className="error" role="alert">{t(problem)}</p>}
            <button className="btn center" disabled={busy}>{t("حفظ")}</button>
            {editing && <button type="button" className="link center" onClick={() => { setEditing(false); setErrors({}); setProblem(""); }}>{t("إلغاء")}</button>}
          </form>
        )}
        <p role="status">{done && t("تم الحفظ.")}</p>
      </section>
      {email && <SignOut />}
    </main>
  );
}
