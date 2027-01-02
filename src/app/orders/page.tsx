"use client";

import { Again } from "@/components/again";
import { useT } from "@/components/prefs";
import { Ticket } from "@/components/ticket";
import { Empty, TopBar } from "@/components/ui";
import { useOrders } from "@/lib/state";

export default function Orders() {
  const { orders, failed } = useOrders();
  const t = useT();
  return (
    <>
      <TopBar title={t("طلباتي")} back="/account" />
      <main className="page">
        {!orders && failed && <Empty title={t("تعذّر تحميل طلباتك")} text={t("تحقق من الإنترنت، وسنعيد المحاولة تلقائيًا.")} />}
        {orders?.length === 0 && <Empty title={t("لا توجد طلبات بعد")} text={t("سيظهر أول طلب لك هنا، وتتابع السلة حتى باب منزلك.")} />}
        {orders?.map((o) => <div key={o.id} className="past"><Ticket order={o} />{o.status !== "active" && <Again order={o} />}</div>)}
      </main>
    </>
  );
}
