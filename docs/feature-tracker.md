# Tillgrove feature and pricing tracker

This tracker records product features and pending pricing decisions. Update the **Tier decision** cell after the product owner decides whether a feature belongs in Free or Paid. An undecided tier is not a feature restriction.

Local use is free. Individual costs USD 9 per month. Business costs USD 15 per user per month and includes team access and roles. The beta allowance is 1 GB per personal or shared vault. Cloud backup is not available to customers yet. Creem is integrated for private Individual sandbox testing on this review branch. Live merchant approval, payout verification, and public checkout remain open. All local features are free and cloud features are paid by owner decision; planned features are not yet customer-ready.

A feature marked **Available** exists in the current development branch. It is not a guarantee that the feature is complete or ready for financial, legal, or tax use. **Planned** means no customer-ready capability is available. Review the [release tracker](release-tracker.md) for validation and release work.

## Local desktop features

All local capabilities, including planned local capabilities, are classified Free by owner decision. Availability and release validation remain separate.

| Feature | Current state | Tier decision | Notes |
| --- | --- | --- | --- |
| Local desktop use and data storage | Available | Free | Normal operation does not require a cloud account. |
| Compact navigation and workspace switcher | Available | Free | Search, switch, manage, customize icons and colours, and return from practice mode. See [desktop navigation](sidebar/README.md). |
| Entry forms and transaction review | Available | Free | Create missing accounts, categories and contacts from a draft. Review itemized bills and invoices from linked entries. Confirm payment accounts and restore deleted transactions. Reconciliation records a statement check without changing balances. |
| Device profile and plan comparison | Available | Free | Signed-out users see Local user and Free plan. Display names stay on the device. Only confirmed Free users see Cloud features and View plans. Both open the offline comparison with paid plans marked Coming soon. Tillgrove Guide is in the profile menu. |
| PIN lock | Available | Free | Independent reveal buttons on both setup fields. The PIN locks the application. It does not encrypt the database or attachments. |
| Windows Hello | Available | Free | Optional where the device supports it. |
| Personal or Business onboarding | Available | Free | Explicit purpose, priorities, region, optional experience and an independent saved step. Skip, resume or restart without clearing records. |
| Workspace purpose | Available | Free | Personal emphasizes household balances, spending and budgets. Business emphasizes invoices, bills and financial reports. Both retain all local tools. |
| Tillgrove Guide | Available | Free | 31 offline tours, resume and replay, tutorials, glossary, troubleshooting and two ten-chapter learning paths. Onboarding offers a guided Practice expense that completes after the transaction is recorded. |
| Pip learning rewards | Available | Free | Shared one-time XP, ten levels, nine cosmetic upgrades and retained starter accessories. Practice never advances live recording streaks. |
| Cloud plan preview | Available | Free | Confirmed Free users can dismiss the weekly Coming soon comparison or disable it in Settings. No checkout. |
| Practice workspaces | Available | Free | Independent fictional Personal and Business datasets. Reset affects the selected dataset only. Marked legacy samples stay separate. Local backup includes all datasets. Cloud staging copies only live ledger rows and attachments. |
| Multiple workspaces | Available | Free | Workspaces hold separate accounts and transactions. |
| Workspace preferences | Available | Free | Selected priorities reorder the sidebar. Other sections remain accessible. |
| Account management and opening balances | Available | Free | Includes account details, balance adjustments, archive, and limited deletion. |
| Multiple account currencies | Available | Free | Search an offline currency catalog. Accounts and reports offer estimated conversions with manual or cached reference rates, subject to availability. Transfers support received amounts and linked fees. Catalog maintenance and independent financial review remain open. |
| Income, expenses, and transfers | Available | Free | Includes corrections, soft deletion, and restoration. |
| Transaction reconciliation status | Available | Free | A status flag exists. Full statement import and matching are not available. |
| Transaction notes, tags, and references | Available | Free | The transaction data model supports these fields; check individual entry screens before promising each workflow. |
| Transaction attachments | Available | Free | Attachments are stored locally and are not encrypted by the app. |
| Categories | Available | Free | Income and expense categories support editing and archiving; totals are visible in the category headings. |
| Dashboard customization | Available | Free | Workspace-specific visibility, ordering and reset on this device. |
| Pip accessories | Available | Free | Starter items for setup, backup and report export. Level rewards are cosmetic. Hide Pip or mute celebrations in Settings. |
| Additional workspace templates | Planned | Free | Freelance, Agency, Institution and Custom follow the beta. |
| Overview dashboard | Available | Free | Category charts and transaction summaries keep currencies separate. Financial calculations still need independent review. |
| Budgets | Available | Free | Shows planned amounts and category activity. |
| Recurring expenses | Available | Free | Due occurrences wait for review before posting. |
| Contacts and tax rates | Available | Free | Tax treatment needs independent review before use for filing. |
| Invoices and bills | Available | Free | Multi-item documents support a category and tax rate per line, with validation. They are not an online payment gateway. |
| Reports | Available | Free | Profit and loss, balance sheet, cash flow, net worth, category, debt, and trend views need accounting review. The report controls and output layout were polished on 17 December 2026. |
| Report export | Available | Free | CSV, Excel, and PDF exports exist; suggested filenames start with Tillgrove. |
| Audit history | Available | Free | Records selected actions. Its completeness and retention need review. |
| Appearance themes | Available | Free | Charcoal is the new default. Existing theme preferences are preserved on this device. |
| Local backup and restore | Available for testing | Free | Saves all workspaces and attachments without encryption. Restoring replaces current data and uses the backup PIN. |
| Import and duplicate detection | Planned | Free | No statement import or matching workflow is offered yet. |
| Local database encryption | Planned | Free | A PIN is not encryption. |
| Mobile app or other desktop platforms | Planned | Free | Current packaging targets Windows. |

## Cloud features

| Feature | Current state | Tier decision | Notes |
| --- | --- | --- | --- |
| Encrypted cloud backup and restore | Planned | Paid | Included in Individual and Business. Encrypt on the device before uploading. |
| Backup version retention | Planned | Paid | Backups remain until account deletion or owner-selected deletion. Cancellation locks access until reactivation; selected deletion and extra storage are not implemented. |
| Backup password and recovery key | Planned | Paid | Losing both makes encrypted backups unrecoverable. |
| Cloud sign-in and profile | Planned | Paid | Existing private test access is separate from the planned Supabase Google sign-in. Account linking, cloud display-name updates and recovery still need verification. |
| Cloud payment and subscription management | Planned | Paid | Gateway selection and implementation are pending. Do not charge customers yet. |
| Cloud account and backup deletion | Planned | Paid | Define deletion and recovery behavior before public launch. |
| Multi-device synchronization | Planned | Paid | Backups are snapshots. Automatic two-way sync is separate work. |
| Team access and roles | Planned | Business | Shared cloud backup vault with owner, editor, and viewer roles. |
| Shared ledger workspaces | Future roadmap | Business | Live ledger collaboration is deferred. The experimental API stays disabled. The launch scope includes shared backup vaults and team roles. |
| Bank integrations | Planned | Paid | No bank connection is available now. |

## Owner decisions

- [x] Keep local app use free. Personal and Business workspace purposes do not determine subscription status.
- [x] Ship the editable device profile first. Defer Supabase sign-in and cloud name synchronization to a separate integration.
- [x] Bundle the external icon library for offline use. Keep workspace appearance separate from ledger identity.
- [x] Set Individual at USD 9 per month and Business at USD 15 per user per month.
- [x] Start the cloud allowance at 1 GB per vault with indefinite retention.
- [x] Use a recovery key in addition to the backup password.
- [x] Use email sign-in and private test access before billing is ready.
- [x] Classify all local features Free and cloud features Paid. Mobile platform availability and future scope remain separate decisions.
- [x] At the 1 GB vault limit, offer paid additional storage and deletion of selected backups; price and detailed behavior remain open.
- [x] Prefer Supabase Google authentication for private development; integration and identity migration remain unverified.
- [x] Defer shared-workspace history and recovery to the future roadmap.
- [ ] Decide how first sign-in handles a saved local name when the cloud profile already has a different name.
- [ ] Verify merchant approval and a real payout before offering paid subscriptions. Creem Test Mode integration is available for private staging.
- [ ] Set storage add-on terms, over-quota behavior and recovery rules for selected backup deletion. See the [owner decision list](launch-roadmap-and-open-decisions.md#owner-decisions-still-open).
- [x] Retain backups after cancellation and require reactivation to access them. Leave account deletion available.
- [ ] Validate cloud costs, support costs, and customer demand against the proposed price.

## Open-source status

The MIT [license](../LICENSE) is present on local main at commit `0302e5f`. The package's private flag prevents accidental npm publication. Review third-party notices before distributing a release.


## Future work outside the desktop app

- Publish a searchable user guide on the separate site once the desktop experience stabilizes. The website repository and deployment remain paused.
- Before paid launch, choose a gateway and offer a customer billing portal for payment methods, receipts, plan changes and cancellation. Add a customer account view for cloud usage, devices and backup status.
- Plan a restricted internal dashboard for registered accounts, paying customers and revenue, plus feature requests, bug reports, suggestions and reviews. Offline installations are not counted. Keep financial records and attachments out of analytics.
