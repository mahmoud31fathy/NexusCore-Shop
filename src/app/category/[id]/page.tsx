import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { ProductTile, StoreFacts, TopBar } from "@/components/ui";
import { categories, categoryById, deals, featuredProducts, featuredTitle, type Store, stores, topRated } from "@/lib/catalog";
import { loadCatalog } from "@/lib/db";
import { getT } from "@/lib/prefs-server";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ sort?: string }> };
const sorts = {
  top: { label: "الأعلى تقييمًا", list: topRated },
  fast: { label: "الأسرع", list: (list: Store[]) => [...list].sort((a, b) => a.minutes[1] - b.minutes[1]) },
  deals: { label: "عليها خصم", list: (list: Store[]) => deals().flatMap(({ store }) => (list.includes(store) ? store : [])) },
};
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: (await getT())(categoryById((await params).id)?.name ?? "") });

export default async function CategoryPage({ params, searchParams }: Props) {
  const category = categoryById((await params).id);
  if (!category) notFound();
  const t = await getT();
  await loadCatalog();
  const { sort } = await searchParams;
  const chosen = sort === "fast" || sort === "deals" ? sort : "top";
  const shops = sorts[chosen].list(stores.filter((s) => s.categoryId === category.id));
  return (
    <>
      <TopBar title={t(category.name)} />
      <main className="page wide shops">
        <nav className="switch" aria-label={t("الأقسام")}>
          {categories.map((c) => <Link key={c.id} href={`/category/${c.id}`} replace aria-current={c.id === category.id ? "page" : undefined}>{t(c.name)}</Link>)}
        </nav>
        <nav className="chips sort" aria-label={t("ترتيب المتاجر")}>
          {Object.entries(sorts).map(([id, { label }]) => <Link key={id} href={`?sort=${id}`} replace scroll={false} aria-current={id === chosen ? "true" : undefined}>{t(label)}</Link>)}
        </nav>
        {!shops.length && <p className="soft">{t("لا توجد عروض في هذا القسم الآن.")}</p>}
        {shops.map((s) => (
          <section key={s.id} className="shop" aria-labelledby={s.id}>
            <Link className="shop-head" href={`/store/${s.id}`}>
              <Logo id={s.id} />
              <div>
                <h2 id={s.id}>{t(s.name)}</h2>
                <p className="soft">{t(s.kind)}</p>
                <StoreFacts store={s} />
              </div>
              <span className="more">{t(`عرض ${category.list}`)}</span>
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
