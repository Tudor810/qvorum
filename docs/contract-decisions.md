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

The web app needs no change for any of them.
