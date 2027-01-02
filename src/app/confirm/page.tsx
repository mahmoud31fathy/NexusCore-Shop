import { ConfirmLink } from "@/components/auth";
import { AuthPage, authTitle } from "@/components/auth-page";

export const generateMetadata = authTitle("تأكيد البريد الإلكتروني");

export default function Confirm() {
  return <AuthPage title="تأكيد البريد الإلكتروني" open><ConfirmLink /></AuthPage>;
}
