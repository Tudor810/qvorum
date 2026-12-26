# Server guide for the remaining pages

For Tudor Bodea: what you need to know about the server to build the last pages. Paths, bodies and errors are in [api-contract.md](api-contract.md), under the same UC number. The server has every endpoint, so new pages need no mocks to run, only for their tests.

## For every page

- Administrator requests need `X-Association-Id`. The API client already sends it. The president does not need it.
- Show the server's `message` for `400`, `403`, `404`, `409`, `502` and `503`. For `400`, `fields` says which inputs are wrong.
- Amounts are in bani. Months are `"2026-10"`, dates `"2026-10-26"`, and moments such as a vote's `deadline` or `paidAt` are in UTC: `"2026-10-26T14:30:00Z"`.
- Test accounts: `admin@qvorum.test`, `president@qvorum.test`, `resident@qvorum.test`. Emails sent by the server are at http://localhost:8025.

## Administrator pages (web)

| UC | What to watch for |
| --- | --- |
| UC13 Accounts | The first password is sent by email. The role cannot be changed later. A president can also have an apartment. |
| UC14 Announcements | `PUT` needs `askToConfirmAgain`: `true` asks everyone to confirm again, `false` is for a typo. |
| UC15 Votes | Use `GET /votes` and `GET /votes/{id}/results`. Closing sends the result to the president. |
| UC16 Invoices | For a split by `CONSUMPTION`, offer a list: `Cold water`, `Hot water`, `Gas`. An invoice above the threshold starts as `PENDING_APPROVAL`. |
| UC16 Bill | `POST /bills` is the preview, `POST /bills/{id}/publish` publishes it. A `422` has `apartments`, the ones without readings. After a `409` when publishing, offer to generate again. |
| UC17 Issues | `NEW → IN_PROGRESS → RESOLVED`. Assigning a company also sets `IN_PROGRESS` and emails the company. |
| UC18 Deadlines | Ask for one period at a time, for example the month shown in the calendar. |
| UC19 Arrears | A cash payment collects the total printed on the bill, which can be a few lei less than the arrears. Show the bill's amount next to the button. |
| UC20 Statistics | Months without data come with 0, so they can go straight into the chart. Percentages can add up to 99.9 or 100.1. |
| UC21 Exports | The answer is a CSV file, not JSON. Use `getText`, as for the payments export of UC7. |

## President pages (web)

- **UC22:** `GET /approvals` lists what is waiting, and `PUT /approvals/{id}` decides. A reason is required when rejecting. A vote request has no title; take it from `GET /votes` by `voteResults.voteId`.
- **Read-only pages:** apartments, invoices, bills, issues, arrears and statistics use the same `GET` endpoints as the administrator. The exports of UC21 are only for the administrator.
- The president gets no notification about a new request, so show how many are waiting.

## Notifications

What `referenceId` means:

| Type | Who gets it | `referenceId` |
| --- | --- | --- |
| `ISSUE_UPDATE` | administrator (new issue), resident (status) | issue |
| `APPROVAL_RESULT` | administrator | approval request |
| `DEADLINE` | administrator | deadline |
| `NEW_VOTE` | residents (new vote, approved or rejected result) | vote |
| `NEW_ANNOUNCEMENT` | residents | announcement |
| `DUE_DATE` | residents | bill (the page address needs the month) |

## Mobile (UC1 to UC10)

- The endpoints are the same as for the web pages of the resident.
- When the WebSocket closes: `1001` the server was stopped, try again later; `1008` the session ended, go to the login; `4001` closed by the administrator, go to the login and show the message.
- Do not set a `User-Agent` that starts with `Mozilla/`, because the server would show the phone as `WEB`.

## Suggested order

UC13 → UC14 → UC15 → UC17 → UC16 → UC22 → UC19 → UC20 → UC21 → UC18. The bill needs invoices and approvals, and the arrears need a published bill.
