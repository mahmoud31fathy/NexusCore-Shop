import { people, visitor } from "@/lib/api";
import { Account } from "./account";

export default async function AccountPage() {
  const customer = await visitor();
  const saved = customer?.email ? await people()?.profile(customer.id) : undefined;
  // The key starts the page afresh for each person who signs in or out.
  return <Account key={customer?.email} email={customer?.email} saved={saved} canSignIn={!!people()} />;
}
