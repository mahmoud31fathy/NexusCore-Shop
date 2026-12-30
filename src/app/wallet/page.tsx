"use client";

import { useT } from "@/components/prefs";
import { Money, TopBar } from "@/components/ui";
import { pointsCount } from "@/lib/words";
import { convertPoints, POINTS_STEP, POINTS_VALUE, useApp, useOrders, type Move } from "@/lib/state";

const levels = [{ name: "البرونزي", from: 0 }, { name: "الفضي", from: 1000 }, { name: "الدهبي", from: 2000 }];

export default function Wallet() {
  const app = useApp();
  const t = useT();
  useOrders();
  const level = levels.findLastIndex((l) => app.earned >= l.from);
  const next = levels[level + 1];
  const left = next && t("باقي {0} نقطة للمستوى {1}", next.from - app.earned, t(next.name));
  return (
    <>
      <TopBar title={t("المحفظة")} back="/account" />
      <main className="page">
        <section className="till"><p>{t("رصيدك")}</p><strong><Money minor={app.walletMinor} /></strong><p>{t("تقدر تستخدمه في أي طلب")}</p></section>
        <section className="panel">
          <div className="between"><h2>{app.points.toLocaleString("en-US")} {t("نقطة")}</h2><span className="soft">{t("المستوى {0}", t(levels[level].name))}</span></div>
          {next && <><div className="meter" role="img" aria-label={left}><i style={{ width: `${((app.earned - levels[level].from) / (next.from - levels[level].from)) * 100}%` }} /></div><p>{left}</p></>}
          <button className="btn quiet wide" onClick={convertPoints} disabled={app.points < POINTS_STEP}><span>{t("حوّل {0} نقطة لرصيد", POINTS_STEP)}</span><Money minor={POINTS_VALUE} /></button>
        </section>
        <section className="panel"><h2>{t("آخر الحركات")}</h2><ul className="items">{app.moves.map((m) => <li key={m.id}><span>{t(m.text, m.about ?? "")}</span><bdi><Amount move={m} /></bdi></li>)}</ul></section>
      </main>
    </>
  );
}

function Amount({ move: { minor, points = 0, amount } }: { move: Move }) {
  const t = useT();
  if (amount) return amount;
  if (minor === undefined) return `+ ${pointsCount(points, t.lang)}`;
  return <>{minor < 0 ? "-" : "+"} <Money minor={Math.abs(minor)} /></>;
}
