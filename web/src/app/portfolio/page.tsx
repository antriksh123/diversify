import { getIpoList, getPortfolioSample } from "@/lib/data";
import PortfolioClient from "@/components/PortfolioClient";

export default async function PortfolioPage() {
  const [initialHoldings, allIpos] = await Promise.all([
    getPortfolioSample(),
    getIpoList(),
  ]);
  return <PortfolioClient initialHoldings={initialHoldings} allIpos={allIpos} />;
}
