// M2.3 data and machine files: the blog and case-study schemas, RSS, security.txt, legal version data and the
// {{terms:…}} / {{postal_address}} tokens (WEB-BLOG, WEB-WORK, WEB-LEGAL, WEB-SEC, WEB-G-11).
// Runs in Node.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs without types
import * as c from "../../../scripts/web-dist-checks.mjs";
import { addressLines, flags, site } from "../src/config/site";
import { about } from "../src/content/company";
import { legal } from "../src/content/legal";
import { legalPages } from "../src/content/legal-pages";
import { linkableServiceCodes } from "../src/content/services";
import { blogPage } from "../src/content/work-page";
import { blogSchema, istDay, published, readingTime } from "../src/lib/blog";
import { formatLegalDate, LEGAL_SLUGS, validateLegal, versionLine } from "../src/lib/legal";
import { buildRss, buildSecurityTxt } from "../src/lib/machine-files";
import { POSTAL_ADDRESS_PLACEHOLDER, parseTokens, renderPlain } from "../src/lib/tokens";
import { caseStudySchema, publishedCases } from "../src/lib/work";
import { fixturePost } from "./fixtures/blog-post";

const codes = linkableServiceCodes();
const schema = blogSchema(codes);
const post = (over: Record<string, unknown> = {}) => schema.parse({ ...fixturePost.data, ...over });

describe("blog front-matter (WEB-BLOG)", () => {
  it("accepts the fixture and defaults draft to true", () => {
    expect(post().relatedServices).toEqual(["S1"]);
    const { draft: _d, ...noDraft } = fixturePost.data;
    expect(schema.parse(noDraft).draft).toBe(true);
  });

  it("rejects a related service that is not a live service page, and unknown keys", () => {
    expect(() => post({ relatedServices: ["S99"] })).toThrow(/live page/);
    expect(() => post({ surprise: 1 })).toThrow();
    expect(() => post({ date: "not a date" })).toThrow();
  });

  it("excludes drafts and sorts newest first", () => {
    const mk = (id: string, date: string, draft: boolean) => ({ id, data: post({ date, draft }) });
    const list = published([
      mk("a", "2026-01-01", false),
      mk("b", "2026-03-01", false),
      mk("c", "2026-05-01", true),
    ]);
    expect(list.map((p) => p.id)).toEqual(["b", "a"]);
  });

  it("counts reading time as words / 200 rounded up, ignoring code fences", () => {
    expect(readingTime("word ".repeat(200))).toBe(1);
    expect(readingTime("word ".repeat(201))).toBe(2);
    expect(readingTime("")).toBe(1);
    expect(readingTime(`${"word ".repeat(10)}\n\`\`\`\n${"code ".repeat(500)}\n\`\`\``)).toBe(1);
  });

  it("accepts only services that have a page: not S8, S15, S17, and not S3 while its flag is off", () => {
    for (const code of ["S8", "S15", "S17"]) {
      expect(codes).not.toContain(code);
      expect(() => post({ relatedServices: [code] })).toThrow(/live page/);
    }
    if (!flags.S3_DPDP_PAGE) {
      expect(codes).not.toContain("S3");
      expect(() => post({ relatedServices: ["S3"] })).toThrow(/live page/);
    }
    expect(codes).toContain("S1");
  });

  it("shows post dates as the IST day (an early-morning +05:30 time is the same day, not the UTC day before)", () => {
    expect(istDay(new Date("2026-10-23T02:00:00+05:30"))).toBe("2026-10-23");
    expect(new Date("2026-10-23T02:00:00+05:30").toISOString().slice(0, 10)).toBe("2026-10-22"); // the old, UTC answer
    expect(istDay(new Date("2026-10-22T23:00:00Z"))).toBe("2026-10-23");
    expect(istDay(new Date("2026-10-22"))).toBe("2026-10-22");
  });
});

describe("case studies (WEB-WORK)", () => {
  const study = {
    title: "T",
    industry: "Retail",
    size: "10",
    region: "WB",
    problem: "p",
    outcome: "o",
    stack: [],
  };
  it("defaults to a draft, unverified", () => {
    const s = caseStudySchema.parse(study);
    expect(s.draft).toBe(true);
    expect(s.verified).toBe(false);
  });
  it("fails the build for a published case study that is not verified", () => {
    expect(() => caseStudySchema.parse({ ...study, draft: false })).toThrow(/verified: true/);
    expect(() => caseStudySchema.parse({ ...study, draft: false, verified: false })).toThrow(/verified/);
    expect(caseStudySchema.parse({ ...study, draft: false, verified: true }).verified).toBe(true);
  });
  it("shows no draft", () => {
    expect(publishedCases([{ data: { draft: true } }, { data: { draft: false } }])).toHaveLength(1);
  });
});

/** A minimal well-formedness check (no XML package in the repo): balanced, properly nested elements, no stray "&" or "<". */
function wellFormed(xml: string): boolean {
  const body = xml.replace(/^<\?xml[^>]*\?>\s*/, "");
  const stack: string[] = [];
  let i = 0;
  while (i < body.length) {
    const lt = body.indexOf("<", i);
    const text = body.slice(i, lt === -1 ? undefined : lt);
    if (/&(?!(?:amp|lt|gt|quot|apos);)/.test(text) || text.includes(">")) return false;
    if (lt === -1) break;
    const gt = body.indexOf(">", lt);
    if (gt === -1) return false;
    const tag = body.slice(lt + 1, gt);
    if (tag.startsWith("/")) {
      if (stack.pop() !== tag.slice(1).trim()) return false;
    } else if (!tag.endsWith("/")) {
      stack.push((tag.split(/\s/)[0] as string).trim());
    }
    i = gt + 1;
  }
  return stack.length === 0 && /^<[a-z]/.test(body);
}
const unescapeXml = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
const elem = (xml: string, name: string) =>
  unescapeXml(new RegExp(String.raw`<${name}>([\s\S]*?)</${name}>`).exec(xml)?.[1] ?? "");

describe("RSS (valid XML, escaping, empty channel)", () => {
  const posts = [{ id: fixturePost.id, data: post() }];

  it("is valid RSS 2.0 with one item per published post", () => {
    const xml = buildRss(posts);
    expect(wellFormed(xml)).toBe(true);
    expect(xml).toContain('<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">');
    expect(elem(xml, "language")).toBe("en-IN");
    expect(xml).toContain('<atom:link href="https://techaust.com/rss.xml" rel="self"');
    expect(xml.match(/<item>/g)).toHaveLength(1);
    expect(elem(xml, "link")).toBe("https://techaust.com/blog");
    expect(xml).toContain("<link>https://techaust.com/blog/fixture-post</link>");
    expect(xml).toContain('<guid isPermaLink="true">https://techaust.com/blog/fixture-post</guid>');
    expect(xml).toContain("<pubDate>Tue, 01 Sep 2026 00:00:00 GMT</pubDate>"); // RFC 822
  });

  it("escapes markup and ampersands in titles", () => {
    const xml = buildRss(posts);
    expect(xml).toContain("Fixture &lt;post&gt; &amp; &quot;quotes&quot;");
    expect(wellFormed(xml)).toBe(true);
    expect(elem(xml.slice(xml.indexOf("<item>")), "title")).toBe('Fixture <post> & "quotes"');
  });

  it("is a valid empty channel with no published posts", () => {
    const xml = buildRss([]);
    expect(wellFormed(xml)).toBe(true);
    expect(elem(xml, "title")).toBeTruthy();
    expect(xml).not.toContain("<item>");
  });

  it("the checker itself rejects broken XML", () => {
    expect(wellFormed("<a><b></a></b>")).toBe(false);
    expect(wellFormed("<a>Tom & Jerry</a>")).toBe(false);
    expect(wellFormed("<a>ok</a>")).toBe(true);
  });
});

describe("security.txt (WEB-SEC)", () => {
  const now = new Date("2026-10-22T00:00:00Z");
  const days = (n: number) => new Date(now.getTime() + n * 86_400_000).toISOString();

  it("has the four required fields and passes with Expires a year out", () => {
    const text = buildSecurityTxt(days(365));
    expect(text).toContain("Contact: mailto:security@techaust.com");
    expect(text).toContain("Policy: https://techaust.com/security");
    expect(text).toContain("Canonical: https://techaust.com/.well-known/security.txt");
    expect(text).toContain("Preferred-Languages: en");
    expect(c.checkSecurityTxt(text, now)).toEqual([]);
  });

  it("fails when Expires is in the past, over 365 days away (RFC 9116: under a year; was 366 before 2026-10-28), or not a date", () => {
    expect(c.checkSecurityTxt(buildSecurityTxt(days(-1)), now).join()).toContain("in the past");
    expect(c.checkSecurityTxt(buildSecurityTxt(days(366)), now).join()).toContain("more than 365 days");
    expect(c.checkSecurityTxt(buildSecurityTxt(days(365)), now)).toEqual([]);
    expect(c.checkSecurityTxt(buildSecurityTxt("soon"), now).join()).toContain("not an ISO 8601");
  });

  it("fails when any required field is missing", () => {
    for (const field of ["Contact", "Expires", "Policy", "Canonical"]) {
      const text = buildSecurityTxt(days(100))
        .split("\n")
        .filter((l) => !l.startsWith(`${field}:`))
        .join("\n");
      expect(c.checkSecurityTxt(text, now).join()).toContain(`missing the ${field}`);
    }
  });
});

describe("legal page versioning (WEB-LEGAL)", () => {
  const ok = {
    version: "0.1",
    effective: "2026-10-22",
    changes: [{ version: "0.1", date: "2026-10-22", note: "n" }],
  };
  const all = Object.fromEntries(LEGAL_SLUGS.map((s) => [s, ok]));

  it("accepts a complete set and writes the version line", () => {
    const data = validateLegal(all);
    expect(versionLine(data.privacy)).toBe("Version 0.1 · Effective 22 October 2026");
    expect(formatLegalDate("2027-03-05")).toBe("5 March 2027");
  });

  it("fails the build when a page lacks its data, a field, or a change for the current version", () => {
    const { terms: _t, ...missing } = all;
    expect(() => validateLegal(missing)).toThrow(/terms: no version data/);
    expect(() => validateLegal({ ...all, privacy: { ...ok, effective: "22/10/2026" } })).toThrow(/privacy/);
    expect(() => validateLegal({ ...all, cookies: { ...ok, changes: [] } })).toThrow(/cookies/);
    expect(() => validateLegal({ ...all, cookies: { ...ok, version: "0.2" } })).toThrow(/no "changes" entry/);
    expect(() => validateLegal({ ...all, extra: ok })).toThrow(/not a legal page slug/);
  });

  it("checks a built page for the version line and a Changes section", () => {
    const good = "<h2>Changes</h2><p>Version 0.1 · Effective 22 October 2026</p>";
    expect(c.checkLegalPage("privacy.html", good)).toEqual([]);
    expect(c.checkLegalPage("privacy.html", "<h2>Changes</h2>").join()).toContain("Version x.y");
    expect(c.checkLegalPage("privacy.html", "Version 0.1 · Effective 22 October 2026").join()).toContain(
      "Changes",
    );
  });
});

describe("{{terms:…}} and {{postal_address}} tokens", () => {
  it("renders the small-job threshold in both currencies, whole units, no GST", () => {
    const [p] = parseTokens("{{terms:small_job_threshold}}");
    if (p?.kind !== "price") throw new Error("expected a price part");
    expect(p.plain).toBe(true);
    expect(p.inr.amount).toBe(100_000_00);
    expect(p.usd?.amount).toBe(2_000_00);
    expect(renderPlain("Under {{terms:small_job_threshold}}.")).toBe("Under ₹1,00,000.");
  });

  it("fails the build on an unknown terms key", () => {
    expect(() => parseTokens("{{terms:nope}}")).toThrow(/Unknown content token \{\{terms:nope\}\}/);
    expect(() => parseTokens("{{terms:}}")).toThrow(/Unknown content token/);
  });

  it("renders the owner's postal address, or a labelled placeholder while it is empty", () => {
    expect(renderPlain("Write to {{postal_address}}.")).toBe(
      `Write to ${site.postalAddress || POSTAL_ADDRESS_PLACEHOLDER}.`,
    );
    // Every use adds ", India" after the token, so the address itself never ends with the country.
    expect(site.postalAddress).not.toMatch(/India\s*$/);
    expect(POSTAL_ADDRESS_PLACEHOLDER).toMatch(/owner input pending/);
  });

  it("has no {{effective_date}} token any more (the pages print versionLine)", () => {
    expect(() => parseTokens("{{effective_date}}")).toThrow(/Unknown content token/);
  });

  it("keeps the postal-address placeholder in step with the readiness scripts' copy of it", async () => {
    // @ts-expect-error plain .mjs without types
    const shared = await import("../../../scripts/web-shared.mjs");
    expect(shared.POSTAL_PLACEHOLDER_TEXT).toBe(POSTAL_ADDRESS_PLACEHOLDER);
  });
});

describe("RSS description and meta descriptions (07-F, owner-approved)", () => {
  it("uses the /blog description for the RSS channel", () => {
    expect(buildRss([])).toContain(`<description>${blogPage.meta.description}</description>`);
    expect(blogPage.meta.description).toBe(
      "Practical notes on custom software, AI document automation, workflow automation and connecting business systems, from TecHaust.",
    );
    expect(blogPage.meta.description.length).toBeLessThanOrEqual(155);
    // The empty-blog description is gone: /blog is noindex, without a description, until the first post (owner, 2026-12-12).
    expect(blogPage).not.toHaveProperty("metaEmptyDescription");
  });

  it("gives every legal page a description of at most 155 characters, word for word from 07-F", () => {
    expect(legalPages.privacy.meta.description).toBe(
      "What personal data TecHaust Technologies collects and why, who we share it with, how long we keep it, and how to use your rights.",
    );
    expect(legalPages.security.meta.description).toBe(
      "How we protect our systems and how to report a vulnerability: what is in scope, the rules for testing, and our safe harbour for good-faith research.",
    );
    for (const slug of LEGAL_SLUGS) {
      const d = legalPages[slug].meta.description;
      expect(d.length).toBeGreaterThan(0);
      expect(d.length).toBeLessThanOrEqual(155);
    }
  });

  it("checks a built page's description: present, non-empty, at most 155 characters", () => {
    const page = (d: string) => `<head><meta name="description" content="${d}"></head>`;
    expect(c.checkMetaDescription("a.html", page("Fine."))).toEqual([]);
    expect(c.checkMetaDescription("a.html", "<head></head>").join()).toMatch(/no meta description/);
    expect(c.checkMetaDescription("a.html", page("")).join()).toMatch(/no meta description/);
    expect(c.checkMetaDescription("a.html", page("x".repeat(156))).join()).toMatch(/156 characters/);
    expect(c.checkMetaDescription("a.html", page("x".repeat(155)))).toEqual([]);
    // A noindex page (404, /thanks, the empty blog) has none, and fails with one (owner, 2026-12-12; W-17).
    const noindex = '<head><meta name="robots" content="noindex, nofollow"></head>';
    expect(c.checkMetaDescription("404.html", noindex)).toEqual([]);
    expect(
      c
        .checkMetaDescription(
          "blog.html",
          noindex.replace("</head>", '<meta name="description" content="x"></head>'),
        )
        .join(),
    ).toMatch(/noindex page carries no meta description/);
    expect(c.checkMetaDescription("404.html", "<head></head>").join()).toMatch(/no meta description/);
  });

  it("reports a legal page that is missing from the build", () => {
    const dir = mkdtempSync(join(tmpdir(), "legal-"));
    try {
      writeFileSync(join(dir, "privacy.html"), "<h2>Changes</h2>Version 0.1 · Effective 22 October 2026");
      const out = c.checkLegalPages(dir).join("\n");
      expect(out).toContain("terms.html: legal page not built");
      expect(out).not.toContain("privacy.html");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("accessibility statement version (07-A §8)", () => {
  it("is 0.2 with one change entry, 'First published version.'", () => {
    expect(legal.accessibility.version).toBe("0.2");
    expect(legal.accessibility.changes).toEqual([
      { version: "0.2", date: "2026-10-22", note: "First published version." },
    ]);
    // 07-A v0.3 (2026-10-28) moved the privacy notice and the refund policy to 0.2; T6 (07-ZE, 2026-10-31) the website terms; the rest stay
    // at 0.1, but Delivery, which T11 (07-ZE line 16) moved to 0.2 with the deed. The owner's copy of 2026-11-07 moved privacy and terms to 0.3,
    // and the Grievance Officer's title (owner, 2026-12-12) to 0.4.
    expect(legal.privacy.version).toBe("0.4");
    expect(legal["refund-policy"].version).toBe("0.2");
    expect(legal.terms.version).toBe("0.4");
    expect(legal["delivery-policy"].version).toBe("0.2");
  });
});

describe("delivery policy 0.2 (07-ZE line 16 and 'Versions'; T11) [WEB-LEGAL]", () => {
  it("item 5 is line 16 word for word, and the version line and Changes entry are 07-ZE's", () => {
    const items = (legalPages["delivery-policy"]?.blocks ?? []).flatMap((b) =>
      "ol" in b ? b.ol.map((i) => i.text) : [],
    );
    expect(items[4]).toBe(
      "**Access and ownership:** on full payment, we assign the copyright in the work to you as your proposal or estimate states, and sign a deed of assignment.",
    );
    expect(legal["delivery-policy"].changes.at(-1)).toEqual({
      version: "0.2",
      date: "2026-11-01",
      note: "On full payment we sign a deed assigning the copyright to you.",
    });
  });
});

describe("website terms 0.2 (07-ZE lines 13, 14, 15 and 6; T6) [WEB-LEGAL]", () => {
  const terms = legalPages.terms;
  const section = (id: string) => terms?.sections?.find((s) => s.id === id);
  const text = (id: string) =>
    (section(id)?.blocks ?? []).map((b) => ("p" in b ? b.p : "")).filter((p) => p !== "");

  it("its version line and Changes entry are 07-ZE's, word for word", () => {
    expect(legal.terms).toEqual({
      version: "0.4",
      effective: "2026-12-12",
      changes: [
        { version: "0.1", date: "2026-10-22", note: "First published draft." },
        {
          version: "0.2",
          date: "2026-10-31",
          note: "How to accept a proposal or estimate, and that a newer version replaces earlier ones; your rights as a consumer are not limited; arbitration for clients outside India.",
        },
        {
          version: "0.3",
          date: "2026-11-07",
          note: "Removed the sentence about files you upload, as the client portal has no uploads.",
        },
        { version: "0.4", date: "2026-12-12", note: "The Grievance Officer’s title is now Founder and CEO." },
      ],
    });
  });

  it("§7 adds line 13 after the fingerprint sentence; §10 keeps the cap and adds the consumer carve-out (line 14)", () => {
    const [portal] = text("client-portal");
    expect(portal).toMatch(
      /a fingerprint of the document\)\. Accept in the portal is the only way to accept a proposal or estimate; a reply by email isn’t an acceptance\. When we send a newer version, the earlier ones can no longer be accepted\. Validity dates end at midnight India Standard Time \(IST\)\.$/,
    );
    const [liability] = text("liability");
    expect(liability).toContain("is limited to ₹10,000.");
    expect(liability).toMatch(
      /such as liability for fraud, or your rights under the Consumer Protection Act, 2019 \(see Law and courts\)\.$/,
    );
  });

  it("§12 replaces the signed-contract clause with line 15, and line 6 follows as its own paragraph", () => {
    expect(text("law-and-courts")).toEqual([
      "These terms are governed by the laws of India. The courts at **Balurghat, Dakshin Dinajpur, West Bengal** have exclusive jurisdiction, except where your accepted proposal, estimate or signed contract says otherwise (for clients outside India, it provides for arbitration).",
      "If you are a consumer under the Consumer Protection Act, 2019, nothing in these terms limits your rights under that Act, including where you may bring a complaint.",
    ]);
  });
});

describe("privacy 0.3 and terms 0.3 (the owner's copy, 2026-11-07: audit B3 M4, M5, L6; 07-ZR C7) [WEB-LEGAL]", () => {
  const paras = (page: "privacy" | "terms", id: string) =>
    (legalPages[page]?.sections?.find((s) => s.id === id)?.blocks ?? [])
      .map((b) => ("p" in b ? b.p : ""))
      .filter((p) => p !== "");

  it("privacy names what colleagues see, what an erasure keeps, and the portal's real request control", () => {
    expect(paras("privacy", "sharing")).toContain(
      "Other people at your organisation who have client portal access can see your name and job title. If you accept a proposal or estimate, they can also see its acceptance record, which shows your name, email address, IP address and browser.",
    );
    expect(paras("privacy", "retention")).toContain(
      "If you ask us to erase your data, we keep only a scrambled form of your email address for 3 years, so that we don’t email you and can show what you agreed to.",
    );
    const [rights] = paras("privacy", "your-rights").slice(-1);
    expect(rights).toContain(
      "or, if you use the client portal, go to Profile, then Requests, and choose “New request”.",
    );
    expect(rights).not.toContain("Request my data");
    expect(legal.privacy.changes.find((c) => c.version === "0.3")).toEqual({
      version: "0.3",
      date: "2026-11-07",
      note: "What colleagues can see about you in the client portal; what we keep after you ask us to erase your data; how to make a request in the client portal.",
    });
  });

  it("terms §7 no longer mentions uploads", () => {
    const [portal] = paras("terms", "client-portal");
    expect(portal).not.toMatch(/upload/i);
    expect(portal).toMatch(
      /^Access is for authorised contacts of our clients\. Keep sign-in links private and don’t forward them\. \*\*Accepting/,
    );
  });
});

describe("the offices (owner, 2026-12-25: headquarters first, one format)", () => {
  it("every address prints on the same three lines", () => {
    expect(site.offices.map((o) => [o.label, ...addressLines(o.address)])).toEqual([
      ["Headquarters", "Pirozpur, Balurghat", "Dakshin Dinajpur, West Bengal 733133", "India"],
      ["Branch office", "108 Navjeevan Complex, Station Road", "Jaipur, Rajasthan 302006", "India"],
    ]);
  });
});

describe("the founder's title (owner, 2026-12-12: Founder and CEO; privacy 0.4, terms 0.4) [WEB-LEGAL, WEB-ABOUT]", () => {
  it("About names the founder as Founder and CEO", () => {
    expect(about.founder).toEqual({ name: "Rupak Sarkar", role: "Founder and CEO" });
  });

  it("the team lists people by name, role and photo only, never as owners of the proprietorship", () => {
    for (const m of about.members) expect(Object.keys(m)).toEqual(["name", "role", "photo"]);
    expect(JSON.stringify(about)).not.toMatch(/co-?founder|partner,|director/i);
  });

  it("privacy and terms name the Grievance Officer with that title, and no longer as Founder alone", () => {
    const privacy = JSON.stringify(legalPages.privacy);
    const terms = JSON.stringify(legalPages.terms);
    expect(privacy).toContain("Rupak Sarkar, Founder and CEO (Grievance Officer)");
    expect(privacy).toContain("**Rupak Sarkar**, Founder and CEO, TecHaust Technologies");
    expect(terms).toContain("Grievance Officer: Rupak Sarkar, Founder and CEO,");
    for (const page of [privacy, terms]) expect(page).not.toMatch(/Sarkar(\*\*)?, Founder(?! and CEO)/);
    for (const slug of ["privacy", "terms"] as const)
      expect(legal[slug].changes.at(-1)).toEqual({
        version: "0.4",
        date: "2026-12-12",
        note: "The Grievance Officer’s title is now Founder and CEO.",
      });
  });
});
