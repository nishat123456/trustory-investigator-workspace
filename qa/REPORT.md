# TruStory Engineering QA

Checked November 22, 2026 against the updated preview `http://127.0.0.1:4175`. Status: the connected local website, presentation deck and scroll-driven showcase workflows pass. This does not establish DPS acceptance of the full PoC or production readiness.

## Executed Results

- `npm run test:coverage`: 23 passed, 0 failed. Core/schema, manual claim comparison and loopback HTTP server tests.
- Instrumented line coverage: core.js 100%, server.js 73.24%, combined instrumented files 89.27%; branch coverage 83.48%. This excludes browser app.js and sw.js coverage and is not whole-product coverage.
- `npm run test:website`: 79 checks passed, 0 failed, using isolated headless Chrome via Playwright. The run covers the Command Center first screen, module navigation, legacy-panel isolation, case-selection handoff into the legacy review workspace, the mobile workspace selector and the original comparison workflows.
- `npm run test:showcase`: 25 checks passed, 0 failed across desktop, tablet and mobile viewports; handoffs, synthetic/advisory boundaries, value model, scroll progress and proposed AWS labels verified.
- Real local `/api/aws/status`: expected account and `msaih_IsbUsersPS` role connected in `us-east-1`; `cloudProcessing: false`. No cloud job or upload started.
- Product screenshot refresh ran from the actual local comparison workflow and saved two WebP assets.
- `node tests/presentation.cjs`: 59 presentation checks passed, 0 failed across 1920x1080, 1280x720, 768x1024, 375x667 and 667x375; speaker notes navigation, viewport/Escape-close behavior and keyboard control handling verified.

## Responsive And Visual

Tested viewports: 1440x1000, 1920x1080, 1024x768, 768x1024, 390x844, 375x667 and 320x568. Checks passed for page/workspace overflow, fitted brand title, loaded product image and a visible start of the next section. Screenshots of desktop/mobile hero and mobile workspace were manually inspected. Canvas samples were nonblank and separate frame/pause checks passed. A first new-design run had 52 passes and one image-load timing failure at a picture breakpoint; the image was present in the screenshot. Added an explicit image-load wait, then reran to the final passing result.

## Workflows Tested

- Bundled synthetic conflict renders; NASA control has no authored conflict.
- Source link opens the statement panel; public source points to NASA.
- Review notes and decisions survive reload; search has an empty state.
- JSON export includes selected case/review; invalid import produces an error.
- Tabs support keyboard arrow navigation; presentation mode enters/exits.
- Service-worker reload works offline after successful initial installation, including changing a bundled case and opening its comparison.
- Presentation deck registers the service worker, caches the deck shell and product screenshot, and reloads the live-demo slide offline after the initial install.
- Scroll-driven showcase renders the source-card story, workflow stage, comparison board, editable illustrative model, proposed AWS architecture and final next-gates section without horizontal overflow.
- Illustrative canvas changes frames, and pause freezes it.
- No runtime page errors in the main workflow.
- AWS has no request on page load/settings open. Mocked connected, expired, server-failure and offline states are handled; cloud-processing-off badge remains visible.
- Server allowlist, security headers, foreign Host/Origin rejection, write-method rejection, no-body HEAD, identity cache, concurrent request sharing and sanitized/retryable probe failures.
- Core rejects reserved identifiers, unsafe source URLs, duplicate IDs, invalid offsets and more than 300 annotated claims per case.

## Boundaries And Remaining Tests

AWS browser states use mocks, separately from the live endpoint identity check. The current local profile metadata is present but the SSO token is expired, so real renewal, effective IAM permissions and billing controls are not audited. The CLI subprocess and server startup branches are not fully covered by unit tests.

No full screen-reader/axe audit, measured Core Web Vitals, cross-browser matrix, exhaustive click-path audit, production penetration test or DPS usability acceptance session was performed. Media attachment playback/hash, successful arbitrary-case imports, all storage-denial/quota paths, every clear/presentation edge case and service-worker upgrade behavior need broader coverage. Current motion tests establish frame changes and pause, not comprehensive vestibular/accessibility conformance.

There is no automatic transcription/comparison pipeline or recording-backed accuracy evaluation. Passing these checks does not imply transcription accuracy, comparison precision/recall, correct recording attribution, complete chain of custody or readiness for private/live data.

Generated screenshots and `website-results.json` remain local/ignored; only this report is retained as the repository QA summary. The preview remains running for user review.
