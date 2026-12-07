# Tracelings

Astro + Preact + Tailwind on Vercel. Pushing to `main` deploys to production.

For any UI work, follow DESIGN.md and docs/design.md strictly.

- Growth runs follow `docs/growth-playbook.md`; copy follows `docs/content-guide.md`.
- Never change prices, checkout, Square, webhooks, email delivery or env vars as part of a design change.
- Before a UI PR: `npm run build`, then `npx impeccable detect .vercel/output/static` and `node scripts/qa/seo-diff.mjs <main-build> .vercel/output/static`.
