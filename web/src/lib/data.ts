import sampleOutput from "../../data/sample_output.json";
import { CompanyScorecardPayload, KpiLearningGuideEntry } from "./types";
import { KPI_LEARNING_GUIDE } from "./kpi-guide";

/**
 * Data access layer structured so swapping from bundled `web/data/sample_output.json`
 * to Supabase PostgreSQL only requires updating the implementation below.
 */
export async function getCompanyScorecard(): Promise<CompanyScorecardPayload> {
  // Future swap point:
  // if (process.env.NEXT_PUBLIC_SUPABASE_URL) { ...fetch from Supabase... }
  return sampleOutput as CompanyScorecardPayload;
}

export async function getKpiLearningGuide(): Promise<
  Record<string, KpiLearningGuideEntry>
> {
  // Future swap point: query `kpi_learning_guide` table in Supabase.
  return KPI_LEARNING_GUIDE;
}
