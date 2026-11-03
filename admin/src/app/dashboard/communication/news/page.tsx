import { Newspaper } from "lucide-react"

import { DashboardPageHeader } from "@/components/dashboard-page-header"
import { NewsPublisher } from "@/components/news/news-publisher"
import { PublishedNewsList } from "@/components/news/published-news-list"
import { createDashboardClient } from "@/lib/authz"

export default async function PublishNewsPage() {
  const supabase = await createDashboardClient()
  const { data: news } = await supabase
    .from("news")
    .select(
      "id, title, content, image_url, published_at, created_at, author:profiles(id, name, email)"
    )
    .order("published_at", { ascending: false })

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3 pt-0">
      <DashboardPageHeader
        title="Publish News"
        description="Articles published here appear in the app's news tab."
        icon={<Newspaper className="h-5 w-5" />}
      />

      <NewsPublisher />

      <PublishedNewsList items={(news || []) as Parameters<typeof PublishedNewsList>[0]["items"]} />
    </div>
  )
}
