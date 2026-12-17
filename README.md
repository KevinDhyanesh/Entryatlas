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

EntryAtlas uses a wayfinding-signage design borrowed from the signs visitors already follow around a campus. The building list is a dark directory board, a strip of yellow tactile-paving dots runs under the header, and each entrance opens with a sign-style plate. Reading text is set in Atkinson Hyperlegible Next, a typeface drawn for low-vision readers, and headings in a condensed Bricolage Grotesque.

![Campus directory on desktop: the dark building board on the left with North Library highlighted in yellow, and the North Library profile with its photo and entrance feature tiles on the right](docs/screenshots/directory-desktop.jpg)

*The campus, building images, entrance details and reports in these screenshots are fictional sample content.*

| Sign in | Reviewer inbox |
|---|---|
| ![Sign-in page: a navy panel with the headline "Know the entrance before you arrive" and the three evidence badges, beside the sign-in form](docs/screenshots/login-desktop.jpg) | ![Reviewer inbox with two pending reports outlined in yellow, each with the reported value, the visitor's note and the verification form](docs/screenshots/reviewer-desktop.jpg) |

| Comparing by need | Dark theme |
|---|---|
| ![Directory with the Step-free access and Automatic door needs turned on, showing what is recorded for each need under every building in the list](docs/screenshots/directory-needs-desktop.jpg) | ![Campus directory in the dark theme, with the yellow highlight and badges kept](docs/screenshots/directory-dark-desktop.jpg) |

| Phone: directory | Phone: suggest a correction | Phone: reviewer inbox |
|---|---|---|
| ![Directory on a phone: headline, search, need filters, the building board and the building profile in one column](docs/screenshots/directory-mobile.jpg) | ![Correction form open under an entrance on a phone, with the Feature and What did you observe fields](docs/screenshots/correction-form-mobile.jpg) | ![Reviewer inbox on a phone, with the status badge above each report](docs/screenshots/reviewer-mobile.jpg) |

Every detail carries an evidence badge with its own shape as well as its own colour and icon: **Verified** is filled, **Reported** has a solid outline and **Unknown** a dashed outline. Before and after captures of the redesign are in [`docs/ui-redesign/`](docs/ui-redesign/), and the earlier refresh is in [`docs/ui-refresh/`](docs/ui-refresh/).

## Visitor workflow

1. **Find a building** by searching the directory. No account is needed to read it.
2. **Review entrance details** and the evidence status for each access feature.
3. **Sign in or create an account** with Supabase Auth when you want to suggest a correction.
4. **Suggest a correction** for a particular entrance and feature. It stays pending and does not change the displayed status yet.
5. **Review the report.** An assigned reviewer can publish it as **Reported**, independently mark it **Verified**, or reject it from the separate reviewer inbox.

## Features

| Area | What the prototype does |
|---|---|
| **Accounts** | Sign up and sign in using Supabase Auth, needed only to suggest a correction or review reports. Email confirmation follows the Supabase project setting. |
| **Building directory** | Search 10 fictional campus buildings and open a building profile. Anyone can read it without an account. |
| **Access information** | Review each entrance feature's value (**Available**, **Not available**, **Limited or conditional**, or **Not recorded**) separately from its evidence status (**Verified**, **Reported**, or **Unknown**). |
| **Access needs** | Select common needs such as step-free access, automatic doors, stairs, ramps, handrails, lift access, tactile wayfinding, and audio information to see what is recorded for each one under every building in the list. |
| **Corrections** | Submit an entrance-specific observation with a suggested value, details, source description, and optional source link. |
| **Review workflow** | Reports enter a shared pending queue. Reviewers can publish them as **Reported**, independently mark them **Verified**, or reject them. |
| **Evidence dates** | Show the date an observation was reported, the date a reviewer checked it, and its information source when available. |
| **Illustrative imagery** | View building images to help distinguish profiles. Images are illustrative and are not evidence about a real entrance. |
| **Display preferences** | The theme follows the system's light or dark setting until you pick one with the theme button, and lines and secondary text get stronger when the system asks for more contrast. Text size goes from 90% to 160%; it resizes the text (all font sizes are in rem) so the layout reflows instead of the whole page zooming, and it also follows the browser's own text-size setting. Choices are saved in the current browser. |
| **Responsive interface** | Use the directory on desktop or on phones down to 320px wide. Text meets WCAG AA contrast in both themes, controls are at least 44px tall, focus is always visible, a skip link leads to the main content, and motion is turned off when the system asks for reduced motion. |

## Architecture

EntryAtlas uses **Supabase Auth** for visitor accounts and a **Supabase Postgres database** for buildings, entrances, access observations, correction reports, and reviewer decisions. Anyone can read the directory. Signed-in users can submit pending reports, and reviewers can open the inbox only when their account has been assigned a reviewer role. Without Supabase settings the app runs in demo mode (see below).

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
| Styling | CSS, with Atkinson Hyperlegible Next and Bricolage Grotesque from Fontsource |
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

**Demo mode.** If `.env.local` has no Supabase settings, the app still runs, using the fictional buildings in `src/data/buildings.ts`. There are no accounts in demo mode: anyone can suggest a correction and open the reviewer inbox from the header, and reports and review decisions are saved only in that browser's local storage. A banner on the directory says when demo mode is on. Use it to try the app or to work on the interface without a Supabase project; it is not secure and nothing is shared.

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

To change the schema, add a new migration (`supabase migration new <name>`) and never edit one that has already been applied. Then regenerate `src/lib/database.types.ts` (`supabase gen types typescript --linked > src/lib/database.types.ts`); the data layer uses those types directly, so a column that no longer matches shows up as a type error.

Each building's illustration (`image_path`) and icon (`icon`, one of the names in `src/data/buildings.ts`) come from the `buildings` table, so a new building needs no code change. For an illustration in `public/images/`, run `python3 scripts/optimize-images.py` so it gets its smaller AVIF copy. Entrance features are matched by `feature_key` everywhere; to add one, add it to `src/data/features.ts` and `supabase/seed.sql` together (a unit test checks they agree).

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
- Reading the directory needs no account. Accounts, managed by Supabase Auth, are needed only to suggest a correction or review reports. The browser app does not save passwords as readable text.
- Reports and review decisions are stored in the shared Supabase database. In demo mode they stay in the browser's local storage instead.
- Public submissions are pending until a reviewer acts. Accepting a report labels a detail **Reported**; it does not independently confirm the observation.
- Only signed-in reviewers assigned in the database can view or change the shared report queue. Reviewer tools are on a separate page. [docs/review-workflow.md](docs/review-workflow.md) describes the review rules and [SECURITY.md](SECURITY.md) how reviewer access is granted and how to report a security problem.
- The prototype does not include campus data collection, anti-spam controls, accessible-route planning, or live lift and entrance outage data.
- It does not guarantee that an entrance or route is safe or usable for a particular visitor.
- Illustrations and sample records must not be used to make decisions about a real campus visit.

## Project status

The current goal is to demonstrate how visitors might find entrance information and how a correction could be reviewed. The shared data service and reviewer workflow are implemented, but the campus records remain fictional and unsurveyed. A real campus pilot would need verified entrance data, clear update ownership, anti-spam controls, and accessibility evaluation with disabled visitors.

| Stage | Status |
|---|---|
| Email sign-up and sign-in | Implemented with Supabase Auth |
| Search and browse fictional building profiles | Implemented; public, no account needed |
| Demo mode without Supabase | Implemented; reports and reviews stay in the browser |
| Display entrance feature evidence labels | Implemented as demonstration content |
| Submit and review shared corrections | Implemented with Supabase |
| Reviewer authentication and role checks | Implemented; reviewer accounts must be assigned in Supabase |
| Dark mode and text size controls | Implemented; follows the system theme and contrast settings, and saves choices in the browser |
| Surveyed campus information and update ownership | Not implemented |
| Real-world accessibility evaluation and pilot | Not implemented |

## Project structure

```text
.env.example                Supabase browser configuration template
src/
  App.tsx                    Picks the page for the current route and wires the hooks to it
  hooks/
    useAuth.ts               Sign-in, sign-up, sign-out and the reviewer role check
    useDirectory.ts          Loading the shared directory, search and building selection
    useDisplayPreferences.ts Theme and text size, saved in the browser
    useReviewInbox.ts        Submitting reports, the reviewer inbox and review actions
    useRoute.ts              Hash routes (#/directory, #/building/<id>, #/login, #/signup, #/reviewer, #/my-reports)
  pages/
    DirectoryPage.tsx        Public campus directory
    ReviewerPage.tsx         Reviewer inbox
  components/
    AppearanceControls.tsx   Theme and text size controls
    AuthPage.tsx             Sign-in and sign-up screens
    BuildingIcon.tsx         Picture for each icon name stored in buildings.icon
    BuildingList.tsx         Building list with the selected needs under each building
    BuildingProfile.tsx      Selected building, its entrances and their features
    EntranceSection.tsx      One entrance, its features and the correction form
    EvidenceMark.tsx         Evidence status marker (Reported, Verified, Unknown)
    FeatureReportForm.tsx    Visitor correction form
    FeatureRow.tsx           One feature with its answer, evidence and dates
    NeedsSelector.tsx        Access-need controls
    ReviewReportItem.tsx     One report in the reviewer inbox, with the review buttons
    SiteHeader.tsx           Header with navigation and display settings
    SiteFooter.tsx           Footer
  data/
    buildings.ts             Demo-mode campus records and the allowed building icon names
    features.ts              The one list of entrance features, keyed by feature_key, and the access needs that read them
  lib/
    database.types.ts        Types generated from the Supabase schema
    demoReports.ts           Demo-mode reports and reviews kept in the browser
    labels.ts                Wording for answers and review states, and date format
    entryAtlasData.ts        Shared directory, reports, reviewer login, and review actions
    needEvidence.ts          Summarizes what is recorded for each selected access need
    *.test.ts                Vitest unit tests
    supabaseClient.ts        Supabase browser client
  styles.css                 Application styles and responsive behavior
public/
  images/                    Illustrative building images: a JPEG and an AVIF copy of each
  entryatlas-logo.jpeg       Project logo (full size, used in this README)
  entryatlas-logo-small.webp Header logo
  favicon.svg                Browser tab icon
supabase/
  migrations/                Ordered schema migrations: tables, access rules, review workflow
  seed.sql                   Fictional sample records for local and test databases
  tests/database/            pgTAP tests for access rules and the review workflow
  config.toml                Supabase CLI settings
scripts/
  test-db.sh                 Builds a throwaway database from the migrations and runs the pgTAP tests
  optimize-images.py         Resizes building images and writes their AVIF copies
  supabase-shim.sql          The Supabase pieces (roles, auth.uid()) the tests need on plain PostgreSQL
.github/workflows/ci.yml     Type check, lint, unit tests, build, and database tests on every PR
docs/
  review-workflow.md         Report and evidence states, and who can do what
  screenshots/               Current screenshots used in this README
  ui-redesign/, ui-refresh/  Before and after captures of each interface update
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
