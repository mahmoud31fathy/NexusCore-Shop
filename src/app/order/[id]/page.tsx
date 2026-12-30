import { getT } from "@/lib/prefs-server";
import { OrderView } from "./order-view";

type Props = { params: Promise<{ id: string }> };
export const generateMetadata = async () => ({ title: (await getT())("متابعة الطلب") });

export default async function OrderPage({ params }: Props) {
  return <OrderView id={(await params).id} />;
}
