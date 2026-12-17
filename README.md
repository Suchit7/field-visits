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

## One thing I'd change

## How I used Codex

## Screen recording
