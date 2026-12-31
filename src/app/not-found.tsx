import { getT } from "@/lib/prefs-server";
import { Empty } from "@/components/ui";

export default async function NotFound() {
  const t = await getT();
  return <main className="page"><Empty main title={t("الصفحة دي مش موجودة")} text={t("ممكن يكون الرابط قديم أو فيه غلطة.")} /></main>;
}
