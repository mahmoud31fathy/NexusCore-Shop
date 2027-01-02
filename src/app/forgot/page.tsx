import { CodeForm } from "@/components/auth";
import { AuthPage, authTitle } from "@/components/auth-page";

export const generateMetadata = authTitle("كلمة مرور جديدة");

export default function Forgot() {
  return <AuthPage title="كلمة مرور جديدة" about="اكتب بريدك الإلكتروني وكلمة المرور الجديدة، وسنرسل إليك رسالة لتأكيدها."><CodeForm forgot /></AuthPage>;
}
