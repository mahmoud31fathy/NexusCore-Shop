import { CodeForm } from "@/components/auth";
import { AuthPage, authTitle } from "@/components/auth-page";

export const generateMetadata = authTitle("حساب جديد");

export default function Register() {
  return <AuthPage title="حساب جديد" about="ستجد طلباتك وعنوانك على أي هاتف تستخدمه."><CodeForm /></AuthPage>;
}
