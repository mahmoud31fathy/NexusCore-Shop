import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Office } from "@/components/office";
import { adminKey, atDesk } from "@/lib/api";
import { getT } from "@/lib/prefs-server";
import { StaffOrders } from "./staff-orders";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("طلبات المحلات والمناديب"), robots: { index: false } });

export default async function StaffPage() {
  const t = await getT();
  const title = t("طلبات المحلات والمناديب");
  const worker = await atDesk();
  if (worker) return <Office title={title} signedIn admin={worker.role === "admin"}><StaffOrders worker={worker} /></Office>;
  if (adminKey()) redirect("/staff/login");
  return <Office title={title}><p>{t("التطبيق في وضع العرض، والطلبات بتتحرك لوحدها. حط ADMIN_KEY في إعدادات السيرفر عشان الشاشة دي تشتغل.")}</p></Office>;
}
