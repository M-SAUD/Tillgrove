# Tillgrove

[Private Windows beta guide](docs/private-beta.md). Use fictional records for testing.

A local-first Windows desktop app for small-business and personal finances, with workspace dashboards you can customize. Tillgrove is in private beta. Verify reports independently before relying on them for financial or tax decisions.

## Try it

Create an app PIN. Use the eye beside either entry to check its digits. Windows Hello enrollment is optional on supported devices.

Choose **Personal** for a dashboard focused on balances and budgets or **Business** for invoices, supplier bills and reports. Both include every local tool for free. Set your priorities, region and optional experience level. Skip pauses setup. Resume or restart under **Settings → Workspace**.

Choose **Personal Practice** or **Business Practice** to try fictional records without selecting a live purpose. Switch between them under Settings. Reset replaces only the selected Practice dataset, including its attachments. Local backups include all workspaces. Practice exports carry a label, and Practice entries never advance live recording streaks.

Open **Tillgrove Guide** from the book icon or profile menu. Search the offline glossary, follow a feature tour or complete a learning path. Lessons and successful exercises earn one-time XP across workspaces. Level rewards only change Pip’s appearance. Replaying a lesson or resetting Practice preserves your progress.

## Current features

- Multiple local workspaces, accounts and categories; income, expense and transfer entries.
- Account details, transaction corrections, budgets, recurring entries, invoices and bills.
- Dashboard and reports with CSV, Excel and PDF exports; local receipt attachments.
- Multiple account currencies, optional estimated conversions, manual rates and currency-aware reports. Reference rates are estimates and financial calculations still require independent review.
- PIN lock and optional Windows Hello where supported.

The app stores data locally. **The PIN locks the app; it does not encrypt the database or attachments.** Local backups are unencrypted. Restoring replaces the current workspaces and uses the PIN from the backup. Dashboard layout and Pip preferences are device-local and are not in the backup. New packaged installs use `%APPDATA%\Tillgrove`. Existing installs keep their current data folder. Cloud backup and sync are not available to customers. See [the assessment and roadmap](docs/product-assessment.md) for limitations and priorities.

Schema v2 upgrades to v3 transactionally after an integrity-checked SQLite copy is saved beside the database. Keep the matching attachments and a complete backup. Only marked legacy samples become Practice. Existing live purposes remain unknown until explicitly chosen. Version 1 databases are not automatically migrated. This version stops without changing them; retain a backup and the earlier app until a tested migration is available.

## Set up from the repository

On Windows x64, install Node.js 22.12 or later and Git, then open PowerShell:

```powershell
git clone https://github.com/M-SAUD/Tillgrove.git
cd Tillgrove
npm ci
npm start
```

The default branch is the starting point for a checkout; ask the maintainer which branch contains any unreleased changes. The first launch asks you to create an app PIN. Choose either Practice dataset to try fictional records.

## Development and release workflow

Contributors make a focused branch and open a pull request; changes reach the app after maintainer review and merge. The current review queue uses `tillgrove/release-readiness` as the integration branch: task branches target that branch, then a separate maintainer pull request carries reviewed changes to `main`. Check the pull request's base branch and [contribution guide](CONTRIBUTING.md) before starting, since branch targets can change.

GitHub Actions runs the [Windows verification workflow](.github/workflows/windows.yml) on pull requests and pushes to `main`. It runs type checking, lint, the Vitest unit suite, the production build, packaged Electron Playwright tests, and an unsigned installer/package check. This workflow checks code; it does not sign, publish, or automatically release an installer. The separate [Windows launch playbook](docs/desktop-launch-playbook.md) describes the manual release steps and approvals.

`npm test` runs the unit tests. `npm run test:e2e` runs the Playwright scenarios in `tests/e2e/`. Before that, set `$env:E2E_BUILD = "1"` in PowerShell and run `npm run package` to create an unpacked Windows app under `out/`; Playwright launches that executable with an isolated temporary data directory. It does not run the Setup installer or verify an upgrade. For Worker changes, run `npx vitest run --config cloud/vitest.config.ts`; that suite is separate from the current Windows workflow.

Windows publication is a separate manual process: prepare and test a versioned commit, sign and timestamp the installer with the approved publisher, verify clean install and upgrade, then create a draft GitHub prerelease with the installer, checksum, and notes. Publish only after owner approval. Merging a pull request or passing CI does not publish a release.

The last verified local installer was unsigned; clean installation, upgrade, signing, and tester checks remain open in the [release tracker](docs/release-tracker.md).

Run the project checks with:

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

To test the packaged app on Windows, enable the test build and run Playwright:

```powershell
$env:E2E_BUILD = "1"
npm run package
npm run test:e2e
Remove-Item Env:E2E_BUILD
```

## Create a Windows installer

Use Windows x64 with Node.js and dependencies installed. Open a fresh PowerShell session, or remove `E2E_BUILD` if it was set for tests, then run:

```powershell
Remove-Item Env:E2E_BUILD -ErrorAction SilentlyContinue
npm run make
./scripts/verify-windows-package.ps1
```

Electron Forge creates a Squirrel Setup executable, full NUPKG and RELEASES manifest in `out/make/squirrel.windows/x64/`. The verifier checks package contents and prints the Setup SHA-256. A locally built installer is unsigned unless signing is configured. Public distribution requires the separate signing, clean-install and upgrade checks in the [Windows launch guide](docs/billing-and-windows-launch.md). The Squirrel package ID is now `Tillgrove`. For older betas, verify a full backup, uninstall the old beta while retaining its application data, then install `Tillgrove-Setup.exe`. Multiple recognized data folders block startup until resolved. Never combine SQLite files or their WAL files manually.

Tillgrove shows a workspace recording streak based on the date a transaction was actually recorded in the workspace time zone. Reminders are optional, displayed inside the app while it is open, and stored on this device. Pip accessories and dashboard layouts are device-local. The database, attachments and local backups are unencrypted.

The renderer uses React and TypeScript with a restricted preload bridge to the Electron main process and SQLite.

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), the [feature tracker](docs/feature-tracker.md), and the [release tracker](docs/release-tracker.md). Licensed under [MIT](LICENSE).

For online test accounts, paid feature status, and the steps to publish the signed beta and open-source the default branch, see the [desktop launch playbook](docs/desktop-launch-playbook.md).
