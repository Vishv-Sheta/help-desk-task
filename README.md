# Mini Help Desk

A simple full-stack ticket management application built as part of the Junior Full-Stack Developer take-home assignment.

The application allows a support team to create and manage customer support tickets, track their status, filter and search tickets, and add comments.

## Features

- **Create tickets** with a title, description, requester email, and priority.
- **View tickets** in a list, ordered by newest first.
- **Filter tickets** by status and search by title.
- **View ticket details**, including requester information, priority, status, and comments.
- **Update ticket status** using the permitted transitions:
  - `open` → `in_progress`
  - `in_progress` → `resolved`
  - `resolved` → `open`
- **Add comments** to tickets, displayed in chronological order.
- **Input validation** on the server with clear error responses.
- **Loading, empty, and error states** in the frontend.

## Tech Stack

| Area | Technology |
|---|---|
| Frontend | React, JavaScript, CSS |
| Build tool | Vite |
| Backend | Node.js, Express.js, JavaScript |
| Database | SQLite |
| Database library | better-sqlite3 |
| Automated testing | Vitest, Supertest |
| Development | npm workspaces, concurrently |

**Note:** The original task suggested TypeScript for the backend. JavaScript was used instead with the approval.

## Project Structure

```text
help-desk-task/
├── client/
│   ├── index.html
│   ├── package.json
│   └── src/
│       ├── components/
│       │   ├── Modal.jsx
│       │   └── TicketDetails.jsx
│       ├── api.js
│       ├── App.css
│       ├── App.jsx
│       └── main.jsx
├── server/
│   ├── package.json
│   ├── src/
│   │   ├── app.js
│   │   ├── app.test.js
│   │   ├── db.js
│   │   └── index.js
│   └── data/
├── package.json
├── package-lock.json
├── README.md
└── TASK.md
```

## Getting Started

### Prerequisites

- Node.js 22 or newer
- npm

### Installation

Clone the repository and navigate to the project directory:

```bash
git clone <repository-url>
cd help-desk-task
```

Install dependencies from the project root:

```bash
npm install
```

### Run the application

Start both the backend and frontend development servers:

```bash
npm run dev
```

The application is available at:

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3001`

The backend also provides a health-check endpoint at `/api/health`.

### Run automated tests

Run the backend API tests:

```bash
npm test
```

The tests use an in-memory SQLite database, so they do not modify the application's main database.

## Database Design

SQLite is used for persistent storage. The application uses `better-sqlite3` to interact with the database through SQL queries.

Two tables are used:

### Tickets

Stores the main ticket information.

| Column | Description |
|---|---|
| id | Unique ticket ID |
| title | Ticket title (3–100 characters) |
| description | Ticket description |
| requester_email | Email address of the requester |
| priority | low, medium, or high |
| status | open, in_progress, or resolved |
| created_at | Ticket creation timestamp |

### Comments

Stores comments associated with tickets.

| Column | Description |
|---|---|
| id | Unique comment ID |
| ticket_id | Reference to the associated ticket |
| content | Comment text |
| created_at | Comment creation timestamp |

A foreign key relationship connects comments to tickets. Deleting a ticket also deletes its associated comments.

The database schema is created automatically when the backend starts.

## Implementation Decisions

### Database

SQLite was selected because the assignment requires a lightweight database with persistent storage. `better-sqlite3` provides a straightforward way to execute SQL queries without introducing an additional ORM dependency.

Direct SQL queries were used to keep database operations explicit and easy to understand for this application's scope.

### Backend Structure

- `app.js`: Express application, API routes, request validation, status transition rules, and error handling.
- `db.js`: Database connection, table creation, and indexes.
- `index.js`: Starts the backend server.
- `app.test.js`: Automated API tests.

### Frontend Structure

- `App.jsx`: Main application state and ticket-list operations.
- `api.js`: Centralised API requests and response handling.
- `components/Modal.jsx`: Reusable modal component.
- `components/TicketDetails.jsx`: Ticket details, status updates, and comments.

The frontend uses a small debounce delay for title search to avoid sending an API request on every keystroke.

### Libraries

- **Express:** Used to build the REST API.
- **better-sqlite3:** Used for SQLite database operations.
- **Vitest:** Used as the automated test runner.
- **Supertest:** Used to test API endpoints without manually starting the server.
- **concurrently:** Used to run the frontend and backend development servers together.

## Testing

Five automated API tests have been implemented using Vitest and Supertest.

They cover:

1. Creating a ticket with valid data.
2. Rejecting invalid ticket input.
3. Allowing valid status transitions and rejecting invalid transitions.
4. Adding comments and retrieving them in chronological order.
5. Filtering tickets by title and status.

The tests use an in-memory SQLite database to keep test data isolated from the application's regular database.

Run the tests using:

```bash
npm test
```

## Limitations and Possible Improvements

With additional development time, I would consider:

- Adding more automated tests for missing tickets, malformed requests, and other error scenarios.
- Introducing an ORM such as Prisma to explore model-based database access and migrations.
- Improving automated frontend testing.
- Adding pagination for larger ticket lists.
- Adding ticket editing and deletion.
- Improving accessibility and adding more detailed UI feedback.
- Setting up a GitHub Actions workflow to run automated tests on pushes and pull requests.

## Time Spent

Approximately 14 hours.

<!-- # Mini Help Desk: Take-Home Task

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
``` -->