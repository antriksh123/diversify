import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Stock & IPO KPI Scorecard | Educational Filing Breakdown",
  description:
    "Educational and informational KPI scorecard compiled from public SEBI, DRHP, RHP, and stock exchange filings.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
