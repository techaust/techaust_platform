// 07-ZX (docs/07-content-appendix/ZX-portal-10.md): the portal-10 lines [POR-06, ADM-PROP-07], approved by the owner word for word on 2026-12-12 (X1–X22 at
// 16:05 IST, X23–X24 at 16:15 IST, X25–X26 at 16:35 IST). One switch for the page (the copy-zf.ts pattern): a line added later and not yet approved goes
// under its own switch, marked "[Placeholder] " until the owner says yes. copy-zx.test.ts reads the page, so a change made there and not here fails.
// The builder added the keys the logic needs (X12, X13, X18, X19, X23–X26); the designer the screens' lines (X1–X11, X14–X17, X21, X22).

export const APPROVED_07ZX = true;
const ZX = (line: string): string => (APPROVED_07ZX ? line : `[Placeholder] ${line}`);

export const ZX_COPY = {
  /** X1: Home, the button on each row of "Invoices to pay" (it opens the document's page, where every way to pay is). */
  viewAndPay: ZX("View and pay"),
  /** X2: Home, the links under the money and the projects sections. */
  allInvoices: ZX("All invoices"),
  allProjects: ZX("All projects"),
  /** X3: the empty Projects list (Home and the Projects page), in the one empty-list pattern. */
  projectsEmpty: ZX("No projects yet. Your projects and their milestones appear here once we start work."),
  /** X3: Home's empty receipts, the Receipts page's own line. */
  receiptsEmpty: ZX("No receipts yet. You get one for every payment we confirm."),
  /** X4: a project whose start date is after today (IST); "Started {date}" stays for the rest. */
  startsOn: (date: string) => ZX(`Starts ${date}`),
  /** X5: the line at the top of every form ("I've paid", Profile › Your details, New request; docs/06 §5.4). */
  formIntro: ZX("All fields are needed unless marked optional."),
  /** X6: New request, the Details label for a kind whose details aren't needed. */
  detailsOptional: ZX("Details (optional)"),
  /** X7: the notice after a request is sent, with its reply date (07-ZR C1), or without one. */
  requestSentBy: (date: string) => ZX(`Request sent. We'll reply by email by ${date}.`),
  requestSent: ZX("Request sent."),
  /** X8: New request, the dialog's question (the legend of the kinds). */
  requestQuestion: ZX("What do you need?"),
  /** X9: the pay dialog's title (its question stays as the label of the amount choice). */
  payTitle: (number: string) => ZX(`Pay ${number}`),
  /** X10: Profile, the hint under Save while nothing has changed. */
  saveHint: ZX("Change a detail to save."),
  /** X11: the return page's heading (and tab title) by outcome. */
  returnTitle: {
    paid: ZX("Payment received"),
    checking: ZX("Checking your payment"),
    notCompleted: ZX("Payment not completed"),
    tooMany: ZX("Too many attempts"),
    paypalDown: ZX("PayPal isn't available"),
  },
  /** X14: the heading of an emailed invoice or proposal link that has ended. */
  linkEndedTitle: ZX("This link no longer works"),
  /** X52: the text under that heading, without the heading's sentence again (the full line stays where it shows on its own). */
  linkEndedBody: ZX(
    "Sign in to your client portal to see your invoices, or ask us for a new link at contact@techaust.com.",
  ),
  offerLinkEndedBody: ZX(
    "Sign in to your client portal to see your proposals and estimates, or ask us for a new link at contact@techaust.com.",
  ),
  /** X15: a proposal opened from an email link that can no longer be accepted (accepted, or replaced by a newer version). */
  offerLinkDecided: ZX("You opened this from an email link. Sign in to see everything we've sent you."),
  /** X16: a sign-in link that is incomplete or wrong. */
  badSignInTitle: ZX("This sign-in link doesn't work"),
  badSignInBody: ZX(
    "It may have expired, been used already, or been cut short by your email app. Request a new link.",
  ),
  /** X17: the security check on the sign-in page can't load, shown in its box at once, with a Reload button. */
  checkCantLoad: ZX(
    "The security check couldn't load. Reload the page, or allow this site in your content blocker, then request your link.",
  ),
  /** X21: the label before acceptance (now "Accepted by"). */
  acceptingAs: ZX("Accepting as"),
  /** X22, for screen readers: the portal's menu, and an invoice's lines table. */
  navName: ZX("Portal sections"),
  linesCaption: ZX("Items on this invoice"),
  payReturn: {
    /** X12: the signed-out return page after PayPal, PayPal down (the signed-in page keeps 07-ZN's line). */
    paypalOtherWay: ZX("Open the link in our email again to pay another way."),
    /** X12: the signed-out return page after PayPal, the order expired. */
    paypalStartAgain: ZX("Open the link in our email again to start a new payment."),
  },
  status: {
    /** X13: an online payment still being checked, or a proforma paid online whose tax invoice is still to come. */
    processing: ZX("Processing"),
  },
  /** X13: the quieter balance line beside "Processing"; `amount` as the page formats money. */
  balanceAfterConfirm: (amount: string) => ZX(`Balance due after we confirm: ${amount}`),
  /** X18: signed in, an invoice's PDF or a receipt that can't be found. */
  pdfMissing: ZX("This PDF isn't available right now. Reload the page, or ask us at contact@techaust.com."),
  /** X19: a proposal's PDF or acceptance certificate that can't be found. */
  offerDocGone: ZX("This document is no longer available. Ask us at contact@techaust.com if you need it."),
  /** X23: the one press on an emailed "View & pay" link before the document shows (owner's Q1 A). */
  openDocument: ZX("Open document"),
  /** X24: the line above that button. */
  openLede: ZX(
    "Your document from TecHaust Technologies is ready. Press the button to see it on this device.",
  ),
  /** X25: signed in, too many requests from one network; `wait` as `waitText` words it ("a minute"). */
  rateLimitedSignedIn: (wait: string) =>
    ZX(`Too many requests from this network. Wait ${wait}, then reload the page.`),
  /** X26: New request, details with a character the server refuses (control characters pasted from a PDF). */
  detailsInvalid: ZX("The details have a character we can't accept. Remove it and try again."),
} as const;
