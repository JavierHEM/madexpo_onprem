import Link from 'next/link'
import { BookOpen, ChevronRight } from 'lucide-react'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DASHBOARD_HELP_ARTICLES } from '@/lib/dashboard-help-content'

export const metadata = {
  title: 'Ayuda — SIGO Madexpo',
}

export default function AyudaIndexPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground">
          <BookOpen className="h-7 w-7 text-primary" aria-hidden />
          Ayuda del sistema
        </h1>
        <p className="mt-2 text-muted-foreground">
          Guías breves por módulo. Si no ves una opción en el menú, puede estar desactivada para tu usuario.
        </p>
      </div>

      <ul className="space-y-3">
        {DASHBOARD_HELP_ARTICLES.map((a) => (
          <li key={a.slug}>
            <Link href={`/dashboard/ayuda/${a.slug}`} className="block rounded-lg transition-colors hover:bg-muted/50">
              <Card className="border shadow-sm">
                <CardHeader className="flex flex-row items-start gap-3 space-y-0 pb-4">
                  <div className="min-w-0 flex-1">
                    <CardTitle className="text-base font-semibold">{a.title}</CardTitle>
                    <CardDescription className="mt-1.5">{a.summary}</CardDescription>
                  </div>
                  <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                </CardHeader>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
