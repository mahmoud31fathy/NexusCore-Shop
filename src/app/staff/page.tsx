import type { Metadata } from "next";
import { Office, SignIn } from "@/components/office";
import { adminKey, atDesk } from "@/lib/api";
import { getT } from "@/lib/prefs-server";
import { StaffOrders } from "./staff-orders";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("طلبات المحلات والمناديب"), robots: { index: false } });

export default async function StaffPage() {
  const t = await getT();
  const title = t("طلبات المحلات والمناديب");
  const worker = await atDesk();
  if (worker) return <Office title={title} signedIn admin={worker.role === "admin"}><StaffOrders worker={worker} /></Office>;
  if (adminKey()) return <SignIn role="staff" title={title} about={t("للمحلات والمناديب بس. كل واحد بياخد مفتاحه من الإدارة.")} />;
  return <Office title={title}><p>{t("التطبيق في وضع العرض، والطلبات بتتحرك لوحدها. حط ADMIN_KEY في إعدادات السيرفر عشان الشاشة دي تشتغل.")}</p></Office>;
}
