"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "@/components/prefs";
import { Logo } from "@/components/logo";
import { offline } from "@/components/auth";
import { Money, placeOf } from "@/components/ui";
import { areaName, stores } from "@/lib/catalog";
import type { IfMissing, Job, OrderEvent } from "@/lib/orders";
import { toDigits } from "@/lib/profile";
import type { Worker } from "@/lib/team";
import { stopStatuses, type StopStatus } from "@/lib/tracking";
import { normalize } from "@/lib/engine";
import { minutesCount } from "@/lib/words";

const words: Record<StopStatus, string> = { placed: "طلب جديد", preparing: "يُجهَّز الآن", ready: "جاهز وفي انتظار المندوب", picked_up: "مع المندوب", delivered: "تم التسليم" };
const next: Partial<Record<StopStatus, { status: StopStatus; label: string }>> = {
  placed: { status: "preparing", label: "ابدأ التجهيز" },
  preparing: { status: "ready", label: "الطلب جاهز" },
  ready: { status: "picked_up", label: "تم الاستلام من المتجر" },
};
// The columns of the board. An order waits in the column of its slowest shop.
const lanes = [
  { status: "placed", title: "طلبات جديدة" },
  { status: "preparing", title: "قيد التجهيز" },
  { status: "ready", title: "جاهزة للاستلام" },
  { status: "picked_up", title: "في الطريق للعميل" },
] as const;
const missing: Record<IfMissing, string> = { remove: "إذا نفد صنف: احذفه من الطلب.", replace: "إذا نفد صنف: ضع أقرب بديل بالسعر نفسه.", call: "إذا نفد صنف: اتصل بالعميل." };
const problems: Record<string, string> = { wrong_code: "الرمز غير صحيح. اسأل العميل عنه مرة أخرى.", too_late: "تغيّرت حالة الطلب. راجعها قبل المتابعة.", too_many: "محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.", not_found: "لم يعد هذا الطلب متاحًا لك.", too_early: "لم يحن وقت هذه الخطوة بعد. انتظر حتى يجهّز المتجر الطلب.", last_item: "هذا آخر صنف للمتجر في الطلب. إذا نفد، فستلغي الإدارة الطلب." };

const happened: Record<string, string> = { placed: "أنشأ الطلب", claimed: "تولّى التوصيل", released: "ترك التوصيل", preparing: "بدأ التجهيز", ready: "أنهى التجهيز", picked_up: "استلم من المتجر", delivered: "سلّم للعميل", gone: "سجّل صنفًا نافدًا", cancelled: "ألغى الطلب" };
const roles: Record<string, string> = { customer: "العميل", shop: "المتجر", rider: "المندوب", admin: "الإدارة" };

/** Two short notes, made by the browser. */
function chime(audio: AudioContext) {
  for (const [i, pitch] of [880, 1175].entries()) {
    const note = audio.createOscillator();
    const volume = audio.createGain();
    const at = audio.currentTime + i * 0.18;
    note.frequency.value = pitch;
    volume.gain.setValueAtTime(0.35, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
    note.connect(volume).connect(audio.destination);
    note.start(at);
    note.stop(at + 0.5);
  }
}

/** One shop sees its own part of each order. Riders see whole orders, with the customer and the cash. Admins can look at both. */
export function StaffOrders({ worker }: { worker: Worker }) {
  const t = useT();
  const router = useRouter();
  const chosen = useSearchParams().get("shop") ?? "";
  const shop = worker.role === "shop" ? worker.storeId : worker.role === "admin" ? chosen : "";
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(0);
  const [wanted, setWanted] = useState("");
  const [silent, setSilent] = useState(false);
  const audio = useRef<AudioContext>(null);
  const known = useRef<Set<string>>(null);

  const refresh = useCallback(async () => {
    const response = await fetch("/api/staff/orders").catch(() => null);
    if (response?.status === 404) return router.refresh();
    const body = response?.ok ? ((await response.json().catch(() => null)) as { orders: Job[] } | null) : null;
    setFailed(!body);
    if (!body) return;
    setNow(Date.now());
    const fresh = known.current && body.orders.some((job) => !known.current?.has(job.id));
    known.current = new Set([...(known.current ?? []), ...body.orders.map((job) => job.id)]);
    if (fresh && audio.current) chime(audio.current);
    if (fresh && document.hidden && !document.title.startsWith("🔔")) document.title = `🔔 ${document.title}`;
    setJobs(body.orders);
  }, [router]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the state is set after the server answers
    refresh();
    // Also behind other tabs, where a new order still has to ring.
    const id = setInterval(refresh, 5000);
    const back = () => {
      if (document.hidden) return;
      document.title = document.title.replace("🔔 ", "");
      refresh();
    };
    document.addEventListener("visibilitychange", back);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", back);
    };
  }, [refresh]);
  // Browsers keep a page silent until someone clicks on it, so the first click anywhere turns the sound on.
  useEffect(() => {
    const context = (audio.current = new AudioContext());
    const check = () => setSilent(context.state !== "running");
    const wake = () => void context.resume();
    const id = setTimeout(check, 800);
    context.addEventListener("statechange", check);
    document.addEventListener("click", wake);
    return () => {
      clearTimeout(id);
      context.removeEventListener("statechange", check);
      document.removeEventListener("click", wake);
      void context.close();
    };
  }, []);

  const q = normalize(wanted);
  const shown = jobs?.filter((job) => (!shop || ["placed", "preparing", "ready"].includes(job.stops[shop])) && normalize([job.id, job.profile?.name, job.profile?.phone, ...Object.values(job.shops).flatMap((name) => [name, t(name)])].join(" ")).includes(q));
  const laneOf = (job: Job) => (shop ? job.stops[shop] : stopStatuses.find((s) => Object.values(job.stops).includes(s)));
  return (
    <>
      <div className="desk">
        {worker.role !== "admin" ? <div className="intro">{shop && <Logo id={shop} />}<div><h2>{worker.role === "shop" ? t(worker.shop) : t("مندوب توصيل")}</h2><p className="soft">{worker.name}</p></div></div> : <label className="field">
          <span>{t("عرض طلبات")}</span>
          <select value={shop} onChange={(e) => window.history.replaceState(null, "", e.target.value ? `?shop=${e.target.value}` : "/staff")}>
            <option value="">{t("كل المتاجر")}</option>
            {stores.map((s) => <option key={s.id} value={s.id}>{t(s.name)}</option>)}
          </select>
        </label>}
        {worker.role === "admin" && <label className="field"><span>{t("ابحث في الطلبات النشطة")}</span><input type="search" value={wanted} onChange={(e) => setWanted(e.target.value)} autoComplete="off" maxLength={60} placeholder={t("رقم الطلب أو اسم العميل أو هاتفه")} /></label>}
        {shown && <p className="tally" role="status"><b>{shown.length}</b> {t("طلب نشط")}</p>}
      </div>
      {silent && <div className="sheet between"><span>{t("صوت الطلبات الجديدة متوقف.")}</span><button className="btn quiet" onClick={() => audio.current && chime(audio.current)}>{t("تشغيل الصوت")}</button></div>}
      {failed && <p className="error" role="alert">{t(offline)}</p>}
      {shown?.length === 0 && <p className="sheet pick">{t(q ? "لا توجد طلبات مطابقة." : "لا توجد طلبات الآن. سيظهر أي طلب جديد هنا تلقائيًا.")}</p>}
      {!!shown?.length && (
        <div className="board">
          {lanes.slice(0, shop ? 3 : 4).map((lane) => {
            const inside = shown.filter((job) => laneOf(job) === lane.status);
            return (
              <section key={lane.status} className={inside.length ? "lane" : "lane idle"} aria-label={t(lane.title)}>
                <h2 className={lane.status}>{t(lane.title)}<span>{inside.length}</span></h2>
                {inside.map((job) => <JobCard key={job.id} job={job} shop={shop} rider={worker.role === "rider"} now={now} refresh={refresh} />)}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}

function JobCard({ job, shop, rider, now, refresh }: { job: Job; shop: string; rider: boolean; now: number; refresh: () => Promise<void> }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState("");

  /** Sends the changes one after the other and stops at the first the server refuses. */
  async function send(...changes: { storeId?: string; status?: string; gone?: string; code?: string; claim?: boolean }[]) {
    setBusy(true);
    setProblem("");
    for (const change of changes) {
      const response = await fetch(`/api/staff/orders/${job.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change) }).catch(() => null);
      if (response?.ok) continue;
      const { error } = ((await response?.json().catch(() => null)) ?? {}) as { error?: string };
      setProblem(problems[error ?? ""] ?? offline);
      break;
    }
    await refresh();
    setBusy(false);
  }

  /** A rider looking at an order nobody took. */
  const free = rider && !job.mine;
  const waited = Math.floor((now - job.placedAt) / 60000);
  /** Admins see many whole orders at once, so theirs open on click. */
  const short = !shop && !rider;
  const head = (
    <>
      <div className="between">
        <h3>{t("الطلب {0}", job.id)}</h3>
        <time dateTime={new Date(job.placedAt).toISOString()}>{new Date(job.placedAt).toLocaleTimeString(t.lang === "en" ? "en-GB" : "ar-EG-u-nu-latn", { hour: "numeric", minute: "2-digit" })}{waited > 0 && <> • {t("منذ {0}", minutesCount(waited, t.lang))}</>}</time>
      </div>
      {job.late && <span className="pill late">{t("متأخر")}</span>}
    </>
  );
  const body = (
    <>
      {!shop && job.profile && <div className="who"><div><b>{job.profile.name}</b><p>{placeOf(t, job.profile)}</p></div><a className="btn quiet" href={`tel:${job.profile.phone}`} aria-label={t("اتصل بـ {0}", job.profile.phone)}><bdi dir="ltr">{job.profile.phone}</bdi></a></div>}
      {free && <div className="who"><b>{t("التوصيل إلى {0}", t(areaName(job.area)))}</b><button className="btn" disabled={busy} onClick={() => send({ claim: true })}>{t("سأوصّل هذا الطلب")}</button></div>}
      {!shop && !rider && <div className="between"><span className="soft">{job.rider ? t("المندوب: {0}", job.rider) : t("لم يتولَّ أي مندوب الطلب بعد")}</span>{job.rider && <button className="link" disabled={busy} onClick={() => send({ claim: false })}>{t("إتاحته لمندوب آخر")}</button>}</div>}
      {(shop ? [[shop]] : (job.pricing?.trips ?? [])).map((trip) => {
        const left = trip.filter((id) => job.stops[id] !== "delivered");
        const cash = (job.pricing?.subOrders ?? []).filter((s) => trip.includes(s.storeId)).reduce((sum, s) => sum + s.total, 0);
        return (
          <section key={trip.join()} className="panel">
            {trip.map((id) => {
              const status = job.stops[id];
              // Shops prepare, riders collect.
              const step = (shop && status === "ready") || (rider && (free || status !== "ready")) ? undefined : next[status];
              const packing = !rider && (status === "placed" || status === "preparing");
              return (
                <div key={id} className="part">
                  <div className="part-head"><Logo id={id} /><b className="grow">{t(job.shops[id])}</b><span className={`pill ${status}`}>{t(words[status])}</span></div>
                  <ul>{job.lines.filter((l) => l.storeId === id).map((l) => (
                    <li key={l.productId}>
                      {l.gone ? <><s><bdi>{l.qty} ×</bdi> {t(l.name)}</s> <span className="soft">{t("نفد")}</span></> : <><bdi>{l.qty} ×</bdi> {t(l.name)}</>}
                      {packing && !l.gone && <button className="link" disabled={busy} aria-label={t("نفد {0}", t(l.name))} onClick={() => confirm(t("هل تريد إزالة «{0}» من الطلب؟ سيقل المبلغ ولا يمكن التراجع.", t(l.name))) && send({ storeId: id, gone: l.productId })}>{t("نفد")}</button>}
                    </li>
                  ))}</ul>
                  {packing && <p className="soft">{t(missing[job.ifMissing])} {job.phone && <a href={`tel:${job.phone}`}><bdi dir="ltr">{job.phone}</bdi></a>}</p>}
                  {step && <button className={status === "placed" || shop || rider ? "btn" : "btn quiet"} disabled={busy} onClick={() => send({ storeId: id, status: step.status })}>{t(step.label)}</button>}
                </div>
              );
            })}
            {!shop && left.length > 0 && <div className="cash"><span>{t("المبلغ المطلوب من العميل نقدًا")}</span><Money minor={cash} /></div>}
            {!shop && left.length > 0 && !free && left.every((id) => job.stops[id] === "picked_up") && (
              <form className="promo" onSubmit={(e) => { e.preventDefault(); const code = toDigits(new FormData(e.currentTarget).get("code")); send(...left.map((storeId) => ({ storeId, status: "delivered", code }))); }}>
                <label className="field"><span>{t("رمز الاستلام من العميل")}</span><input name="code" inputMode="numeric" autoComplete="off" maxLength={4} required dir="ltr" /></label>
                <button className="btn" disabled={busy}>{t("تم التسليم للعميل")}</button>
              </form>
            )}
          </section>
        );
      })}
      {problem && <p className="error" role="alert">{t(problem)}</p>}
      {job.history && !shop && <History events={job.history} />}
      {rider && job.mine && !Object.values(job.stops).some((s) => s === "picked_up" || s === "delivered") && <button className="link" disabled={busy} onClick={() => send({ claim: false })}>{t("لا أستطيع توصيله")}</button>}
      {!shop && !free && !(rider && Object.values(job.stops).includes("delivered")) && (asking ? (
        <div className="panel" role="group" aria-label={t("تأكيد الإلغاء")}>
          <b>{t("هل تريد إلغاء الطلب كله؟")}</b>
          <div className="pair"><button className="btn danger" disabled={busy} onClick={() => send({ status: "cancelled" })}>{t("إلغاء الطلب")}</button><button className="btn quiet" onClick={() => setAsking(false)}>{t("تراجع")}</button></div>
        </div>
      ) : <button className="link" onClick={() => setAsking(true)}>{t("إلغاء الطلب")}</button>)}
    </>
  );
  if (!short) return <article className="job sheet" aria-label={t("الطلب {0}", job.id)}>{head}{body}</article>;
  return (
    <details className="job sheet">
      <summary>
        {head}
        <div className="between glance"><b>{job.profile?.name}</b>{job.pricing && <Money minor={job.pricing.totals.total} />}</div>
        <p className="soft glance">{Object.values(job.shops).map((name) => t(name)).join(" • ")}</p>
        <p className="soft glance">{job.rider ? t("المندوب: {0}", job.rider) : t("لم يتولَّ أي مندوب الطلب بعد")}</p>
      </summary>
      <div className="inside">{body}</div>
    </details>
  );
}

/** Who did what to the order, for admins. */
export function History({ events }: { events: OrderEvent[] }) {
  const t = useT();
  const time = (at: number) => new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo" });
  return (
    <details className="history">
      <summary>{t("سجل الطلب")}</summary>
      <ol>{events.map((e, i) => <li key={i}><bdi>{time(e.at)}</bdi> <b>{t(roles[e.role])}{e.name && ` ${e.name}`}</b> {t(happened[e.what])}{e.detail && `: ${t(e.detail)}`}{e.store && ` (${t(e.store)})`}</li>)}</ol>
    </details>
  );
}
