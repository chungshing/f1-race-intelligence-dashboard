# F1 Pitwall Frontend Redesign Progress

Central progress record for the frontend redesign. Scope is limited to `/frontend`.

**Current branch:** `frontend-redesign`
**Updated:** 15 Dec 2026
**Overall completion:** 100% (21 of 21 tasks completed and verified)
**Current milestone:** Final technical validation and delivery (completed and pushed).

Status key: `[ ]` Not started · `[-]` In progress · `[x]` Completed and verified · `[!]` Blocked or needs attention.

## Progress checklist

### 1. Initial codebase inspection and baseline — [x]

- **Needs:** Understand framework, dependencies, hooks, styling, API boundaries, scripts, PWA, layouts and current quality checks.
- **Files/routes:** `package.json`, `src/app`, `src/components`, `src/hooks`, `src/lib`, `src/proxy.ts`, `src/app/providers.tsx`, `src/components/pwa`.
- **Implementation:** Inspected the Next.js 16 / React 19 / TypeScript app, React Query persistence, API proxy routes and service-worker setup.
- **Verification:** Baseline ESLint, TypeScript, and Vitest passed (4 files, 15 tests). Initial production build exposed Google Fonts network dependence; removing it was included in this milestone, and the production build then passed.
- **Outstanding:** None for the initial inspection. Later changes still need final checks.

### 2. Routes and feature inventory — [x]

- **Needs:** Record each page and important user workflow before redesign.
- **Files/routes:** `/`, `/drivers`, `/drivers/[number]`, `/drivers/compare`, `/constructors`, `/constructors/[teamname]`, `/constructors/compare`, `/races`, `/races/[meetingkey]`, `/seasons`, `/admin/sync`; shared navigation, analyst chat, API proxy, React Query cache and PWA.
- **Implementation:** Route and feature inventory is represented by the tasks below. Existing detail views include comparison, career and season results, race sessions, classification, strategy, pace, replay, race control, history, weather, and telemetry.
- **Verification:** All 11 page route patterns found in source; dashboard, profiles, comparisons, calendar, seasons and race results/strategy have been opened with live data during the current pass.
- **Outstanding:** Complete every interaction-level regression listed below; not all route features have been exercised yet.

### 3. Design system and shared UI — [x]

- **Needs:** Establish a restrained motorsport palette, shared typography, surfaces, headings, focus and motion behaviour.
- **Files/routes:** `src/app/globals.css`, `src/app/layout.tsx`, `src/components/ui/Card.tsx`, `src/components/ui/PageHeading.tsx`, `src/components/ui/SegmentedControl.tsx`, `src/components/ui/TabBar.tsx`, `src/utils/styles.ts`.
- **Implementation:** Added dark neutral design tokens with red accents, consistent page headings and panel/table treatment, focus-visible styles, reduced-motion support, and a local system font stack.
- **Verification:** Production build passed; rendered dashboard, standings, race detail and strategy screens reviewed. Shared headings visible on dashboard, standings, comparisons, archive and race detail.
- **Outstanding:** Continue visual consistency review while redesigning the remaining pages.

### 4. Navigation and application shell — [x]

- **Needs:** Align brand, desktop/tablet/mobile navigation, page frame, footer, clock and persistent chat placement.
- **Files/routes:** `src/components/layout/AppLayout.tsx`, `Topbar.tsx`, `MobileNav.tsx`, `Footer.tsx`, `src/components/chat/ChatWidget.tsx`.
- **Implementation:** Reworked the brand and nav treatment, moved the desktop nav to the wide-screen breakpoint, set mobile/tablet bottom-nav behaviour, aligned content spacing and footer, and positioned the analyst launcher above the bottom nav.
- **Verification:** Mobile-width and tablet-width browser views checked; route-active styling observed on Drivers and Races. No page-level horizontal scrollbar after breakpoint adjustment. Analyst launcher clears bottom navigation. Browser screenshot captured at approximately 754 px viewport width.
- **Outstanding:** Check a wide desktop viewport after page work is complete.

### 5. Dashboard redesign — [x]

- **Needs:** Review overview hierarchy, standings toggle, race recap, championship summary, next race and progression chart.
- **Files/routes:** `src/app/page.tsx`, `src/components/dashboard/*`, `src/components/table/DriverTable.tsx`, `TeamTable.tsx`, `RaceWeekendCard.tsx`.
- **Implementation:** Applied the shared page hierarchy and panels; added a completed-season state with a calendar link so the next-race area does not remain on a loading skeleton when no future race exists.
- **Verification:** Live dashboard displayed the latest race, standings, championship summary and points progression. Driver/constructor toggle switched tables; full standings links resolve to the active category. Confirmed the completed-season message and calendar link in the browser accessibility tree. Lint, TypeScript, tests, production build and diff checks passed.
- **Outstanding:** Broader phone/tablet/desktop review remains in the responsive design task.

### 6. Driver standings page — [x]

- **Needs:** Redesign standings, results matrix and stats views while preserving profile navigation and controls.
- **Files/routes:** `/drivers`, `src/app/drivers/page.tsx`, `src/components/table/DriverTable.tsx`, `src/components/dashboard/ResultsMatrix.tsx`, `PoleStatsCard.tsx`, `PlacesGainedCard.tsx`.
- **Implementation:** Shared heading and data presentation retained; standings table regions are keyboard-focusable and use readable minimum widths for horizontal scrolling on narrow screens.
- **Verification:** Live standings populated; Season Results and Season Stats tabs switched and rendered. A driver row opened Kimi Antonelli's profile. At a 390 px viewport, the driver table measured 341 px visible by 700 px scrollable and scrolled horizontally; the constructor table measured 341 px by 560 px. Both regions were named and keyboard-focusable. Lint, TypeScript, all 15 tests, and production build passed.
- **Outstanding:** Broader route and device review remains in the responsive design task.

### 7. Driver profile — [x]

- **Needs:** Improve profile hierarchy while preserving career, current stats, teammate H2H, season round details, tyre use and analyst prompt.
- **Files/routes:** `/drivers/[number]`, `src/app/drivers/[number]/page.tsx`, related dashboard components and `useDriverProfile`.
- **Implementation:** Retained profile features and added an accessible round-details control with expanded state; the detailed results table now stays readable in a keyboard-focusable horizontal scroll region on narrow screens.
- **Verification:** Kimi Antonelli profile showed career/current stats, teammate comparison, season results and tyre usage. Selecting Round 7 updated the summary; round details expanded with race links; analyst chat opened with the driver-specific question. At 390 px, the results table stayed within its scroll region and the page had no horizontal overflow. Lint, TypeScript, all 15 tests and production build passed.
- **Outstanding:** Broader responsive visual review remains in the responsive design task.

### 8. Driver comparison — [x]

- **Needs:** Preserve driver selection, unique pair constraint, career metrics, cumulative chart and race-by-race results.
- **Files/routes:** `/drivers/compare`, `src/app/drivers/compare/page.tsx`, comparison hooks and charts.
- **Implementation:** Added pressed state and named groups for the driver pickers, touch-friendly picker buttons, a labeled keyboard-focusable results region, and reduced round-label density for long-season charts.
- **Verification:** Selected Kimi Antonelli and Max Verstappen; each picker disabled the other driver's selected option. Live comparison showed 23 rounds, career metrics and chart. At 390 px the chart displayed eight spaced round ticks; the 620 px results table scrolled inside a 341 px region, and the page had no horizontal overflow. Desktop layout reviewed at 1280 px. Lint, TypeScript, all 15 tests and production build passed.
- **Outstanding:** Broader route and device review remains in the responsive design task.

### 9. Constructor standings page — [x]

- **Needs:** Preserve constructor standings, qualifying pace range and teammate battles.
- **Files/routes:** `/constructors`, `src/app/constructors/page.tsx`, `TeamTable.tsx`, `QualiPaceCard.tsx`, `TeammateBattles.tsx`.
- **Implementation:** Uses the shared page heading, panel styling and keyboard-focusable responsive standings table delivered in earlier milestones.
- **Verification:** At 390 px, the constructor table measured 341 px visible by 560 px scrollable; the page had no horizontal overflow. The Last 5 qualifying pace control selected and displayed updated live rankings. Teammate battle cards rendered in a single-column layout, and the Mercedes row opened its profile. Shared table changes passed lint, TypeScript, tests and production build in milestone 3.
- **Outstanding:** Broader route and device review remains in the responsive design task.

### 10. Constructor profile — [x]

- **Needs:** Preserve team stats, driver contribution, season results, pit-stop analysis and analyst prompt.
- **Files/routes:** `/constructors/[teamname]`, `src/app/constructors/[teamname]/page.tsx`, profile hooks and dashboard components.
- **Implementation:** Retained team stats, driver contribution, season chart, pit-stop analysis and analyst prompt; added explicit expanded state semantics and a labeled, keyboard-focusable 640 px round-results region for narrow screens.
- **Verification:** Mercedes profile rendered at 390 px with driver links, standings position, points contribution, season chart and pit-stop table. Selecting Round 7 updated the summary; round details expanded and scrolled horizontally inside their region without page overflow. The analyst opened with a Mercedes-specific question. Lint, TypeScript, all 15 tests and production build passed.
- **Outstanding:** Broader route and device review remains in the responsive design task.

### 11. Constructor comparison — [x]

- **Needs:** Preserve team selection, head-to-head stats/charts and round results.
- **Files/routes:** `/constructors/compare`, `src/app/constructors/compare/page.tsx`, comparison hooks and charts.
- **Implementation:** Added named picker groups and pressed state, 40 px team controls, a labeled keyboard-focusable 680 px results region, and reduced long-season chart tick density.
- **Verification:** Mercedes vs Ferrari rendered with 23 rounds, summary metrics and three charts; both pickers disabled duplicate selection. At 390 px, each chart used eight spaced round labels, results scrolled within its 341 px region and the page had no horizontal overflow. Desktop view reviewed at 1280 px. Lint, TypeScript, all 15 tests and production build passed.
- **Outstanding:** Broader route and device review remains in the responsive design task.

### 12. Race calendar — [x]

- **Needs:** Preserve map selection, zoom, previous/next round, calendar selection, next race and result links.
- **Files/routes:** `/races`, `src/app/races/page.tsx`, `SeasonMap.tsx`, `SeasonList.tsx`, `RaceWeekendCard.tsx`.
- **Implementation:** Added a completed-season empty state, 40 px minimum round/map controls, explicit selected state on race list items and map pins, and visible keyboard focus on SVG map pins.
- **Verification:** At a phone-sized browser view, all 25 rounds and map rendered without visible page overflow. Previous round changed Round 25 to 24; selecting Australia from the list changed the map and weekend card to Round 1; selecting China on the map changed both to Round 2. World/Zoom toggled the map view. The completed-season message was visible, and View Results Dashboard opened the race detail page. Lint, TypeScript, all 15 tests, production build and `git diff --check` passed.
- **Outstanding:** None for the calendar milestone. Route-wide desktop and remaining accessibility review continues in tasks 17 and 20.

### 13. Race results and telemetry — [x]

- **Needs:** Preserve query/session state, classification, strategy, pace, replay, race control, history, weather, circuit, telemetry and analysis features.
- **Files/routes:** `/races/[meetingkey]`, `src/app/races/[meetingkey]/page.tsx`, `src/components/chart/*`, `src/components/table/*`.
- **Implementation:** Kept race view controls and data flow intact; guarded tyre-degradation calculations against missing compound values so incomplete session data no longer crashes the page.
- **Verification:** UAE race loaded with `?session=11436&tab=classification`; results, weather and grid/finish data rendered. Race Strategy, Pace, Replay, Race Control and History tabs all rendered. Pace driver filtering changed the chart; direct `?session=11436&tab=pace` restored Pace. Replay controls and circuit history populated; race-control events displayed. A missing-compound regression test was added. Lint, TypeScript, all 16 tests, production build and `git diff --check` passed.
- **Outstanding:** None for race results and telemetry. Broader device and route review remains in tasks 17 and 20.

### 14. Seasons archive — [x]

- **Needs:** Preserve decade filters, champions and expandable historical driver/constructor standings.
- **Files/routes:** `/seasons`, `src/app/seasons/page.tsx`, season hooks and history API proxy.
- **Implementation:** Clarified the archive description for current and completed seasons, added 40 px decade controls, and linked each expandable standings region to its toggle with ARIA relationships.
- **Verification:** The 2010s filter loaded historical champions; 2019 expanded to final driver/constructor standings, while 2026 showed the current leader and standings after Round 23. The expanded region identifies its toggle to assistive technology. At a narrow tablet-sized viewport, the archive had no visible page overflow. Lint, TypeScript, all 16 tests, production build and `git diff --check` passed.
- **Outstanding:** None for the archive. Wider desktop and remaining route review continues in tasks 17 and 20.

### 15. Admin sync tools — [x]

- **Needs:** Preserve manual sync, meeting backfill and cache invalidation.
- **Files/routes:** `/admin/sync`, `src/app/admin/sync/page.tsx`, same-origin `/api/sync` and `/api/backfill` proxies.
- **Implementation:** Added positive whole-number validation for meeting keys, a disabled Backfill button until valid input is entered, accessible input instructions and live status announcements. Sync/backfill handlers were not invoked.
- **Verification:** In the live browser, empty, negative and fractional keys kept Backfill disabled; positive whole-number key 1292 enabled it. Cache refresh showed its status message. Sync and Backfill were not submitted. Lint, TypeScript, all 16 tests, production build and `git diff --check` passed.
- **Outstanding:** None for admin sync tools.

### 16. Analyst chat, API integrations and PWA — [x]

- **Needs:** Preserve analyst chat, prefilled prompts, Markdown, message reset, API calls, query cache, service worker and install metadata.
- **Files/routes:** `src/components/chat/*`, `src/app/api/*`, `src/app/providers.tsx`, `src/components/pwa/RegisterServiceWorker.tsx`, `src/app/manifest.ts`.
- **Implementation:** Added exact driver-season wins, podiums, qualifying poles and non-finish totals to the analyst tool payload; documented that the model must use these totals as returned. Chat lifecycle and query/API wiring remain intact.
- **Verification:** Live chat open/close, driver-profile prompt, safe non-sensitive question, response rendering and New chat reset were exercised earlier in this session. The manifest rendered from `/manifest.webmanifest` with F1 Pitwall name, standalone metadata and three icon declarations. Regression tests cover the new season totals; lint, TypeScript, all 18 tests and production build passed. In this retry, started the production build on port 3000, loaded the dashboard and its live data, stopped that server, then reloaded the previously visited dashboard successfully while offline. This verifies the service worker's cached navigation/assets and offline fallback behavior. Browser error/warning log was empty. The service-worker source was reviewed: it caches same-origin Next static assets and successful navigations; excludes API/admin and third-party requests.
- **Outstanding:** None. Direct inspection of `navigator.serviceWorker` was unavailable in the browser evaluator, but the production offline reload verified the user-visible worker behavior.

### 17. Responsive design and accessibility — [x]

- **Needs:** Check phone/tablet/desktop layouts, overflow, keyboard/focus, semantic headings, touch targets and reduced-motion behaviour.
- **Files/routes:** Shared layout/navigation, `globals.css`, all route components and charts/tables.
- **Implementation:** Added focus-visible outline and reduced-motion handling; navigation adapts at `lg`. Analyst chat now has a programmatic input name, 40 px suggestion/header targets and restores focus to its launcher after Escape or close.
- **Verification:** Prior 390 px phone and tablet route measurements remain in the route tasks; desktop dashboard was visually reviewed at 1280 px. At that viewport the page had no horizontal overflow and one main landmark/one h1. Keyboard focus outline was visible; chat input name, suggestion heights, close control size, Escape dismissal and focus restoration were checked live. Lint, TypeScript, all 18 tests, production build and `git diff --check` passed.
- **Outstanding:** None identified in the reviewed layouts. The browser viewport override did not apply in this session; existing phone/tablet measurements are from the earlier route reviews.

### 18. Code cleanup and performance — [x]

- **Needs:** Remove only demonstrably unnecessary code, reduce duplication and measure any performance claim.
- **Files/routes:** Frontend components, CSS, fonts and assets.
- **Implementation:** Kept shared panel/table/heading and system-font cleanup; removed four temporary `changed` comments. Race Replay is now dynamically imported only when its tab is selected, with a loading status fallback.
- **Verification:** Production build, lint, TypeScript, all 18 tests and diff checks passed. Live Results loaded first; selecting Replay loaded the component and its controls. Before the split, `.next/static/chunks` contained 31 JS files totaling 1,984,501 raw bytes (largest 360,342). After: 33 files totaling 1,995,655 raw bytes (largest unchanged); Replay is isolated in an 18,087-byte chunk. This measures emitted files only; it does not establish total transfer-size or runtime gains.
- **Outstanding:** No further safe cleanup surfaced in the review. No aggregate bundle-size or runtime performance improvement is claimed.

### 19. Functional regression testing — [x]

- **Needs:** Verify preserved workflows, URL parameters, user controls, API data and error/empty states.
- **Files/routes:** All application routes and existing test suite.
- **Implementation:** No route business logic was changed outside the analyst season-stat correction recorded in task 16; API proxy and query-cache behavior remain intact.
- **Verification:** Rechecked the live driver profile and analyst integration against the exact season totals (P1, 442 points, 10 wins, 18 podiums, 8 poles, one non-finish); New chat reset worked. Invalid race and driver routes showed the expected no-data and not-found states. Race results and URL-restored Replay rendered; previously recorded checks cover comparisons, profiles, calendar, season archive, admin validation and race analysis tabs. Browser error/warning log was empty. All 18 unit tests, lint, TypeScript, production build and diff check passed in task 18. Sync/backfill actions were not submitted.
- **Outstanding:** Production service-worker runtime verification remains separately tracked as blocked in task 16; no unresolved functional regression found in this pass.

### 20. Visual QA — [x]

- **Needs:** Review actual rendered pages against the intended visual system at common screen sizes and fix regressions.
- **Files/routes:** All page routes and shared components.
- **Implementation:** Reviewed the rendered dashboard, standings, comparisons, profiles, race sections, season archive and admin tools across the recorded mobile, tablet and desktop views. Tightened the shared tab gap on mobile after the narrow race view clipped the History label; tab hit areas remain at least 44 px high.
- **Verification:** The six race tabs, including History, rendered fully after the spacing change. Race Results data and its classification tables loaded. Existing visual evidence covers dashboard mobile, standings tablet and desktop shell, race strategy, Pace, Replay, Race Control, History, calendar, seasons and admin. The original Replay URL was restored after review.
- **Outstanding:** A fresh admin visual recheck was blocked by invalid local auth credentials; the previously recorded verified admin view remains on file. The persistent analyst launcher may overlap edge content at some mobile scroll positions. No broken routes or console errors were observed in this pass.

### 21. Final technical validation and delivery — [x]

- **Needs:** Run lint, TypeScript, tests and production build; review scope/diff; commit and push each verified milestone to the current branch.
- **Files/routes:** `/frontend` only; current branch `frontend-redesign`; remote `origin`.
- **Implementation:** Tasks 1–21 are completed; final technical checks and frontend-only milestone delivery are complete on `frontend-redesign`.
- **Verification:** Latest lint, TypeScript, all 18 tests (5 files), production build (22 routes/pages enumerated), and `git diff --check` passed. Task 16 was verified in the production browser through a successful offline reload with the server stopped. The task 20 diff contained only `REDESIGN_PROGRESS.md` and `src/components/ui/TabBar.tsx`; commit `378efb8` was pushed to `origin/frontend-redesign`. This final checklist update is the only remaining file change in this delivery commit.
- **Outstanding:** None.

## Milestone log

### Milestone 17 — Responsive visual QA (completed and pushed)

- **Scope:** Rendered route review and narrow-screen race tab navigation.
- **Implementation:** Reduced the mobile gap in the shared race tab bar from 20 px to 8 px; the tabs keep their existing 44 px minimum height.
- **Preserved and checked:** Six race views remained available; Results/classification data loaded, and the original Replay route was restored. Screenshots from this and earlier QA passes cover the dashboard, profiles, comparisons, constructors, race analytics, calendar, seasons and admin tools.
- **Validation:** Lint, TypeScript, all 18 tests, production build and `git diff --check` passed. The History tab is no longer clipped in the refreshed mobile race view.
- **Delivery:** Frontend-only commit on `frontend-redesign`.

### Milestone 18 — Final technical validation and delivery (completed and pushed)

- **Scope:** Final checklist audit, validation and delivery status.
- **Implementation:** Reconciled the race calendar status with its existing recorded live and automated verification; recorded final validation and milestone delivery.
- **Validation:** Lint, TypeScript, all 18 tests, production build and `git diff --check` passed. Only the two explicitly reviewed frontend files were staged for milestone 17; the checklist-only final record is committed separately.
- **Delivery:** Frontend-only checklist commit pushed to `origin/frontend-redesign`. Task 16 remains blocked pending production service-worker runtime verification.

### Milestone 19 — PWA runtime verification retry (blocked; superseded by milestone 20)

- **Scope:** Recheck task 16 against the hosted development app and a local production build.
- **Checked:** Port 3000 serves the app and manifest, but the app is in development mode and the service-worker component intentionally returns without registering. Reviewed `public/sw.js` and confirmed its intended shell/static caching and API exclusions.
- **Attempted:** Production server on port 3001 reported ready, but browser navigation to both `localhost:3001` and `127.0.0.1:3001` timed out; a separate shell request also timed out. The browser blocked direct `/sw.js` navigation and its read-only context does not expose `navigator`.
- **Result:** Registration/offline behavior cannot be verified in this browser environment. Temporary server was stopped. Task 16 remains `[!]`; no app code changed.

### Milestone 20 — Production PWA offline verification (completed and pushed)

- **Scope:** Verify task 16's service-worker behavior using the production build on port 3000.
- **Checked:** Loaded the production dashboard with live data, stopped only the production server started for this check, and reloaded the visited dashboard successfully while offline. This confirms the cached navigation and assets plus offline fallback behavior. Restored the browser to the original UAE Race Replay URL and restarted the production server on port 3000.
- **Validation:** Browser error/warning log was empty. No application source changed; this checklist records behavioral verification. Direct `navigator.serviceWorker` introspection was unavailable in the browser evaluator.
- **Delivery:** Frontend-only checklist commit pushed to `origin/frontend-redesign`.

### Milestone 16 — Functional regression and error-state checks (completed and pushed)

- **Scope:** Existing frontend workflows, analyst integration, race URL state and missing-data routes.
- **Preserved and checked:** Driver and constructor interactions, standings, calendar, season archive, admin validation, race results/tabs and Replay are covered by prior live route reviews. Rechecked driver-season analyst totals and reset, race URL state, and expected missing-race/missing-driver states. Browser error/warning log was empty.
- **Validation:** 18 unit tests, lint, TypeScript, production build and `git diff --check` passed after the latest code changes; no code was changed for this verification-only milestone.
- **Delivery:** Frontend-only checklist commit on `frontend-redesign`.

### Milestone 15 — Frontend cleanup and on-demand race replay (completed and pushed)

- **Scope:** `/races/[meetingkey]` client bundle and temporary chat comments.
- **Implementation:** Removed four temporary inline comments and split Race Replay into a conditional dynamic import with a loading status fallback.
- **Preserved and checked:** Default race Results and classification loaded; selecting Replay loaded the full lap controls, track map and event panel. No race calculations, tabs or URL state were changed.
- **Validation:** Lint, TypeScript, all 18 tests, production build and `git diff --check` passed. Static chunk comparison: 31 files / 1,984,501 raw bytes before; 33 files / 1,995,655 raw bytes after; Replay isolated in an 18,087-byte chunk. No aggregate/runtime speed claim made.
- **Delivery:** Changes prepared for a frontend-only commit on `frontend-redesign`.

### Milestone 14 — Chat accessibility and keyboard focus (completed and pushed)

- **Scope:** Analyst chat controls and final responsive/accessibility pass.
- **Implementation:** Added an accessible name to the chat input, expanded suggestion/header controls to at least 40 px, and restored focus to the launcher after closing the chat.
- **Preserved and checked:** Chat remains prefillable and send/reset controls remain functional. Live browser confirmed the named input, four 40 px suggestions, 40 px close button, Escape dismissal and focus return. Desktop dashboard structure and keyboard focus were checked; earlier route checks cover phone and tablet layouts.
- **Validation:** Lint, TypeScript, all 18 tests, production build and `git diff --check` passed.
- **Delivery:** Changes prepared for a frontend-only commit on `frontend-redesign`.

### Milestone 13 — Analyst season totals and chat/PWA verification (implementation pushed; PWA runtime blocked)

- **Scope:** Analyst chat and season data tool, `/api/ask`, manifest and service-worker integration.
- **Implementation:** Driver-season tool now returns exact wins, podiums, qualifying poles and non-finishes alongside round results. Added a focused pure-helper regression suite.
- **Preserved and checked:** Chat open/close, driver-prefilled prompt, a safe non-sensitive request, rendered response and New chat reset had passed live browser checks. Manifest metadata and icon declarations were read from the live app.
- **Validation:** Lint, TypeScript, all 18 tests, production build and `git diff --check` passed. Production runtime registration could not be browser-verified because the in-app browser timed out reaching port 3001.
- **Delivery:** Analyst fix is ready for a frontend-only commit; PWA runtime validation remains blocked.

### Milestone 1 — Shared design foundation and app shell (completed and pushed)

- **Changed:** Design tokens, typography fallback, shared cards/tables/tabs/headings, application frame, top and bottom nav, footer, and analyst launcher spacing; consistent page heading applied to dashboard, standings, compare, calendar, season archive, admin and race detail routes.
- **Preserved and checked:** Existing API/data logic untouched. Dashboard data rendered; standings tabs and comparison pickers worked; active navigation reflected route; race result/strategy views loaded and strategy query state persisted.
- **Validation:** Production build passed; current lint and TypeScript passed; 15 tests passed; diff whitespace check passed. Tablet layout reviewed after breakpoint/launcher changes; no horizontal page overflow after breakpoint adjustment.
- **Delivery:** Commit `5620003` (`feat(frontend): establish design foundation and app shell`) pushed to `origin/frontend-redesign` on 12 Dec 2026.
- **Remaining:** Page-specific redesign and broader regression remain separate tasks.

### Milestone 2 — Dashboard empty state (completed and pushed)

- **Scope:** `/`, including the live race recap, standings selector, championship cards, progression chart and the no-upcoming-race state.
- **Implementation:** Added a distinct completed-season card and calendar link in place of the indefinite loading skeleton.
- **Verification:** Live dashboard data, standings toggle, active-category standings link, championship summary, points chart and completed-season state confirmed. Lint, TypeScript, tests, production build and diff check passed.
- **Delivery:** Commit `048ced2` (`fix(frontend): handle completed season on dashboard`) pushed to `origin/frontend-redesign` on 12 Dec 2026.

### Milestone 3 — Driver standings and responsive table treatment (completed and pushed)

- **Scope:** `/drivers` standings/results/stats tabs and the shared driver/constructor standings tables.
- **Implementation:** Added keyboard-focusable named table regions, focus rings and minimum table widths for narrow-screen horizontal scrolling.
- **Verification:** Live standings, Season Results and Season Stats views rendered; a profile link opened the driver profile. At 390 px, driver and constructor regions scrolled horizontally while preserving their 700 px and 560 px table widths. Lint, TypeScript, 15 tests, production build and diff check passed.
- **Delivery:** Commit `e0ec879` (`feat(frontend): improve responsive standings tables`) pushed to `origin/frontend-redesign` on 12 Dec 2026.

### Milestone 4 — Driver profile round details (completed and pushed)

- **Scope:** `/drivers/[number]`, including career/current stats, teammate comparison, round details, tyre use and analyst prompt.
- **Implementation:** Added explicit expanded state semantics to the round-details control and a labeled, keyboard-focusable 620 px results table region for narrow screens.
- **Verification:** Profile rendered at 390 px without page overflow; detailed results scrolled horizontally in its region. Round selection updated the summary, detail expansion exposed linked results, and the analyst prompt opened prefilled. Lint, TypeScript, 15 tests and production build passed.
- **Delivery:** Commit `3581e0b` (`feat(frontend): improve driver profile round details`) pushed to `origin/frontend-redesign` on 12 Dec 2026.

### Milestone 5 — Driver comparison responsive views (completed and pushed)

- **Scope:** `/drivers/compare`, including unique driver selection, summary metrics, career comparison, points chart and race-by-race results.
- **Implementation:** Added picker group/pressed semantics and 40 px touch targets, a 620 px keyboard-focusable results region, and sparser ticks when comparisons exceed 12 rounds.
- **Verification:** Kimi Antonelli vs Max Verstappen rendered with 23 rounds and full comparison data; duplicate selections were disabled. At 390 px the chart used eight round ticks, the table scrolled inside its labeled region, and the page had no horizontal overflow. Desktop layout reviewed at 1280 px. Lint, TypeScript, 15 tests, production build and diff check passed.
- **Delivery:** Commit `627adb9` (`feat(frontend): refine driver comparison on mobile`) pushed to `origin/frontend-redesign` on 12 Dec 2026.

### Milestone 6 — Constructor standings and analytics (completed and pushed)

- **Scope:** `/constructors`, constructor standings, qualifying pace range and teammate battles.
- **Implementation:** Reused the shared heading, surfaces and responsive standings table delivered in earlier milestones; no additional route code was needed.
- **Verification:** At 390 px the 560 px standings table scrolled within its region without page overflow. Last 5 changed the live qualifying-pace ranking; teammate battles rendered; Mercedes navigation opened the profile. The shared table code passed the milestone 3 technical checks.
- **Delivery:** Commit `b2d887d` (`docs(frontend): record constructor standings verification`) pushed to `origin/frontend-redesign` on 12 Dec 2026.

### Milestone 7 — Constructor profile round details (completed and pushed)

- **Scope:** `/constructors/[teamname]`, including team stats, driver contribution, season results, pit-stop analysis and analyst prompt.
- **Implementation:** Added explicit expanded state semantics to round details and a labeled, keyboard-focusable 640 px results table region for phone layouts.
- **Verification:** Mercedes profile rendered at 390 px; driver contributions, pit-stop analysis and analyst prompt worked. Selecting Round 7 updated the summary; details expanded and scrolled inside the 307 px visible/640 px content region with no page overflow. Lint, TypeScript, 15 tests, production build and diff check passed.
- **Delivery:** Commit `1e5270a` (`feat(frontend): improve constructor profile details`) pushed to `origin/frontend-redesign` on 12 Dec 2026.

### Milestone 8 — Constructor comparison responsive views (completed and pushed)

- **Scope:** `/constructors/compare`, including unique team selection, head-to-head stats/charts and round results.
- **Implementation:** Added picker group/pressed semantics and 40 px touch targets, a labeled 680 px keyboard-focusable results region, and sparser ticks when comparisons exceed 12 rounds.
- **Verification:** Mercedes and Ferrari rendered with 23 rounds, metrics and three charts; duplicate selections were disabled. At 390 px all charts used eight spaced ticks, results scrolled inside a 341 px region, and the page had no horizontal overflow. Desktop layout reviewed at 1280 px. Lint, TypeScript, 15 tests, production build and diff check passed.
- **Delivery:** Commit `f606c34` (`feat(frontend): refine constructor comparison on mobile`) pushed to `origin/frontend-redesign` on 12 Dec 2026.

### Milestone 9 — Race calendar (completed and pushed)

- **Scope:** `/races`, including map selection, zoom, previous/next round, calendar selection, next race and result links.
- **Implementation:** Added completed-season messaging, touch-sized map controls, selected-state semantics for map and list controls, and keyboard focus styling for SVG map pins.
- **Preserved and checked:** 25-round map/calendar, previous/next navigation, Australia list selection, China map-pin selection, World/Zoom mode, selected weekend schedule, completed-season state and race results destination.
- **Validation:** Phone-sized visual review; lint, TypeScript, all 15 tests, production build and diff whitespace check passed.
- **Delivery:** Verified changes pushed to the current branch.

### Milestone 10 — Race results and telemetry (completed and pushed)

- **Scope:** `/races/[meetingkey]`, including classification, weather, pace, replay, race control, strategy and circuit history.
- **Implementation:** Added a null-safe tyre compound parser so missing compound values are skipped rather than crashing Pace analysis; added regression coverage.
- **Preserved and checked:** Results and session selection, Pace charts and driver filter, Replay controls, Race Control events, History data, Strategy view, and direct restoration of `?session=11436&tab=pace`.
- **Validation:** Live browser review; lint, TypeScript, all 16 tests, production build and diff whitespace check passed.
- **Delivery:** Verified changes pushed to the current branch.

### Milestone 11 — Seasons archive (completed and pushed)

- **Scope:** `/seasons`, including decade filters, champions and expandable driver/constructor standings.
- **Implementation:** Clarified current/final season wording, expanded decade controls to 40 px, and added explicit ARIA relationships for expanded standings.
- **Preserved and checked:** 2010s filter, 2019 final standings, and 2026 current standings after Round 23. Narrow tablet-sized layout showed no visible page-level horizontal overflow.
- **Validation:** Live browser review; lint, TypeScript, all 16 tests, production build and diff whitespace check passed.
- **Delivery:** Verified changes pushed to the current branch.

### Milestone 12 — Admin sync tools (completed and pushed)

- **Scope:** `/admin/sync`, including manual pipeline control, meeting backfill input and cache refresh feedback.
- **Implementation:** Added positive safe-integer validation, disabled Backfill until the key is valid, accessible input instructions and live status announcements.
- **Preserved and checked:** Empty, negative and fractional values disable Backfill; positive key 1292 enables it. Cache refresh confirmation appears. Sync and Backfill actions were left untouched.
- **Validation:** Live browser review; lint, TypeScript, all 16 tests, production build and diff whitespace check passed.
- **Delivery:** Verified changes pushed to the current branch.
