# Field Visits

Log shop visits with an outcome, a note and an optional photo. On mobile, SQLite stores visits and sync status. Photos are copied into the app’s documents directory.

## Run

Use the Node version in `.nvmrc`.

```sh
nvm use
npm install
npm start
```

Scan the QR code with Expo Go (SDK 58) or press `a` to open the app in an Android emulator.

## How sync works

- The app saves each visit to SQLite as `Pending` before trying to send it.
- A visit becomes `Syncing` during delivery, then `Synced` on success or `Failed` until the next retry.
- One worker sends visits one at a time, oldest first. Each attempt times out after 8 seconds.
- Sync runs after a save, at startup, every 30 seconds while active, and when the app returns to the foreground.
- It also runs when the network returns or you tap **Sync now**. **Retry now** targets one visit.
- Each retry reuses the visit’s UUID. The fake server remembers accepted IDs for the session and acknowledges repeats without creating duplicates.

## Test

```sh
npm test
```

The tests use Node’s SQLite implementation and mock network events, time, randomness and native dependencies. They run without React, a device or a network connection.

## Try offline sync

Turn on **Simulate offline** and save a visit. It should show **Saved · waiting to sync**. Turn the switch off to retry. **Sync now** includes visits from earlier days.

The in-memory fake server delays each request by 300–1500 ms and randomly rejects about one in five new submissions. No visit data is uploaded. Accepted IDs reset when the app restarts, while the device keeps each saved visit and its sync status.

## What I'd do next

- **Real backend with an idempotency key.** Send each visit to a real API with its UUID in an `Idempotency-Key` header, so the server ignores repeats even after a restart. The fake server only remembers IDs until the app closes.
- **Back off between retries.** Replace the fixed 30-second retry with growing delays (2s, 4s, 8s… up to a few minutes) plus a little randomness, so many phones coming back online don't all hit the server at once.
- **Sync in the background.** Use Expo's background task support so waiting visits sync even when the agent never reopens the app.
- **Upload photos and tell temporary errors from permanent ones.** Compress each photo and upload it separately after the visit syncs. Add a `Rejected` status for errors that retrying won't fix (for example, the server refuses bad data), so those stop retrying and the agent can see them.

## One thing I'd change
`visits.ts` does three jobs: it holds the list the screens show, saves new visits, and runs the sync queue. I'd split the sync queue into its own file, so it can be read and tested on its own and the saving code stays simple.


## How I used Codex
Codex first used JSON files and you moved it to SQLite. It wrote a migration you didn't need, and you removed it. The first sync sent nothing, and you replaced it with a fake server. The photo was required, and you made it optional. Then say how you checked the work: tests, breaking the duplicate check on purpose, and the airplane-mode check on a device.
