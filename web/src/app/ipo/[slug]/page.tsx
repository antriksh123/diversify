import { notFound } from "next/navigation";
import {
  getCompanyScorecardBySlug,
  getIpoList,
  getKpiLearningGuide,
} from "@/lib/data";
import ScorecardClient from "@/components/ScorecardClient";

// Render newly added IPO slugs on demand once the catalog grows past 30 entries
export const dynamicParams = true;

interface IpoDetailPageProps {
  params: { slug: string };
}

export async function generateStaticParams() {
  const ipos = await getIpoList();
  // Cap pre-rendered static pages so Vercel builds stay fast even with 200+ IPOs
  return ipos.slice(0, 30).map((ipo) => ({ slug: ipo.slug }));
}

export default async function IpoDetailPage({ params }: IpoDetailPageProps) {
  const [data, guideMap] = await Promise.all([
    getCompanyScorecardBySlug(params.slug),
    getKpiLearningGuide(),
  ]);

  if (!data) {
    notFound();
  }

  return <ScorecardClient data={data} guideMap={guideMap} />;
}
