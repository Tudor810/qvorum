# Contract decisions

Rules the server already applies but [api-contract.md](api-contract.md) does not state yet, and questions that are still open. After Tudor Bodea agrees, a rule moves into the contract and its row is deleted here. D1 to D69 were agreed on 2026-12-25 and moved, except the two below.

| # | Endpoint | Decision | Response |
| --- | --- | --- | --- |
| D25 | `POST /meters/{id}/readings` | The first reading of a meter is a starting point: its consumption is 0. **To be settled before UC16:** what to do when nothing can be split by consumption, and when a meter is replaced during the month. Proposal: an initial reading when a meter is added. | – |
| D29 | `GET /issues` | **Agreed, applied with UC17:** a president who is also a resident gets the whole building, and `GET /issues?mine=true` gives only the issues of their own apartment. Until then the server returns only their own. | – |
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
| D81 | `GET /approvals` | Until UC16 only `VOTE_RESULT` requests exist. `voteResults` has no title; the page can take it from `GET /votes`. | – |

Only D76 needs a change in the web app: for a vote closed early, the page says "Ended on" with the future deadline.
