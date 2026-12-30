import { categories } from "@/lib/catalog";
import { answer } from "@/lib/api";
import { database, readCatalog } from "@/lib/db";

export const dynamic = "force-dynamic";
export const GET = async () => answer({ categories, ...(await readCatalog(database().query)) });
