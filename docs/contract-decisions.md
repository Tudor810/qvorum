# Contract decisions

Rules the server already applies but [api-contract.md](api-contract.md) does not state yet, and questions that are still open. After Tudor Bodea agrees, a rule moves into the contract and its row is deleted here. D1 to D69 were agreed on 2026-12-25 and moved, except the two below.

| # | Endpoint | Decision | Response |
| --- | --- | --- | --- |
| D25 | `POST /meters/{id}/readings` | The first reading of a meter is a starting point: its consumption is 0. **Still open, blocks nothing:** an initial reading when a meter is added would make the first consumption real. Until then D92 applies. | – |
| D70 | `POST /auth/login` | The email is found ignoring upper and lower case. | – |
| D71 | `POST /payments/online` | Stripe does not accept less than 2.00 RON, so smaller bills are refused. | `409 "Bills under 2.00 RON cannot be paid online."` |
| D72 | `/payments/...` | Every 5 minutes the server asks Stripe about card payments still `PENDING`, so a charged card pays the bill even if the page was closed. A payment Stripe does not know becomes `FAILED`. | – |
| D73 | `POST /meters/{id}/readings` | In a month shorter than the first day of the reading period, the period opens on the month's last day. | – |
| D74 | `POST /payments/online` | The payer's name is saved when the payment starts, not when it succeeds, so it stays right if the tenant moves meanwhile. A new resident who continues the payment becomes the payer. | – |
| D75 | `POST /votes` | Options differ ignoring upper and lower case. The title and each option have at most 150 characters, the description is required, and the threshold is a whole number from 1 to 100. | `400 "Each option must be different."` · `400` with `fields` |
| D76 | `POST /votes/{id}/close` | A vote can be closed before its deadline, for example when everyone has voted. A result below the threshold also goes to the president. The president gets no notification, because there is no type for it. | – |
| D77 | `GET /votes/{id}/results` | `eligible` is fixed when the vote closes, so the result does not change when apartments are added or deleted later. | – |
| D78 | `PUT /approvals/{id}` | For a vote, residents get `NEW_VOTE` with the vote's id, so the notification opens the vote. The administrator gets `APPROVAL_RESULT` with the request's id. Both titles start with `Approved: ` or `Rejected: ` and both messages contain the reason, shortened to 200 characters. | – |
| D79 | `PUT /approvals/{id}` | The reason has at most 500 characters and is optional when approving. A vote below its threshold can be approved. | `400` with `fields` |
| D80 | `PUT /approvals/{id}` | An unknown request and one from another building get the same answer. | `404 "Request not found."` |
| D81 | `GET /approvals` | `voteResults` has no title; the page can take it from `GET /votes`. | – |
| D82 | `POST /invoices`, `PUT /invoices/{id}` | With `splitMethod: "CONSUMPTION"` the category must be `Cold water`, `Hot water` or `Gas`, ignoring upper and lower case, because it tells the server which meters to use. For the other split methods it is free text. | `400 "For a split by consumption, choose Cold water, Hot water or Gas."` |
| D83 | `POST /invoices`, `PUT /invoices/{id}` | Only an amount strictly above the threshold needs approval. The supplier has at most 150 characters, the number 50 and the category 30. | `400` with `fields` |
| D84 | `PUT /invoices/{id}` | Any change to an invoice above the threshold needs a new approval; the earlier request is deleted. Saving without a change keeps the decision. A rejected invoice can be corrected or deleted and is not part of the bill. | – |
| D85 | `/invoices` | Adding, changing or deleting an invoice deletes the draft bill of its month, so the bill has to be generated again. | – |
| D86 | `/invoices` | A month counts as published also when a later one is published, as for the occupants. | `409 "The bill for this month is already published."` |
| D87 | `PUT /approvals/{id}` | For an expense only the administrator is notified; the title is `Approved: <supplier>, invoice <number>` or the same with `Rejected`. | – |
| D88 | `/invoices/{id}` | An unknown invoice and one from another association get the same answer. | `404 "Invoice not found."` |
| D89 | `POST /bills` | The bill can be generated for the current month or an earlier one, but not for a month before the last published one. The due date is in the following month. | `400 "This month has not started yet."` · `409 "This month is already published."` |
| D90 | `POST /bills` | Rejected invoices are left out. A month without valid invoices is refused. | `409 "There are no invoices for this month."` |
| D91 | `POST /bills` | Readings are required only from installed meters of a type that an invoice of the month is split by. A removed meter counts if it has a reading in that month. `apartments` contains apartment numbers, in the order of `GET /apartments`. | `422` |
| D92 | `POST /bills` | An invoice whose split has a total of 0 (nothing used, no occupants declared) is refused, and the administrator picks another method. This is also the way out when a reading of a past month is missing, because readings are accepted only for the current month. | `409 "Invoice F-1 (Cold water) cannot be split this way, because the total is 0. Choose another split method."` |
| D93 | `POST /bills` | The parts of an invoice add up exactly to its amount: the remaining bani go one by one to the apartments with the largest lost fraction. | – |
| D94 | `POST /bills` | `arrears` is the own costs of all unpaid published months; `penalties` is calculated for each of them on the day of generation, so penalties do not produce penalties. | – |
| D95 | `POST /bills/{id}/publish` | The calculation is repeated. If the result differs from the preview, for example after a payment or on another day when penalties grow, the bill is not published. | `409 "Something changed since the preview. Generate the bill again."` |
| D96 | `POST /bills/{id}/publish` | Card payments still waiting on older bills are finished or canceled first, so an old amount cannot be paid any more. | `409 "Somebody is paying right now. Try again in a moment."` · `502` |
| D97 | `POST /bills/{id}/publish` | An apartment with a total of 0 is `PAID` from the start. The `DUE_DATE` notification has the bill's id. | – |
| D98 | `POST /meters/{id}/readings` | A reading of a published month cannot change any more. | `409 "This month is already billed."` |
| D99 | `GET /bills/{month}` | The administrator and the president also see a draft; residents see only published bills (UC7). | `404 "There is no bill for this month."` · for `publish`: `404 "Bill not found."` |
| D100 | `GET /arrears`, `GET /arrears/{apartmentId}` | Only published, unpaid months whose due date is before `date`. `date` changes the days and the penalties of what is unpaid now; a date in the past does not show what was unpaid then. | – |
| D101 | `GET /arrears` | `daysLate` counts from the due date of the oldest late month, while penalties start only after the grace period. Apartments are in the order of `GET /apartments`; those without arrears are left out. | – |
| D102 | `GET /arrears/{apartmentId}` | Newest month first. Each month has only its own costs: `arrears` is 0, `penalties` is at `date` and `total` is their sum, so the totals add up to the row of `GET /arrears`. | `404 "Apartment not found."` |
| D103 | `POST /payments/cash` | The amount is the total printed on the bill, as for the online payment. Penalties that grew since the bill was generated are not collected, so the arrears page can show a few lei more. | – |
| D104 | `POST /payments/cash` | Only the newest unpaid bill can be paid, as in `POST /payments/online`; the older ones become paid too. | `409 "This bill is included in a newer one."` · `404 "Bill not found."` |
| D105 | `POST /payments/cash` | `paidAt` is compared by day, in Romanian time. | `400 "The payment date cannot be in the future."` · `400 "The payment cannot be older than the bill."` |
| D106 | `POST /payments/cash` | A waiting card payment of the apartment is ended first. If the card was already charged, that payment counts and the cash one is refused. | `409 "This bill is already paid."` · `409 "Somebody is paying right now. Try again in a moment."` · `502` |
| D107 | `POST /payments/cash` | The receipt names the resident account of the apartment at that moment, or `Apartment <number>`. The resident gets no notification, because there is no type for it. | – |
| D108 | `GET /statistics/...` | `from` and `to` are required, include both months and cover at most 60 months. | `400 "The period is invalid."` · `400 "Choose a period of at most 60 months."` |
| D109 | `GET /statistics/consumption` | `meterType` is required, and `unit` is `m³` for every type. Months without readings are returned with 0. Removed meters count with the readings they had. | `400 "Choose a meter type."` |
| D110 | `GET /statistics/expenses` | Only invoices with the status `VALID`, also of months not published yet. Categories are grouped ignoring upper and lower case and ordered from the largest amount. `percent` has one decimal, so the sum can be 99.9 or 100.1. | – |
| D111 | `GET /statistics/collections` | Money counts in the month it was billed for, not in the month it was paid: `collected` and `outstanding` are each month's own costs, without arrears and penalties, so together they are exactly what was billed. Bills that are not due yet count as `outstanding`. Months without a published bill are returned with 0. | – |
| D112 | `PUT /issues/{id}/assignment` | The email to the company has the address, apartment, category, description and note, and the administrator's contact details. It never has the resident's name or phone, nor the photo. | – |
| D113 | `PUT /issues/{id}/assignment` | The history entry is `Assigned to <company>.` followed by the note, and the resident sees it. The company can be replaced until the issue is resolved; each new one is emailed. | `409 "This status change is not allowed."` |
| D114 | `PUT /issues/{id}/status` | An issue can go to `IN_PROGRESS` without a company, for example when the administrator repairs it. `note` and `comment` have at most 500 characters. | `400` with `fields` |
| D115 | `PUT /issues/{id}/assignment`, `PUT /issues/{id}/status` | The notification goes to the resident who has the apartment now, titled `Your issue is in progress` or `Your issue is resolved`. | – |
| D116 | `/service-companies` | Ordered by name. All fields are required, with the same limits as for accounts. Deleting a company clears it from the resolved issues, but its name stays in their history. | `400` with `fields` · `404 "Company not found."` |

Only D76 needs a change in the web app: for a vote closed early, the page says "Ended on" with the future deadline. `GET /issues` shows a president the whole building, so the page "My issues" must send `mine=true`.
