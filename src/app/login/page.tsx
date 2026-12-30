import { LoginForm } from "@/components/auth";
import { AuthPage, authTitle } from "@/components/auth-page";

export const generateMetadata = authTitle("تسجيل الدخول");

export default function Login() {
  return <AuthPage title="تسجيل الدخول"><LoginForm /></AuthPage>;
}
