# Security policy

This repository is the code that runs techaust.com, the client portal and the admin. This policy is based on the one published at [techaust.com/security](https://techaust.com/security) (approved copy, 07-F); it adds the GitHub reporting route, the repository's code in scope and the supported versions.

## Reporting a vulnerability

Please report privately, never in a public issue, pull request or discussion. Use either:

- **GitHub:** [report a vulnerability](https://github.com/techaust/techaust_platform/security/advisories/new) (private vulnerability reporting), or
- **Email:** security@techaust.com

Include:

- what you found;
- where (URL or endpoint, or file and line);
- steps to reproduce;
- any proof-of-concept.

We acknowledge within 3 business days.

## Scope

**In scope:**

- techaust.com
- portal.techaust.com
- admin.techaust.com (the login page only; no brute-force attempts)
- hooks.techaust.com
- the code in this repository

**Out of scope:**

- third-party services we use (Cloudflare, Razorpay, Stripe, PayPal, Google, Zoho);
- denial-of-service, spam, social engineering and physical attacks.

## Rules

- Test only against your own accounts and data.
- If you see anyone else's personal data, stop and tell us. Don't access, change or keep it.
- Give us 90 days to fix the issue before you disclose it publicly.

## Safe harbour

If you act in good faith and follow this policy, we will treat your research as authorised, we won't pursue or support legal action against you, and we'll work with you to fix the issue quickly. This policy can't bind third parties or the authorities. We don't offer paid bounties at this time. You may also report through CERT-In's vulnerability disclosure programme.

## Supported versions

Only the latest code is supported: fixes land on `main` and reach production at the next owner-approved deploy. There are no other supported versions.

Machine-readable contact: [security.txt](https://techaust.com/.well-known/security.txt) (RFC 9116).
