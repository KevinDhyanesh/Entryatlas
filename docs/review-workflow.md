# Review workflow

How a correction report moves from a visitor to the shared directory. The rules live in the database (`supabase/migrations/`), mainly in the `review_correction()` function; the app only calls it. The pgTAP tests in `supabase/tests/database/` check each rule below.

## Evidence states of a feature

Every entrance feature (`entrance_features`) has an answer (`access_value`: yes, no, limited, unknown) and an evidence state (`evidence_status`):

| State | Meaning |
|---|---|
| Unknown | Nothing recorded. Missing information, not a judgment about access. |
| Reported | Someone reported it and a reviewer accepted the report, but nobody checked it independently. |
| Verified | A reviewer checked it themselves and wrote down how (`verification_note`, optional `verification_url`). |

A Verified or Reported detail last checked, reviewed or reported more than 12 months ago shows **Review due** in the app (`src/lib/freshness.ts`). That is a display rule only; the database does not change the state.

## States of a report

A report (`correction_reports`) starts **pending**. A reviewer then makes one decision:

| Decision | Report becomes | Feature becomes | Needs |
|---|---|---|---|
| Accept as Reported | `reported` | Reported, with the report's answer and message | Not allowed when the feature is already Verified |
| Mark Verified | `verified` | Verified, with the reviewer's own check | A verification note from the reviewer |
| Reject | `rejected` | Unchanged | A reason; the person who sent the report sees it in "My reports" |

When a report is accepted (Reported or Verified), every other pending report on the same feature becomes **superseded** (shown as "Closed"), because it was written against the old value. A superseded or already reviewed report cannot be reviewed again; the same reviewer repeating the same decision (a double click or a retry) gets the saved result instead of an error.

Each change to a feature's answer is recorded in `entrance_feature_history`, together with the report that caused it, so the reviewer inbox can show the value before the change.

## Who can do what

| Who | Can |
|---|---|
| Anyone, signed out | Read buildings, entrances and features |
| Signed-in user | Send reports (at most 10 an hour, with length limits) and read their own reports and their outcome |
| Reviewer (listed in `reviewer_roles`) | Read all reports and decide them through `review_correction()` |

Nobody, reviewers included, can update `entrance_features` or `correction_reports` directly: `review_correction()` is the only way to change them. See [SECURITY.md](../SECURITY.md) for how reviewers are added.

## Demo mode

Without Supabase settings the app runs in demo mode: reports and decisions are kept in the browser (`src/lib/demoReports.ts`), which follows the same rules so the flow can be tried without a database.
