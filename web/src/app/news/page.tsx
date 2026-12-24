import { getMarketNews } from "@/lib/data";
import NewsClient from "@/components/NewsClient";

export default async function NewsPage() {
  const items = await getMarketNews();
  return <NewsClient items={items} />;
}
