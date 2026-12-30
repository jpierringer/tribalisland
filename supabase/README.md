# Accounts and cloud saves

- `tribal.sql` creates the schema `tribal`. Run it in the Supabase SQL editor; it can be run again without losing data.
- Then add `tribal` under Project Settings > Data API > Exposed schemas.
- Recovery emails need `{{ .Token }}` in the "Magic Link" and "Confirm signup" templates.
- The key in `src/69f-cloud.js` is the publishable one and may be public. The tables are closed; only the functions can be called.
- `test.sql` checks every rule, against a local Postgres with stand-ins for `auth`. `tests/cloud.mjs` plays one player on several devices against the same SQL. Never run them on the live project.

A save holds a whole shelf: the game being played, and under `slots` the others (three campaigns, three survival tribes; `src/69e2-shelf.js`). Which save wins (`syncPlan` in `src/69f-cloud.js`): only here, upload; only there, download; the server moved on and nothing new here, download; something new on both sides, join them game by game. Of one game the version played last stays; two games that want the same slot both stay. What is replaced is kept, three saves deep.
