"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/prefs";
import { checkEmail } from "@/lib/profile";
import { forgetCustomer, refreshOrders } from "@/lib/state";

const problems: Record<number, string> = {
  400: "اكتب إيميل صحيح، زي name@example.com.", 403: "الكود مش صحيح أو وقته خلص.", 429: "محاولات كتير. استنى شوية وجرّب تاني.",
  502: "مقدرناش نبعت أو نراجع الكود. جرّب تاني بعد شوية.",
};
const offline = "مفيش اتصال بالسيرفر. اتأكد من النت وجرّب تاني.";

export function SignIn({ email }: { email?: string }) {
  const t = useT();
  const router = useRouter();
  /** Where the code went. */
  const [sentTo, setSentTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [resent, setResent] = useState(false);

  async function call(method: string, body?: object) {
    setBusy(true);
    setProblem("");
    setResent(false);
    const response = await fetch("/api/account", { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) }).catch(() => null);
    setBusy(false);
    if (!response?.ok) setProblem(problems[response?.status ?? 0] ?? offline);
    return !!response?.ok;
  }

  if (email)
    return (
      <section className="panel">
        <h2>{t("داخل بحسابك")}</h2>
        <p><bdi>{email}</bdi></p>
        <p className="soft">{t("طلباتك محفوظة، وهتلاقيها على أي موبايل تدخل منه بنفس الإيميل.")}</p>
        {problem && <p className="error" role="alert">{t(problem)}</p>}
        <button className="btn quiet center" disabled={busy} onClick={async () => { if (await call("DELETE")) { forgetCustomer(); router.refresh(); } }}>{t("خروج")}</button>
      </section>
    );

  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const typed = new FormData(form);
    if (sentTo) {
      if (!(await call("POST", { email: sentTo, code: typed.get("code") }))) return (form.elements.namedItem("code") as HTMLInputElement).focus();
      // First, so a new phone shows the name and address of the last order.
      await refreshOrders();
      setSentTo("");
      return router.refresh();
    }
    const address = checkEmail(typed.get("email"));
    if (!address) {
      setProblem(problems[400]);
      return (form.elements.namedItem("email") as HTMLInputElement).focus();
    }
    if (await call("POST", { email: address })) setSentTo(address);
  }
  return (
    <form className="panel" onSubmit={submit} noValidate>
      <h2>{t("احفظ طلباتك بإيميلك")}</h2>
      {sentTo ? (
        <>
          <p>{t("بعتنا كود على {0}. لو مش لاقيه، بص في الرسايل غير المرغوبة.", sentTo)}</p>
          <label key="code" className="field"><span>{t("الكود")}</span><input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={10} dir="ltr" autoFocus aria-invalid={!!problem} aria-describedby="sign-in-error" /></label>
        </>
      ) : (
        <>
          <p className="soft">{t("هنبعتلك كود، من غير كلمة سر. لو غيّرت موبايلك، ادخل بنفس الإيميل وهتلاقي طلباتك.")}</p>
          <label key="email" className="field"><span>{t("الإيميل")}</span><input name="email" type="email" autoComplete="email" maxLength={254} dir="ltr" aria-invalid={!!problem} aria-describedby="sign-in-error" /></label>
        </>
      )}
      <p className="error" id="sign-in-error" role="alert">{problem && t(problem)}</p>
      <button className="btn center" disabled={busy}>{t(sentTo ? "دخول" : "ابعت الكود")}</button>
      {sentTo && (
        <div className="between">
          <button type="button" className="link" disabled={busy} onClick={async () => setResent(await call("POST", { email: sentTo }))}>{t("ابعت كود جديد")}</button>
          <button type="button" className="link" disabled={busy} onClick={() => { setSentTo(""); setProblem(""); setResent(false); }}>{t("غيّر الإيميل")}</button>
        </div>
      )}
      <p role="status">{resent && t("بعتنا كود جديد.")}</p>
    </form>
  );
}
