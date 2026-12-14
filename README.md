# Mini Help Desk: Take-Home Task

Read [TASK.md](TASK.md) for the full brief. Replace this file with your own README as described there.

## Starter

- `server/`: Express API in TypeScript, with a SQLite connection in `src/db.ts` and one example test.
- `client/`: React app built with Vite. Requests to `/api` are proxied to the server.

Nothing from the brief is implemented yet. The only endpoint is `GET /api/health`.

## Run it

Requires Node.js 22 or newer.

```bash
npm install
```

```bash
npm run dev
```

The app opens at http://localhost:5173 and the API runs at http://localhost:3001.

```bash
npm test
```
