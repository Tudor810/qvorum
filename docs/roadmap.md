# Qvorum roadmap

Status of the 25 use cases, the order of work and the open questions. Paths, bodies and errors are in [api-contract.md](api-contract.md); working rules are in [CLAUDE.md](../CLAUDE.md).

Last checked against the code: 2026-12-24, commit `09afd92`. To run and test the project, see [run-locally.md](run-locally.md).

**Who works now:** only Tudor Neamtu, with Claude, on the server. Steps S1 to S10 are therefore the whole active plan, done one at a time. The client is not changed (see `CLAUDE.md`); its status is listed only to show what the server has to support.

## Where we are

- **Server:** the foundation is done (login, JWT, sessions, request log, email, photo storage, all database tables). It answers 7 HTTP endpoints: `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PUT /me/password`, `GET /me`, `PUT /me` and `PUT /me/credentials`.
- **Web:** the resident's pages (UC2–UC10) are built, but they run on mocks. Administrator and president pages are not started.
- **Mobile:** only the login form exists.

**The server is the bottleneck.** Eight finished web features wait for their endpoints, so steps S2 to S7 come next. The administrator's endpoints have no pages yet, so they are tested with integration tests and HTTP requests.

## Status

✅ done · 🟡 partly done, or built on mocks · ⬜ not started · – not needed

| UC | Use case | Server | Web | Mobile | Server step |
| --- | --- | --- | --- | --- | --- |
| UC1 | Log in | ✅ | ✅ | 🟡 form only | S1 |
| UC2 | Manage own profile | ✅ | 🟡 mocks | ⬜ | S1 |
| UC3 | View notice board and confirm reading | ⬜ | 🟡 mocks | ⬜ | S2 |
| UC4 | View notifications | ⬜ | 🟡 mocks | ⬜ | S2 |
| UC5 | Submit meter readings | ⬜ | 🟡 mocks | ⬜ | S3 |
| UC6 | Declare number of occupants | ⬜ | 🟡 mocks | ⬜ | S3 |
| UC7 | View maintenance bill, payment history and receipts | ⬜ | 🟡 mocks | ⬜ | S6 |
| UC8 | Pay maintenance online | ⬜ | 🟡 mocks | ⬜ | S7 |
| UC9 | Take part in votes | ⬜ | 🟡 mocks | ⬜ | S5 |
| UC10 | Report an issue and track its status | ⬜ | 🟡 mocks | ⬜ | S4 |
| UC11 | Register administrator account and add associations | ⬜ | ⬜ | – | S8 |
| UC12 | Manage apartments and meters | ⬜ | ⬜ | – | S3 |
| UC13 | Manage user accounts | ⬜ | ⬜ | – | S8 |
| UC14 | Manage announcements | ⬜ | ⬜ | – | S2 |
| UC15 | Create votes and view results | ⬜ | ⬜ | – | S5 |
| UC16 | Enter invoices and generate maintenance bill | ⬜ | ⬜ | – | S6 |
| UC17 | Manage issue reports | ⬜ | ⬜ | – | S4 |
| UC18 | Manage administrative deadline calendar | ⬜ | ⬜ | – | S9 |
| UC19 | View arrears, calculate penalties and record cash payments | ⬜ | ⬜ | – | S7 |
| UC20 | View statistics | ⬜ | ⬜ | – | S9 |
| UC21 | Export lists | ⬜ | ⬜ | – | S9 |
| UC22 | Approve expenses above the threshold and vote results | ⬜ | ⬜ | – | S5, S6 |
| UC23 | Manage server state | 🟡 `status` shows only the uptime | – | – | S10 |
| UC24 | Manage connected clients | 🟡 `clients`, `disconnect`; WebSocket close missing | – | – | S2, S10 |
| UC25 | View request history and save to CSV | 🟡 recorded, no commands | – | – | S10 |

## Active plan: the server

Each step pairs the resident's side of a feature with the administrator's side, because they share tables and services. Do one use case per task, in this order.

| Step | Use cases | What it adds | Needs |
| --- | --- | --- | --- |
| **S1 Account** (done) | UC1, UC2 | password change, profile, email and password change with confirmation; ending the user's other sessions | – |
| **S2 Announcements** | UC4, UC14, UC3 | one shared component that finds the caller's association (`X-Association-Id` for administrators); STOMP WebSocket and a notification service used by all later steps | S1 |
| **S3 Apartments and readings** | UC12, UC5, UC6 | apartment and meter management, readings with photos, occupancy | S2, Q1 |
| **S4 Issues** | UC10, UC17 | reports, status history, service companies, email to the company | S2, Q1 |
| **S5 Votes** | UC15, UC9, UC22 (votes) | votes, ballots, results, closing, approval of vote results | S2 |
| **S6 Billing** | UC16, UC22 (expenses), UC7 | invoices, splitting, draft and published bills, expense approval, history and receipts | S3, S5, Q2 |
| **S7 Payments** | UC19, UC8 | penalties, arrears, cash payments, Stripe in test mode | S6, Q3 |
| **S8 Onboarding** | UC11, UC13 | registration, email confirmation, associations, user accounts with temporary passwords | S1, S2, Q4 |
| **S9 Reports** | UC18, UC20, UC21 | deadlines with scheduled reminders, statistics, CSV exports | S7 |
| **S10 Console** | UC23, UC24, UC25 | `start`, `stop`, full `status`, `history`, `export` | S2 |

S6 is the hardest step: it combines readings, occupants, shares, arrears and approvals. Agree on the rounding rule (Q2) and write its tests before the code. S8 can wait because the seed data already has an administrator, an association and residents. S10 is independent after S2, so it can come earlier when another step is blocked by a question.

## Not active: the client

Nobody is working on these now, so no server step waits for them.

- **Mobile, resident:** UC1–UC10, the same features as on the web.
- **Web, administrator:** UC11–UC21, with the association selector.
- **Web, president:** UC22 and the read-only views.
- **After each server step:** remove that area's mocks.

## Final step, when the client is active again

1. No mocks left in the application for endpoints the server has.
2. Full scenario on separate machines: administrator publishes a bill, president approves, resident pays on the phone.
3. Every use case demonstrated from the assignment, `docs/cerinta_proiect.docx`.
4. UML, ERD, README files and final documentation match the code.

## When a server use case is done

- Every endpoint and error in the contract is implemented.
- Tests cover the success case, each error, a wrong role, and another apartment's or association's data.
- All checks in `CLAUDE.md` pass.
- Resident features are checked in the web app with `VITE_API_MOCKS=false`.
- Client changes that are needed, including mocks to remove, are written down for Tudor Bodea.
- This file is updated.

## Open questions

Tudor Neamtu decides. Only a decision that changes the contract needs Tudor Bodea's agreement, because the client is built against it; it is written in `api-contract.md` first.

| # | Question | Blocks | Affects the client |
| --- | --- | --- | --- |
| Q1 | How are photos served? The contract has `photoUrl` but no endpoint and no access rule. An `<img>` tag cannot send the `Authorization` header. | S3, S4 | yes |
| Q2 | How are bani rounded when an invoice is split, and who gets the remainder? How is water or gas consumption matched to an invoice, since `category` is free text? | S6 | category only |
| Q3 | Which Stripe test account is used, and how are its keys kept outside Git? | S7 | yes, the publishable key |
| Q4 | Where does the email confirmation link lead? The server needs the web app's address. | S8 | yes |
| Q5 | **Decided: yes.** `GET /auth/me` and `POST /auth/logout` can be used before the temporary password is changed, because the web app calls both in that state. The contract still says "every other endpoint" is blocked; its wording needs both teammates' agreement. | – | no, it matches what the web app does |
| Q6 | What are the project deadlines? None is written in the repository, so the steps have an order but no dates. | planning | no |

## Known inconsistencies

- The contract's summary says 79 HTTP endpoints; its tables list 80.
- `server/README.md` section 8 uses `V4__create_announcements.sql` as its example, but V4 to V6 exist. The next free number is V7.
- The assignment puts residents on mobile only, while the web app also has resident pages. The contract's role table still lists `RESIDENT` as mobile.
