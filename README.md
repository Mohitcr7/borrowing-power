# Borrowing power calculator

A mortgage broker enters one client's details and sees what each lender would lend, why the amounts differ, and what would change them. A chat panel beside the results answers questions about the scenario. It explains the calculator's figures and can test a change, and it never does the maths itself.

**Live:** https://borrowing-power-pi.vercel.app. If the API has gone to sleep, the first load can take about a minute, and the page says so while it waits.

![The calculator with three lenders compared and the chat panel beside them](docs/screenshot.png)

| Part | Built with | Hosted on |
| --- | --- | --- |
| [`apps/web`](apps/web) | Next.js 16, React 19, Tailwind 4 | Vercel |
| [`apps/api`](apps/api) | NestJS 12, Prisma 7, Anthropic SDK | Render, as a Docker image |
| Database | PostgreSQL 18 | Neon |
| Model behind the chat | Nvidia Nemotron 3.5 Super VL, with Z.ai GLM 5.3 as backup | OpenRouter, free tier |

Chat answers can take 20 seconds or more, because the model is a free one. The reasons are under [Decisions and trade-offs](#decisions-and-trade-offs).

## Run it locally

You need Node 24 or newer, pnpm and Docker.

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
docker compose up -d db
pnpm db:migrate
pnpm dev
```

Open http://localhost:3000. The API is on port 4000 and Postgres on 5433.

The three lenders arrive with the migrations. To change lender rules, use the admin password in `apps/api/.env`, which is `local-admin` in the example. The assistant needs an `ANTHROPIC_API_KEY` in the same file. Without one, everything else works and the panel says the assistant is switched off.

| Command | What it does |
| --- | --- |
| `pnpm test` | Unit tests: calculator, input rules, assistant tools, figure check, web helpers |
| `pnpm test:e2e` | API tests against the real Postgres, with a stand-in for the model |
| `pnpm eval` | Asks the real model 12 questions and checks each answer. Needs a key, and costs money or uses up the free tier's requests |
| `pnpm lint`, `pnpm typecheck` | Static checks |
| `docker compose --profile image up --build` | Runs the production API image |

The API tests use a second database. Create it once:

```bash
docker compose exec db createdb -U app borrowing_power_test
```

## How it fits together

```
browser ── /api/* ──> Next.js ──> NestJS ──> Postgres
                                    │
                                    ├── calculator: plain functions, no I/O
                                    └── assistant ──> the model, which calls the calculator as a tool
```

- [`calculator.ts`](apps/api/src/calculator/calculator.ts) holds every formula. The results screen, saved scenarios and the assistant all use it.
- [`client-inputs.ts`](apps/api/src/calculator/client-inputs.ts) holds every rule about valid inputs, with the messages people see.
- [`assistant.service.ts`](apps/api/src/assistant/assistant.service.ts) runs the conversation with the model.
- [`schema.prisma`](apps/api/prisma/schema.prisma) has three tables: lenders, scenarios and assistant calls.

## Decisions and trade-offs

**Decimal arithmetic.** The maximum is rounded down to $1,000, so a tiny float error can cost a client $1,000. In floats, 170,000 × 6.1 is 1,036,999.9999999999, which rounds down to $1,036,000. The calculator uses `decimal.js`, and that case is one of its tests.

**Validation lives in the API only.** The form sends what was typed and shows the API's message beside each field. That costs a request per pause in typing. In return there is one set of rules, and the front end has no maths and no copy of the limits.

**Lender rules are rows.** A new lender is a form on the Lenders page. The three lenders are inserted by a migration, so a fresh database is ready to use.

**The model picks the calculation and the code does it.** The assistant has two tools. One runs the calculator with changes such as "increase gross income by 10 percent", so the model doesn't even work out the new input. The other runs a fixed set of tests and ranks what holds the client back, so its figures are the same every time.

**A check on every figure.** Before an answer is shown, the code compares each figure in it with the tool results, the inputs and the question. If one doesn't match, the model gets one chance to correct itself. After that, the panel shows the calculator's figures without the model's text. The table under each answer is the tool output itself.

**When the model fails.** Each question has 45 seconds in total. A timeout, an outage or a used-up daily budget gives a plain message in the panel, and nothing else on the page depends on it. The key is only read by the API, and failure logs hold an error type, status and request id, never the message.

**A free model, paid for in waiting time.** This is a take-home project and I chose not to spend money on it, so the chat runs on a free model, Nvidia Nemotron 3.5 Super VL through OpenRouter. The cost is speed. The 12 questions in the evaluation set took 3 to 23 seconds each on the live site, and a typical one took 17.

Nearly all of that is spent waiting for the model. A question needs at least two model requests, one after the other: the first picks the calculation and the second explains the result. The calculator's own part takes about 2 milliseconds. Another tool call or a correction adds another request.

Only the chat waits. Results, saved scenarios and lenders never call the model. One model request gets 25 seconds and a whole question gets 45, and then the panel says it took too long and offers a retry.

Free has two other costs. OpenRouter allows 50 free requests a day on an account that has bought no credit, which is 25 questions at most, shared by every visitor. I also have no agreement with the provider about what it does with the data, so real client details shouldn't go through it.

For real use I'd pay for a model. OpenRouter accepts the same requests as the Claude API, so that means changing `ANTHROPIC_MODEL`, and `ANTHROPIC_BASE_URL` to go to Claude directly. There is no code to change, and Claude is the default. With the tokens those questions used, Claude Haiku 5.5 would cost about a tenth of a US cent a question, without the 50-request limit. I haven't timed it here.

**One backup model.** If the first model is down or limits its traffic, OpenRouter sends the request to a second free model, Z.ai GLM 5.3, which a different company hosts. The app only names it, in `ANTHROPIC_FALLBACK_MODEL`, and the call log records which model answered. It doesn't help when a model is slow but still working, or when the day's free requests run out, because both models share that limit.

**A daily spending cap.** The site is public and a paid model charges for every question, so the API adds up what the day's calls cost and stops at US$2. Each call is logged with its prompt version, tools, time, tokens and cost. The question text is not stored, because it may describe a client.

**Saved scenarios keep their results.** Reopening one recalculates it. If a lender's rules have changed since, the page says what the amount was.

**Next.js passes `/api` on to NestJS.** The browser talks to one address, so there is no CORS to configure. It adds one hop to each request.

## Assumptions

- "Monthly repayment" is on the maximum loan at the lender's current rate, without the buffer. The buffer only affects the servicing limit.
- If existing loans are over the DTI cap, the maximum is $0. The breakdown shows the negative limit, because it says how far over the client is.
- If both limits are equal, servicing is named.
- If several lenders share the highest amount, all of them are highlighted, and the page says which has the lowest repayment.
- A loan term is 1 to 40 whole years. Amounts go up to $100 million, with at most two decimals.
- Paying off "the car loan" sets all existing repayments and balances to zero, because the form has one total for them. The assistant is told to say so.
- Entries that look like a slip, such as repayments without a balance, show a note and don't block the result.

## How AI tools were used

Claude Code wrote the code, the tests and this README, working from the brief.

Checks that didn't rely on it getting things right the first time:

- A separate Python script, written from the brief's formulas, gave the same nine results as the calculator. It also produced the expected amounts in the assistant's evaluation set.
- The 12 evaluation questions were asked on the live site with the free model. It got 11 right, and every figure was correct.
- The web app was used in a real browser at phone, tablet and desktop widths, with ordinary, extreme and invalid clients.
- The production image was started and queried, including after a database restart.

What that found, and what changed:

- The first Docker image built and then crashed on start. Prisma had guessed the wrong import extension, because `tsconfig.json` wasn't in the image yet. It is now set in the schema, and CI starts the image and checks a calculation.
- Clicking Save straight after typing did nothing, because tidying "12800" into "12,800" disabled the button for a moment.
- Lender ids were in the tool output. The figure check read the digits in them as amounts the model could quote, so the ids are gone.
- On a phone, the table was wider than the screen.
- The question the live model missed was about a rate rise. It said it couldn't test one, but not that rates can be edited on the Lenders page. The prompt now tells it to say so, and it passed both times it was asked again.

Written and then thrown away:

- A test that captured the server's output to prove the key is never logged. It missed some lines, so the test now hands the app its own logger.
- A "saved" flag in the page. It still said "Saved" after an edit, so the page now compares the form with the saved scenario.
- Chat scrolling that moved the whole page, away from the results. Now only the chat list scrolls.

## Deploy

GitHub Actions runs the checks and builds the image on every push. On `main` it then deploys the API, waits until the new commit is live, and deploys the web app.

1. **Neon:** create a project in Singapore. Copy the direct connection string, the one without `-pooler`, because migrations need it.
2. **Render:** choose New, then Blueprint, and pick this repository. It reads [`render.yaml`](render.yaml) and asks for `DATABASE_URL`, `ANTHROPIC_API_KEY` and `ADMIN_TOKEN`. For an OpenRouter model, add the settings shown in [`.env.example`](apps/api/.env.example). Copy the deploy hook from the service's settings.
3. **Vercel:** create a project with `apps/web` as its root directory, and set `API_URL` to the Render address.
4. **GitHub:** add the secrets `RENDER_DEPLOY_HOOK_URL` and `VERCEL_TOKEN`, and the variables `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `API_URL` and `WEB_URL`.

Until the secrets exist, the deploy job skips itself with a notice.

## Known gaps and what I'd do next

- There are no accounts. Anyone with the link can see, change or delete saved scenarios, and the page warns about it. Sign-in comes first.
- The daily cap is shared. One visitor could use it up for everyone, so it needs a limit per visitor.
- The free model is slow and stops after 25 questions a day at most. The chat then says it isn't available, and the calculator still works. A paid model removes the daily limit and should be faster.
- The figure check proves that a figure is real. It doesn't prove that it is beside the right lender. The evaluation set and the table under each answer cover part of that.
- The assistant can't answer "what income would they need to borrow $1 million?". That needs a tool that searches for an input.
- Free hosting puts the API to sleep after 15 quiet minutes. A ping is scheduled every 10 minutes, but GitHub skips most of those runs, so the first visit often has to wait. The page says so while it does. An outside uptime monitor or a paid plan would fix it.
- Scenarios aren't paged. The list is fine for a demo, not for a busy office.
