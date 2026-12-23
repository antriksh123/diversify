import { getCompanyScorecard, getKpiLearningGuide } from "@/lib/data";
import ScorecardClient from "@/components/ScorecardClient";

export default async function HomePage() {
  const [data, guideMap] = await Promise.all([
    getCompanyScorecard(),
    getKpiLearningGuide(),
  ]);

  return <ScorecardClient data={data} guideMap={guideMap} />;
}
