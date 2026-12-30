import { CodeForm } from "@/components/auth";
import { AuthPage, authTitle } from "@/components/auth-page";

export const generateMetadata = authTitle("كلمة سر جديدة");

export default function Forgot() {
  return <AuthPage title="كلمة سر جديدة" about="اكتب إيميلك وكلمة السر الجديدة، وهنبعتلك رسالة تأكدها."><CodeForm forgot /></AuthPage>;
}
