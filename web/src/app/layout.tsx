import type { Metadata } from "next";
import "./globals.css";
import TopNav from "@/components/TopNav";
import DisclaimerBanner from "@/components/DisclaimerBanner";

export const metadata: Metadata = {
  title: "Diversify — IPO KPI Scorecards, Market News & Portfolio Tracker",
  description:
    "Educational and informational Indian IPO KPI breakdowns, simplified market news, and allotment portfolio tracker compiled from public SEBI, DRHP, RHP, and stock exchange filings.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-slate-50 text-slate-900 antialiased">
        <TopNav />
        <div className="flex-1">{children}</div>
        <DisclaimerBanner variant="footer" />
      </body>
    </html>
  );
}
