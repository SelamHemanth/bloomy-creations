import type { Metadata } from "next";
import { getCategories } from "@/lib/data";
import { CategoryTile } from "@/components/store/category-strip";
import { EmptyProducts } from "@/components/store/empty-state";

export const revalidate = 60;
export const metadata: Metadata = { title: "All categories" };

export default async function CategoriesPage() {
  const categories = await getCategories();
  const topLevel = categories.filter((c) => !c.parent_id);

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-4 sm:py-6">
      <h1 className="font-sans text-xl font-bold tracking-tight sm:text-2xl">All categories</h1>
      {topLevel.length === 0 && <EmptyProducts message="Categories will appear here soon." />}
      {topLevel.map((parent) => {
        const children = categories.filter((c) => c.parent_id === parent.id);
        return (
          <section key={parent.id} className="animate-rise">
            <h2 className="mb-3 font-sans text-base font-bold">{parent.name}</h2>
            <div className="stagger grid grid-cols-4 gap-x-3 gap-y-4 sm:grid-cols-6 lg:grid-cols-8">
              {[parent, ...children].map((c, i) => (
                <CategoryTile key={c.id} category={c} style={{ "--i": i } as React.CSSProperties} />
              ))}
            </div>
          </section>
        );
      })}
    </main>
  );
}
