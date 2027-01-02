import { Together } from "@/components/together";
import { getT } from "@/lib/prefs-server";

type Props = { params: Promise<{ id: string }> };
export const generateMetadata = async () => ({ title: (await getT())("السلة المشتركة") });

export default async function TogetherPage({ params }: Props) {
  return <Together id={(await params).id} />;
}
