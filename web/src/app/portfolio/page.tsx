import { getPortfolioSample } from "@/lib/data";
import PortfolioClient from "@/components/PortfolioClient";

export default async function PortfolioPage() {
  const initialHoldings = await getPortfolioSample();
  return <PortfolioClient initialHoldings={initialHoldings} />;
}
