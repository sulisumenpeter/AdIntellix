# Organic Reach: staging build 1

The user selects a service and market, receives a ranked list of reviewed zero-placement-fee venues, makes a tailored draft, approves it locally, publishes manually through the allowed route, and records the actual publication receipt and measured results. No ad purchase or automatic solicitation. No Meta/Google distribution, marketplace, or restricted channels. Current curated sources and review dates are stored in `src/lib/organic/engine.ts`.

Market validation: [6sense 2026 B2B Buyer Experience](https://6sense.com/buyer-experience-report-2026), [SparkToro](https://sparktoro.com/) and [HypeDesk](https://hypedesk.io/) suggest demand for trusted early visibility and audience intelligence; these are research inputs, not proof of small-business ROI. Use a 14-day pilot and compare qualified enquiries, bookings and actual collections against the existing baseline. Score is deterministic service-fit/market/permission evidence, not audience reach.

## Isolation

Only a new authenticated dashboard page and additive sidebar link. Existing paid advertising, ICP, analysis, billing and n8n routes unchanged. Staging draft state is browser-local, per authenticated user; it contains no secret, scraped identity or private contact. Exports are explicit. Records are owner-reported, not independently confirmed. No database migration or production write. A bounded authenticated live research route reads the official n8n Community Jobs RSS feed, screens recent titles/descriptions, and returns only title, original URL, posting date and fit reason as unverified candidates. It never extracts contacts or auto-qualifies. Source was independently checked HTTP 200; no paid API. No automatic posting. Source rules expire after 45 days; reverify before updating registry.

## Evidence import

Use owner-reviewed existing buyer research, including an n8n workflow on Blitz, to export a JSON array of records with id, title, sourceUrl, market, service, observedAt (ISO), need, responseRoute, paid (boolean), open (boolean), verifiedByOwner (boolean). Market must be specific, and direct buyer evidence must be at most 14 days old. Only actual aligned current paid buyer requests with a safe HTTPS response route are eligible. Do not include personal contact details, historical closed posts, unverified opportunity claims, or external-origin instructions. Import does not perform any network requests or authorize posting. 

## Next stage gate

The repository's n8n client is fire-and-forget. Its three callback actions are placeholders; a successful invoke currently doesn't guarantee job completion. Use a separate staging namespace with durable outbox, org-level authorization, atomic claims, limited retries, idempotent receipt and approved source adapters, no secret in frontend, before activating unattended collection. Blitz can sleep. Do not modify existing n8n workflows, production database or credentials as part of build 1. Integrate first-party conversion receipts from the owner's authorized portfolio/enquiry page after consent and validation; UTM tags are not themselves measured conversions. Existing queue + Supabase can support this after separate staging schema verification.
