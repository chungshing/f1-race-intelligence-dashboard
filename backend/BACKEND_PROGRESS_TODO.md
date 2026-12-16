# Backend progress plan

Precheck completed on 2026-12-15. Coding starts 2026-12-16, with one cohesive task per day. Sync behavior comes before scheduling. Keep commits aligned to completed work; push when the branch is ready to share, not as a daily quota.

Current operation: the frontend admin page starts syncs manually. There is no active external schedule. The backend trigger returns `202 Accepted` after it queues background work, not after the sync finishes.

## Daily task sequence

- [x] **Day 1 — Calendar and season integrity (2026-12-16).** Make season selection explicit, preserve previous seasons during calendar refresh, and only treat real non-cancelled Grand Prix meetings as race weekends. Keep 2026 standings until 2027 championship data exists, then move to the new latest season. Replace the hard-coded 2026 backfill entry point with year selection.
- [x] **Day 2 — Session result refresh (2026-12-17).** Use `date_end` and cancellation state to select completed sessions; tolerate malformed timestamps per session; refresh existing classifications when OpenF1 updates them; merge only valid fresh fields and preserve cached data on empty/error responses.
- [x] **Day 3 — Race and Sprint strategy only (completed 2026-12-16).** Fetch and retain `/stints` and `/pit` only for `Race`, `Sprint`, or `Sprint Race`; keep classifications for other sessions. Refresh strategy data later so delayed `stop_duration` can be captured; use `lane_duration` as the stable pit-lane metric; ensure the frontend does not show a strategy tab for other sessions.
- [ ] **Day 4 — Telemetry refresh and retention (2026-12-19).** Refresh cached laps when a session may still gain data, preserve historical race/sprint telemetry according to retention rules, and retain qualifying lap data where the frontend's Pace/Replay views use it. Do not broaden strategy capture to practice.
- [ ] **Day 5 — Sync failure boundaries (2026-12-20).** Add explicit step outcomes and elapsed/count logging, distinguish empty data from upstream failure, prevent overlapping full syncs, and configure bounded HTTP timeouts/retries. Keep the manual frontend trigger useful and report that a run was accepted versus completed.
- [ ] **Day 6 — Calendar-driven scheduled sync (2026-12-21).** Configure a free scheduler to trigger only around sessions that produce results the dashboard needs, with a follow-up run for delayed strategy fields. Allow for Render's roughly one-minute cold start and keep the frontend manual trigger as a fallback. Do not add a daily or always-on poll.

## Verified precheck findings

- OpenF1's live `sessions?year=2027` response is already populated. It includes Bahrain testing sessions as `Practice`/`Day 1` etc. before the first Grand Prix, and sprint sessions appear with `session_type: "Race"` plus `session_name: "Sprint"`. Filter by session name and cancellation state, not only by `session_type`.
- The 2026 calendar response contains cancelled Bahrain and Saudi Arabia sessions (`is_cancelled: true`). It also includes 2026 preseason testing meetings. Current `fetchRaceWeekends` groups every session into a weekend and does not filter cancelled sessions or tests.
- A 2027 calendar response also included at least one malformed-looking planned session whose `date_end` equaled `date_start`. Date parsing and session eligibility need to be handled per row; a single bad row should not abort a whole meeting.
- Representative raw OpenF1 responses were inspected in the browser: 2026 Abu Dhabi Race (`session_key=11436`), and Singapore Sprint (`session_key=11383`). Both returned classifications with null positions/DNF rows, and strategy payloads use driver number, stint number, lap ranges, compound, and tyre age. Sprint metadata was `session_type=Race`, `session_name=Sprint`.
- The Singapore Sprint pit payload had `lane_duration` and legacy `pit_duration`, while `stop_duration` was null for many rows. Abu Dhabi Race had populated `stop_duration`. Keep `lane_duration` as the reliable fallback and make later refreshes merge newly available stop durations without losing existing records.
- OpenF1's docs state `session_result` becomes available a few minutes after official results are published. Its pit docs mark `pit_duration` deprecated for removal after 2026 and state `stop_duration` may be populated hours after a session. Sources: [sessions and results](https://openf1.org/docs/), [pit endpoint fields](https://openf1.org/docs/).
- Direct payloads: [2026 calendar](https://api.openf1.org/v1/sessions?year=2026), [2027 calendar](https://api.openf1.org/v1/sessions?year=2027), [Abu Dhabi Race results](https://api.openf1.org/v1/session_result?session_key=11436), [Abu Dhabi stints](https://api.openf1.org/v1/stints?session_key=11436), [Singapore Sprint results](https://api.openf1.org/v1/session_result?session_key=11383), [Singapore Sprint pit data](https://api.openf1.org/v1/pit?session_key=11383), [Singapore Sprint stints](https://api.openf1.org/v1/stints?session_key=11383).

## Code-path notes to apply during implementation

- `OpenF1Service.getCachedWeekends` deletes all meeting keys missing from any non-empty year response. The delete is not scoped to a year, so a 2027 refresh can remove 2026 calendar rows.
- `F1SyncScheduler` uses `Year.now()` for the calendar while the latest meeting comes from `sessions?meeting_key=latest`. The API currently exposes the 2027 calendar while `latest` still identifies the last 2026 Race; retain this distinction between upcoming calendar and latest results.
- `fetchWeekendSessionResults` currently considers any session with a past `date_start` completed. It parses dates in one outer try/catch, so one malformed date can discard the meeting's entire result fetch.
- `getCachedWeekendResults` does not compare fresh content when session keys are unchanged, so retries may fail to persist improved classifications, stints, pits, or delayed stop durations.
- `F1SyncScheduler` skips strategy requests for names containing `Practice`, but still requests them for Qualifying and Sprint Qualifying. The race page shows its Strategy tab whenever the selected session has stints. The requested behavior is Race/Sprint strategy only; classifications for other sessions remain useful.
- `getCachedSessionLaps` returns cached laps without refreshing them. Qualifying lap data is also used by Pace/Replay views, so telemetry filtering must remain separate from the Race/Sprint-only strategy rule.
- `DataBackfillRunner` is not registered as a component, but contains a fixed 2026 URL/log text and commented-out skip guards. Replace it with an explicit year-based, resumable path before using it for 2027.
- `RestClientConfig` has no explicit request timeouts/retry policy. Pipeline steps catch errors separately, and the final log can say complete even when a step failed; the failure-boundary work should expose the result of each step.
- `BackendApplication` already enables async. The frontend `/api/sync` proxies to the authenticated backend trigger and treats 202 as “started”; the backend currently has no run-status endpoint and no single-flight guard.
- Scheduling is external today; `@EnableScheduling` exists, but there are no `@Scheduled` methods or scheduler configuration files.

## Progress

- **Day 1 complete:** Calendar refresh now scopes returned weekends to the requested year, retains local history across years, ignores testing-only meetings, and removes locally cached testing meetings plus meetings explicitly listed as fully cancelled. The sync checks the current and next calendar year, with `F1_SEASON_YEAR` available to select another year. The 2026 standings path remains tied to OpenF1's `latest` data until 2027 championship data is published. Backfill now accepts a year and only runs under the explicit `backfill` Spring profile.
- **Day 2 complete:** Only sessions with a valid, elapsed `date_end` and no cancellation flag are considered complete. A malformed timestamp skips only that session. Each non-empty refresh now rechecks existing session rows, replaces useful classifications, and carries forward cached classification and other lists when the fresh field is empty or uninformative. An empty or failed meeting fetch still leaves the cache untouched.
- **Day 3 complete:** OpenF1 pit/stint endpoints are now called only for `Race`, `Sprint`, or `Sprint Race`. Refreshes clear strategy fields for other session types while preserving delayed/missing strategy fields for race sessions. The frontend only exposes Race Strategy when both the active session is Race/Sprint and stint data exists.
- **Verification:** Backend `mvnw -q -DskipTests compile` and frontend `npx tsc --noEmit` completed successfully; tests were not run.
- **Next:** Day 4 telemetry refresh and retention.
