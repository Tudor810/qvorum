# Qvorum — instructions for Claude

Qvorum is a university team project (UTCN, Software Engineering, 2 students): an app for homeowners'
associations that replaces the WhatsApp groups used for announcements, payments and issue reports.
The assignment (in Romanian) is `docs/cerinta_proiect.docx`.

- **Tudor (this repo's user)** owns the clients: `web/` (React) and `mobile/` (Expo), plus `shared/`.
- **The teammate** owns `server/` (Java 21, Spring Boot, PostgreSQL, Flyway).

## Hard rules

- **Do not change `server/`** unless asked. Never edit an applied Flyway migration (`V*.sql`).
  These local files are not in Git and must never be committed: `server/Dockerfile`,
  `server/.dockerignore`, `server/docker-compose.override.yml`, `server/dev-data/`.
- **Do not commit, push or create branches.** Say which files changed and propose commit messages;
  Tudor commits.
- **Everything is in English:** UI texts, code, URLs, JSON, docs and diagrams. Only
  `docs/cerinta_proiect.docx` stays in Romanian.
- **The use case list is locked at 25** (UC1–UC25, `docs/diagram-sources/use_cases.py`). A new
  capability extends an existing use case; never add or renumber use cases.
- **The contract is the source of truth:** `docs/api-contract.md` (paths, bodies, errors
  `{ message, fields? }`, money in bani). If the code and the contract disagree, say so before you
  pick one.
- **If you are unsure** about behaviour the use case, activity diagram and contract do not settle,
  **ask before implementing**.
- **Bugs or inconsistencies found on the way** may be fixed, but always list them in the final report
  (what, where, why).

## Repository

```
shared/   @qvorum/shared — plain TypeScript used by both clients: types, API client and endpoint
          functions, strings (UI texts), theme tokens, formatting. No React, no DOM, no RN code,
          no TS enums (use `as const` objects).
web/      Vite + React 19 + TypeScript + React Router 8 (administrator, president, resident)
mobile/   Expo + Expo Router (resident)
server/   Spring Boot (teammate)
docs/     assignment, api-contract.md, UML (generated from docs/diagram-sources/, never edit the
          .drawio files by hand: change the .py data and run the generator)
```

npm workspaces: install from the root (`npm install`).

## Build order

1. Resident on web: UC2–UC10. (done, on mocks)
2. Administrator on web: UC11–UC21, with the association selector (`X-Association-Id` header). ← current phase
3. President on web: UC22.
4. The resident features on mobile.
5. System administrator console: UC23–UC25 (server).

## Architecture: MVVM per feature

Each feature is a folder `web/src/features/<feature>/`:

```
api/         Model: binds the shared endpoint functions to the app's client (lib/api.ts)
hooks/       ViewModel: state, validation, loading/error, calls api/; no JSX
components/  View: React components; read the hook, render, navigate; no fetch calls
types/       types used only by this feature
utils/       pure helpers
index.ts     public API: other code imports from here only, never from inner files
```

- Types and endpoint functions that both clients need go to `shared/src/` (`types/index.ts`,
  `api/<area>.ts`, exported from `shared/src/index.ts`). UI texts go to `shared/src/strings.ts`.
- Session: `useAuth()` from `features/auth` (never `useAuthState`, which only `AuthProvider` calls).
- Data hooks load in `useEffect` with a `cancelled` flag and expose `{ data, loading, error }`.
- Error messages: `NetworkError` → `strings.auth.networkError`; `ApiError` by status; otherwise
  `strings.common.genericError`. Prefer the server's `message` when the contract says it is for users.
- Styling: the classes in `web/src/assets/global.css` and the theme's CSS variables (Qvorum Teal).
  No inline colours. Keep pages accessible (labels, `role="alert"`, `aria-invalid`).
- Money is stored and sent in bani; format with the helpers in `shared/src/format.ts`.

## Working on a feature (one use case at a time)

Stay inside the feature folder. Outside it, only these additions are allowed, and only appending:

- `shared/src/types/index.ts`, `shared/src/api/<area>.ts`, `shared/src/index.ts`, `shared/src/strings.ts`
- `web/src/app/routes.ts` (the feature's routes) and the menu array in the layout (e.g. `ResidentLayout.tsx`)
- `web/src/mocks/<area>.ts` (mocks for the feature's endpoints, matching the contract) and its line in
  `web/src/mocks/handlers.ts`

Anything else outside the feature folder: ask first, or report it as a found bug.

Steps:

1. Read the use case and its activity diagram (`docs/diagram-sources/activities*.py`), and the
   endpoints in `docs/api-contract.md`. Write down the plan and any open questions; ask them.
2. Shared types and endpoint functions → mocks → `api/` → `hooks/` → `components/` → `index.ts` → routes.
3. Tests next to the code (`*.test.ts(x)`): the hook's rules and the page's main flows, including the
   error cases.
4. Run, from `web/`: `npm run typecheck`, `npm run lint`, `npm run build`, `npm test`. All must pass.
5. Check it in the browser (dev server "web" in `.claude/launch.json`, with `VITE_API_MOCKS=true`).
6. Report: what was built, files changed, bugs found and fixed, open questions, proposed commit(s).

## Mocks and tests

- **Every endpoint a feature uses that the server does not implement yet gets a mock**, with realistic
  data and the contract's errors. Endpoints the server has are not mocked. Check `server/.../controller`
  to see what exists. When the server implements an endpoint, take its area out of `browserHandlers`
  (`mocks/handlers.ts`): the browser then uses the server, and the mock stays only for the tests.
- MSW 3: import from `msw/http` (`http`, `HttpResponse`). In the browser the mocks run when
  `VITE_API_MOCKS=true` (`main.tsx`); requests without a mock go to the real server.
- One file per area in `web/src/mocks/` (e.g. `me.ts`), collected in `handlers.ts`. Helpers in
  `mocks/utils.ts`: `apiUrl()` (exact paths), `apiError()`, `latency()`, `loggedInUser()` (asks the real
  `GET /auth/me`, so mocks answer for whoever is logged in), and `mockDb` (in-memory, a reload forgets it).
- Document in the area file how to trigger each error path (e.g. a magic value that returns 409).
- Vitest + Testing Library (`web/vitest.config.ts`, `web/src/test/`). The same handlers run in Node
  (`test/server.ts`); a request without a mock fails the test (`onUnhandledFrame: 'error'`).
  Override per test with `server.use(...)`.
- **File uploads (multipart):** in the jsdom environment MSW never finishes reading a multipart body. Page
  tests override the upload endpoint with `server.use(...)` and check only the request type; the multipart
  content is tested in Node, in a file that starts with `// @vitest-environment node`
  (example: `web/src/mocks/issues.test.ts`). Photos in mocks become `data:` URLs.
- Render pages through the real routes: `renderRoutes(routes, '/path')` from `test/render.tsx`.
  Sample data in `test/fixtures.ts`. Find elements by role and label using `strings`, not CSS classes.
- Test accounts on the real server (seed data): `admin@qvorum.test`, `resident@qvorum.test`,
  `president@qvorum.test`, `newresident@qvorum.test` (temporary password; local dev data only).

## Commands

```
npm install                      # from the root
npm run web                      # web dev server, http://localhost:5173
npm run typecheck                # all workspaces
cd web && npm test               # tests once; `npm run test:watch` to keep them running
cd web && npm run lint && npm run build
cd server && docker compose up -d   # PostgreSQL + Mailpit (server: see server/README.md)
```
