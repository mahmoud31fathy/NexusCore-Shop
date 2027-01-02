import { Logo } from "@/components/logo";
import { ProductTile, TopBar } from "@/components/ui";
import { combos, discounted } from "@/lib/catalog";
import { loadCatalog } from "@/lib/db";
import { getT } from "@/lib/prefs-server";

export const generateMetadata = async () => ({ title: (await getT())("عروض") });

export default async function Offers() {
  const t = await getT();
  await loadCatalog();
  const deals = discounted();
  return (
    <>
    <TopBar title={t("عروض")} />
    <main className="page wide">
      <p className="soft">{t("خصومات من المتاجر، وعروض من متجرين في توصيلة واحدة.")}</p>
      {deals.length > 0 && <section className="combo-section"><h2>{t("عروض كاتشي")}</h2><div className="row four">{deals.map((p) => <ProductTile key={p.id} product={p} />)}</div></section>}
      {combos.map((c) => (
        <section key={c.id} id={c.id} className="combo-section">
          <div className="intro"><span className="pair-logos">{c.stores.map((s) => <Logo key={s.id} id={s.id} />)}</span><div><h2>{c.stores.map((s) => t(s.name)).join(" + ")}</h2><p className="soft">{t(c.about)}</p></div></div>
          <div className="row four">{c.products.map((p) => <ProductTile key={p.id} product={p} />)}</div>
        </section>
      ))}
    </main>
    </>
  );
}
