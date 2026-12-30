"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/art";
import { focusFirstError, ProfileFields, readProfile } from "@/components/profile-fields";
import { PrefsButtons, useT } from "@/components/prefs";
import { demo } from "@/lib/catalog";
import type { Errors } from "@/lib/profile";
import { SignIn } from "./sign-in";
import { saveProfile, useApp, useReady } from "@/lib/state";

export function Account({ email, canSignIn }: { email?: string; canSignIn: boolean }) {
  const app = useApp();
  const t = useT();
  const ready = useReady();
  const [errors, setErrors] = useState<Errors>({});
  const [saved, setSaved] = useState(false);
  function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const { profile, errors } = readProfile(new FormData(e.currentTarget));
    const ok = !Object.keys(errors).length;
    setErrors(errors);
    setSaved(ok);
    if (ok) saveProfile(profile);
    else focusFirstError(e.currentTarget, errors);
  }
  return (
    <>
      <main className="page">
        <h1>{t("حسابي")}</h1>
        <nav className="menu" aria-label={t("طلباتك ورصيدك")}>
          <Link href="/orders"><Icon name="receipt" />{t("طلباتي")}</Link>
          {demo && <Link href="/wallet"><Icon name="wallet" />{t("المحفظة")}</Link>}
        </nav>
        <PrefsButtons />
        {canSignIn && <SignIn email={email} />}
        {ready && (
          // The key shows the account's details after signing in, and clears them after signing out.
          <form key={email} className="panel" onSubmit={submit} onChange={(e) => { const name = (e.target as unknown as HTMLInputElement).name as keyof Errors; if (errors[name]) setErrors({ ...errors, [name]: undefined }); setSaved(false); }} noValidate>
            <h2>{t("بياناتك وعنوانك")}</h2>
            <ProfileFields profile={app.profile} errors={errors} />
            <button className="btn center">{t("احفظ")}</button>
            <p role="status">{saved ? t("اتحفظ.") : ""}</p>
          </form>
        )}
      </main>
    </>
  );
}
