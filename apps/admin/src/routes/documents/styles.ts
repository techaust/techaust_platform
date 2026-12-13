// The styles the proposal, estimate and invoice screens share (M4.3, M5.1): the M3.2 panels (leads.css), the M3.3 strip and tables (clients.css), the
// projects' parts, the M4.1 schedule bar (catalogue.css) and documents.css. Its own module (admin-10 b4, NFR-3), so the invoice screens load these styles
// without the proposal screens' code (they imported routes/documents/parts.tsx, and with it lib/documents.ts, for the styles alone).
import "../../leads.css";
import "../../clients.css";
import "../../projects.css";
import "../../catalogue.css";
import "../../documents.css";
