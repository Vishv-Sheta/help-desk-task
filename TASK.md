# Take-Home Task: Mini Help Desk

**Role:** Junior Full-Stack Developer (JavaScript/TypeScript)
**Expected effort:** 3–4 hours
**Deadline:** 5 days from the day you receive this

Please don't spend much more than 4 hours. We would rather see a small thing done well than a large thing half finished. If you run out of time, stop and tell us in the README what you would do next.

## What to build

A small web app where a support team can track customer tickets.

### Required features

1. **Create a ticket** with:
   - title (required, 3–100 characters)
   - description (required)
   - requester email (required, must be a valid email)
   - priority: `low`, `medium` or `high`
2. **List tickets**, newest first, showing title, priority, status and created date.
3. **Filter the list** by status, and **search** by title.
4. **View one ticket** on its own page or panel, with all its details.
5. **Change a ticket's status.** Only these moves are allowed:
   - `open` → `in_progress`
   - `in_progress` → `resolved`
   - `resolved` → `open` (reopen)

   The server must reject any other move, even if the UI never offers it.
6. **Add comments** to a ticket and show them in order, oldest first.

No login or user accounts are needed.

### Technical requirements

This repository is a working starter: an Express API in `server/`, a React app in `client/`, and a SQLite database. See `README.md` for how to run it. Build on it; do not swap the stack.

- **Backend:** A REST API in the Express server, written in TypeScript.
- **Frontend:** React, in the Vite app provided.
- **Database:** SQLite, so data survives a server restart. You design the tables. You may use the `better-sqlite3` connection provided or add an ORM or query builder.
- **Libraries:** Add any you find useful (validation, routing, styling, data fetching) and say why in your README.
- **Validation:** Validate input on the server and return clear error messages with sensible HTTP status codes. Show those errors to the user in the UI.
- **UI states:** Handle loading, empty and error states. It does not need to be pretty, but it must be usable on a laptop and on a phone-width screen.
- **Tests:** At least 3 automated tests of your own (the example test in the starter does not count). One of them must cover the status rules in feature 5.
- **Setup:** `npm install`, `npm run dev` and `npm test` must keep working from a fresh clone.

### Optional extras

Only attempt these if the required features are finished. Pick at most one or two.

- Pagination on the ticket list
- Sort by priority
- Seed script with sample data
- Docker Compose setup
- Deployed live demo

## What to submit

Do not fork this repository and do not make your work public.

1. Click **Use this template** → **Create a new repository** and make it **private**.
2. Do your work there, with a commit history that shows how you worked (not one giant commit).
3. Replace `README.md` with your own (see below).
4. Invite us as a collaborator on your repository and email us the link.

Your repository should contain the source code and a `README.md` that covers:
- how to install, run and test the app, if anything changed from the starter
- the choices you made and why (database tables, code structure, libraries you added)
- what is missing or what you would improve with more time
- roughly how long you spent

## Rules

- You may use any libraries, documentation and AI tools you like. You must understand everything you submit: we will ask you to walk through your code and make a small change live in a 30-minute follow-up call.
- Don't copy an existing project.
- If something in this brief is unclear, either ask us or make a reasonable assumption and write it down in the README. Both are fine.

## How we will review it

In rough order of importance:

1. Does it work, and do the required features behave as described?
2. Is the code easy to read and sensibly organised?
3. Is input validated and are errors handled properly?
4. Are the tests meaningful?
5. Is the README clear, and are the setup steps correct?
6. Is the Git history tidy?

Good luck, and thank you for your time.
