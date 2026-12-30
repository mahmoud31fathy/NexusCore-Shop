import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { ProductTile, StoreFacts, TopBar } from "@/components/ui";
import { categories, categoryById, featuredProducts, featuredTitle, stores } from "@/lib/catalog";
import { loadCatalog } from "@/lib/db";
import { getT } from "@/lib/prefs-server";

type Props = { params: Promise<{ id: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: (await getT())(categoryById((await params).id)?.name ?? "") });

export default async function CategoryPage({ params }: Props) {
  const category = categoryById((await params).id);
  if (!category) notFound();
  const t = await getT();
  await loadCatalog();
  return (
    <>
      <TopBar title={t(category.name)} />
      <main className="page wide shops">
        <nav className="switch" aria-label={t("الأقسام")}>
          {categories.map((c) => <Link key={c.id} href={`/category/${c.id}`} replace aria-current={c.id === category.id ? "page" : undefined}>{t(c.name)}</Link>)}
        </nav>
        {stores.filter((s) => s.categoryId === category.id).map((s) => (
          <section key={s.id} className="shop" aria-labelledby={s.id}>
            <Link className="shop-head" href={`/store/${s.id}`}>
              <Logo id={s.id} />
              <div>
                <h2 id={s.id}>{t(s.name)}</h2>
                <p className="soft">{t(s.kind)}</p>
                <StoreFacts store={s} />
              </div>
              <span className="more">{t(`كل ${category.list}`)}</span>
            </Link>
            <div className="shop-items">
              <h3>{t(featuredTitle[s.featuredBy])}</h3>
              <div className="row">{featuredProducts(s).map((p) => <ProductTile key={p.id} product={p} />)}</div>
            </div>
          </section>
        ))}
      </main>
    </>
  );
}
