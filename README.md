# Mini Help Desk

A full-stack ticket management application built with React, Express, TypeScript and Prisma. It provides authenticated customer and administrator experiences for managing support tickets, tracking ticket status and communicating through comments.

## Features

### Authentication and User Management

- Customer registration with name, email and password.
- Secure password hashing using bcrypt.
- Login and logout functionality.
- Persistent authentication using HTTP-only cookies and JWT.
- Session restoration when the application is refreshed.
- Protected frontend routes based on authentication and user role.
- Public registration always creates customer accounts.
- Initial administrator account created during project setup.

### Customer Module

- Create support tickets with a title, description and priority.
- View only tickets belonging to the authenticated customer.
- Search tickets by title.
- Filter tickets by status and priority.
- Sort tickets by priority (high to low or low to high).
- View ticket details and comments.
- Add comments to their own tickets.
- Requester information is obtained from the authenticated user's account.
- Pagination for ticket lists.

### Admin Module

- View registered customers.
- Search customers by name or email.
- View ticket counts for registered customers.
- Select a customer and view their tickets.
- Search tickets by title and description.
- Filter tickets by status and priority.
- Sort tickets by priority (high to low or low to high).
- Create tickets on behalf of a selected customer.
- View individual ticket details and comments.
- View requester name and email through the related user record.
- Add support staff comments.
- Update ticket status using permitted transitions.
- Pagination for customer and ticket lists.

### Ticket Management

Permitted status transitions:

- `open` → `in_progress`
- `in_progress` → `resolved`
- `resolved` → `open`

Ticket priorities:

- `low`
- `medium`
- `high`

Comments are tagged according to the authenticated user's role:

- Customer comments: `customer`
- Administrator comments: `support_staff`

Additional functionality includes server-side validation, error handling, loading states, empty states and reusable frontend components.

## Tech Stack

| Area | Technology |
|---|---|
| Frontend | React 19, TypeScript, CSS |
| Routing | React Router |
| Build tool | Vite |
| Backend | Node.js, Express 5, TypeScript |
| Database | SQLite |
| ORM | Prisma 7 |
| SQLite adapter | `@prisma/adapter-better-sqlite3` |
| SQLite driver | `better-sqlite3` |
| Authentication | JWT, HTTP-only cookies |
| Password hashing | bcryptjs |
| Automated testing | Vitest, Supertest |
| Development | npm workspaces, concurrently |

## Project Structure

```text
help-desk-task/
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   ├── List.tsx
│   │   │   ├── Modal.tsx
│   │   │   ├── ProtectedRoute.tsx
│   │   │   └── TicketDetails.tsx
│   │   ├── context/
│   │   │   └── AuthContext.tsx
│   │   ├── pages/
│   │   │   ├── LoginPage.tsx
│   │   │   ├── RegisterPage.tsx
│   │   │   ├── CustomerPage.tsx
│   │   │   └── AdminPage.tsx
│   │   ├── App.tsx
│   │   ├── App.css
│   │   ├── api.ts
│   │   ├── main.tsx
│   │   ├── types.ts
│   │   └── vite-env.d.ts
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── server/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── config/
│   │   │   └── prisma.ts
│   │   ├── dbQuery/
│   │   │   ├── ticketdb.ts
│   │   │   ├── userdb.ts
│   │   │   └── commentdb.ts
│   │   ├── middleware/
│   │   │   └── auth.ts
│   │   ├── routes/
│   │   │   ├── auth.ts
│   │   │   ├── customer.ts
│   │   │   └── admin.ts
│   │   ├── scripts/
│   │   │   └── createAdmin.ts
│   │   ├── app.ts
│   │   ├── app.test.ts
│   │   ├── index.ts
│   │   └── types.ts
│   ├── data/
│   ├── prisma7.config.ts
│   ├── vitest.config.ts
│   ├── package.json
│   └── tsconfig.json
├── package.json
├── package-lock.json
├── README.md
└── TASK.md
```

## Getting Started

### Prerequisites

- Node.js 22 or newer
- npm

### Installation and Initial Setup

Clone the repository and navigate to the project directory:

```bash
git clone <repository-url>
cd help-desk-task
```

Before running setup, configure the initial administrator credentials through environment variables.

For PowerShell:

```powershell
$env:ADMIN_NAME = "Help Desk Admin"
$env:ADMIN_EMAIL = "admin@helpdesk.com"
$env:ADMIN_PASSWORD = Read-Host "Admin password"
```

Run the setup command from the project root:

```bash
npm run setup
```

The setup command:

1. Installs root and workspace dependencies.
2. Creates the server data directory.
3. Creates the server environment file if it does not exist.
4. Generates the Prisma Client.
5. Applies existing Prisma migrations.
6. Creates the initial administrator account.

The default database connection is:

```env
DATABASE_URL="file:./data/app.sqlite"
```

Configure a strong JWT secret in `server/.env`:

```env
AUTH_TOKEN_SECRET="your-long-random-secret"
```

The SQLite database is stored at:

```text
server/data/app.sqlite
```

After setup, remove the temporary PowerShell environment variables:

```powershell
Remove-Item Env:ADMIN_NAME
Remove-Item Env:ADMIN_EMAIL
Remove-Item Env:ADMIN_PASSWORD
```

The administrator account is created through the setup process. Its credentials should be kept private.

### Run the Application

Start both development servers from the project root:

```bash
npm run dev
```

Application routes:

| Page | URL |
|---|---|
| Entry / Role-based redirect | http://localhost:5173/ |
| Login | http://localhost:5173/login |
| Registration | http://localhost:5173/register |
| Customer Dashboard | http://localhost:5173/customer |
| Admin Dashboard | http://localhost:5173/admin |

The backend API runs on the configured server port.

The root route redirects authenticated users to the appropriate dashboard based on their role.

## Authentication and Authorization

The application uses JWT-based authentication with HTTP-only cookies.

- Passwords are hashed using bcrypt before storage.
- Login generates an authentication token.
- The token is stored in an HTTP-only cookie.
- The frontend sends cookies with API requests.
- The backend authentication middleware verifies the token and attaches the authenticated user to the request.
- Admin routes require both authentication and the administrator role.
- Customer routes require authentication and restrict access to the current customer's records.

Public registration only creates customer accounts. The initial administrator account is provisioned during setup.

## API Endpoints

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a customer |
| POST | `/api/auth/login` | Authenticate a user |
| POST | `/api/auth/logout` | End the current session |
| GET | `/api/auth/me` | Retrieve the current authenticated user |

### Customer

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/customer/tickets` | List the authenticated customer's tickets |
| POST | `/api/customer/tickets` | Create a ticket |
| GET | `/api/customer/tickets/:id` | Retrieve ticket details and comments |
| POST | `/api/customer/tickets/:id/comments` | Add a customer comment |

The customer ticket listing supports:

- `search`: Search ticket titles.
- `status`: Filter by ticket status.

Example:

```text
GET /api/customer/tickets?search=login&status=open
```

Priority filtering and sorting are handled in the frontend ticket list.

### Admin

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/admin/users` | List registered customers |
| GET | `/api/admin/users/:id/tickets` | List tickets belonging to a customer |
| POST | `/api/admin/users/:id/tickets` | Create a ticket for a customer |
| GET | `/api/admin/users/:id/tickets/:ticketId` | Retrieve selected ticket details |
| POST | `/api/admin/users/:id/tickets/:ticketId/comments` | Add a support staff comment |
| PATCH | `/api/admin/users/:id/tickets/:ticketId/status` | Update ticket status |

The admin customer listing supports searching by name or email.

Ticket search, status and priority filtering, and priority sorting are handled in the frontend.

All admin endpoints require an authenticated administrator session.

## Database Design

SQLite is used for persistent storage, with Prisma handling database operations through the SQLite adapter.

### Users

Stores registered customer and administrator accounts.

| Field | Description |
|---|---|
| `id` | Unique user ID |
| `name` | User's name |
| `email` | Unique email address |
| `password_hash` | Bcrypt password hash |
| `role` | `customer` or `admin` |
| `created_at` | Account creation timestamp |

### Tickets

Stores ticket information and maintains a relationship with the user who created or requested the ticket.

| Field | Description |
|---|---|
| `id` | Unique ticket ID |
| `requester_id` | Foreign key referencing the associated user |
| `title` | Ticket title |
| `description` | Ticket description |
| `priority` | `low`, `medium`, or `high` |
| `status` | `open`, `in_progress`, or `resolved` |
| `created_at` | Ticket creation timestamp |

Requester name and email are retrieved through the `requester` relationship with the Users table. They are not stored separately in the Tickets table.

Prisma can retrieve this related information using:

```typescript
const tickets = await prisma.tickets.findMany({
  include: {
    requester: {
      select: {
        name: true,
        email: true,
      },
    },
  },
});
```

The requester information can then be accessed through:

```typescript
tickets[0].requester.name;
tickets[0].requester.email;
```

### Comments

Stores comments associated with tickets.

| Field | Description |
|---|---|
| `id` | Unique comment ID |
| `ticket_id` | Associated ticket ID |
| `content` | Comment text |
| `commenter` | `customer` or `support_staff` |
| `created_at` | Comment creation timestamp |

The database uses foreign key relationships to associate users with tickets and tickets with comments.

Database operations are organised into separate query modules under `server/src/dbQuery`.

## Implementation Decisions

### Database and ORM

SQLite was selected for its lightweight setup and persistent storage.

Prisma provides model-based database access, generated TypeScript types and migration management.

The project uses:

- `prisma` for schema management and migration commands.
- `@prisma/client` for database queries.
- `@prisma/adapter-better-sqlite3` to connect Prisma to SQLite.
- `better-sqlite3` as the underlying SQLite driver.

Database operations are separated from route handlers and maintained in the `dbQuery` modules.

Ticket requester information is retrieved through Prisma relations rather than duplicating customer email addresses in ticket records.

### Backend Structure

- `app.ts`: Express application configuration, router mounting and error handling.
- `routes/`: Authentication, customer and administrator API routes.
- `middleware/auth.ts`: Authentication and administrator authorization.
- `config/prisma.ts`: Prisma Client and SQLite adapter configuration.
- `dbQuery/`: Database operations for users, tickets and comments.
- `scripts/createAdmin.ts`: Initial administrator account creation.
- `types.ts`: Backend TypeScript types.
- `index.ts`: Starts the backend server and handles graceful shutdown.
- `app.test.ts`: Automated API tests.

### Frontend Structure

- `App.tsx`: Application routes and protected page configuration.
- `context/AuthContext.tsx`: Authentication state and session management.
- `pages/`: Login, registration, customer dashboard and admin dashboard.
- `api.ts`: Centralised API requests and response formatting.
- `types.ts`: Frontend TypeScript types and interfaces.
- `components/Modal.tsx`: Reusable modal component.
- `components/TicketDetails.tsx`: Shared ticket details, comments and optional administrator status updates.
- `App.css`: Application styling.

React Router is used for navigation without full page reloads.

The authentication context restores the logged-in session when the application is refreshed.

## Testing and Type Checking

Backend API tests use Vitest and Supertest.

The tests cover:

- Authentication and registration.
- Login, logout and session retrieval.
- Input validation.
- Customer ticket creation and access restrictions.
- Ticket details and comments.
- Administrator authorization.
- Customer listing and search.
- Administrator ticket creation and management.
- Ticket status transitions.
- Invalid and unauthorised requests.

Tests use an isolated SQLite database so they do not modify the application's regular database.

Run backend tests from the project root:

```bash
npm test
```

Run TypeScript checks for both workspaces:

```bash
npm run typecheck
```

Build the frontend and backend:

```bash
npm run build
```

## Limitations and Possible Improvements

Potential future improvements include:

- Administrator management of other administrator accounts.
- Ticket editing and deletion.
- More detailed audit logs for administrative actions.
- Improved accessibility and user feedback.
- Automated CI workflows using GitHub Actions.
- Deployment with a production database and environment configuration.