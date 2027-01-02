import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Art, Icon } from "@/components/art";
import { Logo } from "@/components/logo";
import { Heart, ProductRow, StoreFacts } from "@/components/ui";
import { categoryById, featuredProducts, featuredTitle, percentOff, products, storeById } from "@/lib/catalog";
import { loadCatalog } from "@/lib/db";
import { getT } from "@/lib/prefs-server";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const t = await getT();
  const { id } = await params;
  await loadCatalog();
  return { title: t(storeById(id)?.name ?? "") };
};

export default async function StorePage({ params, searchParams }: Props) {
  const { id } = await params;
  const t = await getT();
  await loadCatalog();
  const store = storeById(id);
  if (!store) notFound();
  const rest = products.filter((p) => p.storeId === store.id && !store.featured.includes(p.id));
  const offers = products.filter((p) => p.storeId === store.id && percentOff(p));
  const onOffers = offers.length > 0 && (await searchParams).tab === "offers";
  return (
    <>
      <header className="cover">
        <Link className="back" href={`/category/${store.categoryId}`} aria-label={t("رجوع")}><Icon name="back" weight={2.4} /></Link>
        <span aria-hidden="true">{featuredProducts(store).slice(0, 3).map((p) => <Art key={p.id} name={p.art} />)}</span>
        <Heart store={store.id} />
      </header>
      <main className="page wide store">
        <div className="intro"><Logo id={store.id} /><div><h1>{t(store.name)}</h1><p className="soft">{t(store.kind)}</p><StoreFacts store={store} /></div></div>
        {offers.length > 0 && (
          <nav className="switch" aria-label={t("الأقسام")}>
            <Link href="?" replace scroll={false} aria-current={onOffers ? undefined : "page"}>{t("القائمة")}</Link>
            <Link href="?tab=offers" replace scroll={false} aria-current={onOffers ? "page" : undefined}>{t("عروض")}</Link>
          </nav>
        )}
        {onOffers ? <section><h2 className="sr">{t("عروض")}</h2><div className="list">{offers.map((p) => <ProductRow key={p.id} product={p} />)}</div></section> : <>
        <section><h2>{t(featuredTitle[store.featuredBy])}</h2><div className="list">{featuredProducts(store).map((p) => <ProductRow key={p.id} product={p} />)}</div></section>
        {rest.length > 0 && <section><h2>{t(`باقي ${categoryById(store.categoryId)!.list}`)}</h2><div className="list">{rest.map((p) => <ProductRow key={p.id} product={p} />)}</div></section>}
        </>}
      </main>
    </>
  );
}
