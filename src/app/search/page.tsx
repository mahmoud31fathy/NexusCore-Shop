import type { Metadata } from "next";
import { database, loadCatalog } from "@/lib/db";
import { getT } from "@/lib/prefs-server";
import { searches } from "@/lib/searches";
import { Search } from "./search";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("بحث") });

export default async function SearchPage() {
  await loadCatalog();
  return <Search popular={await searches(database()).top()} />;
}
