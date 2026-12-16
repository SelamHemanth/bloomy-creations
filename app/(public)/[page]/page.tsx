import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPageBySlug, getSettings } from "@/lib/data";
import { instagramDmUrl, whatsappUrl } from "@/lib/instagram";
import { InstagramIcon, WhatsAppIcon } from "@/components/icons";

export const revalidate = 60;

export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page: slug } = await params;
  const page = await getPageBySlug(slug);
  if (!page) return {};
  return { title: page.title, description: page.content.slice(0, 160), alternates: { canonical: `/${page.slug}` } };
}

/** Plain-text content: blank lines separate paragraphs, a short line followed by text becomes a heading. */
function renderContent(content: string) {
  return content
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block, i) => {
      const [first, ...rest] = block.split("\n");
      const isQuestion = rest.length > 0 && first.length < 90 && /[?:]$/.test(first.trim());
      if (isQuestion) {
        return (
          <div key={i} className="animate-rise rounded-2xl border bg-card p-4" style={{ animationDelay: `${i * 40}ms` }}>
            <h2 className="font-sans text-base font-semibold">{first}</h2>
            <p className="mt-1 whitespace-pre-line text-muted-foreground">{rest.join("\n")}</p>
          </div>
        );
      }
      return (
        <p key={i} className="animate-rise whitespace-pre-line" style={{ animationDelay: `${i * 40}ms` }}>
          {block}
        </p>
      );
    });
}

export default async function ContentPage({ params }: Props) {
  const { page: slug } = await params;
  const [page, settings] = await Promise.all([getPageBySlug(slug), getSettings()]);
  if (!page) notFound();

  return (
    <main className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
      <h1 className="animate-rise mb-6 text-3xl font-bold sm:text-4xl">{page.title}</h1>
      <div className="space-y-4 text-[15px] leading-relaxed text-foreground/85">{renderContent(page.content)}</div>

      {page.slug === "contact" && (
        <div className="animate-rise mt-8 grid gap-3 sm:grid-cols-2">
          <a
            href={instagramDmUrl(settings.instagram_username)}
            target="_blank"
            rel="noreferrer"
            className="pressable flex items-center gap-3 rounded-2xl bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] p-4 text-white shadow-md transition hover:shadow-lg"
          >
            <InstagramIcon className="size-7" />
            <span>
              <span className="block font-semibold">Message on Instagram</span>
              <span className="block text-sm opacity-90">@{settings.instagram_username}</span>
            </span>
          </a>
          {settings.show_whatsapp && settings.whatsapp_number && (
            <a
              href={whatsappUrl(settings.whatsapp_number)}
              target="_blank"
              rel="noreferrer"
              className="pressable flex items-center gap-3 rounded-2xl bg-[#25D366] p-4 text-white shadow-md transition hover:shadow-lg"
            >
              <WhatsAppIcon className="size-7" />
              <span>
                <span className="block font-semibold">Chat on WhatsApp</span>
                <span className="block text-sm opacity-90">{settings.whatsapp_number}</span>
              </span>
            </a>
          )}
        </div>
      )}
    </main>
  );
}
