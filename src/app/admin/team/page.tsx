import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Office } from "@/components/office";
import { isAdmin } from "@/lib/api";
import { database, readCatalog } from "@/lib/db";
import { getT } from "@/lib/prefs-server";
import { team } from "@/lib/team";
import { Team } from "./team";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("فريق العمل"), robots: { index: false } });

export default async function TeamPage() {
  if (!(await isAdmin())) redirect("/admin");
  const [members, { stores }] = await Promise.all([team(database()).list(), readCatalog(database().query, true)]);
  return <Office title={(await getT())("فريق العمل")} signedIn admin><Team members={members} stores={stores.map(({ id, name }) => ({ id, name }))} /></Office>;
}
