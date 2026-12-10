# Source field/action review input — candidate, not approval

## Historical state is preserved
`contracts/unicode-provenance.json` and its exact snapshot still say UNKNOWN_FOR_FIXED_14.0.0_DISTRIBUTION; public_display/redistribute_product remain false. Owner deployment authorization is not third-party permission. Nothing in preview overwrites historical sources or claims legal approval.

## Official new evidence
Raw official files and UTC retrieval times, status, final URL and SHA256 are in `sources/retrieval.json`. Read their full bodies, not merely this summary:
- Unicode 14.0.0 UCD ReadMe retains ©2021 and links `https://www.unicode.org/terms_of_use.html`.
- That official terms URL now redirects to copyright.html (200). Its definition includes computer data files under `https://www.unicode.org/Public/`, excluding PDF charts/reports, and says all Unicode Data Files/Software are subject to Unicode License v3 unless specifically indicated otherwise at release/in file/other documentation.
- Current `https://www.unicode.org/license.txt` is archived verbatim, Copyright ©1991–2026 Unicode, Inc.; SHA equals the earlier preserved notice. Permission conditions require notice with copies or associated documentation; disclaimer and no-promotion-name condition remain intact.

This is stronger present-day applicability evidence, but is NOT a recovered 2021 license text or exhaustive exception audit. The unchanged 63-byte `contracts/unicode-3164-row.txt` has no license header. Independent reviewer must decide whether current terms plus the version ReadMe sufficiently cover these exact two historical fields and actions. Author does not mark ALLOW.

## Exact shipped fields/actions
1. `code_point_hex=3164`: shown in tool, static copy and generated summaries; UTF code-point formatting/computation performed by original JS. Payload is `String.fromCodePoint(0x3164).repeat(n)`, not copied UnicodeData content.
2. `official_name=HANGUL FILLER`: shown as human-readable Hangul Filler and uppercase formal name; inspector recognizes only this known character. No bulk names lookup or complete database distributed.
3. Actions proposed: Internet HTML/JS display and redistribution as browser static assets on exclusive workers.dev preview, not just local use. Noindex does not waive source obligations.
4. Associated documentation: complete current V3 notice embedded verbatim (HTML escaping only) in `/terms#unicode-notice`, linked in footer of all four pages. Version/source/limited-field explanation precedes it. Raw UnicodeData row is audit-only, NOT served. Fonts/charts/logos/competitor assets are absent.
5. Local authored HTML/CSS/JS and frozen copy now used for Owner-authorized preview; no public open-source grant asserted. Historical asset ledger's private scope remains historical, not rewritten.

## Unresolved, with safe alternative
- Historical license/exception applicability for `official_name` and associated redistribution remains PENDING_INDEPENDENT_DECISION (historical UNKNOWN retained). If insufficient: independent reviewer should REQUEST_CHANGES/NO_GO, not bless because the notice exists.
- Narrow alternative is a versioned numeric-only preview with original label `U+3164`, dropping `official_name`, Hangul Filler prose, and known-name output across static HTML, copy module and inspector. That would require a new data/copy adapter, expected-schema/version boundary and focused regressions; NOT silently implemented or claimed complete here. Merely hiding the name in one page is not removal from shipped JS. If even numeric payload cannot be cleared, hold deployment entirely.
- No supplier/logo/font or competitor prose permission is inferred from Unicode terms.

## Hosting evidence and Owner gaps
Cloudflare privacy official extracted full page is archived with source URL/cache timestamp/hash in `sources/extract-provenance.json`; direct raw urllib was 403, not misreported as raw 200. It separates End Users from Cloudflare's own Website Visitors, and says customer sites need their own policies. Its metadata/international-processing/retention discussion does not establish this account's exact settings or a universal retention period. Our candidate says may-process and does not transplant the Cloudflare company address/contact as our operator.

**Non-retrievable Owner facts needing a decision if the reviewer regards them mandatory even for preview:**
- Publicly discloseable real operator individual/entity name (hunter is only the given alias).
- Relevant operator country/location, and address only if required by applicable regime.
- Verified working public email/contact/request channel; existing user memory or another project's mailbox is NOT authorization for this project.
- Intended preview audience/regions and an applicable privacy-rights request handling process, if required.
- Account/platform request retention, access/processing locations and contractual basis still need account-specific confirmation before any firm promise.

No false identity/address/email is fabricated. No forms, analytics, payments or real-input collection added. Preview four-page text explicitly admits the missing public contact and independent review may refuse deployment. This document does not make those gaps acceptable by itself.

## Reviewer contract
Real content-lab must load `student-site-compliance-pipeline` and `student-site-qa-acceptance`, write `preview/review/ack.md` first, then only `preview/review/**`. Recheck field/action/notice, source exception limits, hosting disclosure, legal identity/contact gaps, Internet/noindex boundary, permissions/negative tests. Verdict only PREVIEW_PREDEPLOY_GO, REQUEST_CHANGES or NO_GO; block precisely for indispensable Owner-only facts. Do not self-authorize deployment, edit implementation/upstream, promote UNKNOWN to historical ALLOW, or launch a downstream card. After any approved later deployment, a separate real-URL/version/headers/mobile/copy/network independent online QA remains required.
