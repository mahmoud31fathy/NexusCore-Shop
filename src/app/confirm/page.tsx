import { ConfirmLink } from "@/components/auth";
import { AuthPage, authTitle } from "@/components/auth-page";

export const generateMetadata = authTitle("تأكيد الإيميل");

export default function Confirm() {
  return <AuthPage title="تأكيد الإيميل" open><ConfirmLink /></AuthPage>;
}
