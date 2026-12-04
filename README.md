# ESROM BirrBalance Management System

A web application for managing employee meal balances, cafe operations, QR-assisted orders, and reports. The system has separate super-admin, company-manager, cafe-manager, waiter, and employee portals.

## Architecture

- **Frontend:** React, TypeScript, and Vite, served by a small Express production server.
- **Backend:** Node.js and Express REST API using Prisma.
- **Database:** PostgreSQL. Offices share the PostgreSQL database; application data is isolated by office ownership and access checks.
- **Background processing:** The backend runs scheduled balance-expiry and monthly-payment/allocation jobs.

The browser connects to the frontend service. The frontend server proxies `/api` requests to the backend, so the browser and API can be exposed under one public origin.

## Production deployment

Deploy the backend and frontend as separate Node.js services, and use a managed or otherwise production-ready PostgreSQL database. Terminate public HTTPS at the hosting platform or a reverse proxy.

### 1. Prepare PostgreSQL

1. Create a production database and a dedicated application user with only the permissions the app requires.
2. Enable automated backups and test database restoration before going live.
3. Keep the database private; allow connections only from the backend and migration runner.
4. Use a direct database connection for migrations. If the provider supplies a pooled runtime URL and a direct URL, configure both as described below.

The application uses a shared database with office-scoped records; do not create a separate database per office.

### 2. Configure and deploy the backend

Set the backend service root to `backend/`. Add production environment variables through the hosting provider's secret manager; do not commit `.env` files.

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string used by the running API. |
| `DIRECT_URL` | No | Direct PostgreSQL connection used by Prisma migrations when the runtime URL is pooled. Defaults to `DATABASE_URL`. |
| `JWT_SECRET` | Yes | Random production secret, at least 32 characters. |
| `AES_SECRET` | Yes | Separate random production secret, at least 32 characters. |
| `NODE_ENV` | Yes | Set to `production`. |
| `WAITER_PANEL_URL` | Yes | Public, device-accessible URL ending in `/waiter/panel`, such as `https://app.example.com/waiter/panel`. |
| `CORS_ORIGIN` | Recommended | Comma-separated public frontend origin(s), for example `https://app.example.com`. |
| `PORT` | No | Backend listen port; defaults to `5000`. Set this to the port assigned by the hosting platform. |
| `JWT_EXPIRES_IN` | No | Access-token lifetime; defaults to `15m`. |
| `REFRESH_TOKEN_EXPIRES_IN` | No | Refresh-token lifetime; defaults to `30d`. |

Use different, cryptographically random values for `JWT_SECRET` and `AES_SECRET`. Do not reuse the development values in `backend/.env.example`.

From `backend/`, install dependencies and prepare Prisma:

```sh
npm ci
npm run prisma:generate
npm run prisma:migrate
npm test
```

Configure the backend service start command as:

```sh
npm start
```

The API provides `GET /health` for liveness and `GET /health/ready` to check database connectivity. Configure the platform readiness check to use `/health/ready`.

**Run one backend replica** while the in-process cron jobs are enabled. Each backend process starts the expiry and monthly-payment jobs; multiple replicas can run the same schedules concurrently. If horizontal scaling is required, move scheduled work to a single dedicated worker or an external scheduler before increasing the replica count.

### 3. Configure and deploy the frontend

Set the frontend service root to `frontend/`. At runtime, set:

| Variable | Required | Description |
| --- | --- | --- |
| `NODE_ENV` | Yes | Set to `production` so the Express server serves the built frontend. |
| `API_PROXY_TARGET` | Recommended | Backend base URL reachable from the frontend service, for example `https://api.internal.example.com` or `http://backend:5000`. Defaults to `http://localhost:5000`. |

Build and run the service from `frontend/`:

```sh
npm ci
npm run build
npm start
```

The frontend server listens on port `3000` and binds to `0.0.0.0`. Route public web traffic to this port, or use a platform that supports the configured port. The server serves the built single-page application and proxies `/api` to `API_PROXY_TARGET`. The frontend service does not currently read a hosting-provided `PORT` variable.

### 4. Bootstrap access and launch

Before exposing the deployment, arrange a secure, one-time way to provision the initial super-admin account and confirm that it can sign in. The existing `backend/seed-employee.js` script is for development: it creates demo accounts and resets a super-admin account to a built-in password every time it runs. **Do not run this script against production.** Change any temporary bootstrap credentials immediately and verify the resulting account has the super-admin role.

Then:

1. Confirm both services are healthy and the frontend can reach the API.
2. Sign in as the provisioned super administrator.
3. Create and enable the required offices, managers, cafes, and cafe-manager accounts.
4. Confirm the QR waiter-panel URL is reachable from the devices that will scan employee QR codes; generate or reprint QR codes after changing that URL.
5. Test login and a non-financial workflow for each portal before inviting employees.
6. Enable automatic monthly allocation only for offices that should receive it. Enabling it attempts the current Ethiopian month; subsequent runs use the Ethiopian monthly calendar.

### Deployment safety

- Back up PostgreSQL before deploying schema changes. `npm run prisma:migrate` applies committed migrations; it does not create a backup or automatically roll back.
- Apply migrations before starting application code that depends on them.
- Keep secrets, uploaded files, and database backups out of source control and public web roots.
- Restrict database and backend access to trusted services; use HTTPS for public traffic.
- Monitor service logs, `/health/ready`, scheduled-job errors, database capacity, and backup completion.
- Roll back application releases through the hosting provider. If a migration cannot be rolled forward, restore a verified database backup using the provider's recovery procedure.

## Local development

### Prerequisites

- Node.js and npm
- PostgreSQL

Create `backend/.env` from `backend/.env.example`, then replace the local database URL and development secrets. Never use those example credentials in a shared or production environment.

Run the backend:

```sh
cd backend
npm ci
npm run prisma:generate
npm run prisma:migrate
npm run dev
```

In another terminal, run the frontend:

```sh
cd frontend
npm ci
npm run dev
```

The production frontend server proxies to `http://localhost:5000` by default. Local development scripts are also available at the repository root: `start-backend.bat` and `start-frontend.bat`.

## Validation

Run the backend test suite and frontend type-check from their respective directories:

```sh
# backend/
npm test

# frontend/
npm run lint
npm run build
```

Check that Prisma schema and database migrations agree from `backend/`:

```sh
npx prisma validate
npx prisma migrate status
```

## Further reading

- [Backend API and schema notes](backend/README.md)
- [Prisma schema](backend/prisma/schema.prisma)
- [Committed database migrations](backend/prisma/migrations/)
