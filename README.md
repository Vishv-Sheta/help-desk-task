# Mini Help Desk

A full-stack ticket management application built with React, Express, TypeScript, PostgreSQL and Prisma. It provides separate Customer, Staff and Admin experiences for managing support tickets, tracking ticket status, assigning tickets and communicating through comments.

## Features

### Authentication and User Management

- Customer registration with name, email and password.
- Secure password hashing using bcrypt.
- Login and logout functionality.
- Persistent authentication using JWT and HTTP-only cookies.
- Session restoration when the application is refreshed.
- Session persistence when opening the application in another browser tab.
- Protected frontend routes based on authentication and user role.
- Backend authentication and role-based authorization middleware.
- Public registration always creates customer accounts.
- Initial administrator account created during project setup.
- Admin can create staff accounts.
- Customers and staff can update their own profile details.
- Admin can edit customer and staff account details, including name, email and password.
- Admin can deactivate and restore customer and staff accounts.
- Account deactivation uses a soft-delete approach through the account's `is_active` field.

### Customer Module

- Create support tickets with a title, description and priority.
- View only tickets belonging to the authenticated customer.
- Edit their own tickets while the ticket is in the `open` status.
- Search tickets by title.
- Filter tickets by status and priority.
- Sort tickets by priority (high to low or low to high).
- View ticket details and comments.
- Add comments to their own tickets.
- Requester information is obtained from the authenticated user's account.
- Pagination for ticket lists.
- Update personal profile details.
- Access restrictions prevent customers from viewing other customers' tickets or accessing Staff and Admin features.

### Staff Module

- View available unassigned tickets.
- View ticket details before claiming a ticket.
- Claim available tickets for themselves.
- View tickets assigned to their account.
- View customer and requester information associated with tickets.
- Update the status of assigned tickets using permitted transitions.
- Add support staff comments to assigned tickets.
- Update personal profile details.
- Access restrictions prevent staff from viewing or modifying tickets assigned to other staff members.
- Sidebar navigation for Available Tickets and My Tickets.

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
- Update ticket status using permitted transitions.
- Edit customer account details.
- Deactivate and restore customer accounts.
- View registered staff accounts.
- View tickets assigned to individual staff members.
- Create staff accounts.
- Edit staff account details.
- Deactivate and restore staff accounts.
- View all tickets across customers and staff.
- Pagination for customer and ticket lists.
- Common sidebar navigation for Customers, Staff and Tickets, with a placeholder for Settings.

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

## Role-Based Access Control (RBAC)

The application uses centralized role-to-permission mapping to manage access to application features.

| Permission | Customer | Staff | Admin |
|---|---|---|---|
| Read tickets | Yes | Yes | Yes |
| Create tickets | Yes | No | Yes |
| Update tickets | Yes, own open tickets | Assigned tickets | Yes |
| Add comments | Own tickets | Assigned tickets | No (but defined so Yes) |
| Read user accounts | No | No | Yes |
| Create staff accounts | No | No | Yes |
| Update customer and staff accounts | No | No | Yes |
| Deactivate accounts | No | No | Yes |
| Restore accounts | No | No | Yes |
| Update own profile | Yes | Yes | No |

### Authorization and Data Access

- Authentication middleware verifies the JWT and identifies the logged-in user.
- Role-specific middleware protects Customer, Staff and Admin routes.
- Centralized permission mapping defines which features each role can access.
- Permission middleware checks whether the authenticated user has the required permission.
- Customer ticket queries are restricted using the authenticated customer's ID.
- Customer ticket updates are restricted to their own open tickets.
- Staff ticket queries and actions are restricted using the authenticated staff member's ID and ticket assignment.
- Admin routes require an authenticated administrator.
- Public registration cannot create staff or administrator accounts.
- Deactivated accounts cannot access protected application features.
- Frontend protected routes prevent users from accessing dashboards belonging to other roles.

Role permissions are defined in the backend rather than stored as editable database permissions.

## Tech Stack

| Area | Technology |
|---|---|
| Frontend | React 19, TypeScript, CSS |
| Routing | React Router |
| Build tool | Vite |
| Backend | Node.js, Express 5, TypeScript |
| Database | PostgreSQL |
| ORM | Prisma 7 |
| PostgreSQL adapter | `@prisma/adapter-pg` |
| PostgreSQL driver | `pg` |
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
│   │   │   ├── TicketDetails.tsx
│   │   │   ├── ProfilePanel.tsx
│   │   │   ├── DashboardLayout.tsx
│   │   │   ├── AdminLayout.tsx
│   │   │   ├── StaffLayout.tsx
│   │   │   └── CustomerLayout.tsx
│   │   ├── context/
│   │   │   ├── AuthContext.tsx
│   │   │   └── DashboardPanelContext.tsx
│   │   ├── middleware/
│   │   │   ├── ProtectedRoute.tsx
│   │   │   └── PublicRoute.tsx
│   │   ├── pages/
│   │   │   ├── LoginPage.tsx
│   │   │   ├── RegisterPage.tsx
│   │   │   ├── CustomerPage.tsx
│   │   │   ├── StaffPage.tsx
│   │   │   ├── AdminPage.tsx
│   │   │   ├── AdminStaffPage.tsx
│   │   │   ├── AdminTicketsPage.tsx
│   │   │   └── CreateStaffPage.tsx
│   │   ├── App.tsx
│   │   ├── App.css
│   │   ├── api.ts
│   │   ├── main.tsx
│   │   └── types.ts
│   └── package.json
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
│   │   │   ├── rateLimit.ts
│   │   │   └── auth.ts
│   │   ├── routes/
│   │   │   ├── auth.ts
│   │   │   ├── customer.ts
│   │   │   ├── staff.ts
│   │   │   └── admin.ts
│   │   ├── scripts/
│   │   │   ├── seed.ts
│   │   │   └── createAdmin.ts
│   │   ├── app.ts
│   │   ├── app.test.ts
│   │   ├── index.ts
│   │   ├── test-db.ts
│   │   └── types.ts
│   ├── prisma7.config.ts
│   ├── vitest.config.ts
│   ├── package.json
│   └── tsconfig.json
├── .gitignore
├── .node-version
├── package.json
├── package-lock.json
├── README.md
└── TASK.md
```

## Getting Started

### Prerequisites

- Node.js 22 or newer
- npm
- PostgreSQL

### Installation and Initial Setup

Clone the repository and navigate to the project directory:

```bash
git clone <repository-url>
cd help-desk-task
```

### Configure Environment Variables

Configure the PostgreSQL connection and authentication secret in `server/.env`:

```env
DATABASE_URL="postgresql://username:password@localhost:5432/help_desk?schema=public"
AUTH_TOKEN_SECRET="your-long-random-secret"
```

Replace the database credentials and database name with your PostgreSQL configuration.

Make sure PostgreSQL is running and the `help_desk` database has been created before running setup.

### Create the Initial Administrator

Configure the initial administrator credentials through environment variables.

For PowerShell:

```powershell
$env:ADMIN_NAME = "Help Desk Admin"
$env:ADMIN_EMAIL = "admin@helpdesk.com"
$env:ADMIN_PASSWORD = Read-Host "Admin password"
```

### Run Setup

Run the following command from the project root:

```bash
npm run setup
```

The setup command performs the following steps:

1. Installs root and workspace dependencies.
2. Runs the server setup script.
3. Generates the Prisma Client.
4. Applies existing Prisma migrations to the configured PostgreSQL database.
5. Creates the initial administrator account.

The administrator account is created using the environment variables provided above.

After setup, remove the temporary PowerShell environment variables:

```powershell
Remove-Item Env:ADMIN_NAME
Remove-Item Env:ADMIN_EMAIL
Remove-Item Env:ADMIN_PASSWORD
```

Keep the database credentials and JWT secret private.

### Run the Application

Start both development servers from the project root:

```bash
npm run dev
```

The backend connects to the PostgreSQL database configured through `DATABASE_URL`.

### Application Routes

| Page | URL |
|---|---|
| Entry / Role-based redirect | `http://localhost:5173/` |
| Login | `http://localhost:5173/login` |
| Registration | `http://localhost:5173/register` |
| Customer Dashboard | `http://localhost:5173/customer` |
| Staff Dashboard | `http://localhost:5173/staff` |
| Admin Customers | `http://localhost:5173/admin/customers` |
| Admin Staff | `http://localhost:5173/admin/staff` |
| Admin Tickets | `http://localhost:5173/admin/tickets` |

The backend API runs on the configured server port.

The root route redirects authenticated users to the appropriate dashboard based on their role.

## Authentication and Authorization

The application uses JWT-based authentication with HTTP-only cookies.

- Passwords are hashed using bcryptjs before storage.
- Login generates an authentication token.
- The token is stored in an HTTP-only cookie.
- The frontend sends cookies with API requests.
- The backend authentication middleware verifies the token and attaches the authenticated user to the request.
- Role-specific middleware checks the authenticated user's role.
- Permission middleware checks access to individual application features.
- Customer routes restrict access to the current customer's records.
- Staff routes restrict access to tickets assigned to the current staff member or tickets available to claim.
- Admin routes require both authentication and the administrator role.

Public registration only creates customer accounts. Staff accounts are created by an administrator, and the initial administrator account is provisioned during setup.

## API Structure

The backend API is organised into separate route modules:

| Route module | Base path | Responsibility |
|---|---|---|
| Authentication | `/api/auth` | Registration, login, logout, session retrieval and profile updates |
| Customer | `/api/customer` | Customer ticket creation, listing, details, editing and comments |
| Staff | `/api/staff` | Available tickets, claiming tickets, assigned tickets, status updates and comments |
| Admin | `/api/admin` | Customer management, staff management and ticket administration |

Protected API routes require a valid authenticated session. Customer, Staff and Admin endpoints enforce their respective role and permission checks, alongside resource-level ownership and assignment restrictions.

## Database Design

PostgreSQL is used for persistent data storage, with Prisma 7 handling database operations through the PostgreSQL adapter.

### Users

Stores customer, staff and administrator accounts.

| Field | Description |
|---|---|
| `id` | Unique user ID |
| `name` | User's name |
| `email` | Unique email address |
| `password_hash` | Bcrypt password hash |
| `role` | `customer`, `staff` or `admin` |
| `is_active` | Indicates whether the account is active |
| `created_at` | Account creation timestamp |

Account deactivation is implemented using the `is_active` field rather than permanently deleting user records.

### Tickets

Stores ticket information and maintains relationships with the customer who requested the ticket and the staff member assigned to it.

| Field | Description |
|---|---|
| `id` | Unique ticket ID |
| `requester_id` | Foreign key referencing the customer who requested the ticket |
| `assigned_staff_id` | Optional foreign key referencing the assigned staff member |
| `title` | Ticket title |
| `description` | Ticket description |
| `priority` | `low`, `medium` or `high` |
| `status` | `open`, `in_progress` or `resolved` |
| `created_at` | Ticket creation timestamp |

Requester name and email are retrieved through the `requester` relationship with the Users table. They are not stored separately in the Tickets table.

The assigned staff member is linked through the staff relationship. Unassigned tickets have a null `assigned_staff_id`.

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

PostgreSQL is used as the application's relational database for persistent storage.

Prisma 7 provides model-based database access, generated TypeScript types and migration management.

The project uses:

- `prisma` for schema management and migration commands.
- `@prisma/client` for database queries.
- `@prisma/adapter-pg` to connect Prisma to PostgreSQL.
- `pg` as the PostgreSQL driver.

The database connection is configured using the `DATABASE_URL` environment variable.

Database schema changes are managed through Prisma migrations. The setup process applies existing migrations using `prisma migrate deploy`.

Database operations are separated from route handlers and maintained in the `dbQuery` modules.

Ticket requester and assigned staff information are retrieved through Prisma relationships rather than duplicating user details in ticket records.

### Backend Structure

- `app.ts`: Express application configuration, router mounting and error handling.
- `routes/`: Authentication, customer, staff and administrator API routes.
- `middleware/auth.ts`: Authentication, role checks and centralized permission handling.
- `config/prisma.ts`: Prisma Client and PostgreSQL adapter configuration.
- `dbQuery/`: Database operations for users, tickets and comments.
- `scripts/createAdmin.ts`: Initial administrator account creation.
- `types.ts`: Backend TypeScript types.
- `index.ts`: Starts the backend server and handles graceful shutdown.
- `app.test.ts`: Automated API tests.

### Frontend Structure

- `App.tsx`: Application routes and protected page configuration.
- `context/AuthContext.tsx`: Authentication state and session management.
- `context/DashboardPanelContext.tsx`: Shared dashboard panel state and modal management.
- `pages/`: Login, registration, Customer, Staff and Admin pages.
- `api.ts`: Centralised API requests and response formatting.
- `types.ts`: Frontend TypeScript types and interfaces.
- `components/Modal.tsx`: Reusable side-panel and modal component.
- `components/List.tsx`: Reusable list and table component.
- `components/TicketDetails.tsx`: Shared ticket details, comments and status management.
- `components/DashboardLayout.tsx`: Shared dashboard layouts for Customer, Staff and Admin experiences.
- `App.css`: Application styling.

React Router is used for navigation without full page reloads.

The authentication context restores the logged-in session when the application is refreshed or opened in another tab.

Shared dashboard panels are managed centrally to prevent overlapping modal and profile panels.

## Testing and Type Checking

Backend API tests use Vitest and Supertest.

The tests cover:

- Authentication and registration.
- Login, logout and session retrieval.
- Input validation.
- Customer ticket creation, editing and access restrictions.
- Ticket ownership verification.
- Staff access restrictions and ticket assignment.
- Ticket claiming and status updates.
- Ticket details and comments.
- Administrator authorization.
- Customer and staff account management.
- Account editing, deactivation and restoration.
- Administrator ticket creation and management.
- Ticket status transitions.
- Invalid and unauthorised requests.

Tests use a separate PostgreSQL test database configured for the test environment. This keeps automated tests isolated from the application's regular development database.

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

## Future Improvements

- Application-wide Settings page.
- Private staff-to-staff internal messaging.
- Unread message indicators and conversation management.
- Dark theme support.
- More detailed audit logs for administrative actions.
- Improved accessibility and user feedback.