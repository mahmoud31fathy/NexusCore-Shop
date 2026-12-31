import { notFound } from "next/navigation";
import { loadCatalog } from "@/lib/db";
import { Wallet } from "./wallet";

export default async function WalletPage() {
  // The balance and points are samples, so real customers never see them.
  if (!(await loadCatalog()).demo) notFound();
  return <Wallet />;
}
