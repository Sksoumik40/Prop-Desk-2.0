# Prop Desk · Nocturne

This is a local review build. Serve this directory over HTTP with a static server, e.g. Python 3:

    python3 -m http.server 3000 --bind 127.0.0.1

Visit http://127.0.0.1:3000/?demo=1 for an isolated sample session, or http://127.0.0.1:3000/ for a private desk. On Windows you can use py instead of python3. Opening index.html as a local file will not load the ES modules.

## Overview

Scroll either direction through profit, the performance curve, the account constellation and cash flow. The four diamonds jump to chapters. Explore a metric by choosing its sparkline. The large decorative trading candles are artwork. The performance curve uses cumulative amounts in transaction-day order. The ledger opens on the day selected on the chart. The monthly candles in Analytics show running cash after entries, grouped by month.

Use Accounts to view active and closed accounts, limits, stage history, and linked entries. The ledger holds all transactions, journal, options and payoff records. Use its category selector for payoff balances and payment logs. Select a row to edit it. The database icon opens backups and sync.

True net equals received payouts less trading costs and personal withdrawals. Options and daily trading P&L are separate. Estimated loss cushions use end-of-day results within a phase and any saved drawdown rule. Verify risk limits with the firm.

## Moving data

1. Keep your latest original JSON somewhere private. Use the same browser profile and origin for local work.
2. In Demo mode choose Open my desk. The sample is isolated in sessionStorage. My desk saves the eight record lists and settings as one browser snapshot in localStorage under nocturne_desk. On first open it can also read the older pd_* record keys if present. It does not modify those older keys.
3. Open the database icon and select Import JSON backup. Check totals and conflicts. Merge keeps local versions on matching IDs, while full restore replaces local lists and settings. Imports into a populated desk retain one previous local copy. A missing account reference does not remove a transaction from totals. Use its ledger row to relink if appropriate.
4. Download backup exports a plain JSON copy, including financial details, notes, settings and payoff history. It excludes session credentials and device-only state. This version does not provide a separate vault PIN. Keep downloads and browser access private.
5. For cross-device sync, use the same existing Supabase project, email login and publishable or anon key. Never enter a service role key. Use a separate browser profile for each user. Before enabling sync, download both copies and stop editing on the old website. Review the proposed merge and conflicting IDs before saving. Sign-in alone does not approve a merge. The connection expects the existing pd_store row keyed by user_id and owner-only row policies. No SQL is run.
6. An approved sync polls for updates while the page is visible. Use Review sync to reconcile concurrent changes. Disconnect before importing another file. Local preview storage does not automatically transfer to a different domain.

## Source

- index.html, design.css, main.js and ui.js provide the app shell, navigation, responsive layout and dialogs.
- atmosphere.js and story.js handle the scroll sequence, star clusters, filament animation and visualizations.
- views.js and forms.js implement the account, ledger, analytics and editing tools.
- model.js handles calculations, sample records, validation and browser storage. data.js handles backup files and optional cloud sync.
- art contains the rendered candle layers, original crest, local fonts, Lucide symbols, the Supabase browser SDK and their licenses.

No personal backup or Supabase credentials are included.
