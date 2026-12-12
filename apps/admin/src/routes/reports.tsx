// The reports section (M5.5b; ADM-REP-04, ADM-REP-07, ADM-INV-17): GST exports, the sales register, the EDF list and export realisation, for the
// Owner and the Accountant (`reports.finance`; the GST files need `exports.gst`, a fresh code on every page the server reads). One lazy chunk: the gst
// core (`@techaust/core/gst`, SPA only, LD16) is fetched only when a report opens.
// M7.3 (ADM-REP-01, -02, -03, -05, -06): the management reports, each for the roles of its matrix action: Revenue and collections and Outstanding and ageing
// (`reports.finance`: the Owner and the Accountant), Pipeline and win rate (`reports.pipeline`: the Owner and Sales), Care plan hours (`reports.delivery`: the
// Owner and Staff). `/reports` opens the first report the role may read. The charts are their own chunk (components/chart), loaded with these screens.
//
// Design: the reports share one frame, a row of links under the title (the section's own index, the rail's 45° cut on the current one), and one
// device from the accounts they serve: a figure that closes a list stands on a double rule, as a ledger's total does. Nothing else is decorated.
import "../reports.css";
import type { ReactNode } from "react";
import { Navigate, useParams } from "react-router";
import { LazyPart, lazyNamed } from "../components/lazy.tsx";
import { NoAccess, NotFound } from "../components/states.tsx";
import { allowed } from "../lib/access.ts";
import { REPORTS, REPORTS_COPY, type ReportKey } from "../lib/reports.ts";
import { useUser } from "../session.tsx";

// admin-10 b3 (NFR-3): each report loads when it is opened (the payments register alone brought the Payments panel and its dialogs)
const AgeingReport = lazyNamed(() => import("./reports/ageing.tsx"), "AgeingReport");
const CareHoursReport = lazyNamed(() => import("./reports/care-hours.tsx"), "CareHoursReport");
const EdfReport = lazyNamed(() => import("./reports/edf.tsx"), "EdfReport");
const GstExports = lazyNamed(() => import("./reports/gst.tsx"), "GstExports");
const PaymentsRegister = lazyNamed(() => import("./reports/payments.tsx"), "PaymentsRegister");
const PipelineReport = lazyNamed(() => import("./reports/pipeline.tsx"), "PipelineReport");
const RealisationReport = lazyNamed(() => import("./reports/realisation.tsx"), "RealisationReport");
const RefundsRegister = lazyNamed(() => import("./reports/refunds.tsx"), "RefundsRegister");
const RevenueReport = lazyNamed(() => import("./reports/revenue.tsx"), "RevenueReport");
const SalesRegister = lazyNamed(() => import("./reports/sales-register.tsx"), "SalesRegister");

export function Component() {
  const { report } = useParams();
  const user = useUser();
  const mine = REPORTS.filter((r) => allowed(user.role, r.action));
  const first = mine[0];
  if (!first) return <NoAccess what={REPORTS_COPY.group} />;
  if (report === undefined) return <Navigate to={first.path} replace />;
  const entry = REPORTS.find((r) => r.key === report);
  if (!entry) return <NotFound />;
  if (!allowed(user.role, entry.action))
    return <NoAccess what={entry.label} crumbs={[{ label: REPORTS_COPY.group, to: "/reports" }]} />;
  const screens: Record<ReportKey, () => ReactNode> = {
    revenue: () => <RevenueReport />,
    ageing: () => <AgeingReport />,
    pipeline: () => <PipelineReport />,
    "care-hours": () => <CareHoursReport />,
    gst: () => <GstExports />,
    "sales-register": () => <SalesRegister />,
    edf: () => <EdfReport />,
    realisation: () => <RealisationReport />,
    payments: () => <PaymentsRegister />,
    refunds: () => <RefundsRegister />,
  };
  return <LazyPart>{screens[entry.key]()}</LazyPart>;
}
