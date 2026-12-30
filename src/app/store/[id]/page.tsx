import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { ProductRow, StoreFacts, TopBar } from "@/components/ui";
import { categoryById, featuredProducts, featuredTitle, products, storeById } from "@/lib/catalog";
import { loadCatalog } from "@/lib/db";
import { getT } from "@/lib/prefs-server";

type Props = { params: Promise<{ id: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const t = await getT();
  const { id } = await params;
  await loadCatalog();
  return { title: t(storeById(id)?.name ?? "") };
};

export default async function StorePage({ params }: Props) {
  const { id } = await params;
  const t = await getT();
  await loadCatalog();
  const store = storeById(id);
  if (!store) notFound();
  const rest = products.filter((p) => p.storeId === store.id && !store.featured.includes(p.id));
  return (
    <>
      <TopBar title={t(store.name)} back={`/category/${store.categoryId}`} />
      <main className="page wide">
        <div className="intro"><Logo id={store.id} /><div><p>{t(store.kind)}</p><StoreFacts store={store} /></div></div>
        <section><h2>{t(featuredTitle[store.featuredBy])}</h2><div className="list">{featuredProducts(store).map((p) => <ProductRow key={p.id} product={p} />)}</div></section>
        {rest.length > 0 && <section><h2>{t(`باقي ${categoryById(store.categoryId)!.list}`)}</h2><div className="list">{rest.map((p) => <ProductRow key={p.id} product={p} />)}</div></section>}
      </main>
    </>
  );
}
