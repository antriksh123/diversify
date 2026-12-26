import type { Metadata } from "next";
import "./globals.css";
import TopNav from "@/components/TopNav";
import DisclaimerBanner from "@/components/DisclaimerBanner";
import LaunchingSoonModal from "@/components/LaunchingSoonModal";

export const metadata: Metadata = {
  title: "Diversify — Indian IPO Scorecards, Market News & Portfolio Tracker",
  description:
    "Structured Indian IPO KPI scorecards, filing-cited disclosures, IPO news, and allotment portfolio tracking compiled from public SEBI, DRHP, RHP, and stock exchange filings.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-canvas text-ink antialiased">
        <LaunchingSoonModal />
        <TopNav />
        <div className="flex-1">{children}</div>
        <DisclaimerBanner />
      </body>
    </html>
  );
}
