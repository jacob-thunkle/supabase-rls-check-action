# Supabase RLS and Key Check

A GitHub Action that stops a pull request when it adds a Supabase table without Row Level Security, a policy that lets anyone in, or a secret key in code.

It reads your migration files and code. It needs no database URL, no Supabase credentials and no secrets. It downloads the checker from npm, and the checker itself makes no network calls, so nothing about your code leaves the runner. Findings show up as annotations on the lines that caused them, with a summary table on the run.

It runs [thunkle-check](https://github.com/jacob-thunkle/thunkle-check), the same checks as the VS Code extension and the `npx thunkle-check` command line.

## Usage

```yaml
name: supabase
on: [pull_request]

jobs:
  rls-and-keys:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: jacob-thunkle/supabase-rls-check-action@v1
```

That fails the job on high-severity findings. To see findings without failing, set `fail-on: never`.

## Inputs

| Input | Default | |
|---|---|---|
| `path` | `.` | Project folder to check, relative to the repository root. Use it when the Supabase project is in a subfolder. |
| `fail-on` | `high` | Fail the job on findings at this level or above: `high`, `medium`, `low` or `never`. |
| `schemas` | none | Schemas your Data API exposes besides `public`, separated by commas or spaces. |
| `version` | `0.1.0` | Version of the `thunkle-check` package on npm to run. |

## Outputs

`findings`, `high`, `medium` and `low`: the number of findings in total and at each level.

## What it checks

| Severity | What it means |
|---|---|
| High | A table in an exposed schema never enables RLS, or a later migration turns it off. |
| High | A policy for insert, update, delete or all uses `true`, or trusts `user_metadata`, which users can edit themselves. |
| High | A `service_role` JWT or `sb_secret_` key is written into code, or sits in a browser-exposed variable such as `NEXT_PUBLIC_` or `VITE_`. Stripe, OpenAI, Anthropic and other secret keys too. |
| Medium | A select policy uses `true`, a security definer function has no fixed `search_path`, a view bypasses RLS, or a materialized view is exposed. |
| Low | A security definer function the API can call. |

It replays `supabase/migrations/*.sql` in file name order, the way the Supabase CLI applies them, and reports on the schema you end up with, so a table secured in a later migration is fine. Anon and publishable keys are public by design and never reported. The full rule list is in the [thunkle-check README](https://github.com/jacob-thunkle/thunkle-check#what-it-checks).

To accept a finding on purpose, put a comment on the line or the line above:

```sql
-- thunkle-check-ignore rls-policy-always-true: countries is a public lookup table
create policy "read countries" on public.countries for select using (true);
```

## What it can't see

It reads files, not your live database. Policies made in the Supabase dashboard aren't in your migrations, so run `supabase db pull` and commit the result. It also can't tell whether a policy that looks right is right: a check on the wrong column or a join that leaks another tenant's rows passes. A clean result means none of these mistakes is in your files, not that the app is secure.

## Requirements

Node.js 18 or newer, which GitHub-hosted runners already have. On a self-hosted runner without Node, add `actions/setup-node` first. Works on Linux, macOS and Windows runners.

## About

Made by Jacob Perks at [Thunkle](https://thunkle.ai). I do manual security audits of apps built on Supabase, and this is the first set of checks I run. Free and MIT licensed.
