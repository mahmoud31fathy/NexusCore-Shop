import type { Metadata } from "next";
import { Office, SignIn } from "@/components/office";
import { isAllowed, keyFor } from "@/lib/api";
import { getT } from "@/lib/prefs-server";
import { StaffOrders } from "./staff-orders";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("طلبات المحلات والمناديب"), robots: { index: false } });

export default async function StaffPage() {
  const t = await getT();
  const title = t("طلبات المحلات والمناديب");
  if (await isAllowed("staff")) return <Office title={title} signedIn><StaffOrders /></Office>;
  if (keyFor("staff")) return <SignIn role="staff" title={title} about={t("للمحلات والمناديب بس. المفتاح بتاخده من الإدارة.")} />;
  return <Office title={title}><p>{t("التطبيق في وضع العرض، والطلبات بتتحرك لوحدها. حط STAFF_KEY في إعدادات السيرفر عشان الشاشة دي تشتغل.")}</p></Office>;
}
