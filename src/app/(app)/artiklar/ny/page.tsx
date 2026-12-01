import { requireAccess } from "@/lib/access";
import { PageHeader } from "@/components/app/page-header";
import { ArticleForm } from "../article-form";
import { loadArticleFormData } from "../form-data";

export const metadata = { title: "Ny artikel" };

export default async function NewArticlePage() {
  const access = await requireAccess("articles.manage");
  const { categories, suppliers } = await loadArticleFormData();
  return (
    <>
      <PageHeader back={{ href: "/artiklar", label: "Artikelregister" }} title="Ny artikel" />
      <ArticleForm canEdit canViewCosts={access.can_view_costs} categories={categories} suppliers={suppliers}
        initial={{ article_number: "", supplier_article_number: null, name: "", category_id: null, subcategory_id: null, supplier_id: null, sale_price_ore: 0, purchase_price_ore: null, vat_rate: 25, unit: "st", est_install_minutes: 0, image_url: null, description: null, internal_notes: null, product_url: null, is_universal: true, is_labor: false, archived: false }} />
    </>
  );
}
