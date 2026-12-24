import { notFound } from "next/navigation";
import {
  getCompanyScorecardBySlug,
  getIpoList,
  getKpiLearningGuide,
} from "@/lib/data";
import ScorecardClient from "@/components/ScorecardClient";

interface IpoDetailPageProps {
  params: { slug: string };
}

export async function generateStaticParams() {
  const ipos = await getIpoList();
  return ipos.map((ipo) => ({ slug: ipo.slug }));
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
