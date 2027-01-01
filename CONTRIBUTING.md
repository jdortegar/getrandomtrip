# Contributing

For everyone who contributes from outside this repository, and for their coding
agents. `AGENTS.md` holds the code conventions; this file holds the process,
which follows [Matt Pocock's skills](https://github.com/mattpocock/skills).

## Setup, once

1. Install the skills. In Codex:

   ```bash
   codex plugin marketplace add mattpocock/skills
   codex plugin add mattpocock-skills@mattpocock
   ```

   An agent that cannot install them reads each named `SKILL.md` in that
   repository and follows it. Do not run `setup-matt-pocock-skills`: this
   repository is already configured in `docs/agents/`.

2. Use your own local database and test credentials.

## Every issue

One issue, one branch from the latest `develop`, one pull request.

1. **Understand.** Read the whole issue, `GLOSSARY.md`, and any ADR in `docs/adr/`
   for the area. Use the glossary's words in code, tests and descriptions.
2. **Align.** Pick the row that fits:

   | The work is                                   | Do this before writing code                                                 |
   | --------------------------------------------- | --------------------------------------------------------------------------- |
   | A bug                                         | `diagnosing-bugs`: reproduce it with a check that fails because of this bug |
   | A clear issue that fits in one pull request   | Nothing more; go to step 3                                                  |
   | Unclear, or a new feature                     | `grill-with-docs`, then `to-spec`. Wait for @jdortegar to approve the spec  |
   | An approved spec too big for one pull request | `to-tickets`: slices that each work end to end. Wait for approval           |

   The person running the agent answers its questions. If an answer would change
   what the issue asks for, ask @jdortegar in the issue and wait.

3. **Build with `tdd`.** Write one failing test, the least code that passes it, then
   repeat. Test behavior through public interfaces. For changes that a test cannot
   show, such as copy or styling, say so and include screenshots.
4. **Review with `code-review`** against `develop`: does it follow the repository's
   standards, and does it do what the issue asked? Fix what it finds.
5. **Open the pull request** to `develop`, after the Quality Gate in `AGENTS.md`.

Skills such as `grill-with-docs`, `to-spec` and `to-tickets` start only when a person
asks for them. The agent says which one is needed and waits.

## The pull request

Fill in the pull request template, not the `pr` skill's format. Also include:

- `Closes #<issue>`
- The test that failed first, and what it proves
- Anything the issue asked for that is missing

Keep it small enough to review in one sitting. Only @jdortegar approves and merges.

## Ask first

Get an answer from @jdortegar in the issue before you:

- change the Prisma schema or a migration: merging to `main` runs it in production
- add, remove or upgrade a dependency
- change `.github/`, `netlify.toml`, `AGENTS.md`, this file, or any skill
- change authentication, permissions or payments
- do anything the issue does not ask for

Never include secrets, real customer data or production screenshots. This repository
is public.

## Where the skills assume more access

- Use your own GitHub account. The `jdortegar` account named in
  `docs/agents/issue-tracker.md` is only for the owner.
- You cannot add labels or edit other people's issues. Post specs as a new issue in
  `jdortegar/getrandomtrip`, and link it from the original one.
- Pass `-R jdortegar/getrandomtrip` to `gh`, so nothing goes to another repository.
