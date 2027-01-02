import { getT } from "@/lib/prefs-server";
import { Empty } from "@/components/ui";

export default async function NotFound() {
  const t = await getT();
  return <main className="page"><Empty main title={t("هذه الصفحة غير موجودة")} text={t("قد يكون الرابط قديمًا أو به خطأ.")} /></main>;
}
