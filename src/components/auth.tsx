"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { checkEmail, checkPassword } from "@/lib/profile";
import { Icon } from "./art";
import { useT } from "./prefs";

export const offline = "تعذّر الاتصال بالخادم. تحقق من الإنترنت وحاول مرة أخرى.";
const problems: Record<string, string> = {
  bad_request: "راجع البريد الإلكتروني وكلمة المرور.", too_many: "محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.",
  no_email: "حدثت مشكلة لدينا. اطلب رمزًا جديدًا وحاول مرة أخرى.",
};
const badEmail = "اكتب بريدًا إلكترونيًا صحيحًا، مثل name@example.com.";
const badPassword = "يجب أن تتكون كلمة المرور من 8 أحرف أو أكثر.";

/** Undefined when it worked, otherwise the server's reason. */
async function send(body: object): Promise<string | undefined> {
  const response = await fetch("/api/account", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (response?.ok) return;
  return ((await response?.json().catch(() => null)) as { error?: string } | null)?.error ?? "offline";
}
const focus = (form: HTMLFormElement, name: string) => (form.elements.namedItem(name) as HTMLInputElement).focus();

export function EmailField({ invalid }: { invalid: boolean }) {
  return <label className="field"><span>{useT()("البريد الإلكتروني")}</span><input name="email" type="email" autoComplete="email" maxLength={254} dir="ltr" required aria-invalid={invalid} aria-describedby="form-error" /></label>;
}
export function PasswordField({ isNew, invalid }: { isNew?: boolean; invalid: boolean }) {
  const t = useT();
  const [shown, setShown] = useState(false);
  return (
    <div className="field password">
      <label htmlFor="password">{t(isNew ? "كلمة المرور (8 أحرف أو أكثر)" : "كلمة المرور")}</label>
      <input id="password" name="password" type={shown ? "text" : "password"} autoComplete={isNew ? "new-password" : "current-password"} maxLength={72} dir="ltr" required aria-invalid={invalid} aria-describedby="form-error" />
      <button type="button" className="link" aria-label={t(shown ? "إخفاء كلمة المرور" : "إظهار كلمة المرور")} onClick={() => setShown(!shown)}><Icon name={shown ? "eyeOff" : "eye"} /></button>
    </div>
  );
}

function useEntry() {
  const router = useRouter();
  return () => { router.replace("/account"); router.refresh(); };
}

export function LoginForm() {
  const t = useT();
  const enter = useEntry();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const { email, password } = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if (!checkEmail(email)) { setProblem(badEmail); return focus(form, "email"); }
    setBusy(true);
    const error = await send({ step: "login", email, password });
    setBusy(false);
    if (!error) return enter();
    setProblem(error === "wrong_code" ? "البريد الإلكتروني أو كلمة المرور غير صحيحة." : problems[error] ?? offline);
    focus(form, "password");
  }
  return (
    <form className="panel" onSubmit={submit} noValidate>
      <EmailField invalid={!!problem} />
      <PasswordField invalid={!!problem} />
      <p className="error" id="form-error" role="alert">{problem && t(problem)}</p>
      <button className="btn" disabled={busy}>{t("دخول")}</button>
      <div className="between"><Link className="link" href="/forgot">{t("هل نسيت كلمة المرور؟")}</Link><Link className="link" href="/register">{t("إنشاء حساب جديد")}</Link></div>
    </form>
  );
}

/** Registering and choosing a new password are the same: prove the email, then the password is set. */
export function CodeForm({ forgot }: { forgot?: boolean }) {
  const t = useT();
  const router = useRouter();
  const enter = useEntry();
  const [typed, setTyped] = useState<{ email: string; password: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [resent, setResent] = useState(false);
  // The link in the email may open in another tab: coming back here then goes on by itself.
  useEffect(() => {
    if (!typed) return;
    const back = () => router.refresh();
    window.addEventListener("focus", back);
    return () => window.removeEventListener("focus", back);
  }, [typed, router]);

  async function call(body: object) {
    setBusy(true);
    setProblem("");
    setResent(false);
    const error = await send(body);
    setBusy(false);
    if (error) setProblem(error === "wrong_code" ? "الرمز غير صحيح أو انتهت صلاحيته." : problems[error] ?? offline);
    return !error;
  }
  async function start(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const { email: address, password } = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const email = checkEmail(address);
    if (!email) { setProblem(badEmail); return focus(form, "email"); }
    if (!checkPassword(password)) { setProblem(badPassword); return focus(form, "password"); }
    if (await call({ step: "register", email, password })) setTyped({ email, password });
  }
  async function confirm(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await call({ step: "confirm", ...typed, code: new FormData(form).get("code") })) enter();
    else focus(form, "code");
  }
  if (typed)
    return (
      <form key="code" className="panel" onSubmit={confirm} noValidate>
        <p>{t("أرسلنا رسالة إلى {0}. اضغط على الزر الموجود فيها، أو اكتب الرمز هنا. إن لم تجدها، فابحث في الرسائل غير المرغوب فيها.", typed.email)}</p>
        <label className="field"><span>{t("الرمز")}</span><input className="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={10} dir="ltr" autoFocus aria-invalid={!!problem} aria-describedby="form-error" /></label>
        <p className="error" id="form-error" role="alert">{problem && t(problem)}</p>
        <button className="btn" disabled={busy}>{t("تأكيد")}</button>
        <div className="between">
          <button type="button" className="link" disabled={busy} onClick={async () => setResent(await call({ step: "register", ...typed }))}>{t("إرسال رمز جديد")}</button>
          <button type="button" className="link" disabled={busy} onClick={() => { setTyped(null); setProblem(""); setResent(false); }}>{t("تغيير البريد الإلكتروني")}</button>
        </div>
        <p role="status">{resent && t("أرسلنا رمزًا جديدًا.")}</p>
      </form>
    );
  return (
    <form key="start" className="panel" onSubmit={start} noValidate>
      <EmailField invalid={problem === badEmail} />
      <PasswordField isNew invalid={problem === badPassword} />
      <p className="error" id="form-error" role="alert">{problem && t(problem)}</p>
      <button className="btn" disabled={busy}>{t(forgot ? "حفظ كلمة المرور الجديدة" : "إنشاء حساب")}</button>
      <Link className="link center" href="/login">{t(forgot ? "العودة إلى تسجيل الدخول" : "هل لديك حساب؟ سجّل الدخول")}</Link>
    </form>
  );
}

/** Opened from the email as /confirm#<link>/<address>. The part after # never reaches a server's log. */
export function ConfirmLink() {
  const t = useT();
  const enter = useEntry();
  const link = useRef<{ link: string; email: string }>(undefined);
  const [address, setAddress] = useState("");
  const [state, setState] = useState<"working" | "password" | "failed">("working");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function finish(password?: string) {
    setBusy(true);
    const error = link.current ? await send({ step: "confirm", ...link.current, password }) : "wrong_code";
    setBusy(false);
    if (!error) return enter();
    if (error === "need_password") { setAddress(link.current!.email); return setState("password"); }
    // The password was checked here, so a bad request means a damaged or missing link.
    if (error === "wrong_code" || error === "bad_request") return setState("failed");
    setProblem(problems[error] ?? offline);
  }
  useEffect(() => {
    if (link.current) return;
    const [token, address] = location.hash.slice(1).split("/");
    let email = "";
    try {
      email = decodeURIComponent(address ?? "");
    } catch {
      // A damaged link fails below like an old one.
    }
    link.current = { link: token, email };
    history.replaceState(null, "", location.pathname);
    finish(undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opened link
  }, []);

  if (state === "failed")
    return (
      <div className="panel">
        <p>{t("هذا الرابط غير مكتمل، أو استُخدم من قبل، أو انتهت صلاحيته.")}</p>
        <Link className="btn" href="/login">{t("تسجيل الدخول للمتابعة")}</Link>
        <Link className="link center" href="/forgot">{t("إرسال رابط جديد")}</Link>
      </div>
    );
  if (state === "password")
    return (
      <form className="panel" onSubmit={(e) => { e.preventDefault(); const typed = new FormData(e.currentTarget).get("password"); if (checkPassword(typed)) finish(String(typed)); else { setProblem(badPassword); focus(e.currentTarget, "password"); } }} noValidate>
        <p>{t("بقيت خطوة واحدة: اختر كلمة مرور لحساب {0}.", address)}</p>
        <PasswordField isNew invalid={!!problem} />
        <p className="error" id="form-error" role="alert">{problem && t(problem)}</p>
        <button className="btn" disabled={busy}>{t("تأكيد")}</button>
      </form>
    );
  return (
    <div className="panel">
      <p role="status">{!problem && t("لحظة واحدة، نؤكد بريدك الإلكتروني..")}</p>
      {problem && <><p className="error" role="alert">{t(problem)}</p><button className="btn" disabled={busy} onClick={() => { setProblem(""); finish(); }}>{t("حاول مرة أخرى")}</button></>}
    </div>
  );
}
