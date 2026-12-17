# Field Visits

Log shop visits with an outcome, a note and an optional photo. On mobile, SQLite stores visits and sync status. Photos are copied into the app’s documents directory.

## Run locally

Use the Node version in `.nvmrc`.

```sh
nvm use
npm install
npm start
```

Open the QR code in a compatible Expo Go build.

## Test

```sh
npm test
```

The tests use Node’s SQLite implementation and mock network events, time, randomness and native dependencies. They run without React, a device or a network connection.

## Try offline sync

Turn on **Simulate offline** and save a visit. It should show **Saved · waiting to sync**. Turn the switch off to retry. **Sync now** retries all waiting visits, including earlier days. **Retry now** targets one visit.

The in-memory fake server accepts each ID once per app session. It delays each request by 300–1500 ms and randomly rejects about one in five new submissions. No visit data is uploaded. Accepted IDs reset when the app restarts, while the device keeps each saved visit and its sync status.
