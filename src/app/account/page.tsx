import { people, visitor } from "@/lib/api";
import { Account } from "./account";

export default async function AccountPage() {
  return <Account email={(await visitor())?.email} canSignIn={!!people()} />;
}
