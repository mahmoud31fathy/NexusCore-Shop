import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Office } from "@/components/office";
import { adminKey, atDesk } from "@/lib/api";
import { getT } from "@/lib/prefs-server";
import { StaffOrders } from "./staff-orders";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("طلبات المتاجر والمندوبين"), robots: { index: false } });

export default async function StaffPage() {
  const t = await getT();
  const title = t("طلبات المتاجر والمندوبين");
  const worker = await atDesk();
  if (worker) return <Office title={title} signedIn admin={worker.role === "admin"}><StaffOrders worker={worker} /></Office>;
  if (adminKey()) redirect("/staff/login");
  return <Office title={title}><p>{t("التطبيق في وضع العرض، والطلبات تتحرك تلقائيًا. أضف ADMIN_KEY إلى إعدادات الخادم لتعمل هذه الشاشة.")}</p></Office>;
}
