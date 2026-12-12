// P-C4 and P-C9: the words of a failed request, in one place (replaces `problemText` in components/load-problem.tsx and `plainProblem` in lib/m71.ts once the
// screens are wired, stage 2). The network is the network only for a request that never got an answer; a 429 says how long to wait; anything else that the
// server answered is our side.
import { RequestError } from "../api.ts";
import { COPY, waitText } from "../copy.ts";
import { PENDING } from "../copy-documents.ts";
import { ZX_COPY } from "../copy-zx.ts";

/** `link`: the page was opened from an emailed link (its 429 words say to open the link again); else a signed-in page (07-ZX X25). */
export function problemText(e: unknown, o: { link: boolean } = { link: false }): string {
  if (!(e instanceof RequestError) || e.code === "network") return COPY.network;
  if (e.status === 429) {
    const wait = waitText(e.retryAfterS);
    return o.link ? PENDING.linkRateLimited(wait) : ZX_COPY.rateLimitedSignedIn(wait);
  }
  return COPY.server;
}
