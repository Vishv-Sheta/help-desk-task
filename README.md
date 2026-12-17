# Mini Help Desk

A full-stack ticket management application that allows customers and support staff to view tickets, add comments, and manage ticket status through role-specific views.

## Features

- **Create tickets** with a title, description, requester email, and priority.
- **View tickets** in a list, ordered by newest first.
- **Search tickets** by title.
- **Filter tickets** by status.
- **View ticket details**, including requester information, priority, status, and comments.
- **Role-specific views** using a shared frontend:
  - Staff can view tickets, add comments, and update ticket status.
  - Customers can view tickets and add comments but cannot update status.
- **Update ticket status** using the permitted transitions:
  - `open` → `in_progress`
  - `in_progress` → `resolved`
  - `resolved` → `open`
- **Tag comments by role**:
  - Comments added through staff endpoints are tagged `support_staff`.
  - Comments added through customer endpoints are tagged `customer`.
- **Display comments newest first.**
- **Server-side input validation** with appropriate error responses.
- **Loading, empty, and error states** in the frontend.
- **Responsive interface** with reusable components and modals.

## Tech Stack

| Area | Technology |
|---|---|
| Frontend | React 19, TypeScript, CSS |
| Build tool | Vite |
| Backend | Node.js, Express 5, TypeScript |
| Database | SQLite |
| ORM | Prisma |
| SQLite adapter | `@prisma/adapter-better-sqlite3` |
| SQLite driver | `better-sqlite3` |
| Automated testing | Vitest, Supertest |
| Development | npm workspaces, concurrently |

## Project Structure

```text
help-desk-task/
├── client/
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── components/
│       │   ├── Modal.tsx
│       │   └── TicketDetails.tsx
│       ├── App.tsx
│       ├── App.css
│       ├── api.ts
│       ├── main.tsx
│       ├── types.ts
│       └── vite-env.d.ts
├── server/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── config/
│   │   │   └── prisma.ts
│   │   ├── dbQuery/
│   │   │   ├── commentdb.ts
│   │   │   └── ticketdb.ts
│   │   ├── app.ts
│   │   ├── app.test.ts
│   │   └── index.ts
│   ├── data/
│   ├── prisma7.config.ts
│   ├── vitest.config.ts
│   ├── tsconfig.json
│   └── package.json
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

Run the setup command from the project root:

```bash
npm run setup
```

This single command:

1. Installs dependencies for the root project and both workspaces.
2. Creates the server data directory if it does not exist.
3. Creates `server/.env` with the default SQLite database connection if it is missing.
4. Generates the Prisma Client.
5. Applies the existing Prisma migrations to initialise the database.

The default database connection is:

```env
DATABASE_URL="file:./data/app.sqlite"
```

The database is stored at `server/data/app.sqlite`.

The Prisma schema and migration files are already included in the repository. There is no need to run `prisma init` or manually create the database.

### Run the application

Start both the backend and frontend development servers from project root:

```bash
npm run dev
```

The application is available at:

| Service | URL |
|---|---|
| Root / Entry Page | http://localhost:5173 |
| Staff View | http://localhost:5173/staff |
| Customer View | http://localhost:5173/customer |
| Backend API | http://localhost:3001 |
| Health Check | http://localhost:3001/api/health |

The root page provides navigation to the staff and customer views.

### Run Automated Tests

Run the backend API tests:

```bash
npm test
```

The tests use an isolated SQLite database and do not modify the application's main database.

### Type Checking

Check TypeScript errors in both workspaces:

```bash
npm run typecheck
```

### Build

Build the frontend and backend:

```bash
npm run build
```

## API Endpoints

### Shared Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Check API health |
| GET | `/api/tickets` | Retrieve tickets with optional filters |
| GET | `/api/tickets/:id` | Retrieve ticket details and comments |
| POST | `/api/tickets` | Create a ticket |

The ticket list endpoint supports:

- `search`: Search tickets by title.
- `status`: Filter by ticket status.

Example:

```text
GET /api/tickets?search=login&status=open
```

### Staff Endpoints

| Method | Endpoint | Description |
|---|---|---|
| PATCH | `/api/staff/tickets/:id/status` | Update ticket status |
| POST | `/api/staff/tickets/:id/comments` | Add a staff comment |

### Customer Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/customer/tickets/:id/comments` | Add a customer comment |

The staff and customer detail endpoints return the same ticket information. Their corresponding frontend views differ only in the available status-update functionality.

### Comment Tagging

The backend determines the commenter tag based on the endpoint used to create the comment.

| Endpoint | Stored commenter |
|---|---|
| Staff comment endpoint | `support_staff` |
| Customer comment endpoint | `customer` |

The commenter value is assigned by the backend rather than accepted from the request body.

**Note:** The role-specific routes and views implement basic role-based behaviour, not authentication or authorization tied to verified user identities. The staff endpoints are not protected against direct access by unauthenticated users.


## Database Design

SQLite is used for persistent data storage, with Prisma 7 handling database operations through `@prisma/adapter-better-sqlite3`.

The database contains two models.

### Tickets

Stores the main ticket information.

| Field | Description |
|---|---|
| `id` | Unique ticket ID |
| `title` | Ticket title (3–100 characters) |
| `description` | Ticket description |
| `requester_email` | Requester's email address |
| `priority` | `low`, `medium`, or `high` |
| `status` | `open`, `in_progress`, or `resolved` |
| `created_at` | Ticket creation timestamp |

### Comments

Stores comments associated with tickets.

| Field | Description |
|---|---|
| `id` | Unique comment ID |
| `ticket_id` | Reference to the associated ticket |
| `content` | Comment text |
| `commenter` | `customer` or `support_staff` |
| `created_at` | Comment creation timestamp |

A foreign key relationship connects comments to tickets. Deleting a ticket also deletes its associated comments.

Indexes are defined for ticket status, ticket creation time, and comment lookup by ticket and creation time.

The database schema is maintained in the Prisma schema and migration files.

## Implementation Decisions

### Database and ORM

SQLite was selected because of its lightweight setup and persistant storage.

Prisma 7 was introduced to provide model-based database access, generated TypeScript types, and migration management.

The project uses:

- `prisma` for schema management and migration commands.
- `@prisma/client` for database queries.
- `@prisma/adapter-better-sqlite3` to connect Prisma to SQLite.
- `better-sqlite3` as the underlying SQLite driver.

Database operations are organised into separate query modules for tickets and comments.

### Backend Structure

- `app.ts`: Express application, API routes, request validation, status transition rules, and error handling.
- `config/prisma.ts`: Prisma Client and SQLite adapter configuration.
- `dbQuery/ticketdb.ts`: Ticket database operations.
- `dbQuery/commentdb.ts`: Comment database operations.
- `index.ts`: Starts the backend server and handles graceful shutdown.
- `app.test.ts`: Automated API tests.

### Frontend Structure

- `App.tsx`: Main application state, ticket list, search, filters, and role-based rendering.
- `api.ts`: Centralised API requests and response formatting.
- `types.ts`: Shared TypeScript types and interfaces.
- `main.tsx`: Application entry point and role selection based on the URL.
- `components/Modal.tsx`: Reusable modal component.
- `components/TicketDetails.tsx`: Shared ticket details, comments, and staff-only status updates.
- `App.css`: Application styling.

The frontend uses a debounce delay for title search to avoid sending an API request on every keystroke.

### Role-Based Views

The application uses one shared frontend rather than maintaining separate customer and staff implementations.

The current URL determines the role passed to the application:

- `/staff` → `support_staff`
- `/customer` → `customer`
- `/` → `root`

The root page acts as an entry point and provides navigation to the two views.

## Testing and Type Checking

The backend API tests use Vitest and Supertest.

The tests cover ticket creation, input validation, status transitions, comment operations, and ticket filtering, along with role-specific endpoint behaviour.

The test database is isolated from the application's regular database so test operations do not modify persistent application data.

Run the automated tests from the project root:

```bash
npm test
```

Run TypeScript type checking for both workspaces from root:

```bash
npm run typecheck
```

Build the frontend and backend:

```bash
npm run build
```

## Limitations and Possible Improvements

With additional development time, I would consider:

- Implement proper authentication and authorization for staff and customers.
- Adding pagination for larger ticket lists.
- Adding ticket editing and deletion.
- Improving accessibility and adding more detailed UI feedback.
- Setting up a GitHub Actions workflow to run automated tests on pushes and pull requests.