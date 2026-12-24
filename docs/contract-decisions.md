# Contract decisions

Rules the server already applies but [api-contract.md](api-contract.md) does not state yet. They still need Tudor Bodea's agreement; after that, each rule moves into the contract and its row is deleted here.

| # | Endpoint | Decision | Response |
| --- | --- | --- | --- |
| D1 | all | With a temporary password, `GET /auth/me` and `POST /auth/logout` still work. The contract allows only the password change. | – |
| D2 | `PUT /me/password`, `PUT /me/credentials` | A new password has at most 72 bytes (the BCrypt limit; letters such as `ă` take 2). | `400 "Use at most 72 characters."` |
| D3 | `PUT /me/password`, `PUT /me/credentials` | The new password must differ from the current one. | `400 "The new password must be different from the current one."` |
| D4 | `PUT /me/password` | The user's other sessions end, as for `PUT /me/credentials`. | – |
| D5 | `PUT /me/credentials` | At least one of `newEmail` and `newPassword` is required. | `400 "Enter a new email or a new password."` |
| D6 | `PUT /me/credentials` | The new email must differ from the current one, ignoring upper and lower case. | `400 "This is already your email."` |
| D7 | `PUT /me/credentials` | An email that differs from another account's only by upper or lower case counts as used. | `409 "This email is already used."` |
| D8 | `PUT /me/credentials` | The confirmation email goes to the previous address. | – |
| D9 | `PUT /me/credentials` | Without a phone number, only the email is sent. | – |
| D10 | `PUT /me` | Names have at most 100 characters; a phone has 9 to 15 digits and at most 20 characters. | `400` with `fields` |
| D11 | `PUT /notifications/{id}/read` | An unknown notification and another user's get the same answer. | `404 "Notification not found."` |
| D12 | WebSocket `/ws` | The connection closes when its session ends (logout, or a password or email change from another session). | close code `1008` |
| D13 | WebSocket `/ws` | Clients can only subscribe to `/user/queue/notifications`; sending messages or any other subscription is refused. | STOMP `ERROR` |
| D14 | `POST /announcements`, `PUT /announcements/{id}` | Residents get `NEW_ANNOUNCEMENT` when an announcement is published and also when it is changed; then the title starts with `Updated: `. Saving without a change sends nothing. The message has at most 200 characters of the content. | – |
| D15 | `DELETE /announcements/{id}` | Notifications already sent stay in the list; opening one gives the usual `404`. | – |
| D16 | `POST /announcements`, `PUT /announcements/{id}` | The title has at most 150 characters. | `400` with `fields` |
| D17 | `PUT /announcements/{id}` | A change deletes the read confirmations, so residents confirm the new version. Saving without a change keeps them. | – |
| D18 | `GET /apartments/{id}/occupancy` | Returns the last declaration sent, even if it starts in a later month. Without any declaration: | `404 "The number of occupants was not declared yet."` |
| D19 | `PUT /apartments/{id}/occupancy` | Every declaration is kept, so older months are still split with the old number. A month is billed when its bill, or a later one, is published; a draft does not count. | – |
| D20 | `PUT /apartments/{id}/occupancy` | `validFrom` must be the first day of a month. | `400 "Choose the first day of a month."` |
| D21 | `/apartments/{id}/...` | Residents get `403` for any apartment that is not theirs, even if it does not exist; administrators get `404` for one outside the selected association. | `403 "You can only access your own apartment."` · `404 "Apartment not found."` |
| D22 | all | A decimal sent where a whole number is expected is refused, not rounded. | `400 "Invalid data."` |
| D23 | `photoUrl`, new `GET /photos/{folder}/{file}?expires=&signature=` | `photoUrl` is a path on the server, signed and valid for one hour. It opens without the `Authorization` header, because `<img>` cannot send it. Whoever has the link can see the photo until it expires. | `403 "This photo link is not valid."` |
| D24 | `POST /meters/{id}/readings` | A second reading in the same month replaces the first one and its photo. | `201` |
| D25 | `POST /meters/{id}/readings` | The first reading of a meter is a starting point: its consumption is 0. | – |
| D26 | `POST /meters/{id}/readings` | The month and the reading period follow Romanian time. The value has at most 9 digits before the point and 3 after it. | `400` with `fields` |
| D27 | `/meters/{id}/readings` | A meter the caller may not see gets the same answer as one that does not exist. | `404 "Meter not found."` |
| D28 | `POST /issues` | The administrator is notified with type `ISSUE_UPDATE`, because there is no type for a new report. | – |
| D29 | `GET /issues` | A president who is also a resident gets only the issues of their own apartment. **To be settled before UC17**, where the president sees the whole building through the same address. | – |
| D30 | `GET /issues/{id}` | Residents get `403` for a neighbour's issue; an unknown one and one from another building get `404`. | `404 "Issue not found."` |
| D31 | `POST /issues`, `GET /issues` | A resident account without an apartment is refused. | `403 "Your account is not linked to an apartment."` |
| D32 | `GET /votes`, `POST /votes/{id}/ballots` | After its deadline a vote accepts no more ballots, but stays `ACTIVE` until the administrator closes it. | `409 "The vote is closed."` |
| D33 | `POST /votes/{id}/ballots` | An option of another vote, or one that does not exist, is refused. | `400 "This option does not exist."` |
| D34 | `GET /votes/{id}/results` | Everyone in the building can read the results at any time; hiding them until the resident votes is done only by the web page. Percentages have one decimal, but the threshold is compared with the exact turnout. | – |
| D35 | `/votes/{id}/...` | An unknown vote and one from another building get the same answer. | `404 "Vote not found."` |
| D36 | `GET /payments/{id}/receipt` | The payer is the resident account of the apartment at that moment, because a payment does not record who paid. Without an account the name is `Apartment <number>`. | – |
| D37 | `/apartments/{id}/bills`, `/apartments/{id}/payments`, `/payments/{id}/receipt` | A president sees every apartment of the building, also when they are a resident. Draft bills are hidden from everyone here. | – |
| D38 | `GET /apartments/{id}/payments/export` | Columns: `Month,Amount (RON),Method,Status,Receipt number,Paid at`; amounts in RON with two decimals. Errors are still JSON. | – |
| D39 | `POST /payments/online` | Only the newest unpaid bill can be paid, because it includes the older ones as arrears; paying it marks them as paid too. | `409 "This bill is included in a newer one."` |
| D40 | `POST /payments/online` | A payment already started for the bill is continued, not duplicated. If the card was charged meanwhile, the bill becomes paid. | `201` with the same payment · `409 "This bill is already paid."` |
| D41 | `POST /payments/online` | A bill of another apartment, a draft and an unknown one get the same answer. | `403 "You can only pay the bills of your apartment."` |
| D42 | `POST /payments/{id}/confirm` | Can be repeated safely. A declined card ends the payment as `FAILED`; trying again starts a new one. | `404 "Payment not found."` |
| D43 | `/payments/...` | Without `STRIPE_SECRET_KEY` the server still starts, and online payments are refused. The web app needs the publishable key of the same Stripe account. | `502 "Online payments are not available right now. Please try again later."` |
| D44 | `GET /apartments` | Ordered by staircase, then by number, so 2 comes before 10. `occupants` is the last declaration sent, as in D18; without any it is 0. | – |
| D45 | `POST /apartments`, `PUT /apartments/{id}` | The number is unique in the association and the serial number in the whole application, both ignoring upper and lower case. | `409 "Meter M3-1-CW already exists."` |
| D46 | `POST /apartments`, `PUT /apartments/{id}` | The staircase must belong to the selected association. | `400 "Choose a staircase of this association."` |
| D47 | `POST /apartments`, `PUT /apartments/{id}` | The share is between 0 and 1, with at most 4 decimals. The sum over the building is not checked, because apartments are added one at a time. | `400` with `fields` |
| D48 | `PUT /apartments/{id}` | A removed meter that has readings disappears from every list and accepts no more readings, but its readings are kept for bills and statistics. Adding the same serial number and type to the same apartment brings it back; anywhere else the serial number counts as used. The table `meters` has a new column `removed_at`, which is missing from the ERD. | – |
| D49 | `PUT /apartments/{id}` | The type of a meter with readings cannot change; its serial number can. | `409 "The type of a meter with readings cannot be changed."` |
| D50 | `POST /apartments`, `PUT /apartments/{id}` | A meter `id` must belong to the edited apartment and appear once. A new apartment's meters have no `id`. | `400 "This meter does not belong to the apartment."` |
| D51 | `DELETE /apartments/{id}` | Deletes the apartment's readings, declarations, issues, ballots and photos too. A draft bill also blocks the deletion. | – |
| D52 | `POST /auth/register` | The email link is `<WEB_URL>/verify-email?token=...`; `WEB_URL` is a server setting, by default `http://localhost:5173`. The page sends the token to `POST /auth/verify-email`. The link works once, for 24 hours. | – |
| D53 | `POST /auth/login` | With the right password but an unconfirmed email, the login is refused. **The login page must show this message**; now it shows a general one for `403`. | `403 "Confirm your email address first."` |
| D54 | `POST /auth/register`, `POST /associations`, `PUT /associations/{id}`, `PUT /me/credentials` | An unconfirmed registration blocks nobody: when its email or fiscal code is needed, it is deleted together with its association. Registering again therefore sends a new link. | – |
| D55 | `POST /auth/register` | If the email cannot be sent, nothing is saved. The password rules are those of `PUT /me/password`; the phone is required. | `502` · `400` |
| D56 | `/auth/register`, `/associations` | The fiscal code has 2 to 10 digits, with or without `RO`; both forms count as the same code. The IBAN must be Romanian, with correct check digits. Spaces are removed and letters become uppercase. | `400` with `fields` |
| D57 | `/auth/register`, `/associations` | The reading period stays inside one month. | `400 "The reading period cannot end before it starts."` |
| D58 | `/auth/register`, `/associations` | At least one staircase; names have at most 20 characters and differ, ignoring upper and lower case. | `400 "Each staircase needs a different name."` |
| D59 | `PUT /associations/{id}` | Staircases missing from the list are removed, unless they have apartments. An `id` must belong to the association and appear once. | `409 "Staircase A still has apartments."` · `400 "This staircase does not belong to the association."` |
| D60 | `PUT /associations/{id}` | An association of another administrator and an unknown one get the same answer. | `403 "You are not allowed to do this."` |
| D61 | `POST /users`, `PUT /users/{id}` | A president with an apartment also has the role `RESIDENT`, on the same account; without one, only `PRESIDENT`. Editing the apartment adds or removes `RESIDENT`. | – |
| D62 | `POST /users`, `PUT /users/{id}` | A resident needs an apartment, and it must belong to the selected association. | `400 "Choose an apartment."` · `400 "Choose an apartment of this association."` |
| D63 | `POST /users` | Only `RESIDENT` and `PRESIDENT` can be created. The role cannot change later: delete the account and create a new one. | `400 "Choose the role resident or president."` |
| D64 | `POST /users`, `PUT /users/{id}` | The phone is required, because login changes are also announced by SMS. A user can still remove it from their profile (D9). | `400` with `fields` |
| D65 | `PUT /users/{id}/credentials` | A new email is announced at both the old and the new address. A temporary password goes only to the account's current (new) address, never by SMS. | – |
| D66 | `PUT /users/{id}/credentials` | At least one change is required, and the new email must differ from the current one, ignoring upper and lower case. | `400 "Enter a new email or reset the password."` · `400 "The account already has this email."` |
| D67 | `DELETE /users/{id}` | The user's sessions end; their notifications and read confirmations are deleted. Readings, bills, payments, issues and votes stay, because they belong to the apartment. | – |
| D68 | `GET /users` | The president comes first, then the residents in the order of their apartments. | – |
| D69 | `/users/{id}` | An unknown account, one from another association and an administrator's own account get the same answer. | `404 "Account not found."` |
| D70 | `POST /auth/login` | The email is found ignoring upper and lower case, as in D7. | – |
| D71 | `POST /payments/online` | Stripe does not accept less than 2.00 RON, so smaller bills are refused. | `409 "Bills under 2.00 RON cannot be paid online."` |
| D72 | `/payments/...` | Every 5 minutes the server asks Stripe about card payments still `PENDING`, so a charged card pays the bill even if the page was closed. A payment Stripe does not know becomes `FAILED`. | – |
| D73 | `POST /meters/{id}/readings` | In a month shorter than the first day of the reading period, the period opens on the month's last day. | – |

Only D53 needs a change in the web app as it is today.
