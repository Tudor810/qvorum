# Rules to agree on

The server already applies these rules, but [api-contract.md](api-contract.md) does not state them yet. Only the ones a client can notice are here. After Tudor Bodea agrees, a rule moves into the contract and leaves this list.

**One rule covers all the error texts:** every `400`, `404` and `409` message is written for the user, so the client shows the server's `message` as it is, also when the contract does not list it.

| # | About | Rule | Old numbers |
| --- | --- | --- | --- |
| 1 | Readings | The first reading of a meter has consumption 0. A reading of a month that is already billed cannot change. | D25, D98 |
| 2 | Online payment | The smallest amount is 2.00 RON. If the page is closed after the card is charged, the server finishes the payment within about 5 minutes. | D71, D72 |
| 3 | Votes | At least 2 different options. The title and each option have at most 150 characters, the description is required and the threshold is from 1 to 100. A vote can be closed before its deadline. | D75, D76 |
| 4 | Invoices | For `CONSUMPTION` the category must be `Cold water`, `Hot water` or `Gas`. For the other methods it is free text of at most 30 characters. | D82, D83 |
| 5 | Invoices | Only an amount strictly above the threshold needs approval, and changing such an invoice asks for approval again. Any change to an invoice deletes the draft bill of its month. | D83, D84, D85 |
| 6 | Bill | It can be generated for the current month or an earlier one. Rejected invoices are left out. If an invoice cannot be split because the total is 0, the administrator picks another method. | D89, D90, D92 |
| 7 | Bill | Publishing answers `409` if something changed since the preview; the bill must then be generated again. | D95 |
| 8 | Bill | The administrator and the president also see a draft; residents do not. | D99 |
| 9 | Arrears | Only published bills whose due date is before `date` and that were still unpaid at the end of that day, so a past date also shows the bills paid since then. | D100, D101 |
| 10 | Cash payment | It pays the newest unpaid bill, with the total printed on it; the older bills become paid too. | D103, D104 |
| 11 | Statistics | `from` and `to` are required and cover at most 60 months; `meterType` is required for consumption. Money counts in the month it was billed for, not when it was paid. | D108, D109, D111 |
| 12 | Issues | The company can be replaced until the issue is resolved. An issue can go to `IN_PROGRESS` without a company. | D113, D114 |
| 13 | Deadlines | `from` and `to` are required. The earliest date is tomorrow and `remindDaysBefore` is from 0 to 90. The reminder comes after 9:00. | D121, D122, D123 |
| 14 | Exports | Amounts have a comma (`210,00`). Only published bills and successful payments are exported. | D117, D118, D119 |
| 15 | Approvals | `referenceId` of `APPROVAL_RESULT` is the request's id. A vote's result reaches the residents as `NEW_VOTE`, with the vote's id. The reason has at most 500 characters. | D78, D79, D87 |
| 16 | Sessions | A session ends 12 hours after the login and its WebSocket closes with `1008`. | D132 |
| 17 | Sessions | The server recognizes the app by `User-Agent`: `Mozilla/...` is `WEB`, everything else is `MOBILE`. | D129 |
| 18 | Server stopped | Every request gets `503`, also the login. The sessions are kept, so users continue after the start. | D125, D126 |

The other rules between D70 and D135 change nothing for a client and are checked by the server's tests. Their full text is in the history of this file (`git log -p docs/contract-decisions.md`).
