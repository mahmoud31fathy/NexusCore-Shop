import type { Metadata } from "next";
import { Office, SignIn } from "@/components/office";
import { isAllowed, keyFor } from "@/lib/api";
import { database, readCatalog } from "@/lib/db";
import { getT } from "@/lib/prefs-server";
import { Admin } from "./admin";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("إدارة المحلات"), robots: { index: false } });

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ shop?: string | string[] }> }) {
  const t = await getT();
  const title = t("إدارة المحلات");
  if (await isAllowed("admin")) return <Office title={title} signedIn><Admin {...await readCatalog(database().query, true)} shop={String((await searchParams).shop ?? "")} /></Office>;
  if (keyFor("admin")) return <SignIn role="admin" title={title} about={t("لإدارة المحلات والأصناف والأسعار بس.")} />;
  return <Office title={title}><p>{t("حط ADMIN_KEY في إعدادات السيرفر عشان الشاشة دي تشتغل.")}</p></Office>;
}
