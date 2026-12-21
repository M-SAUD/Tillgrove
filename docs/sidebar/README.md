# Tillgrove desktop navigation

The old shell repeated the title-bar logo in a large sidebar card, selected workspaces in the top bar and hid the entire sidebar when folded. The new shell keeps the original Electron title bar, puts a two-line selector above navigation, and preserves icon access when folded. The rounded panel keeps Settings and the profile pinned below the scrollable navigation. Open the profile menu for Tillgrove Guide. Only confirmed Free users see Cloud features and View plans. Paid and unavailable states keep the same compact layout without empty rows.

| Theme | Original | Compact |
| --- | --- | --- |
| Charcoal | [Before](before-dark.png) | [After](after-dark.png) |
| Light | [Before](before-light.png) | [After](after-light.png) |

[Collapsed rail](after-rail.png) / [Practice switcher](after-switcher.png) / [Multiple workspaces](after-multiple.png) / [Appearance](after-icons.png) / [Profile](after-profile.png) / [Pricing](after-pricing.png) / [Narrow window](after-narrow.png)

These screenshots use isolated Windows profiles, sample data and fictional workspaces.

## Component boundaries

- The renderer uses the [shadcn Sidebar](https://ui.shadcn.com/docs/components/sidebar) provider and icon collapse pattern. Generated with shadcn 3.8.5 after the latest CLI failed on its MCP dependency. See [license](shadcn-LICENSE.md). Keep the adapted provider when updating registry components. The app uses its existing CSS tokens and UI primitives with Radix popovers, dialogs and tooltips, without a global Tailwind reset.
- LedgerApplication still owns page routing, the onboarding priority rules, the quick guide and creation forms. AppSidebar renders the links and anchored menus. Search appears at six workspaces. Manage workspaces always offers search. Search includes name, purpose, practice status and currency.
- The title bar reads the initial maximized state through the preload bridge. Native maximize, unmaximize and restore events update its icon, accessible name and tooltip. Restart Electron when updating main-process IPC or preload code so all three processes use the same bridge.
- The sidebar reserves 240 px expanded and 60 px collapsed. Ctrl+B and the top-bar button toggle it. Narrow widths below 1100 CSS pixels default to the rail. Below 900 CSS pixels a modal drawer handles zoomed layouts. Temporary narrow choices leave the desktop preference intact.
- The store resolves sample flags through the existing isDemo bridge before displaying a newly listed workspace. Switching immediately clears cached financial views. Only the most recent refresh for the current ID can publish data or an error. The practice entry points reuse an existing sample. Return selects a verified real workspace, or offers creation when there is none.
- Local settings use the existing per-workspace setup keys plus tillgrove:sidebar-open, tillgrove:display-name, tillgrove:appearance:<workspace-id> and tillgrove:last-real. Appearance is cosmetic. The searchable Tabler library loads on demand from the installed application. No remote icon provider receives names or search terms.
- A blank display name falls back to Local user. The local name is device-specific and independent of the PIN and any cloud account. Plan labels come from the existing cloud status bridge. CloudBackupPanel publishes status changes for the footer. Unknown status shows Plan unavailable. Business workspace purpose never grants a subscription.
- Cloud features opens an offline comparison page. Both paid plans are previews. Private cloud controls remain in Settings on configured builds. Supabase profile synchronization, sign-in rollout, payment processing, and live shared ledgers are outside this change.

## Windows Hello feedback

The Settings panel shows a success checkmark or an error alert. The packaged test uses a virtual platform authenticator with an isolated ledger and checks foreground and selection contrast in all seven themes. A physical Windows Hello device remains part of the beta checklist. [Charcoal example](hello-dark.png) and [light example](hello-light.png).

## Windows development startup

An editor terminal can retain a reference to a Windows Crashpad handler after its named pipe disappears. The Forge preStart hook drops that reference only if it matches the Windows Crashpad naming pattern and the pipe is absent. It preserves valid or unrecognized values and leaves the environment unchanged when enumeration fails. No reporting or logging switches are disabled. The packaged app does not use this hook.

## Forms and transaction review

The inset toolbar and sidebar share the workspace background. The overview wraps widgets to use the remaining width on each row. [Overview example](recurring-row.png) and [Citrus toolbar with reconciliation help](citrus-help.png).

The shadcn/ui Select, Popover and Alert Dialog patterns use Radix primitives and the app's semantic CSS. [Account types](account-types.png), [colour picker](account-colors.png) and [missing account](missing-account.png) show the controls. A transfer needs a second active account. Payments require an explicit account in the document currency. Creating a missing record returns to the draft.

[Transaction references](transaction-links.png) use the journal source ID and workspace to open [document details](bill-detail.png). The read-only document line query checks both IDs. Other entries open their own details. Reconciliation is a reversible statement check. Escape or a click outside dismisses its help. The [delete confirmation](confirm-delete.png) starts on Cancel. Use Restore in a deleted transaction's menu to undo it. Deleting unused accounts and categories is permanent.

## Verification

Use the checks and test-only Windows packaging flag in [CONTRIBUTING](../../CONTRIBUTING.md). Never distribute a package built with E2E_BUILD=1. The packaged tests use temporary profiles. Sidebar tests exercise keyboard focus, practice return, billing visibility, icon selection, persistence and narrow sizing. Unit tests simulate out-of-order workspace responses and account states.
