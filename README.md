# gbSTEM Admin

<https://www.gbstem.org/>

## Description

> Inspiring the Next Generation of STEM Innovators

Greater Boston STEM Program's website for administering the portal. It serves as the administrative interface for managing applications, registrations, classes, and users.

This website is part of the gbSTEM ecosystem. **It is primarily maintained by a rotating group of High School and college students.** Because of this, maintaining clear, readable code and robust documentation is highly prioritized.

## Frameworks and Libraries

This project relies on several key modern web technologies:

- **[SvelteKit](https://kit.svelte.dev/)**: The core Svelte framework used for building the site. We use SvelteKit's filesystem-based routing, server hooks, and server-side loading logic.
- **[Svelte](https://svelte.dev/)**: The reactive component framework (using Svelte 5 runes) for building lightweight, highly responsive user interfaces.
- **[TypeScript](https://www.typescriptlang.org/)**: A strongly typed programming language that builds on JavaScript, giving you better tooling and strict type-checking at any scale.
- **[Tailwind CSS](https://tailwindcss.com/)**: A utility-first CSS framework packed with classes that can be composed to build any design, directly in your markup.
- **[Firebase](https://firebase.google.com/)**: Client-side SDK used for interacting with the database (Cloud Firestore) and Firebase Authentication.
- **[Firebase Admin SDK](https://firebase.google.com/docs/admin)**: Node.js SDK used for server-side management tasks, backend hooks, and admin-level database operations.
- **[Algolia Search](https://www.algolia.com/)**: Integrated search client (`algoliasearch`) used for indexing and searching portal entries efficiently.
- **[SendGrid](https://sendgrid.com/)**: Transactional email service used to send system notifications, confirmations, and reminders.
- **[Vitest](https://vitest.dev/) & [Testing Library](https://testing-library.com/)**: Our unit test runner. It reuses `vite.config.js`, so tests compile Svelte and TypeScript exactly the way the app does. See [Writing unit tests](#writing-unit-tests).
- **[SvelteKit Superforms](https://superforms.rocks/)**: Form state management library for SvelteKit, used to handle form loading states, bindings, validation, and progressive enhancement.
- **[Zod](https://zod.dev/)**: A schema declaration and validation library, used to declare form schemas and validate client/server payloads.
- **[Formsnap](https://formsnap.dev/)**: Accessible, accessible-first form builder library for Svelte, integrating SvelteKit-Superforms validation with shadcn/bits-ui components.
- **[Bits UI](https://bits-ui.com/)**: A headless component library for Svelte providing accessible, unstyled components that serve as the foundation for Formsnap and shadcn components.
- **[MJML](https://github.com/mjmlio/mjml)**: Email templating language and engine used to generate responsive HTML emails.

## Getting Started with Development

### 1. Environment Configuration

Before running the development server, you must configure your local environment variables:

1. Copy the `.env.example` file to create a `.env.local` file:

   ```bash
   cp .env.example .env.local
   ```

2. For general development, step 1 gives you everything you need. For special cases where you need access to production resources, you may edit `.env.local` to adjust the placeholder values with the actual service credentials.

> [!WARNING]
> **Never commit your `.env.local` file or actual secrets to GitHub.** This file is configured to be ignored by Git to prevent exposing sensitive API keys and credentials. For details on how `.env` files work and how to avoid exposing credentials, read the [dotenv environment secrets guide](https://github.com/motdotla/dotenv#should-i-commit-my-env-file) and [GitHub's guide on ignoring files](https://docs.github.com/en/get-started/getting-started-with-git/ignoring-files).

### 2. Firebase Emulator Suite (Local Development)

For local development and testing, you can use the **Firebase Emulator Suite** to run local instances of Firebase products (Firestore and Authentication). This allows you to test application features offline without affecting production or development cloud resources.

1. Follow the official [Firebase Emulator Suite: Connect and Prototype](https://firebase.google.com/docs/emulator-suite/connect_and_prototype?database=Firestore) guide to set up the emulators on your local machine.
2. `.env.example` ships with the emulator environment variables already active, so a fresh `.env.local` routes client and server operations to the emulator by default:

   ```env
   FIRESTORE_EMULATOR_HOST="127.0.0.1:8080"
   FIREBASE_AUTH_EMULATOR_HOST="127.0.0.1:9099"
   ```

   The host and port values match the emulator configurations in `firebase.json`. Comment these out only if you intentionally want the app itself to talk to production Firestore instead of the emulator.

3. For new emulator instances, run `yarn seed` to seed the database with a demo admin user and a demo signup token.
   - Email: <demo@gbstem.org>
   - Password: `penguin`
   - Signup Token: `demo-admin-token`

> [!WARNING]
> By default, the Firestore emulator runs in-memory. This means all seeded data and modifications are lost whenever you restart the emulator. If you want to persist the database state across restarts, start the emulator with the `--import` and `--export-on-exit` flags:
>
> ```bash
> firebase emulators:start --log-verbosity=quiet --import=./emulator-data --export-on-exit
> ```
>
> Otherwise, you must re-run the seed script every time you restart the emulator.

### 3. Run the Development Server

```bash
# install dependencies
yarn install

# run the development server
yarn dev

# start the development server and open in browser
yarn start

# preview the production build locally
yarn preview

# automatically format code
yarn format

# check for type errors
yarn run check

# check for type errors and watch for changes
yarn run check:watch

# check for style and lint issues
yarn lint

# run unit tests
yarn test

# build for production
yarn build
```

Open [http://localhost:5173](http://localhost:5173) with your browser to see the result for `yarn dev` or `yarn start`. You can start editing any page or component, and when running in development mode, your changes will be reflected in the browser automatically.

### Writing unit tests

Unit tests live in `__tests__/` and run with [Vitest](https://vitest.dev/). Its settings are the `test` block at the bottom of `vite.config.js`.

```bash
yarn test                                    # run every unit test once
npx vitest --project unit                    # watch mode: re-runs the affected tests as you save
npx vitest run __tests__/collections.test.ts # just one file
```

The setup favours tests a newcomer can read and trust over raw speed:

- **Nothing is global.** Each file imports what it uses: `import { describe, it, expect, vi } from 'vitest'`.
- **Every test starts with fresh mocks.** Before each test, Vitest clears every mock's recorded calls, resets `vi.fn()`s to the implementation they were created with, and puts back anything replaced with `vi.spyOn`, `vi.stubGlobal` or `vi.stubEnv`. One test's `mockReturnValue` can't leak into the next, and you don't need `vi.clearAllMocks()` in a `beforeEach`. The flip side is that behaviour a mock should always have belongs in `vi.fn(impl)` (e.g. `vi.fn(async () => ({ docs: [] }))`) or in a `beforeEach`, never in a `.mockResolvedValue(...)` at the top of the file, which is wiped before the first test.
- **`vi.mock(...)` runs before your imports**, wherever it is written in the file, so the module under test only ever sees the mock. A variable that a mock factory uses straight away must be created with `vi.hoisted(() => ...)` (see `__tests__/routes.test.ts`).
- **Mocks every test needs** (Firebase, SendGrid, SvelteKit's `$app/*` modules, the env variables) live in `__tests__/setup.ts`. A test file can `vi.mock` the same module again to replace one for that file.
- Vitest throws if code reads an export that a `vi.mock` factory didn't define. The error names the missing export, which you can add to the factory.

## Code Organization: Helpers, Services, and Where New Code Should Go

If you're new to this codebase, one question comes up constantly: **"I need to write some code — where does it go?"** This section answers that.

Historically, a lot of this app's logic lived directly inside `.svelte` files: a component's `<script>` block would fetch data from Firestore, figure out what that data meant (e.g. "is this class full?"), and render it, all tangled together. That's fast to write, but it makes files huge (many were 500–1,000 lines), hard to read, and nearly impossible to unit test — you can't write a quick, automated unit test for logic that's buried inside a Svelte component and calls the live database directly.

To fix this, every new (or newly-touched) piece of logic gets split into one of three places, based on two simple questions: **does it touch the network, and does it write to the database?**

### 1. Pure logic (no network calls) → `src/lib/helpers/*.ts`

A **pure function** only looks at the inputs you give it and returns an output — no database calls, no reading page/global state, no side effects. Give it the same inputs today or a year from now, and it returns the same result. Examples already in this codebase: deciding whether a student's grade qualifies them for a class, calculating an application's interview deadline, or building the JSON payload we send to an email API.

**Why this matters:** pure functions are the cheapest, easiest thing in the entire codebase to unit test — no mocking, no setup, just "call it with some inputs, check what comes back." If you're writing an `if`/`else` chain, a date calculation, a status computation, or anything that transforms data without touching Firestore or an API, it almost certainly belongs in a `.ts` file under `src/lib/helpers/`, with a matching test file in `__tests__/` (see `application.test.ts`, `setInterviewTimesHelpers.test.ts`, etc. for examples of the pattern), not buried in a `.svelte` file's `<script>` block.

### 2. Firestore reads, and requests to write → the Data Access Layer (`src/lib/services/*.ts`)

A **Data Access Layer (DAL)** is just a name for "the one place in the app allowed to talk directly to the database." Instead of every `.svelte` file calling Firestore functions like `getDoc` or `getDocs` directly, or building a `fetch` to one of our API routes inline, those calls live in `src/lib/services/<name>Service.ts` files (`classService.ts`, `applicationService.ts`, `studentService.ts`, `interviewService.ts`, `registrationService.ts`, `tokenService.ts`, `dashboardService.ts`), each exporting an object of `async` functions named for _what_ they do (`enrollStudent`, `fetchDecisionType`) rather than _how_ they do it.

A `.svelte` component then just calls something like:

```ts
await studentService.enrollStudent(classId, registrationId)
```

instead of constructing a raw Firestore call or `fetch('/api/enroll', ...)` inline, mixed in with template markup and UI state. These browser-side services may _read_ Firestore directly, but they never write it: a write is a request to the server, as the next section explains.

Server-side loads (`+page.server.ts`) read with the Admin SDK instead, so their queries go in `src/lib/server/<name>Service.ts` (e.g. `subRequestService.ts`, `applicationService.ts`, `registrationService.ts`, `classService.ts`, `studentService.ts`, `tokenService.ts`, `announcementService.ts`, `instructorFeedbackService.ts`, `studentFeedbackService.ts`). Anything under `#lib/server` can't be imported into client code, which keeps the Admin SDK, and the credentials behind it, out of the browser. Their tests mock `#lib/server/firebase` rather than `firebase/firestore` and live under `__tests__/server/` — a flat `__tests__/<name>Service.test.ts` would collide with the client DAL's test of the same base name (e.g. `applicationService.ts` exists in both `src/lib/services/` and `src/lib/server/`); `subRequestService.test.ts` predates that convention and is the one exception still at the top level.

**Why this matters, especially for a small, rotating volunteer team:**

- **Testability without a real database.** Our unit tests shouldn't need an internet connection or a live Firestore/emulator instance to run — that would make the whole test suite slow, flaky, and dependent on specific data existing. By funneling every Firestore call through a service function, a test can "mock" (fake) the `firebase/firestore` module — see any `__tests__/*Service.test.ts` file — and check that our code calls the database correctly, _including what happens when a write fails_ (permission denied, network error, missing document), all in milliseconds, with nothing real running.
- **One place to fix things.** If we ever rename a Firestore field or restructure a collection, we only need to update the service function(s) that touch it — not hunt through every `.svelte` file that happened to read or write that field.
- **No copy-pasted queries.** Multiple pages often need the same data (e.g. "this student's registration record"). Without a DAL, that Firestore query gets copy-pasted into several components; when a bug is found and fixed in one copy, the others are silently left behind with the old, buggy version. With a DAL, every caller shares the same `registrationService.fetchRegistration(...)` function, so a fix in one place fixes it everywhere.
- **Shorter, more readable components.** A `.svelte` file's `<script>` block should mostly be about _what the page does_ and _how it's laid out_ — not the mechanics of database queries.

### 3. Firestore writes → the server (`src/lib/server/`, reached through a form action or an API route)

**The browser never writes to Firestore.** `firestore.rules` grants a client exactly one write: a person's own `firstName` and `lastName` in `users/{uid}` (see the exception below). Everything else — applications, decisions, registrations, enrollments, classes, interview slots, signup tokens, check-ins — is written by server code with the Admin SDK, after it has checked the caller's role and validated the request. There are two ways in:

- **A form posts to a form action** in the page's `+page.server.ts` (`/applications?/saveApplication`, `/registrations?/saveRegistration`, `/classes?/saveClass`, `/tokens?/createToken`). The action validates with the same Zod schema the form uses.
- **Anything else calls an API route** under `src/routes/api/` through a function in the browser-side service (`studentService.enrollStudent` → `/api/enroll`, `tokenService.deleteTokens` → `/api/tokens`, `studentService.checkInStudent` → `/api/checkIn`).

Either way the write itself lives in `src/lib/server/` (`classEnrollments.ts`, `applicationDecisions.ts`, `interviewSlots.ts`, `checkIns.ts`, or the server `<name>Service.ts`), where a unit test can drive it.

**Why not just let admins write from the browser?** After all, a rule like `allow write: if isAdmin()` does keep everyone else out. The trouble is everything such a rule _can't_ do:

- **A rule checks who is writing, not what.** With write access, a browser can store any shape of document it likes: a string where a number belongs, a field nobody expected, a 1 MB essay. Our Zod schemas only ran in the browser, where a bug, a stale tab running last month's code, or a hand-typed request skips them. On the server, the schema runs every time.
- **A rule can't keep two documents in agreement.** Enrolling a student changes the class's `students` _and_ the registration's `classes`; a decision changes the decision _and_ its application's `meta.decided`. From the browser those were separate writes, and when the second one failed the data was left contradicting itself. On the server they are one transaction.
- **A rule can't stop a stale copy overwriting newer data.** An edit dialog used to write back the whole document as it looked when the dialog opened, silently undoing an enrollment made in the meantime. The server merges only the fields that form owns.
- **Facts should be looked up, not taken on trust.** Who the interviewer is, what time a check-in happened, an applicant's first name in an email, a class's session statuses — the server reads these from the session, its own clock and the stored documents. A request carries ids and the person's actual choices, nothing else.
- **Some permissions are finer than a role.** A reviewer may add and assign only their own interview slots, may edit only their own, and a bulk delete from the availability grid never touches a booked one. That is three lines of TypeScript and awkward or impossible in a rule.
- **Server code is tested by `yarn test`; rules aren't.** Rules need the emulator and a separate suite, and a rule that is too generous fails nothing. The fewer grants there are, the less there is to get wrong — and "no client writes" is a rule a newcomer can't accidentally widen without noticing.

**The one exception** is a person renaming themselves: `userService.updateUserName` writes `users/{uid}` straight from the browser. It stays because there is nothing for a server to add: the rule itself restricts the write to the caller's own document and to the keys `firstName` and `lastName`, the values are free text shown to humans, and nothing anywhere makes a decision based on them. If `users/{uid}` ever gains a field that code acts on, that field must be server-written.

So when a feature needs to save something, add a form action or an API route — never a new `allow write` in `firestore.rules`.

### A rule of thumb when writing new code

Before adding code to a `.svelte` file, ask:

- **Does it read Firestore (`getDoc`, `getDocs`, `getCountFromServer`, a `query(...)`, etc.) or `fetch` one of our API routes?** → It belongs in a `src/lib/services/*.ts` file, with a unit test in `__tests__/` that mocks `firebase/firestore` or `fetch` (copy the top of an existing `*Service.test.ts` file to get the mocking pattern right).
- **Does it write Firestore (`setDoc`, `updateDoc`, `deleteDoc`, `addDoc`)?** → Not from the browser. It belongs in `src/lib/server/`, behind a form action or an API route (see section 3), with a unit test under `__tests__/server/`.
- **Is it a calculation or transformation with no side effects?** → It belongs in a `src/lib/helpers/*.ts` file, with a matching unit test.
- **Is it about what's rendered on screen, or wiring the two above together?** → That's the one thing that _does_ belong in the `.svelte` file itself.

Whenever you add or change a service or helper function, add or update its test in the same commit — a change without a test is much more likely to silently break something down the road once the next volunteer touches that file, since there's no automated check that would catch it.

## Firestore Schema

Most collections are scoped under a semester document: `semesters/{semesterId}/{collectionType}/{docId}` (e.g. `semesters/Spring26/applications/{uid}`). The semester-scoped types are `applications`, `checkIns`, `classFeedback`, `classes`, `decisions`, `instructorFeedback`, `instructorInterviewTimes`, `interviewAvailability`, and `registrations`. (Earlier semesters may also hold `interviewTimeRequests`, which `interviewAvailability` replaced; nothing reads them.)

[`src/lib/data/collections.ts`](src/lib/data/collections.ts) derives every one of these paths from a single `suffix` constant (the current semester ID, e.g. `'Spring26'`) via a `semesterCollectionPath(semesterId, name)` helper. The exported constant names (`applicationsCollection`, `registrationsCollection`, etc.) stay the same regardless, so call sites throughout the app never construct paths manually.

A handful of collections are **not** semester-scoped and live at the top level: `users`, `tokens`, `announcements`, and the current semester's `subRequests`.

`subRequests` is half-way there. A request's id embeds its class id, and class ids repeat every semester (`${uid}-${n}`), so a past semester's request left at the top level blocks this semester's for the same class and session. [`scripts/archive-past-sub-requests.ts`](scripts/archive-past-sub-requests.ts) moves every request from before the current semester to `semesters/{id}/subRequests`, guessing the semester from `dateOfClass` (Jan 1 - Jul 15 Spring, Jul 16 - Dec 31 Fall), so it runs after each rollover (see [Adding a New Semester](#adding-a-new-semester)). The one reader that wants every semester, portal's community-service hours, counts across both with a collection-group query.

> [!NOTE]
> TODO: write the current semester's sub requests under `semesters/{id}/subRequests` too, so the archive step goes away. Every reader and writer of the top-level collection is in portal's `substituteRequests.ts`, `substituteSessions.ts`, `substituteService.ts`, `emailIntents.ts` and `accountService.ts`, plus admin's `subRequestService.ts`; doing it at a rollover, when there are no current requests to move, avoids racing live traffic.

The current semester's key dates (`classesStart`, `registrationsDue`, etc.) aren't in Firestore at all — every read site only ever needs the _current_ semester's dates, never a past one, so they're static data in [`semesterDates.json`](src/lib/data/semesterDates.json), re-exported as `semesterDates` from `collections.ts`. `__tests__/collections.test.ts` validates every field is a well-formed `MM/DD/YY` date whose year matches `currentSemester`. `interviewsStart`/`interviewsEnd` are the interview window: the first and last days (inclusive, in New York time) applicants can book an interview or paint their availability, and the only weeks the availability grids offer, and the last day is the latest an invited applicant is asked to schedule by. Read a date from this file through `#lib/shared/gbstemTime` (`gbstemMidnight`, `parseGbstemDateTime`), never `new Date('09/20/26')`, which lands on midnight in whatever zone the code runs in. The portal and website repos each keep a verbatim copy of this same file (see [Adding a New Semester](#adding-a-new-semester) for the paths and the copy step).

The course catalog works the same way. [`courses.json`](src/lib/data/courses.json) lists every course gbSTEM offers, in both halves of the year — `id` (its page on curriculum.gbstem.org, and a **case-sensitive** URL segment), `track`, `name` (the display string, and the exact value stored on class, registration and application documents), and `semester`. `data/index.ts` slices it to the current half using `currentSemester`, not the wall clock, so the catalog and the collection paths can't disagree. Portal keeps a verbatim copy and builds every curriculum link from it as `/{track}/{id}`; the curriculum repo keeps one too, where `__tests__/courses.test.ts` fails if the catalog and its `tracks.ts` stop agreeing about which courses exist. The website keeps a copy as well, but reads it only from a test: its URLs are editorial, so `__tests__/courses.test.tsx` checks each course against a hand-written map of where the public site advertises it, which is what catches a course that families can register for in the portal but that gbstem.org never mentions.

So two files are copied by hand across repos at a rollover, and both are copied — never retyped, never edited in the destination.

Every semesterized document also carries a `semester` field (e.g. `"Spring26"`), stamped on write via the `withSemester(...)` helper in `collections.ts`. This lets the shared, cross-semester Algolia index for each collection type (one index total, covering every semester) filter results down to a single semester.

Within Firestore, all user identifiers should be `uid`s, not email addresses. Users can change their email address, but their `uid` is a stable identifier. This is also important for security and privacy reasons: it makes it harder for users to impersonate other users, harder to probe our backends to identify our users, and prevents users from being identified by client-side loaded data or re-identified after account deletion (except through secured audit logs). As of August 2026, we're in the process of migrating all our storage to this best practice.

A class's co-instructors follow that rule strictly: they are stored as `otherInstructorUids`, and there is no email equivalent. The `otherInstructorEmails` string this replaced was free text a class owner typed by hand, and `firestore.rules`'s `isInstructorOfClass()` granted write access on it directly — so any address at all could be given control of a class, with no check that the person had ever been interviewed. A uid now only reaches that field through the portal's `/api/lookupCoInstructor`, which resolves an address to a uid only when the account holds the `instructor` role **and** has an `accepted` decision for that semester (gbSTEM leadership's rule: nobody teaches a class they weren't assigned and accepted for). Everything that needs a co-instructor's email address — currently only the reminder emails — resolves it server-side at send time through `src/lib/server/instructorDirectory.ts`, which also drops uids whose account has since been deleted. Existing documents were converted by the class instructor UID backfill migration; the security rule and the data changed in sequence so no co-instructor lost access.

That same script also stamped a class's **primary** `instructorUid`, which was added after `instructorEmail` and so is absent on older documents. Unlike the co-instructor half, this did not change who could reach a class, stamping whoever owned `instructorEmail` and falling back to the uid encoded in the class ID (the portal names classes `${uid}-${n}`, and the rules only allow creating one under your own uid) when that address no longer resolved to an account, restoring access that had already been silently lost.

**No email address is read from Firestore any more**, with one deliberate exception, and none is written except as an audit record. Applications and registrations still store `personal.email` - the applicant's, or for a registration the parent account's, address at the time of submission - but nothing reads it: it records what was submitted, nothing more. The exception is a registration's `personal.secondaryEmail`, a second guardian's address typed on the form. No Auth account backs it, so it can't be looked up and is frozen at submission, but it is the only way to reach that guardian, so it is read. (The account that registers a student is the parent's, though it holds the `student` role.) Everywhere else an address is needed it is resolved from a uid through Auth: `isOwnInterviewSlot`/`isInstructorOfClass()` decide ownership on uids alone, every notification resolves its recipient, and every view resolves the address it shows - server-loaded pages through `resolveAccountEmails`/`resolveRegistrationParentEmails` in their DAL, browser-loaded ones through `/api/resolveEmails` (see [docs/firestore.md](docs/firestore.md#email-addresses-are-resolved-from-uids)). A registration's parent is found from its key, `${parentUid}-${n}` (`registrationParentUid`), and an application's applicant is its id. All previously stored addresses on classes, slots, sub requests and the retired slot requests have been stripped.

[Composite indexes](firestore.indexes.json) and [security rules](firestore.rules) are keyed by **collection ID**, not by full path, so they automatically cover `semesters/{any semesterId}/{type}` — a new semester needs neither of these touched.

### Deploying rules and indexes

Neither file ships with the app: Vercel deploys the code, and the rules and indexes go to the `gbstem-core` Firebase project separately. `.firebaserc` only names the `demo-gbstem` emulator project, so always name production explicitly.

**`firestore.rules` is deployed by hand.** Admin, portal and curriculum share one Firestore database, so production runs a single rules file: this one plus the curriculum repo's `firestore.rules` (its `curriculum` and `curriculum_versions` matches). Publishing this file alone would drop those.

1. Wait until the code that depends on the change is live. A rule tightened before the code that stopped needing it ships breaks production.
2. Copy the `match` blocks from curriculum's `firestore.rules` into this file's `match /databases/{database}/documents` block, in a scratch copy.
3. Paste the result into the Firebase console (**Firestore Database → Rules** for `gbstem-core`) and publish.

**`firestore.indexes.json` is deployed with the Firebase CLI**, from this repo's root after merging:

```bash
firebase login                                              # once per machine
firebase firestore:indexes --project gbstem-core --pretty   # what production has now
firebase firestore:indexes --project gbstem-core --database gbstem-testing --pretty
firebase deploy --config firebase.deploy.json --only firestore:indexes --project gbstem-core
```

The deploy reads [`firebase.deploy.json`](firebase.deploy.json), not `firebase.json`. It sends the same index file to both of the project's databases: `(default)`, which is production, and `gbstem-testing`, which is used now and then for tests against real Cloud Firestore. `firebase.json` stays single-database on purpose. Given a list of databases, the emulator logs a warning, loads no rules at all and allows every read and write, which `yarn test:rules`, Cypress and CI depend on not happening. The deploy file lists no rules, so even `--only firestore` can't publish this file's rules without curriculum's (see above).

Deploy indexes **before** the code that queries them: a query whose index doesn't exist yet fails outright until the index finishes building. If the CLI offers to delete indexes that production has but this file doesn't, decline unless you've confirmed nothing uses them — they may have been created in the console.

Admins can browse a past semester's data via the `?semester=<id>` URL param on the Applications and Registrations pages (see `CollectionFilter.svelte`), validated against [`collectionsList.json`](src/lib/data/collectionsList.json) before being used to build a Firestore path.

### Interview scheduling state

Whether an instructor applicant can be given an interview is worked out from their application's `meta` alone, by `interviewIneligibility` in [`src/lib/helpers/setInterviewTimes.ts`](src/lib/helpers/setInterviewTimes.ts) (portal's `helpers/interviewForm.ts` keeps an identical copy). They need one while `meta.submitted` is true, `meta.interview` is false, and `meta.decisionType` is empty or `interview` (an invitation to interview, not a decision). The same rule picks who interviewers can assign, whose availability the /interviews page lists, and what portal's `/api/interview` and `/api/availability` accept.

- `meta.interview` is true while a slot names the applicant and isn't `missed`, whether that interview is still to come or has been held. Every slot write sets it in the same transaction: assigning or booking sets it, and deleting a booked slot or marking it missed clears it.
- `meta.decisionType` is a copy of the official decision's `type`, written by `/api/decision` with the decision. `meta.decided` only says a decision document exists, which notes or a likely decision alone create.
- A slot marked `missed` keeps its interviewee as the record, with `missedBy` saying whether the interviewer or the applicant missed it. Either way the applicant can be scheduled again.
- A candidate's painted availability is never edited when they are scheduled, unscheduled or decided. Its visibility is computed from the rule above, so it comes back when a booking is cancelled or missed.
- A candidate may cancel or reschedule their own interview on portal until its time comes. Cancelling opens the slot again and clears `meta.interview`; rescheduling releases the old slot and books the new one in one transaction. Either emails the interviewer.

#### The availability grid

Scheduling runs both ways on one week grid, `#lib/shared/AvailabilityGrid.svelte` (byte-identical in portal), with rows one interview long (`INTERVIEW_DURATION_MINUTES`) in the viewer's own time zone. See [INTERVIEW_SCHEDULING_PLAN.md](docs/INTERVIEW_SCHEDULING_PLAN.md) for the reasoning.

- **Interviewers paint, candidates pick.** `/interviews/availability` paints a weekly pattern repeated over chosen weeks, and edits one real week at a time. Painted cells are expanded into instants in the browser (`expandGrid` in `#lib/shared/availabilityGrid`) and saved as ordinary slots through `/api/interviewSlot`'s `createMany`/`deleteMany` actions: nothing stores a pattern. Bulk create reads each slot inside its transaction and skips booked or missed ones, and times overlapping another of the caller's slots; bulk delete removes only the caller's open slots. Portal shows candidates the distinct open times, with no interviewer named, and assigns one interviewer's slot when they book.
- **Candidates paint, interviewers pick.** When no open time works, a candidate paints when they're free; portal's `/api/availability` saves it as one `interviewAvailability/{uid}` document of instants and emails admins once per save. The **Candidate Availability** card on `/interviews` shows each eligible candidate's grid over the viewing interviewer's own slots, and a click assigns their open slot there or creates one already assigned - the same `/api/interviewSlot` write as **Add a Single Timeslot**, open to reviewers since the slot is always the caller's own.
- The grid's weeks come from the server's interview window (`#lib/server/interviewWindow`), which `E2E_INTERVIEWS_END` stretches under the emulator, as it does on portal.

## Roles and Authorization

Almost everything either site will let a person do comes down to one value: their **role** — `admin`, `reviewer`, `instructor` or `student`. Two things are worth knowing before you touch anything that reads it.

**A role lives in the Auth custom claim, and only there.**

The claim is set only by the Admin SDK — portal's `/api/signup` at signup, this repo's `signup` action for a token-issued `admin`/`reviewer`, and [`scripts/set-user-role.ts`](scripts/set-user-role.ts) by hand — and arrives inside the verified ID token, so a browser cannot write one. `firestore.rules` reads it through `hasRRole()`, `hooks.server.ts` reads it off the Auth record on every request, and every `verifyAdmin`/`verifyInstructor` gate reads it from `locals.user`. Pages read that same value as `page.data.user.role`.

It has not always worked that way, and the history is the reason for the rule. `firestore.rules` used to have a second helper, `hasRole()`, that read the role out of `users/{uid}` — and `isInstructor()` used it, while `allow write: if isUser(userId)` let anyone write their own document. Signing up as a parent and then writing `role: 'instructor'` to your own document was enough to read **every student registration for the semester**: dates of birth, races, phone numbers, schools and family income indicators, for children. Portal's `/api/auth` then made it worse by minting a real custom claim from that same document whenever one was missing.

So: **never authorize against a document the subject of the authorization can write.** If a rule needs to know something about a user beyond their role, read the document that actually records it, and check who is allowed to write _that_.

There is no copy in Firestore. `users/{uid}` holds a name and nothing else, and `firestore.rules` lets a client write only `firstName` and `lastName` there. It once carried a `role` "for display", and that copy was only ever a hazard: nothing kept it in step with the claim, and the first production audit found 521 accounts where the two disagreed — instructors whom portal's UI, reading the document, showed instructor pages, while every instructor API route, reading the claim, refused them. Neither site writes it any more, legacy documents have had the field removed, and nothing should ever add it — or any other second copy of a role — back.

**The `instructor` role means "applied to teach", not "teaches".**

It is granted at signup, before any interview — so it says nothing about whether someone was accepted. What says that is `semesters/{id}/decisions/{uid}.type`, which only an admin or reviewer can write. Anything that assumes acceptance must check it on the server, with `isAcceptedInstructor(uid)` in portal's [`instructorDirectory.ts`](https://github.com/gbstem/portal/blob/main/src/lib/server/instructorDirectory.ts), or `canSubstitute(uid)` (accepted **or** substitute) for covering another instructor's session. `firestore.rules` has no acceptance check, because it grants an instructor no writes at all beyond their own name in `users/{uid}`.

**Every instructor write goes through a portal API route.** A rule can check a role and compare a uid, but it can't check acceptance cheaply, tell whether a class or session is really the caller's, or work out derived fields such as a class's session statuses — so each instructor write is a portal API route that checks with the Admin SDK and writes with it:

- `/api/classDetails` saves a class, checking ownership and every added co-instructor
- `/api/classSchedule` reschedules a class's sessions or records one being held, computing `classStatuses`/`feedbackCompleted` itself
- `/api/subRequest` files, edits and cancels a sub request, taking the class's instructors from the class document; a `subRequests` document is otherwise readable only by the people it belongs to — whoever filed it, the class's instructor of record, and its substitute
- `/api/substitute` lists the sessions needing cover and claims one in a transaction
- `/api/interview` lists open interview times, books one in a transaction, and reschedules or cancels the caller's own; otherwise `instructorInterviewTimes` is admin/reviewer-only
- `/api/availability` saves the times a candidate painted as free and notifies admins

When a feature needs an instructor to write something, add a route like these rather than widening a rule.

**Class documents are readable only by admins and reviewers.** A class carries its online meeting link and the registration ids on its roster, and a rule can't hide single fields, so portal reads classes on the server and returns only what the caller may see: `/api/classes` lists every class without rosters, with a meeting link only for a class the caller's own child is enrolled in; `/api/studentClasses` gives a parent one child's classes; `/api/classDetails` gives an instructor their own classes; and `/api/substituteSession` gives a substitute the link for a session they cover. When a portal page needs more of a class, extend one of these routes rather than reopening the rule.

**A role alone never authorizes a write.** A rule like `allow create: if isStudent()` can't tell whether the class or student a document names is the caller's, or keep them from choosing its fields, so no rule grants a whole role a write. `classFeedback` and `instructorFeedback` are admin-read-only, and portal files them through routes that check the caller against the class and fill in the names themselves:

- `/api/instructorFeedback` requires an accepted instructor who owns or co-teaches the class, and marks the session complete in the same transaction (a substitute files through `/api/substituteFeedback` instead)
- `/api/studentFeedback` requires a parent filing for one of their own students who is on the class's roster

### Changing what a role can do

`firestore.rules` is the only thing between a browser and the database, and it is not exercised by `yarn test` — those suites mock Firestore entirely. It has its own suite instead, which loads the real rules into the emulator and evaluates them:

```bash
yarn emulators      # in one terminal
yarn test:rules     # in another
```

Add a case to [`__tests__/rules/firestore.rules.test.ts`](__tests__/rules/firestore.rules.test.ts) for both halves of any rule you change — the access it grants _and_ the access it must still refuse. A rule that is too permissive fails no build and shows no error; the test is the only thing that catches it.

### Changing one account's role

Nothing in either site's UI changes a role after signup. [`scripts/set-user-role.ts`](scripts/set-user-role.ts) does it for one account, from a shell:

```bash
npx tsx scripts/set-user-role.ts --email someone@example.com --role instructor --dry-run
```

It sets the claim and, by default, revokes the account's refresh tokens — a claim only reaches `request.auth.token` when the ID token refreshes, and tokens live an hour, so without the revoke a demotion stays ineffective that long. The cost is that the account is signed out. Granting `admin` or `reviewer` needs `--force`; issue a signup token instead where you can, since tokens are auditable and expire.

### Idle accounts and email verification

Volunteers rotate out and leave accounts behind that can still read applicants' and families' personal information. A weekly Vercel cron ([`vercel.json`](vercel.json) → `/api/cron/resetIdleVerification` → [`idleAccounts.ts`](src/lib/server/idleAccounts.ts)) resets `emailVerified` and revokes refresh tokens for every verified account unused for **180 days** (`admin`, `reviewer`, `instructor`) or **2 years** (`student`, i.e. a parent). "Unused" is the latest of `lastRefreshTime`, `lastSignInTime` and `creationTime`; `lastRefreshTime` matters because the browser keeps people signed in, so the console's "Signed in" column alone would flag someone who uses the site weekly.

A reset account can still sign in and reach `/profile`, but nothing else: `firestore.rules` (`isVerified()`, which `hasRRole()` includes) refuses its reads, and `verifyAuthenticated` and the role checks built on it refuse its API calls and form actions. The person presses **Send verification email** on their profile and opens the link, which restores access. Nothing is emailed by the cron itself.

The cron needs `CRON_SECRET` set in the Vercel project (see `.env.example`) and refuses every request without it. To see who the next run would reset without changing anyone, call it with `?dryRun=1`:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" "https://admin.gbstem.org/api/cron/resetIdleVerification?dryRun=1"
```

Each run resets at most 100 accounts (`MAX_RESETS_PER_RUN`), longest idle first, and reports the rest as `deferred` for later runs: every reset is an Auth account modification, and resetting the whole backlog in one run exhausted the project's Auth modification quota. A backlog therefore clears over a few weekly runs, with a smaller burst of people re-verifying after each. Someone whose mailbox no longer exists can be verified by hand with [`scripts/force-verify-email.ts`](scripts/force-verify-email.ts), once you've confirmed who they are another way.

## API Routes (`+server.ts`)

Everything under `src/routes/api/` is a SvelteKit [server route](https://svelte.dev/docs/kit/routing#server): a `+server.ts` file exporting a `POST` handler (and sometimes `PATCH` or `DELETE`). These run with the **Firebase Admin SDK**, which bypasses `firestore.rules` completely — the rules protect the client SDK, and nothing protects these but the code inside them. Most of them send email, so a mistake here doesn't just read the wrong document, it mails real families and instructors.

Five rules, in the order they apply. `src/routes/api/decision/+server.ts` is a good example of all of them.

**1. Gate, validate, then act.** First line of the handler is a gate from [`src/lib/server/apiHelpers.ts`](src/lib/server/apiHelpers.ts) — `verifyAdmin`, `verifyAdminOrReviewer`, or `verifyAuthenticated` (portal also has `verifyInstructor`); then `schema.parse(await request.json())` with a Zod schema to validate the request body; then the work, wrapped in `try { … } catch (err) { throw handleApiError('/api/yourRoute', err) }`. Choose the **narrowest** gate that works: `verifyAuthenticated` means "anyone who signed up thirty seconds ago", which is rarely who you meant. And parse — never `as SomeRequestBody`, which is a type-level fiction the compiler erases and that checks nothing at runtime.

**2. Never accept someone else's email address from the client.** Take their Auth `uid` instead and resolve the live address on the server with `adminAuth.getUser(uid)` — see [`accountEmail.ts`](src/lib/server/accountEmail.ts) and [`instructorDirectory.ts`](src/lib/server/instructorDirectory.ts) for the pattern. This fixes three separate problems at once: addresses stored in Firestore go stale the moment that person changes their account email, so reminders silently misdeliver; an address in a request body is chosen by whoever sent the request, so anyone could make gbSTEM's server send official-looking mail to any address on the internet; and a `uid` is meaningless to an attacker where an address is not.

**3. On an endpoint any signed-in user can reach, take a document ID, not a `uid`.** A `uid` parameter still lets the caller pick the recipient, and uids aren't secret — every signed-in user can read `classes` documents and the `instructorUid` inside them. If the resolved address then shows up in a `cc:` header or in the email body, the caller has learned that account's real address. Instead, load the document with the Admin SDK, confirm the caller is a party to it, and read the uid off the document:

```ts
const snap = await adminDb.doc(`${classesCollection}/${body.classId}`).get()
if (!snap.exists) throw error(404, 'Class not found.')
const instructorUid = snap.data()!.instructorUid // a fact, not a client's claim
```

Admin-gated routes may keep a `uid` parameter — there, the role gate is the authorization.

**4. The caller's own address comes from the session.** Use `locals.user.email`, which `src/hooks.server.ts` derived from a verified session cookie, and never a `to:` field from the body. A route that mails the caller has no reason to be told where.

**5. Fail closed, and stay quiet.** If nothing resolves, return a 400 — don't fall back to a client-supplied address. Keep addresses out of documents that clients can read broadly (store the uid and resolve at send time). And when a route looks an account up, return the same error whether or not it exists, so it can't be used to test which addresses have gbSTEM accounts — [`portal/api/lookupCoInstructor`](https://github.com/gbstem/portal/blob/main/src/routes/api/lookupCoInstructor/%2Bserver.ts) does this.

> [!NOTE]
> As of August 2026 we're migrating the existing routes to these rules. Several still accept an `email` alongside the `uid` and fall back to it, logging `[legacy-email-fallback]` when they do; those parameters come out once that log reads zero. New routes should be written to the rules above rather than copying the transitional shape.

## Adding a New Semester

Transitioning gbSTEM to a new semester (e.g., from `Spring26` to `Fall26`) is a small, code-only change: no Firestore console work at all, no index creation, and no Algolia or security rules changes, since those are keyed by collection type rather than per-semester (see [Firestore Schema](#firestore-schema) above).

**Four repos are involved**, because this repo holds the single source of truth for two files the others copy: [`semesterDates.json`](src/lib/data/semesterDates.json) (the semester's key dates) and [`courses.json`](src/lib/data/courses.json) (the course catalog). The repos are **admin** (where you edit both), **portal**, **website** (the public marketing site, which reads the dates to decide whether registration and instructor applications are open, and to print them on the home page and FAQ, and keeps the catalog to prove every course it advertises), and **curriculum** (which needs the catalog so its pages and gbSTEM's offerings stay in step). Each destination holds a _verbatim copy_ — same JSON, just a different path — so the sites can never advertise different dates or different courses. Copy, don't retype:

| Repo       | `semesterDates.json`                                         | `courses.json`                             |
| ---------- | ------------------------------------------------------------ | ------------------------------------------ |
| admin      | `src/lib/data/semesterDates.json` (the original — edit here) | `src/lib/data/courses.json` (the original) |
| portal     | `src/lib/data/semesterDates.json`                            | `src/lib/data/courses.json`                |
| website    | `lib/semesterDates.json`                                     | `lib/courses.json`                         |
| curriculum | — (doesn't need it)                                          | `app/data/courses.json`                    |

Each downstream repo checks its own copies, and the website additionally checks that the copies still _match_ this repo: `gbstem/website`'s `.github/workflows/shared-data.yml` checks out this repo and diffs both files, on every PR there and nightly. No unit test can do that — a test run only sees its own checkout — and the nightly run is the point: the failure these files keep having is a rollover that updates admin and forgets a downstream repo, which produces no PR downstream for a PR-triggered check to run on. If you see that job red, the fix is always to re-run the `cp` for the file it names, never to edit either side by hand.

1. In **both the admin and portal repos**, update the `suffix` constant at the top of `src/lib/data/collections.ts` (e.g., `const suffix = 'Fall26'`). The website repo has no `suffix` — it has no Firestore access at all, so it never builds a collection path, and it reads the catalog only from a test rather than slicing it to a half.
2. In the **admin repo**:
   - Add `{ "id": "Fall26", "name": "Fall 2026" }` to the **top** of [`collectionsList.json`](src/lib/data/collectionsList.json), so it's selected by default and appears first in the past-semester dropdown.
   - Review and update the course catalog in [`courses.json`](src/lib/data/courses.json). You only need to touch the entries whose `semester` matches the half you're rolling into — adding a course means adding **both** its fall and spring entries, each with the `id` of its page in the curriculum repo. Then copy the file to the portal, curriculum and website repositories per the table above:

     ```bash
     cp src/lib/data/courses.json ../portal/src/lib/data/courses.json
     cp src/lib/data/courses.json ../curriculum/app/data/courses.json
     cp src/lib/data/courses.json ../website/lib/courses.json
     ```

     A course whose `id` has no page in the curriculum repo will fail that repo's `__tests__/courses.test.ts` rather than silently becoming a dead "Curriculum" button in an instructor's dashboard — so add the page there in the same rollover.

     A new course also fails the website's `__tests__/courses.test.tsx` until the public site advertises it. The website's URLs are editorial rather than derived from an `id` (one page usually covers both halves, math is a page per half, Lego Robotics is the `/robotics` track page itself), so that repo keeps a hand-written `COURSE_PAGES` table mapping each id to the URL that advertises it, and the test holds the table to the catalog in both directions and checks the page exists and is linked from its track page. Adding a course there is three things: a page under `app/<track>/`, a link from that track page's progression, and both ids in `COURSE_PAGES`. Nothing on the website reads the catalog at runtime — it is copied there purely so that test can exist.

   - Update every field in [`semesterDates.json`](src/lib/data/semesterDates.json) to the new semester's actual dates (`MM/DD/YY`, matching the new suffix's year), then copy the updated file to **both** the portal repository's `src/lib/data/` directory **and** the website repository's `lib/` directory, per the table above:

     ```bash
     cp src/lib/data/semesterDates.json ../portal/src/lib/data/semesterDates.json
     cp src/lib/data/semesterDates.json ../website/lib/semesterDates.json
     ```

     Never hand-edit a copy in portal, website or curriculum: the next rollover overwrites it, and a copy that has drifted is exactly the bug these shared files exist to prevent. It has happened — portal's old `springCourses.json` was hand-edited in place and silently became a duplicate of its own fall file, so portal offered no spring courses at all while the seed still wrote spring names.
3. Run `yarn lint && yarn test` in **all four repos** to verify the changes (this will fail loudly for errors like a malformed date, incorrect year in `semesterDates.json`, or a course with no page in the curriculum or website repos — the website's `__tests__/constants.test.ts` re-checks the copied dates the same way this repo's `__tests__/collections.test.ts` does, and curriculum's `__tests__/courses.test.ts` and the website's `__tests__/courses.test.tsx` both re-check the copied catalog, the first for a missing curriculum page and the second for a course the public site doesn't advertise).
4. Create a PR for each repo you changed and merge each to `main` for the Vercel auto-deployment to update the live apps. Merge curriculum's first if you added a course, so the pages exist before portal starts linking to them.
5. Load the deployed public site's [home page](https://www.gbstem.org/) and [FAQ](https://www.gbstem.org/faq) and confirm the registration/application copy, links, and dates match the new semester. If you added or retired a course, open its track page there too and check the progression reads the way you intended — the website's test proves the course is linked from somewhere on that page, not that the prose around it still makes sense. Those sections switch between "open" and "closed" wording purely from the dates in the JSON, so a wrong date there is visible to families and prospective instructors immediately.

6. Once the new `suffix` is deployed, archive the semester that just ended's sub requests — dry run first, and keep both logs:

   ```bash
   npx tsx scripts/archive-past-sub-requests.ts --production --dry-run | tee ../backfill-logs/archive-past-sub-requests-dry.log
   npx tsx scripts/archive-past-sub-requests.ts --production | tee ../backfill-logs/archive-past-sub-requests.log
   ```

That's it — the new semester's subcollections (`semesters/Fall26/applications`, etc.) spring into existence automatically on first write.

## Updating Dependencies

It is important to periodically update the project's dependencies to address security vulnerabilities, receive bug fixes, improve performance, and keep up with the latest features. Since this project is maintained by a rotating group of students, regular updates prevent the codebase from falling behind or becoming incompatible with modern deployment platforms.

While GitHub Dependabot handles minor and patch dependency updates automatically, we still need to manually run `ncu` to catch major updates that Dependabot misses. Check `npx depcheck` occasionally to catch any missing dependencies. While doing this, also check for the latest yarn berry v4 package manager release and update `packageManager` at the bottom of `package.json` to use that instead.

For those manual updates, we use the [npm-check-updates (ncu)](https://github.com/raineorshine/npm-check-updates) tool to check for and apply updates. Refer to the [installation instructions](https://github.com/raineorshine/npm-check-updates#installation) to install it.

Once `ncu` is installed, follow this sequence of commands to update dependencies:

> [!IMPORTANT]
> **Use the `zod4` adapter** from `sveltekit-superforms/adapters`, never `zod`/`zodClient`: those are Superforms' Zod 3 adapters, and our schemas are Zod 4.
>
> **Pin TypeScript to version 6 (`^6.x.x`), `@types/node` to version 26 (`^26.x.x`) due to us configuring Vercel to use Node.js 26.x, and firebase/firebase-admin to their current versions**.
>
> When executing `ncu -u`, ensure the avoided major upgrades aren't applied.

```bash
# Update pinned dependencies to their latest minor/patch versions
ncu -t minor -u firebase firebase-admin typescript "@types/node"

# Update all other dependencies in package.json to the latest versions
ncu --peer --reject firebase,firebase-admin,typescript,"@types/node" -u

# Install the updated packages and update yarn.lock
yarn install

# Run unit tests to verify no breaking changes were introduced
yarn test

# Run type checks
yarn run check

# Run lint checks to ensure code style consistency
yarn lint

# Go to http://localhost:5173 and do manual visual checks and tests

# Build the project for production to verify compatibility and compile-time checks
yarn build
```

After verifying that the tests, linting, and build pass successfully, commit and submit both `package.json` and `yarn.lock` to the repository.

## Directory and File Index

Below is an alphabetical list of the top-level directories and significant configuration files to help you navigate the codebase:

### Directories

- **`.github/`**: Contains GitHub configuration for GitHub, including our Dependabot configuration for automating minor and patch package updates, and our Continuous Integration (CI) test workflows.
- **`.husky/`**: Configuration for Husky, managing Git hooks like pre-commit formatting and linting.
- **`.svelte-kit/`**: Automatically generated directory containing SvelteKit configuration, generated routes, and typings.
- **`.vscode/`**: Contains Visual Studio Code workspace configuration settings, recommended extensions, and tasks.
- **`__tests__/`**: Contains all of our Vitest unit tests, plus `setup.ts`, which runs before each test file and holds the mocks every test needs (such as utility tests and form validation schema scenario tests). The one exception is **`__tests__/rules/`**, which evaluates `firestore.rules` against a running Firestore emulator rather than mocking it — run those with `yarn test:rules`, not `yarn test`. See [Roles and Authorization](#roles-and-authorization).
- **`cypress/`**: Contains the Cypress e2e test suite, test configurations, fixtures, and page object/support configurations.
- **`docs/`**: Contains design and implementation documentation for current and proposed features.
- **`node_modules/`**: Automatically generated directory containing the project's dependencies.
- **`scripts/`**: Contains development and setup script utilities: the database seeding script (`seed.ts`) and email build tools.
- **`src/`**: The core SvelteKit application source code.
- **`src/lib/`**: Reusable libraries, utility modules, and components:
  - **`src/lib/client/`**: Client-side specific integrations, such as clients for Firestore.
  - **`src/lib/components/`**: Reusable Svelte UI components (e.g. tables, buttons, and form components like `FormInput.svelte`).
    - **`src/lib/components/forms/`**: Sub-components containing form structures and validation logic (`schemas.ts`).
  - **`src/lib/data/`**: Centralized static data constants, models, mock data, and TS types.
  - **`src/lib/emails/`**: Transactional email templates, HTML layouts, renderer utilities, and golden snapshot tests.
  - **`src/lib/helpers/`**: Pure, side-effect-free TypeScript functions (calculations, data transformations, payload builders) extracted out of `.svelte` files so they're easy to unit test — see [Code Organization](#code-organization-helpers-services-and-where-new-code-should-go) above.
  - **`src/lib/server/`**: Server-side specific integrations, such as initializing Firebase Admin.
  - **`src/lib/services/`**: The Data Access Layer — every Firestore read/write goes through a function here instead of being called directly from a `.svelte` file — see [Code Organization](#code-organization-helpers-services-and-where-new-code-should-go) above.
- **`src/routes/`**: Handles application URL routing based on the filesystem. Subdirectories (like `applications/`, `registrations/`, `user/`) represent URL paths.
- **`static/`**: Static assets such as images and icons that can be accessed publicly by the browser.

### Files

- **`.env.example`**: Template file defining required local environment variables.
- **`.firebaserc`**: Firebase project configuration mapping aliases to Firebase project IDs.
- **`.gitignore`**: Specifies which files and directories Git should ignore (like `node_modules/` and `.svelte-kit/`).
- **`.prettierignore`**: Specifies which files and directories Prettier should ignore when formatting.
- **`.yarnrc.yml`**: Configuration file for Yarn Berry (v4 package manager), defining package management settings.
- **`AGENTS.md`**: Custom rules and guidelines for AI coding agents interacting with the repository.
- **`CLAUDE.md`**: The conventions every AI coding session needs, linking to topic guides in `docs/` for the details.
- **`cypress.config.ts`**: The configuration file for the Cypress e2e testing interface and environmental triggers.
- **`eslint.config.js`**: ESLint configuration mapping coding rules and checks (replacing the legacy `.eslintrc.cjs`).
- **`firebase.json`**: Defines local configurations for Firebase emulator environments and project builds.
- **`firebase.deploy.json`**: Deploy-only config that sends `firestore.indexes.json` to both of `gbstem-core`'s databases, `(default)` and `gbstem-testing`. Kept apart from `firebase.json` because the emulator ignores rules when given more than one database.
- **`firestore.indexes.json`**: Declarative composite index definitions for Cloud Firestore, deployed to both databases via `firebase deploy --config firebase.deploy.json --only firestore:indexes` (see [Deploying rules and indexes](#deploying-rules-and-indexes)). Indexes are keyed by collection ID, so they cover every semester's subcollections automatically.
- **`firestore.rules`**: Firebase security rules defining read/write permissions for the Cloud Firestore database. This is applied by the Firebase emulators for local testing, but needs to be manually pushed to production because it has to be merged with the `curriculum` repo version of this file in production (simple copy-and-paste). Covered by `yarn test:rules` — see [Roles and Authorization](#roles-and-authorization) before changing anything in it.
- **`LICENSE.md`**: License terms under which this project's code is distributed.
- **`package.json`**: Defines the project's details, scripts, and dependencies (the npm packages we rely on).
- **`postcss.config.js`**: Configuration for PostCSS, typically used for transforming CSS with plugins.
- **`prettier.config.js`**: Configuration rules for Prettier, ensuring consistent code formatting across the project.
- **`README.md`**: You are reading this file! It contains the project's onboarding documentation.
- **`TEST_PLAN.md`**: A comprehensive test plan outlining testing strategies, test scenarios, coverage, and instructions for running the Cypress tests.
- **`tsconfig.json`**: Configuration settings for the TypeScript compiler.
- **`vite.config.js`**: Vite configuration file for compiling, bundling, and configuring build plugins, including SvelteKit's own configuration (adapter, compiler options) passed to the `sveltekit()` plugin. Its `test` block configures Vitest: a `unit` project (`yarn test`) and a `rules` project (`yarn test:rules`, which needs the Firestore emulator).
- **`yarn.lock`**: An automatically generated file that locks down the exact versions of dependencies used, ensuring that all developers have identical, reproducible environments.
