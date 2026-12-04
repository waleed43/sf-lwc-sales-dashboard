# LWC Sales Dashboard for Salesforce

> **Portfolio project.** This is a demo build by Waleed Rafique. It is not client work and makes no claims about real-world results.

This is an Opportunity dashboard built as a Lightning Web Component. It shows KPI tiles and **Chart.js** charts, with filters for **date range, owner and stage**. Click a bar to **drill down** into the matching Opportunities. Every number comes from **cacheable Apex** through the wire service and respects the user's own access.

## Demo video

[![Demo of sf-lwc-sales-dashboard](docs/demo/demo.gif)](docs/demo/demo.mp4)

Click the preview to open the full 51 s walkthrough with English voiceover ([`docs/demo/demo.mp4`](docs/demo/demo.mp4); [transcript](docs/demo/narration.md)), recorded in a Salesforce Developer Edition org with clearly fake "Demo" data. KPI tiles and Chart.js charts, a stage filter, **Reset filters**, and a click on the Closed Won bar to drill down into the table.

## The problem

Standard reports and dashboards are powerful but rigid. Sales managers often want a single screen where they can change the period, pick a rep, click into a stage and see the deals behind the number, without building a new report each time.

## Features

- **KPI tiles:** open pipeline, closed-won amount, win rate (won ÷ closed) and average deal size
- **Charts with Chart.js v4**, loaded from a static resource with `loadScript`:
  - Pipeline by stage (bar), kept in sales-process order, not alphabetical
  - Closed won by month (line)
- **Filters:** close-date range, owner (only users who own Opportunities) and stage. Each change re-runs the reactive `@wire` calls.
- **Drill-down:** clicking a bar fires a `segmentselect` event, and a `lightning-datatable` lists those Opportunities with links to each record.
- **Secure Apex:** every query uses `Database.queryWithBinds(..., AccessLevel.USER_MODE)`, so CRUD, FLS and sharing are enforced and filter values are bind variables, never string-concatenated.
- **Aggregate SOQL:** KPIs, stage totals and monthly totals are computed in the database with `GROUP BY` instead of looping over records in Apex.
- **Locale-aware money formatting** through `@salesforce/i18n/currency` and `@salesforce/i18n/locale`.
- **Tests:** Apex unit tests (KPIs, ordering, filters, drill-down, invalid ranges, user-mode access) and Jest tests for all three LWCs.

## Architecture

```mermaid
flowchart TB
    subgraph LWC
        D[salesDashboard<br/>filters, KPI tiles, datatable]
        C1[salesChart: bar<br/>pipeline by stage]
        C2[salesChart: line<br/>won by month]
        F[dashboardFormat<br/>pure helpers]
        D --> C1
        D --> C2
        D --> F
        C1 -- segmentselect --> D
    end
    SR[(Static resource<br/>chartjs.js v4)] -. loadScript .-> C1
    SR -. loadScript .-> C2
    D -- "@wire getFilterOptions" --> A
    D -- "@wire getDashboardData(start, end, owner, stage)" --> A
    D -- "@wire getOpportunities(..., drillStage)" --> A
    A[SalesDashboardController<br/>cacheable=true] --> OF[OpportunityFilter<br/>WHERE + bind map]
    A --> DB[(Opportunity<br/>aggregate SOQL<br/>USER_MODE)]
```

## Project structure

```
force-app/main/default
├── classes
│   ├── SalesDashboardController.cls      # getFilterOptions, getDashboardData, getOpportunities (all cacheable)
│   ├── OpportunityFilter.cls             # builds WHERE clause + binds for queryWithBinds
│   ├── SalesDashboardControllerTest.cls
│   └── TestUsers.cls                     # test helper (minimum-access user)
├── lwc
│   ├── salesDashboard                    # container: filters, KPIs, charts, drill-down
│   ├── salesChart                        # Chart.js wrapper, fires segmentselect
│   └── dashboardFormat                   # pure JS helpers (dates, currency, series, rows)
├── staticresources/chartjs.js            # Chart.js v4.6.2 UMD (MIT)
└── permissionsets/Sales_Dashboard
```

## Setup and deploy

Prerequisites: [Salesforce CLI](https://developer.salesforce.com/tools/salesforcecli) (`sf`), Node 20+, and a Dev Hub or a free [Developer Edition org](https://developer.salesforce.com/signup).

```bash
git clone https://github.com/waleed43/sf-lwc-sales-dashboard.git
cd sf-lwc-sales-dashboard
npm install

# Scratch org
sf org login web --set-default-dev-hub --alias devhub
sf org create scratch --definition-file config/project-scratch-def.json --alias dash --set-default --duration-days 7
# or a Developer Edition org
# sf org login web --alias dash --set-default

sf project deploy start
sf org assign permset --name Sales_Dashboard
sf apex run test --test-level RunLocalTests --code-coverage --result-format human --wait 10
```

The deploy includes the **Sales Dashboard** app page and tab. The permission set makes the tab visible, so open it from the App Launcher (search "Sales Dashboard") or go to `/lightning/n/Sales_Dashboard`.

A new org has no Opportunities. To create 4 clearly fake "Demo" Accounts and 24 Opportunities across stages and months, run:

```bash
sf apex run --file scripts/apex/demo-data.apex
```

## Local checks (no org needed)

```bash
npm run lint              # ESLint for LWC
npm run test:unit         # Jest tests for the LWC
npm run prettier:verify   # Prettier (also parses every Apex class)
npm run validate:xml      # all metadata XML well-formed
```

A GitHub Actions workflow that runs the same checks is included at `ci/github-actions-ci.yml`. To enable it, move the file to `.github/workflows/`.

## Skills demonstrated

- Lightning Web Components: a reactive `@wire` with multiple parameters, parent and child communication through `@api` setters and custom events, `lightning-datatable`, `lightning-combobox` and the `lwc:if` directive
- Third-party libraries in LWC: a static resource, `loadScript`, `lwc:dom="manual"` and chart lifecycle (create, update, destroy)
- Apex: `@AuraEnabled(cacheable=true)`, aggregate SOQL (`GROUP BY`, `CALENDAR_MONTH`), `Database.queryWithBinds` and `AccessLevel.USER_MODE`
- Security: CRUD, FLS and sharing enforcement, SOQL-injection-safe dynamic queries, and a test that runs as a user without access
- Testing: Apex unit tests, Jest with `createApexTestWireAdapter` and a mocked Chart.js, plus pure-function tests
- Tooling: ESLint, Prettier (Apex and XML plugins) and GitHub Actions

## Tested in a Developer Edition org

Deployed with `sf project deploy start` to a free Salesforce Developer Edition org on 2 Dec 2026. The Apex tests were run there with `sf apex run test --code-coverage`:

| Tests | Result      | Coverage of this project's classes and triggers |
| ----- | ----------- | ----------------------------------------------- |
| 13    | all passing | **100%** (128/128 lines)                        |

![Apex test results](docs/screenshots/apex-test-results.png)

## Screenshots

These are from the demo org, with 24 clearly fake "Demo Deal" Opportunities. Chart.js v4 loads from the static resource and renders under Lightning Web Security.

![Sales Dashboard](docs/screenshots/sales-dashboard.png)

**Full page, with the drill-down table**

![Sales Dashboard full page](docs/screenshots/sales-dashboard-full.png)

## Third-party

Chart.js v4.6.2 is © Chart.js Contributors and is used under the MIT License (see the header in `staticresources/chartjs.js`).

## Licence

[MIT](LICENSE)
