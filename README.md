<div align="center">

<img src="public/entryatlas-logo.jpeg" alt="EntryAtlas campus atlas logo" width="112" />

# EntryAtlas

**Know the entrance before you arrive.**

Made by Kevin Dhyanesh V.R.

A campus entrance guide designed to help visitors, especially disabled visitors, understand what is known about a building before they set out.

![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Prototype](https://img.shields.io/badge/Status-Prototype-0F5B4D)
[![CI](https://github.com/KevinDhyanesh/Entryatlas/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/KevinDhyanesh/Entryatlas/actions/workflows/ci.yml)

[Workflow](#visitor-workflow) · [Features](#features) · [Architecture](#architecture) · [Run locally](#run-locally) · [Supabase setup](#supabase-setup) · [Checks](#checks) · [Project status](#project-status)

</div>

> [!IMPORTANT]
> **This is a fictional-campus prototype.** Cedar Bay University, its buildings, entrance details, and example reports are sample content. No entrances have been surveyed. The directory does not provide real-world accessibility advice or guarantee that an entrance or route is usable.

---

## App preview

![EntryAtlas directory with the North Library profile and entrance information](docs/entryatlas-app-preview.png)

*The campus, building images, and entrance statuses shown here are fictional demonstration content.*

![North Library after demo review, with Step-free access reported and the reviewer inbox visible](docs/entryatlas-review-state.png)

*After demo review: the accepted Step-free access report is shown as Reported; the inbox also shows a rejected report.*

The interface uses a wayfinding-signage look: a dark directory board for the building list, yellow tactile-paving accents, sign-plate entrance headings, Atkinson Hyperlegible Next for reading and Bricolage Grotesque for headings. Before and after screenshots of the redesign are in [`docs/ui-redesign/`](docs/ui-redesign/); the earlier refresh is in [`docs/ui-refresh/`](docs/ui-refresh/).

## Visitor workflow

1. **Create an account or sign in** with Supabase Auth.
2. **Find a building** by searching the directory.
3. **Review entrance details** and the evidence status for each access feature.
4. **Suggest a correction** for a particular entrance and feature. It stays pending and does not change the displayed status yet.
5. **Review the report.** An assigned reviewer can publish it as **Reported**, independently mark it **Verified**, or reject it from the separate reviewer inbox.

## Features

| Area | What the prototype does |
|---|---|
| **Accounts** | Sign up and sign in using Supabase Auth. Email confirmation follows the Supabase project setting. |
| **Building directory** | Search 10 fictional campus buildings and open a building profile after signing in. |
| **Access information** | Review each entrance feature's value (**Present**, **Not present**, **Limited**, or **Unknown**) separately from its evidence status (**Reported**, **Verified**, or **Unknown**). |
| **Access needs** | Select common needs such as step-free access, automatic doors, stairs, ramps, handrails, lift access, tactile wayfinding, and audio information to surface corresponding recorded details. |
| **Corrections** | Submit an entrance-specific observation with a suggested value, details, source description, and optional source link. |
| **Review workflow** | Reports enter a shared pending queue. Reviewers can publish them as **Reported**, independently mark them **Verified**, or reject them. |
| **Evidence dates** | Show the date an observation was reported, the date a reviewer checked it, and its information source when available. |
| **Illustrative imagery** | View building images to help distinguish profiles. Images are illustrative and are not evidence about a real entrance. |
| **Display preferences** | Switch between light and dark themes and adjust page zoom. Preferences are saved in the current browser. |
| **Responsive interface** | Use the directory on desktop or smaller screens, with keyboard focus indicators and reduced-motion support. |

## Architecture

EntryAtlas uses **Supabase Auth** for visitor accounts and a **Supabase Postgres database** for buildings, entrances, access observations, correction reports, and reviewer decisions. Signed-in users can browse the directory and submit pending reports. Reviewers can open the inbox only when their account has been assigned a reviewer role. The app requires Supabase configuration for account access and shared directory features.

```mermaid
flowchart LR
  Visitor["Visitor"] --> UI["React + TypeScript interface"]
  Visitor --> Auth["Supabase Auth"]
  UI --> Directory["Shared entrance and feature records"]
  UI --> Reports["Pending correction reports"]
  Reviewer["Authorized reviewer"] --> Auth
  Auth --> Review["Reported / Verified / Rejected decision"]
  Review --> Directory
```

Accepting a report as **Reported** updates the shared feature record without claiming an independent check. Marking it **Verified** requires the reviewer's own verification note (and optionally a link) describing what they checked, and records the reviewer and check date. Applying a report closes any other pending reports on the same feature as **Superseded**, and every change keeps the old value in `entrance_feature_history`. **Unknown** stays distinct from **Not present**.

## Technology stack

| Layer | Technology |
|---|---|
| UI | React 19, TypeScript |
| Development and build | Vite 8 |
| Styling | CSS |
| Icons | Tabler Icons |
| Accounts and reviewer authentication | Supabase Auth |
| Shared database and updates | Supabase Postgres and Realtime |
| Package manager | pnpm |

## Run locally

**Requirements:** Node.js and pnpm. The repository declares pnpm `11.25.0` as its package manager.

Copy `.env.example` to `.env.local` and add the Supabase project URL and publishable key. `.env.local` is ignored by Git. Never put a Supabase secret or service role key in frontend environment variables.

```bash
pnpm install
pnpm dev
```

Vite prints the local development URL in the terminal. To create and preview a production build:

```bash
pnpm build
pnpm preview
```

## Supabase setup

The current EntryAtlas project uses a Supabase project. The database schema lives in `supabase/migrations/` as ordered [Supabase CLI](https://supabase.com/docs/guides/local-development) migrations, and the fictional sample records are in `supabase/seed.sql`.

For a fresh database, link the project and push the migrations:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

Without the CLI, run each file in `supabase/migrations/` in the Supabase SQL Editor in filename order, then `supabase/seed.sql`.

To change the schema, add a new migration (`supabase migration new <name>`) and never edit one that has already been applied.

**Existing project set up before migrations.** If your database was built by hand from the old `supabase/setup.sql` and the three `supabase/updates/` files, it already matches the migrations. Record them as applied instead of running them again:

```bash
supabase migration repair --status applied 20261107000000 20261208000100 20261208000200 20261208000300
```

Then configure the project:

1. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local`.
2. In Supabase **Integrations > Data API**, expose `buildings`, `entrances`, `entrance_features`, `correction_reports`, and `entrance_feature_history`, plus the `is_entryatlas_reviewer` and `review_correction` functions. The migrations enable row-level security and grant only the required operations.
3. In **Authentication > URL Configuration**, add the local and deployed app URLs to the redirect allow list.
4. In **Authentication > Sign In / Providers > Email**, choose whether to require email confirmation. Disabling confirmation allows sign-in without proving email ownership.
5. In **Authentication > Users**, create a reviewer account. Then add that account to `public.reviewer_roles` from the SQL Editor:

   ```sql
   insert into public.reviewer_roles (user_id)
   select id from auth.users where email = 'reviewer@example.com'
   on conflict (user_id) do nothing;
   ```

   Replace the example email with the reviewer account's email. Only people assigned in `reviewer_roles` can access the inbox.

The seed file contains fictional content only. It does not contain surveyed campus access data.

## Data, privacy, and limitations

- The campus and its building records are fictional demonstration data.
- Visitor accounts are managed by Supabase Auth. The browser app does not save passwords as readable text.
- Reports and review decisions are stored in the shared Supabase database.
- Public submissions are pending until a reviewer acts. Accepting a report labels a detail **Reported**; it does not independently confirm the observation.
- Only signed-in reviewers assigned in the database can view or change the shared report queue. Reviewer tools are on a separate page.
- The prototype does not include campus data collection, anti-spam controls, accessible-route planning, or live lift and entrance outage data.
- It does not guarantee that an entrance or route is safe or usable for a particular visitor.
- Illustrations and sample records must not be used to make decisions about a real campus visit.

## Project status

The current goal is to demonstrate how visitors might find entrance information and how a correction could be reviewed. The shared data service and reviewer workflow are implemented, but the campus records remain fictional and unsurveyed. A real campus pilot would need verified entrance data, clear update ownership, anti-spam controls, and accessibility evaluation with disabled visitors.

| Stage | Status |
|---|---|
| Email sign-up and sign-in | Implemented with Supabase Auth |
| Search and browse fictional building profiles | Implemented |
| Display entrance feature evidence labels | Implemented as demonstration content |
| Submit and review shared corrections | Implemented with Supabase |
| Reviewer authentication and role checks | Implemented; reviewer accounts must be assigned in Supabase |
| Dark mode and page zoom controls | Implemented; preferences are saved in the browser |
| Surveyed campus information and update ownership | Not implemented |
| Real-world accessibility evaluation and pilot | Not implemented |

## Project structure

```text
.env.example                Supabase browser configuration template
src/
  App.tsx                    Directory, account routing, and reviewer workflow
  components/
    AppearanceControls.tsx   Theme and page zoom controls
    AuthPage.tsx             Sign-in and sign-up screens
    EvidenceMark.tsx         Evidence status marker (Reported, Verified, Unknown)
    FeatureReportForm.tsx    Visitor correction form
    NeedsSelector.tsx        Access-need controls
  data/
    buildings.ts             Fictional campus and building records
  lib/
    database.types.ts        Types generated from the Supabase schema
    entryAtlasData.ts        Shared directory, reports, reviewer login, and review actions
    needEvidence.ts          Summarizes what is recorded for each selected access need
    *.test.ts                Vitest unit tests
    supabaseClient.ts        Supabase browser client
  styles.css                 Application styles and responsive behavior
public/
  images/                    Illustrative building images
  entryatlas-logo.jpeg       Project logo
  manus-routes.json          Preview route configuration
supabase/
  migrations/                Ordered schema migrations: tables, access rules, review workflow
  seed.sql                   Fictional sample records for local and test databases
  tests/database/            pgTAP tests for access rules and the review workflow
  config.toml                Supabase CLI settings
scripts/
  test-db.sh                 Builds a throwaway database from the migrations and runs the pgTAP tests
  supabase-shim.sql          The Supabase pieces (roles, auth.uid()) the tests need on plain PostgreSQL
.github/workflows/ci.yml     Type check, lint, unit tests, build, and database tests on every PR
docs/                        README screenshots; ui-redesign/ and ui-refresh/ hold before and after captures
```

## Checks

```bash
pnpm typecheck   # TypeScript
pnpm lint        # Oxlint, including React hooks rules
pnpm test        # Vitest unit tests (src/**/*.test.ts)
pnpm build       # type check and production bundle in dist/
pnpm test:db     # migrations + pgTAP tests on a local PostgreSQL with pgTAP
```

`pnpm test:db` needs `psql`, `pg_prove` and the pgTAP extension, and connects with the usual `PG*` variables. With Docker and the Supabase CLI you can run the same tests against the full local stack instead: `supabase start && supabase test db`.

CI runs all of these on every pull request and on pushes to `main`.
