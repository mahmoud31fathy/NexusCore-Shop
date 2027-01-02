import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Office } from "@/components/office";
import { adminKey, isAdmin } from "@/lib/api";
import { database, readCatalog } from "@/lib/db";
import { storeKeys } from "@/lib/merchant";
import { getT } from "@/lib/prefs-server";
import { Admin } from "./admin";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("إدارة المتاجر"), robots: { index: false } });

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ shop?: string | string[] }> }) {
  const t = await getT();
  const title = t("إدارة المتاجر");
  if (await isAdmin()) return <Office title={title} signedIn admin><Admin {...await readCatalog(database().query, true)} keys={await storeKeys(database()).list()} shop={String((await searchParams).shop ?? "")} /></Office>;
  // The login page sends shops and riders on to their orders.
  if (adminKey()) redirect("/staff/login");
  return <Office title={title}><p>{t("أضف ADMIN_KEY إلى إعدادات الخادم لتعمل هذه الشاشة.")}</p></Office>;
}
