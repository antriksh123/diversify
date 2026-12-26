import { getIpoList, getMarketNews } from "@/lib/data";
import AdminDashboardClient from "@/components/AdminDashboardClient";

export default async function AdminPage() {
  const [ipos, news] = await Promise.all([getIpoList(), getMarketNews()]);
  return (
    <AdminDashboardClient totalIpos={ipos.length} totalNews={news.length} />
  );
}
