import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StaffLogin } from "@/components/office";
import { adminKey, atDesk } from "@/lib/api";
import { getT } from "@/lib/prefs-server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("دخول فريق العمل"), robots: { index: false } });

export default async function StaffLoginPage() {
  const worker = await atDesk();
  if (worker || !adminKey()) redirect(worker?.role === "admin" ? "/admin/today" : "/staff");
  return <StaffLogin />;
}
