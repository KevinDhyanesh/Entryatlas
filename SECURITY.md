# Security

## Reporting a problem

Please report a security problem privately to the repository owner through GitHub (open a private security advisory under **Security > Advisories**), not in a public issue. Include what you found, how to reproduce it, and what it could expose.

## How access works

Access rules are enforced in the database with row-level security and grants (`supabase/migrations/`), not in the browser. The browser only holds the public (publishable) Supabase key.

- **Reading:** buildings, entrances and features are public.
- **Reporting:** only signed-in users can send correction reports. The database records who sent each one (`submitted_by`), fills in the feature label itself, limits field lengths and allows at most 10 reports per user per hour.
- **Reviewing:** only users listed in `public.reviewer_roles` are reviewers. Reviewers have no direct write access to any table. Every decision goes through `public.review_correction()`, which runs with the owner's privileges and checks the caller is a reviewer before doing anything. See [docs/review-workflow.md](docs/review-workflow.md).
- **Privacy:** submitters can read only their own reports. The reviewer's user id on a report is not readable through the API.

The pgTAP tests in `supabase/tests/database/` check these rules and run in CI on every pull request.

## Granting and removing reviewer access

There is no way to become a reviewer from the app. A project owner adds the account in the Supabase SQL Editor (which runs with owner rights):

```sql
insert into public.reviewer_roles (user_id)
select id from auth.users where email = 'reviewer@example.com'
on conflict (user_id) do nothing;
```

To remove access:

```sql
delete from public.reviewer_roles
where user_id = (select id from auth.users where email = 'reviewer@example.com');
```

The change takes effect on the reviewer's next request. Keep the list short, and remove people who no longer review.

## Keys and settings

- `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are public by design; they go in `.env.local`, which git ignores.
- Never put the `service_role` key or a database password in the app, in `.env.local`, or in this repository.
