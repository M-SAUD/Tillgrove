# Tillgrove release tracker

## Documentation maintenance - 21 December 2026

- Updated the README, contributor guide, product assessment and launch guidance to reflect current development behavior and checks. Removed two superseded implementation and redesign plans, including their obsolete data-reset and packaging instructions. The local owner guide is excluded from Git and was updated on this device only.
- Documentation checks: local Markdown targets resolved and `git diff --check` passed. Release, accounting, signing and external verification gates remain open as listed below.

## Pip visibility — 19 December 2026

- The device-wide **Show Pip** setting hides the character across onboarding, the dashboard, learning and celebrations while keeping XP, learning progress, streaks and messages available. Existing visibility preferences are retained.
- Typecheck, lint, build, all 67 unit tests and all 10 packaged Windows Playwright scenarios passed. The packaged guided-practice scenario also checks switching Pip off, reloading, and switching him back on. The existing renderer chunk-size warning remains.

## Guided first transaction — 19 December 2026

- Removed the workspace selector from the top bar. The sidebar switcher remains available.
- Added an onboarding entry to a guided Practice expense. Closing the form keeps the prompt available. Saving the expense completes the prompt and uses the existing learning achievement. Practice remains separate from live records.
- Typecheck, lint, build and all 65 unit tests passed. The packaged run passed 9 existing scenarios and the new scenario initially failed on an incorrect disabled-button assertion. The corrected guided scenario passed separately, including validation, resume, posting and XP. The existing renderer chunk-size warning remains.

## Pip motion — 18 December 2026

- Added idle, waiting, jumping and dancing motions. Workspace creation uses waiting, ordinary celebrations use jumping, and level-ups and ten-day streaks use dancing. Reduced-motion preferences suppress animation.
- Typecheck, lint, build, 65 unit tests with two workers, and all 9 packaged Windows Playwright scenarios passed. The first concurrent unit run timed out in the cloud snapshot test; the two-worker rerun passed. SVG design files expose the same motions using the root `data-motion` attribute.

## Desktop onboarding, Practice and Pip — 18 December 2026

- [x] Added independent [PIN visibility buttons](sidebar/pin-visibility.png), optional Windows Hello guidance, the workspace Select, sidebar motion and a keyboard-accessible Guide. The PIN locks the application. Local ledger files and attachments are unencrypted.
- [x] Added explicit Personal and Business choices, priorities, regional settings, optional experience and saved setup progress. Existing profiles can use Settings to resume or restart. Both purposes have the same free local tools.
- [x] Schema v3 separates live and Practice workspaces. Opening v2 first verifies a SQLite copy beside the database and then migrates transactionally. Preserve that copy with matching attachments. Only marked legacy samples become Practice. Existing live purposes remain unset. v1 migration stays deferred. Reject future formats.
- [x] Added Personal and Business Practice datasets, reset, main-process record ownership checks, labelled exports and live-only snapshot construction. Full local backup remains device-wide. Staged cloud restore keeps local Practice data and learning progress. Mixed cloud snapshots fail closed.
- [x] Bundled 31 offline tours, two ten-chapter paths, a glossary and tutorials. Shared Pip XP rewards successful exercises and tour completions once. Replays and resets preserve earned items. Free users can opt out of the seven-day Coming soon comparison in Settings. No purchasing or customer cloud access was enabled.
- [x] Installer work supersedes earlier identity guidance. The npm slug is `tillgrove`, Squirrel ID and product are `Tillgrove`, and the installer is `Tillgrove-Setup.exe`. The protocol, authentication origin and backup container stay unchanged. Use the single recognized data directory in place. Keep all folders intact if more than one is found.
- [x] Final checks passed on Windows x64. `npm run typecheck`, `npm run lint`, `npm test -- --maxWorkers=2` (65 tests), `npx vitest run --config cloud/vitest.config.ts` (10 tests), `npm run build`, `E2E_BUILD=1` packaging and all 9 packaged Playwright cases. The existing renderer chunk-size warning remains. The full suite was repeated after integration, not separately after every phase.
- [x] Additional packaged checks completed all 31 tours offline and verified 31 persisted tour awards. A fictional v2 profile with a configured PIN and an old Business preference migrated, unlocked and reopened its live ledger without forced setup or inferred purpose. The weekly opt-out check waits for dismissal. The workspace keyboard test waits for focus before Enter. Combined level and first-entry messages prevent one from replacing the other.
- [x] `npm run make` with test inspection disabled and `./scripts/verify-windows-package.ps1` passed. Verified the x64 1.0.3 Squirrel ID, title, executable product name, release fuses, package contents and RELEASES checksum. Local unsigned `Tillgrove-Setup.exe` SHA-256 `BF0C1898EE821F92E84D0FA74DA36D62A2B5167B6339149866CD2469AC73BA0D`.
- [ ] Crashpad remains unattributed. Started separate isolated Forge and packaged processes on Windows and captured their output during an 85-second launch window. Both applications started. Neither reported the original CreateFile failure. No crash collection or runtime workaround was added. A recurrence with the launcher, timestamp and emitting process is needed.
- [ ] Release gates include clean-machine installation, old-beta uninstall and reinstall with retained fictional data, shortcut and uninstaller inspection, Windows Hello hardware checks, signing and release approval. No public release. Paid cloud, billing, live shared ledgers and the website remain paused. The site guide, billing portal and internal feedback dashboard are future work.


## Windows Hello repeated-click fix - 17 December 2026

- [x] Disable the unlock action while Windows Hello is pending and ignore duplicate invocations. Store active WebAuthn challenges independently, select each using its signed client data, and consume it once. This fixes overlapping requests overwriting the expected challenge.
- [x] Added out-of-order and replay coverage. Type checking, lint and five auth tests passed. `npm run make` created `out/make/squirrel.windows/x64/Tillgrove-Beta-Setup.exe`.
- [ ] The reported delay before Windows Hello responds is device and Windows controlled. The visible waiting state is improved. Measure on the owner's Windows Hello device before adjusting the 60 second WebAuthn timeout or investigating operating system latency.

## Multi-currency valuation work in progress - 17 December 2026

- [ ] 21 December: Accounts now offers a searchable currency breakdown, per-group native currency subtotals, account sorting and clearer missing-rate actions. Balances through the report end date remain the selected snapshot behavior. Independent accounting review, currency catalog maintenance, remaining contextual help and chart tooltip precision are still open.
- [x] Accounts increment verification: typecheck, lint, 85 unit tests, production build, Windows test packaging and all 13 packaged Playwright tests passed. An earlier packaged attempt exposed duplicate sibling React keys that caused an Accounts render loop; the keys were removed and the full suite passed. The existing renderer chunk-size warning remains.
- [ ] 21 December: historical provider batches now split currency-code rejections so a single unsupported currency does not discard supported results. Requests retain broad annual date windows, have a 64-request and 20-second budget, and stop starting new requests if automatic updates are turned off. Missing rates remain unavailable and the report warning says some lookups failed. Independent accounting review and provider coverage remain open.
- [x] Historical batch verification: typecheck, lint, 85 unit tests, production build, Windows test packaging and all 13 packaged Playwright tests passed. Mock-provider tests cover split failures, preference changes and partial report rows; the packaged scenario verifies the main-process IPC path without contacting the provider. The existing large-chunk warning remains.
- [ ] 21 December: added an offline currency glossary, contextual help for net worth and rates, and a replayable first-foreign-account introduction. The automatic introduction follows successful creation only, checks for existing foreign accounts including archived ones, respects the experienced setting, and keeps live and Practice dismissal preferences separate. Additional contextual help for the remaining terms is still open.
- [x] Currency guidance verification: typecheck, lint, 82 unit tests, production build, Windows test packaging and all 12 packaged Playwright tests passed. The packaged test covers help, first-account guidance, opt-out and Guide replay; unit tests cover suppression conditions. The existing large-chunk warning remains.
- [ ] 21 December: native money displays now format ledger decimal strings without converting them to binary floating point; converted estimates round once to currency minor units. Account/report values can wrap, and category chart breakdowns retain exact decimal amounts. Chart geometry and some chart tooltips still use JavaScript numbers and should be treated as visual approximations; verify remaining chart tooltips and complete independent accounting review.
- [x] Monetary display verification: typecheck, lint, 81 unit tests, production build, Windows test packaging and all 12 packaged Playwright tests passed. Unit tests cover large and negative values, JPY and BHD rounding; a fictional packaged account verifies all digits beyond JavaScript's safe-integer range. The existing large-chunk warning remains.
- [ ] 21 December: valuations now use a two-leg cross rate when no direct or inverse rate exists. Direct/inverse pairs take precedence; otherwise the path whose older leg has the newest effective date wins, with the intermediate currency code breaking ties. Accounts shows both legs and report exports retain both source observations. Historical quotes requested for a different date no longer count as current quotes; Accounts flags provider observations more than seven days old as stale even if recently fetched. Independent financial review remains open.
- [x] Cross-rate verification: typecheck, lint, 80 unit tests, production build, Windows test packaging and all 12 packaged Playwright tests passed. Fictional tests cover direct precedence, inverse legs, missing legs, date matching and a Practice EUR-to-GBP cross via USD. The existing large-chunk warning remains.
- [ ] 21 December: Settings now offers a workspace display currency, a per-workspace automatic-rate preference, an account estimate preference, saved source/date details, explicit refresh and manual rate management with direction and inverse previews. Automatic refresh and historical report lookups honor the preference in the main process; explicit refresh remains available. Practice stays offline. Review rate management and accounting behavior independently before release.
- [x] Currency settings verification: typecheck, lint, 78 unit tests, production build, Windows test packaging and all 12 packaged Playwright tests passed. The first packaged run exposed delayed checkbox feedback; after making the update immediate with rollback on failure, the focused scenario and full suite passed. Unit tests cover workspace isolation, disabled automatic lookups and explicit refresh.
- [ ] 21 December: added a bundled offline currency-code catalog and searchable keyboard-accessible pickers for onboarding, workspace/account/document/budget forms, Accounts display and filter, and report conversion. Existing selected codes are preserved even when absent from the catalog. Provider rate availability is separate from code selection. Audit catalog currency coverage and establish an update process before release; the catalog includes some historical and nonstandard codes.
- [x] Catalog increment verification: typecheck, lint, 77 unit tests, production build, Windows test packaging and all 12 packaged Playwright tests passed. A fictional Practice scenario searches by name, selects with the keyboard, creates an NZD account, filters it and checks the no-results state. The existing large-chunk warning remains.
- [ ] 21 December: converted report details now include account/category rows and monthly income and expense estimates, in the interface and exports. Rows with a zero native balance remain visible when historical rate changes produce a nonzero estimate; missing rates stay unavailable per row or month. Independent accounting review remains open, including existing native balance-sheet presentation and sign conventions.
- [x] Detail verification: typecheck, lint, focused fictional correction, dated-rate and missing-rate tests, all 77 unit tests, production build, Windows test packaging and 11 packaged Playwright tests passed. The packaged test covers the converted row and monthly trend display. The existing large-chunk warning remains.
- [ ] 21 December: Reports offer optional estimated conversions. Flow summaries use posting-date rates; snapshots use the closing date. Balance sheets display separate asset, liability and equity estimates. Missing rates prevent a converted total; source and date evidence appear on screen and in CSV, Excel and PDF. Export uses the main-process snapshot that was displayed. Independent accounting review remains open. Automatic historical coverage depends on provider support and connectivity.
- [x] Report conversion verification: typecheck, lint, 76 unit tests, production build, Windows test packaging and all 11 packaged Playwright tests passed. Fictional unit fixtures cover dated manual rates, closing-date snapshots, missing rates and export contents. The packaged report test covers the conversion control and CSV export; it does not test a live provider. The existing large-chunk warning remains.
- [ ] 21 December: added a historical rate cache that requests whole calendar-year windows (including the preceding week) rather than individual posting dates. It keeps the provider observation date and requested local date, accepts a previous observation at most seven days old, skips requests already covered by manual or cached rates, and leaves unavailable rates missing. Practice never contacts the provider; failures preserve cached values. The [Frankfurter documentation](https://frankfurter.dev/) states that blended rates are reference rates, may be cached and used commercially, and are not a substitute for official compliance rates.
- [x] Historical cache verification: typecheck, lint, 74 unit tests, production build, Windows test packaging and all 11 packaged Playwright tests passed. At that increment historical responses were mocked and report conversion was not yet implemented; later entries above record its implementation and testing. The build retains its large-chunk warning.
- [x] 21 December follow-up: Accounts can optionally show a secondary estimated balance for each foreign-currency account, using the selected display currency and the same dated manual/reference rate rules as the overview. The preference is local to each workspace. Native balances remain primary; missing rates are identified. Typecheck, lint, 72 unit tests, production build, Windows test packaging and all 11 packaged Playwright tests passed. The packaged Practice test covers displaying an estimate and removing its rate. The existing large-chunk warning remains.
- [ ] 21 December follow-up: the owner chose cumulative closing-date balances for Balance Sheet, Net Worth and Debt. Native reports use all history through the end date, and the screen and exports label these as of that date. Flow reports still use the selected period. The dated-posting view has fictional-ledger coverage for entry dates, snapshots, deleted entries and workspace isolation. Independently review accounting presentation; historical provider requests must avoid disclosing individual transaction dates.
- [x] Follow-up verification: typecheck, lint, all 71 unit tests, production build, Windows test packaging and all 11 packaged Playwright tests passed. The production build retains its existing large-chunk warning.
- [ ] 21 December: when enabled, live workspace reference rates refresh on launch, reconnect and hourly while the unlocked app is open; Practice never calls the provider. Accounts supports manual rates and grouping. Currency catalog maintenance and broader accounting review remain open.
- [ ] Cross-currency transfers can record the actual received amount and a source-currency fee, charged separately or withheld. Fees are linked expenses; corrections reverse both entries and deleting or restoring the transfer updates both. Unit tests cover the ledger lifecycle and a packaged Practice scenario covers a withheld fee. More edge-case and independent accounting review is needed.
- [ ] Verification: typecheck, lint, 70 unit tests and the production build passed. Windows packaging succeeded. After making the date-sensitive scenario's fictional data and range explicit, all 11 packaged Playwright scenarios passed on a full rerun. The existing large-chunk warning remains.
- [ ] Dashboard and transaction default date ranges use UTC while Practice data uses the workspace time zone. Near midnight this can omit current-day activity. Decide and verify workspace-time-zone date behavior across screens before changing date semantics.

Earlier preliminary Accounts and exchange-rate notes have been removed because later entries above supersede them. Financial review and the other current open items remain listed above.

## Forms, workspace toolbar and transaction review - 17 December 2026

- [x] Matched the floating workspace toolbar to the sidebar, separated the two panels in Citrus and allowed the last dashboard row to fill its available width. See [packaged screenshots](sidebar/README.md#forms-and-transaction-review).
- [x] Replaced native dropdowns and colour fields with themed shadcn/ui controls. Missing accounts, transfer destinations, categories and contacts have creation actions that preserve the draft. Payment confirmation requires a matching account chosen by the user.
- [x] Linked bill, invoice and payment references by source ID. Added a read-only, workspace-scoped document line query and linked other entries to details. Removed the amount background and unsupported Edit actions. No schema, posting or balance changes.
- [x] Added themed delete confirmation, pointer feedback and dismissible reconciliation guidance. Reconciliation marks a statement match and can be reversed.
- [x] Passed type checking, lint, 53 unit tests, 10 Worker tests, the production build and all seven packaged Windows Playwright tests using isolated profiles. The existing renderer chunk-size warning remains. Restart Electron to load the document detail bridge. No new owner decision is needed for these local UI changes.

## Sidebar frame, window controls and Windows Hello - 17 December 2026

- [x] Restored the rounded inset panel in both sidebar widths. Reduced the footer to Settings, a Free-only Cloud features action and the profile. Moved Tillgrove Guide into the profile menu and restricted View plans to confirmed Free users. [Updated screenshots](sidebar/README.md).
- [x] Synchronized the title-bar icon, label and tooltip with native window state, including maximize, restore, minimize and renderer reload. Restart the main process after updating the preload bridge and IPC handlers.
- [x] Added distinct Windows Hello success and error announcements. Packaged tests verified cancellation, virtual platform enrollment and normal and selected text contrast across all seven themes. Physical Windows Hello testing remains open.
- [x] Verified type checking, lint, 53 unit tests, production build, Windows packaging and six packaged Playwright tests. Re-ran the sidebar test after adding cancellation coverage. The existing renderer chunk-size warning remains.
- [x] Added a Windows-only Forge startup check for an inherited Crashpad pipe that no longer exists. Unknown and live pipe values are preserved. Crash reporting and packaged runtime settings are unchanged.
- [ ] The original recurring Crashpad CreateFile error remains unconfirmed. It did not reproduce in isolated development and packaged baseline runs over four minutes, including a control with the inherited variable removed. A fresh Forge launch with the guard ran for another 130 seconds without the error. If it recurs, compare the exact launching terminal, process lifetime and timestamps using an isolated profile. Keep diagnostic output private.

## Compact desktop navigation and plan comparison - 17 December 2026

- [x] Kept the original title bar, replaced duplicate branding with an accessible workspace switcher, and added an icon rail, narrow drawer, pinned guide, settings, cloud pricing and local profile. [Technical notes and screenshot comparisons](sidebar/README.md).
- [x] Added per-workspace visual preferences with 218 bundled icons, eight colours and initials. Reused the existing creation, settings and sample services. Cleared stale data on workspace changes and rejected late refreshes.
- [x] Passed typecheck, lint, 52 unit tests, 10 Worker tests, production build, Windows packaging and all six packaged Playwright tests using isolated data. The renderer chunk warning remains. No ledger migration or installer identity change.
- [x] Rebuilt the local Windows package without the E2E flag and verified the Node inspection fuse is disabled. No installer was released.

### Remaining work after the sidebar redesign

- [ ] Review keyboard and screen-reader navigation, focus return, contrast and truncation across themes. Check the drawer at high zoom, short windows, long workspace names and large lists. The automated checks cover selected flows only.
- [ ] Verify the installed app on clean and upgraded Windows systems with isolated profiles. Check sidebar preferences, workspace appearance, PIN, attachments, backup restore and rollback. Include Windows Hello on supported hardware.
- [ ] Complete independent accounting and multi-currency review, remaining locale checks and the private tester exercise before public release.
- [ ] Verify private Supabase sign-in, account isolation and profile changes before enabling cloud identity. Prove second-device backup recovery independently of the pricing screen.
- [ ] Keep customer billing and team access disabled pending provider selection, sandbox tests and release approval. See [remaining work in delivery order](launch-roadmap-and-open-decisions.md#remaining-tasks-in-delivery-order) and [owner decisions](launch-roadmap-and-open-decisions.md#owner-decisions-still-open).

## Category, document, and report polish · 17 December 2026

- [x] Updated the npm package name shown by local scripts to `tillgrove`. Preserved the explicit Tillgrove executable name and existing Squirrel package ID.
- [x] Made the account creation and edit exclusion checkbox readable in charcoal mode and gave it a full-width, keyboard-focusable row.
- [x] Made Income and Expense category totals readable with a dedicated high-contrast count badge. Replaced the transaction-entry help icon's inert title tooltip with a keyboard-operable disclosure.
- [x] Bill and invoice forms now create multiple item rows with an independent category and tax rate per row. Quantity and unit-price fields use numeric controls, validate inline, and retain the existing document posting and tax calculations.
- [x] Audited numeric modals and added browser constraints plus main-process validation for tax rates, recurring intervals and amounts, budgets, account balances, opening balances, and exchange rates. Transaction amounts keep the existing calculator entry and character validation.
- [x] Refined report filters, result hierarchy, trend chart styling, empty states, and currency-separated sections. Suggested CSV, Excel, and PDF names now start with `Tillgrove-`.
- [x] Verification: typecheck, lint, 50 unit tests, production build, Windows package, and five packaged Playwright tests passed. The build retains the existing large-renderer-chunk warning. No database migration or financial posting rule changed; multi-line bills use the existing document service and balanced posting path.

## Wallet and sprout logo · 16 December 2026 · 1.0.3

- [x] Renamed the public GitHub repository to `M-SAUD/Tillgrove`, updated the local `origin`, and refreshed repository links in the contributor documentation.
- [x] Owner chose a minimal wallet with a banknote-textured leaf. Updated the splash screen, sidebar, title bar, Windows app and setup icons. Pip remains the wallet guide.
- [x] Type checking, lint, 48 unit tests, production build and four packaged Windows tests passed. Reviewed the light and dark size previews and packaged dashboard. Verified all ten icon sizes in both executables and the package security settings. The renderer bundle warning remains.
- [x] Unsigned x64 installer SHA-256 `18361386DB4199A4958F4F5B1BC50FCBF790D4318EA9A227F6257EC3858439FD`. Clean installation, installed shortcut and upgrade checks remain open. No public release.

## Contributor workflow · 16 December 2026

- [x] README and CONTRIBUTING now explain the current pull request base, review path to `main`, Windows CI checks, Playwright test scope, Worker test command, and manual release approvals. Documentation only; no app tests were run for this update.
- [ ] Clean installation, upgrade, signing, tester rollout and public release remain open; see the Private Windows beta checklist below.

## PIN clarity · 16 December 2026 · 1.0.2

- [x] Removed low-contrast banners, simplified PIN creation and unlock, and kept the local file encryption notice visible. Windows Hello alternatives appear only when enrolled. No authentication or storage changes.
- [x] Type checking, lint, 48 unit tests, production build and four packaged Windows tests passed. Checked the setup and unlock screenshots and mismatch feedback. The existing bundle-size warning remains.
- [x] Verified the unsigned x64 package and copied installer SHA-256 `F2490ABCFDBB797D0D3FF7F1FB83173F6C41B8F1C23E271E3A7D0C91501C1991`. The clean install, upgrade and hardware checks below remain open.

## Private Windows beta · 16 December 2026

- [x] Tillgrove 1.0.1 and Pip. The owner selected a free unsigned private Windows beta for 5–10 invited testers. Use the [private beta guide](private-beta.md) and fictional records only.
- [x] Keep the Squirrel package ID, WebAuthn origin, local preference keys and backup formats. Fresh packaged profiles use `%APPDATA%\Tillgrove`. Reuse a single existing ledger folder without migration. Stop if multiple candidate ledgers exist. Explicit test profiles stay isolated.
- [x] Charcoal defaults for new profiles, seven themes, collapsible navigation, editable workspace dashboards, daily and monthly trend views, optional Pip accessories for setup, local backup and report export. Layouts and rewards stay on this device. Additional templates follow the beta.
- [x] Type checking, lint, 48 desktop tests with one worker, 10 Worker tests, production build and four packaged Windows Playwright scenarios passed. The build still warns about the size of the renderer bundle. Packaged checks covered fictional backup/restore, theme persistence, dashboard ordering, visibility, reset and currency separation. Inspected onboarding and dashboard screenshots.
- [x] Built the unsigned x64 setup locally with release fuses. The package verifier checked the license, app archive, executable, Squirrel metadata and Electron fuses. SHA-256 of this build is `FD1FF4A78EC6598B738FB51B2AA992A66B3BEF695DC4C480C934F72C5928FF36`. No distribution performed.
- [ ] Verify clean installation and upgrade from the older Windows installer on isolated machines. Check shortcuts, PIN, Windows Hello on compatible hardware, recovery and rollback on supported Windows versions. Packaged app tests do not exercise the installer.
- [ ] Recruit invited testers after clean-install checks. Record issues privately. Public signing, publication, brand clearance, accounting and accessibility review remain open. The landing site, v1 migration, paid cloud and live shared workspaces remain deferred.
- Historical entries below use the product name and test counts in effect at the time.

Solo release research (2026-12-15): see [solo developer release guide](solo-developer-release-guide.md) for sourced Store, signing, cost, and direct-distribution options. Documentation only; no app tests or release actions performed. MSIX packaging, data migration, signing, eligibility verification, and owner release decisions remain open.

Use [AGENTS.md](../AGENTS.md) and the [desktop goal prompt](app-goal-prompt.md) when taking the next app module.

## Completed in this change

- [x] Stop destructive v1 reset and preserve database and attachments.
- [x] Add personal/business setup, priority selection, and regional inputs for the first workspace.
- [x] Add a separate sample workspace with explicit removal.
- [x] Add TrackBuddy mascot, visible naming, MIT license, and contributor/security documentation.
- [x] Document product gaps, monetization hypotheses, and roadmap.

## Pricing and feature decisions

- [x] Record the free local-use policy and USD 9/month Individual and USD 15/user/month Business plans.
- [x] Create the [feature tracker](feature-tracker.md) for Free and Paid decisions.
- [x] Classify all local features Free and cloud features Paid (13 December 2026).
- [ ] Choose a payment gateway. See the [billing and Windows launch guide](billing-and-windows-launch.md).
- [ ] Validate storage, email, payment, and support costs before offering subscriptions.

## Payment-provider application readiness

See the [launch roadmap and open decisions](launch-roadmap-and-open-decisions.md) for the 14 December 2026 handbook assessment and remaining work across Windows, Supabase, Brevo, Cloudflare and Creem.

Owner-supplied checklist; requirements and acceptance depend on the selected provider. Verify each item against the live application before marking it complete. The separate marketing site remains paused until reopened.

- [ ] Website on an owned custom domain, accessible for provider review.
- [ ] Working Electron application or testable demo, with reviewer access and instructions.
- [ ] Accurate product description and representative screenshots.
- [ ] Clearly displayed pricing and billing terms for the proposed offering.
- [ ] Published privacy policy covering actual data handling and providers.
- [ ] Published terms and conditions or end-user license agreement.
- [ ] Published refund policy consistent with the selected provider's requirements.
- [ ] Customer support email that works and matches the provider dashboard information.
- [ ] Product download or delivery instructions that reflect the release actually available.

These are readiness tasks, not confirmation of provider approval or authorization to publish, deploy, or enable billing.

## Paid cloud billing and dispute readiness · 16 December 2026

The payment gateway is undecided, Creem approval is pending, and the app has no checkout or license-key activation flow. Keep customer billing disabled until the provider and launch policies are approved and tested.

- [ ] Confirm the selected provider's current contract, seller account fee schedule, chargeback liability, evidence deadlines, and refund process. Creem's terms assign the merchant chargeback amounts and associated fees; its public article cites a $25 USD/EUR fee, which must be checked against the approved account and written terms. [Creem Merchant Terms](https://www.creem.io/terms), [public chargeback article](https://www.creem.io/blog/chargeback-fees).
- [ ] Decide and test the renewal reminder, billing portal/cancellation path, statement-descriptor disclosure, refund policy, and customer support response target in sandbox. Confirm provider support for pre-renewal notices; the Creem webhook reference consulted 16 December 2026 does not list `subscription.renewal_upcoming`. Do not commit to a 48-hour refund or assume one prevents a fee without confirmation. [Creem webhook reference](https://docs.creem.io/skills/creem-api/WEBHOOKS).
- [ ] Define and test minimal, access-controlled, time-limited dispute evidence and provider checkout fraud controls. Record billing and entitlement events needed for a dispute; exclude ledger contents and avoid collecting raw IP or full device names by default. Device activation limits apply only if a separate license-key product is chosen.

See the [cloud payments and signing guide](cloud-payments-and-signing-guide.md#chargebacks-refunds-and-activation-evidence) and [launch roadmap](launch-roadmap-and-open-decisions.md#3-provider-selection-and-sandbox-billing) for implementation detail. These remain open work; no billing implementation or live charge was performed.

## Current module: workspace regional settings

- [x] First and additional workspaces accept valid locale and time zone settings, show actionable errors for invalid entries, and create no partial workspace on validation failure. Existing workspaces remain unchanged.
- Dependency: shared workspace validation, creation IPC, and SQLite transaction. Whole-app locale formatting remains open.
- Validation (2026-12-04): `npm run typecheck`, `npm run lint`, `npm test` (39 tests), `npm run build`, `E2E_BUILD=1 npm run package` (PowerShell environment variable), and `npm run test:e2e` (4 packaged Windows tests) passed. The first E2E run exposed an incorrect test selector; the corrected full suite passed. Build reports a large renderer chunk warning.
- Audit: validation occurs before writes; no migration, deletion, ledger calculation, or installer identity changes. Errors use an alert for assistive technology. Existing regional display is not consistently applied throughout the app. This development package is not a signed public release; additional Windows recovery, independent accounting and accessibility reviews, and signing/upgrade verification remain open.

## Current module: dashboard accessibility and desktop visual refresh

- [x] Dashboard date controls are keyboard-operable, chart values are available as text, all currencies remain separately visible, and loading or errors do not present invented totals.
- [x] Refresh shared desktop surfaces with rounded controls and focus states; verify dashboard text and selected controls for contrast in each theme, reduced motion, and normal/minimum window sizes.
- Dependency: renderer dashboard, preload and reports IPC, existing ledger calculations; no financial semantics or schema changes. Independent accounting and full accessibility review remain separate.
- Validation (2026-12-04): `npm run typecheck`, `npm run lint`, `npm test` (39 tests), `npm run build`, `$env:E2E_BUILD='1'; npm run package`, and `npm run test:e2e` (4 tests) passed. The first unit run timed out in the existing cloud snapshot test under concurrent checks; a standalone full rerun passed. Build retains the large renderer chunk warning.
- Audit: dashboard values use existing report calculations and currencies remain separate; no changes to SQLite, backups, attachments, authentication, or installer identity. The packaged development test covers representative keyboard and contrast cases, not a full screen-reader or accessibility audit. Additional Windows recovery, independent accounting and accessibility reviews, signing and upgrade verification remain open.

## Citrus theme and desktop demo

- Acceptance: select Citrus in Appearance, reopen the app with the same theme, and read the dashboard at desktop and narrow widths. Capture the offline expense workflow with fictional data for the marketing site. Depends on the existing device theme preference.
- [x] Citrus persists after PIN unlock on relaunch. The local site preview includes a 13.8-second captioned recording of a fictional purchase and its balance change.
- Verification: desktop typecheck, lint, build, Windows development packaging and all four packaged tests passed. All 39 unit tests passed with `npm test -- --maxWorkers=1` after two default runs timed out in the existing cloud snapshot test. The Astro build generated six pages. Verified playback, captions, scroll effects, reduced motion and horizontal fit in Chrome at 1280px and 390px. Public deployment and signed installer release remain pending.

## Wallet mascot

- [x] Show three hand-drawn SVG expressions during setup and a decorative wallet beside empty-state guidance. Verify onboarding and an empty workspace in the packaged Windows app. Depends only on renderer components. See the [expression sheet](buddy-expressions.svg).
- Passed typecheck, lint, 39 unit tests, build, Windows development packaging and all four packaged end-to-end tests. Inspected the packaged onboarding and empty-workspace screenshots.

## Current module: monetary locale display

- [x] Monetary values and chart tooltips follow the selected workspace locale, including after switching workspaces. Invalid historical locales fall back safely. Ledger values remain unchanged.
- Dependency: existing workspace list and renderer formatting. Date and timezone behavior remains a separate review.
- 2026-12-09: typecheck, lint, build and 39 tests with `npm test -- --maxWorkers=1` passed. Packaging failed with network access denied; an escalated retry stalled during Electron download and was stopped. Packaged Windows tests and direct locale-switch verification remain open. Build reports the existing large chunk warning.
- 2026-12-09 continuation: typecheck, lint, build, 40 tests with `npm test -- --maxWorkers=1`, Windows development package and all four packaged tests passed. Packaged tests confirmed US and German number formats after switching fictional workspaces. An initial added test incorrectly expected a PIN prompt on renderer reload and was corrected.
- Scope audit: display-only change, including balance adjustment dialogs. No SQLite, ledger, attachment, backup or installer changes. Regional date and timezone formatting remain open.

## Buddy greeting and engagement

- [x] Buddy greets users on onboarding and first-entry guidance, with reduced motion respected. The in-app mark now uses a friendly wallet. First and 100th transaction celebrations exclude sample workspaces and are dismissible. First-record celebration passed in the packaged app.
- [x] Add the owner-selected recording-day streak, 10-day celebration, optional in-app reminders, and matching Windows icon. The 100-record milestone and failure, restore, and accessibility cases need broader verification. Milestone acknowledgement and reminder preferences use device browser storage and are not included in backups.
- Verification: typecheck and lint passed. All 40 unit tests passed with a 15-second timeout after the cloud snapshot test timed out at five seconds. Windows development package and four packaged tests passed.

## Current module: recording streak and reminders

- [x] Progress reflects consecutive calendar days of actual transaction recording in the workspace timezone, including days that span month and year boundaries. Corrections, sample records, and backdated transaction dates do not create additional days.
- [x] The tenth consecutive day receives one celebration. An optional in-app reminder defaults off, is dismissible, and appears only while the app is open.
- Dependency: existing journal creation timestamps, validated IPC, workspace timezone and local device preferences. No database migration or financial semantics changes.
- Validation: typecheck, lint, build, 44 tests using `npm test -- --maxWorkers=1 --testTimeout=15000`, four packaged Windows tests, `npm run make` with E2E_BUILD unset, and `./scripts/verify-windows-package.ps1` passed. Tests cover timezone/day boundaries, missed days, correction history, sample exclusion, 10-day calculation, first-record celebration and reminder opt-in. A signed release and additional accessibility and restore validation remain open.

## Desktop onboarding and visual polish

- Acceptance: npm prints TrackBuddy, focus rings remain visible at a thinner width, Quick Add items have icons, Citrus navigation stays legible, and empty monetary periods show zero. First-run guidance leads to a real post, Settings provides a repeatable guide, and Buddy motion respects reduced motion.
- Scope: desktop renderer and npm metadata. Keep Squirrel identity, installed executable, data path, accounting semantics, and cloud entitlements. See the [desktop launch playbook](desktop-launch-playbook.md) for open-source readiness, publishing, cloud account setup, monetization and the competitor comparison.
- Verification (2026-12-10): typecheck, lint, 44 unit tests, and build passed. The Windows development package and all four packaged tests passed, including the zero amount, Quick Add icons, first-run checklist, Citrus Settings contrast, and quick guide. The renderer build reports its existing large chunk warning. Native Windows notifications, a supported upgrade test, and release signing remain open.

## Current module: milestone feedback

- [x] Successful first and 100th transaction celebrations use the complete active transaction count, exclude sample workspaces and corrections, and remain decorative with reduced motion. Failure to load optional celebration data must not make a successful transaction appear to fail.
- Dependency: transaction creation IPC, SQLite journal, renderer feedback. No ledger calculation or retention changes.
- Audit: milestone counts use active, non-superseded income, expense and transfer records rather than the paginated transaction list. Celebration failures do not change a saved entry; confetti is decorative and respects reduced-motion preferences. Milestone acknowledgements remain device-local.
- Verification (2026-12-12): `npm run typecheck`, `npm run lint`, `npm test -- --maxWorkers=1 --testTimeout=15000` (45 tests), `npm run build`, `$env:E2E_BUILD='1'; npm run package`, and `npm run test:e2e` (4 packaged Windows tests) passed. The packaged test covers the first-record celebration; the ledger regression covers counts beyond 1,000 and corrections. Build retains its existing large-chunk warning.
- External validation remains separate: signed public release, supported upgrade testing, and customer cloud and billing validation are still open. The 100th-record animation has not been separately exercised in a packaged UI test.

## Pending

- [ ] Deferred by owner. Implement and verify v1 migration using representative historical databases and attachments when this work is reopened.
- [x] Add local backup and restore for workspaces and attachments, with integrity checks and a pre-restore rollback copy.
- [ ] Verify recovery on additional Windows versions and document the app data location.
- [x] Separate currencies in dashboard category charts and transaction summaries.
- [ ] Independently review financial calculations, including other multi-currency reporting paths.
- [ ] Review calculation and report semantics with an accounting specialist.
- [ ] Complete a full keyboard, screen-reader, contrast, and user usability audit.
- [x] Validate regional settings when creating additional workspaces.
- [ ] Apply each workspace locale consistently to remaining dates and amounts across screens and exports.
- [x] Build a Windows x64 Squirrel installer locally and verify the TrackBuddy MIT notice in its package.
- [x] Add a Windows CI workflow and installer verifier.
- [x] Verify the Windows workflow on GitHub's hosted runner. The [first run](https://github.com/M-SAUD/Tillgrove/actions/runs/47300352084) passed the build, 38 unit tests, four packaged app tests, and unsigned installer verification.
- [ ] Configure publisher signing, verify clean install and upgrade, and publish a GitHub Release with a signed installer and checksum.
- [ ] Verify update delivery between signed releases, then link the installer from the marketing site.
- [ ] Test demand for the approved monthly prices and validate storage and support costs before selling subscriptions.
- [ ] Review dependencies, commit history, and public repository security settings before release.
- [x] Confirmed the MIT license is present on local main at commit `0302e5f`. Keep dependency notice review in the release checklist.

## Desktop and marketing site

- [ ] Paused by owner. Resume review of the separate marketing site and demo only when requested. Production deployment requires separate approval.
- [x] Verify revised palette, navigation, and first-use flow in the packaged app.
- [x] Verify local backup, restore, PIN unlock, and rollback copy in a packaged Windows end-to-end test.
- [x] Apply the teal and stone desktop palette, use the SVG ledger mark, and verify frosted window and workspace bars in the packaged app.
- [x] Add three sample-data screenshots, keyboard-accessible product previews, and reduced-motion support.
- [x] Add pricing cards and a complete feature comparison with planned and undecided tiers labeled.
- [x] Build and verify standalone Astro landing page, public roadmap, pricing, and Wrangler static assets dry run.
- [x] Push the marketing source to its separate private GitHub repository.
- [x] Deploy and verify the [marketing site](https://trackbuddy-landing.saudrozf.workers.dev/) with Wrangler.
- [ ] Paused with the site redesign. Connect the landing repository under Cloudflare Workers Builds when site work resumes.
- [ ] Verify the Tillgrove display name on an installed Windows upgrade. Verify that upgrades preserve existing data and shortcuts when product metadata changes.

## Release and marketing sequence

- [x] Build the programmatic guide hub and three product walkthroughs with original examples, canonical URLs, social metadata, and an XML sitemap.
- [ ] Recruit 5 to 10 Windows testers. Ask each to install, try the sample, add their own fictional entry, then make and restore a backup. Record installation blockers and first-run confusion.
- [ ] Record a short demo showing setup, a transaction changing an account balance, and a report export. Publish it alongside the signed download and first-run guide.
- [ ] Verify the landing host in Search Console, submit the sitemap, and review indexed URLs plus clicks and impressions by query. Recheck the canonical host if a custom domain is added.
- [ ] Publish GitHub release notes and the download link, then share the demo in relevant Windows, open-source, and freelancer communities where project posts are allowed.
- [ ] Measure guide visits, download clicks, release asset downloads, and tester-reported activation. Start with site and GitHub measurements plus voluntary feedback.
- [ ] Expand the guide set only when search or tester feedback shows demand and there is a distinct example or workflow to publish.

## Cloud backup and privacy

- [x] Decide that Individual includes personal cloud backup and Business adds team access.
- [x] Decide that cancellation locks cloud access until reactivation and committed backups stay until account deletion.
- [ ] Finish the desktop team invitation, authenticated key sharing, and key rotation flows. Verify them with Business seats and role revocation.
- [x] Verify account deletion and R2 cleanup retry in Worker tests with synthetic data.
- [ ] Verify Cloudflare-side recovery from a Worker process ending during a part write.

- [ ] Verify local recovery across devices before relying on cloud copies.
- [ ] Verify client-side streaming encryption for the 1 GB allowance and obtain independent review.
- [ ] Verify cloud password and recovery-key access on a second device.
- [ ] Configure a private Cloudflare test hostname, Access application, D1 and R2. Verify desktop sign-in, uploads, restores, and retention against the deployed test service.
- [ ] Review encryption, authentication, deletion, metadata handling, and recovery with an independent security reviewer.
- [x] Verify cloud entitlement, tenant isolation, role and seat checks, quota, and cancellation/reactivation with Worker tests.
- [ ] Verify interrupted backups, restores on a second device, and quota exhaustion against the private Cloudflare test service.
- [x] Owner chose paid additional storage and selected-backup deletion at 1 GB.
- [ ] Specify and implement storage pricing, downgrade, quota and safe deletion behavior; cover canceled vaults in capacity planning.
- [ ] Implement and validate preferred Supabase Google sign-in and confirm provider pricing for customer scale. Document the metadata, logs, retention, and deletion in the customer privacy notice.
- [ ] Complete billing only after the payment gateway is chosen. Keep paid launch disabled until then.


## Future roadmap: Business shared workspaces

Live workspace collaboration is outside the launch scope. Shared backup vaults and team roles remain in scope for Business. Keep the workspace API disabled.

- [x] Add the opt-in Business API for encrypted current revisions. Verify plan and role checks, conflict rejection, cancellation/reactivation, key rotation, and owner deletion in Worker tests.
- [ ] Connect desktop invitations, verified member keys, key delivery, and rotation to the existing Business roles.
- [ ] Add desktop sharing for one selected workspace. Keep unrelated workspaces, app credentials, and device settings outside the shared payload.
- [ ] Add a shared workspace picker and role-specific access in the desktop app. Keep a local draft when a newer team revision blocks a save, and ask the editor to review both versions before retrying.
- [ ] Verify edits on two devices, including interrupted sync, simultaneous saves, viewer access, revocation, and cancellation/reactivation. Verify that account deletion removes shared workspace data.
- [ ] Validate storage size for real workspaces and attachments. The experimental API currently caps each encrypted revision at 256 KiB.
- [ ] Future roadmap: design revision history and recovery before shared-workspace launch. The shared workspace service holds current state. The separate backup service retains committed backups until account deletion.

## Owner decisions and provider research (2026-12-13)

- See [cloud, payments and signing guide](cloud-payments-and-signing-guide.md). Supabase Google authentication is preferred but not implemented or configured; the existing Worker trusts Cloudflare Access. Customer cloud and billing remain disabled.
- All local features are Free; cloud features are Paid. Offer additional storage and selected-backup deletion at the 1 GB limit after implementation and validation. Shared-workspace history and recovery are deferred.
- Documentation-only changes: no app or cloud tests run. Provider research and account sign-in are not deployed validation.

## Requested follow-up: data location and guide topics (2026-12-14)

- [x] Superseded by the 16 December owner decision. Keep existing Windows data folders in place. Fresh installs use Tillgrove. Do not migrate the v1 schema.
- [ ] When the separate marketing site work resumes, consider original guides on budgeting with irregular income and a practical plan for getting out of debt. References for research: https://www.ynab.com/guide/irregular-income and https://www.ynab.com/guide/how-to-get-out-of-debt. Site source and deployment remain paused; do not copy the source articles.
- 2026-12-14: Requests recorded only; the data path and site have not been changed or tested. Cloud recovery on another device, interruption cleanup, and independent security review remain open.

## Desktop usability review — 1 January 2027

The review branch adds a next-payment card, workspace-day date filters, quieter transaction rows, workspace icon/image preferences, shorter creation fields, and individually selectable Settings panels. Bundled language catalogs cover selected navigation and workspace controls in Sinhala, Tamil, German, Spanish and French. Remaining English screens, messages and translations require further work and review.

Windows type checking, lint, production build and 85 baseline unit tests passed. Two new calendar cases passed independently. The packaged suite passed 12 scenarios on its first run. The remaining scenario was updated to open the Appearance & security panel and passed on rerun. No installer release or cloud deployment was performed.

## Private integrations and Windows verification — 1 January 2027

The stacked review branch wires Google sign-in through Supabase to the existing desktop session and backup vaults. Private staging accounts can open a Creem Test Mode checkout or billing portal. Signed payment notifications and server-side subscription lookups control Individual sandbox access. Google and billing require explicit staging configuration. Setup and the second-device exercise are in the cloud README.

Type checking, lint, production build, all 87 unit tests, all 12 Worker tests, Windows packaging and all 14 packaged Playwright scenarios passed. The Worker integration tests use simulated provider responses. The packaged tests cover invalid and valid workspace images, language persistence and Settings panel navigation. Fixed the translated Settings button's accessible name and date-sensitive tests that expected a two-day-old Practice entry in the current month on January 1.

Open: actual staging Google consent, Creem sandbox purchase, webhook delivery, portal and second-device restore with fictional data. Provide the staging Worker and Supabase project, approved test identity and a configured Creem test product through the private staging setup. Full translation coverage, commercial policy and public release review remain open.
