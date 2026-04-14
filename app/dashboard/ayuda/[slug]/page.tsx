import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DASHBOARD_HELP_ARTICLES, getHelpArticle, getHelpSlugs } from '@/lib/dashboard-help-content'

type Props = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return getHelpSlugs().map((slug) => ({ slug }))
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const article = getHelpArticle(slug)
  if (!article) return { title: 'Ayuda' }
  return { title: `${article.title} — Ayuda` }
}

export default async function AyudaArticlePage({ params }: Props) {
  const { slug } = await params
  const article = getHelpArticle(slug)
  if (!article) notFound()

  return (
    <article className="mx-auto max-w-2xl space-y-8">
      <div>
        <Button variant="ghost" size="sm" className="-ml-2 mb-4 h-8 gap-1 text-muted-foreground" asChild>
          <Link href="/dashboard/ayuda">
            <ArrowLeft className="h-4 w-4" />
            Todas las guías
          </Link>
        </Button>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">{article.title}</h1>
        <p className="mt-2 text-muted-foreground">{article.summary}</p>
        {article.href ? (
          <p className="mt-4">
            <Button variant="outline" size="sm" asChild>
              <Link href={article.href}>
                Ir al módulo
                <ChevronRight className="ml-1 h-4 w-4 opacity-70" />
              </Link>
            </Button>
          </p>
        ) : null}
      </div>

      <div className="space-y-8 border-t border-border pt-8">
        {article.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-lg font-semibold text-foreground">{section.heading}</h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
              {section.paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            {section.tips && section.tips.length > 0 ? (
              <ul className="mt-4 list-inside list-disc space-y-1.5 rounded-md border border-border bg-muted/40 px-4 py-3 text-sm text-foreground">
                {section.tips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>

      <nav className="border-t border-border pt-6 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">Otras guías</p>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
          {DASHBOARD_HELP_ARTICLES.filter((a) => a.slug !== article.slug).map((a) => (
            <li key={a.slug}>
              <Link href={`/dashboard/ayuda/${a.slug}`} className="text-primary hover:underline">
                {a.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </article>
  )
}
