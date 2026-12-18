# ShareCircle Project Architecture

## 1. Product and objectives

ShareCircle is a college-community resource-sharing application for verified Parul University students. It allows users to publish academic resources, discover listings, submit borrowing requests, approve or reject requests, confirm handovers and returns, and receive in-app reminders.

The implementation is a MERN-style application: React 19 on Vite, an Express 5 REST API, Mongoose models, and MongoDB. It is not a monolithic server-rendered application. The browser communicates with the API using `fetch`; JWTs are stored in browser `localStorage` and sent as bearer tokens.

Primary objectives implemented by the source are:

- Restrict registration to the configured college email domain.
- Authenticate users and expose identity-dependent data.
- Let owners publish and manage resource listings.
- Let students browse and filter a live catalog.
- Enforce a borrowing lifecycle and booking conflicts.
- Generate and display due-date notifications.
- Provide profile and activity summaries.

## 2. Technology stack

| Area | Technology | Actual purpose |
|---|---|---|
| Frontend framework | React 19 | Pages, dialogs, component state and event handling |
| Build/dev server | Vite 6 | Frontend build and `/api` development proxy |
| Styling | Tailwind CSS 4 | Utility classes and responsive layout |
| Icons | Lucide React | Navigation and status icons |
| Backend runtime | Node.js ESM | API process and scheduled jobs |
| Backend framework | Express 5 | Routing, middleware and JSON responses |
| Database library | Mongoose 8 | Schemas, validation, queries and ObjectId references |
| Database | MongoDB | Persistent users, resources, requests and notifications |
| Authentication | JWT + bcryptjs | Password hashing and 7-day bearer tokens |
| Scheduler | node-cron | UTC reminder checks |
| CORS | cors package | Origin allowlist for browser requests |

Frontend dependencies and scripts are in [`client/package.json`](/home/saisuraj/Documents/Multi Projects/Share_Circle/client/package.json). Backend dependencies and scripts are in [`server/package.json`](/home/saisuraj/Documents/Multi Projects/Share_Circle/server/package.json).

## 3. Entry points

- Frontend entry: `client/src/main.jsx`
- Frontend application state: `client/src/App.jsx`
- API wrapper: `client/src/api/client.js`
- Vite proxy: `client/vite.config.js`
- Backend startup: `server/src/server.js`
- Express configuration: `server/src/app.js`
- Database connection: `server/src/config/db.js`
- Demo reset: `server/src/seed.js`

`server.js` loads environment variables, connects MongoDB, starts the reminder scheduler, creates the Express app, and listens on `127.0.0.1:5000`. `createApp()` configures CORS and JSON parsing, registers route modules, and installs 404/error middleware.

## 4. High-level architecture

```mermaid
flowchart TD
    Browser[Browser / React 19] -->|GET, POST, PATCH, DELETE JSON| API[Express 5 API]
    Browser -->|Vite proxy /api| API
    API --> CORS[CORS and JSON middleware]
    CORS --> Router[Feature routers]
    Router --> AuthMW[JWT auth middleware]
    AuthMW --> Controllers[Controllers]
    Controllers --> Models[Mongoose models]
    Models --> Mongo[(MongoDB)]
    Scheduler[node-cron reminder service] --> Models
    Scheduler --> Mongo
    Models -.-> Notifications[Notification documents]
```

### Frontend

The frontend is a page-state-driven SPA. `App.jsx` owns the active page, authenticated user, resources, activity, notifications and loading/error state. It does not use Redux or React Query. Each page fetches or receives shared data and invokes `api` methods.

Important components:

- `AppLayout.jsx`: desktop/mobile navigation and notification bell.
- `AuthDialog.jsx`: login/register and demo-account sign-in.
- `DiscoverPage.jsx`: debounced search, category filter and availability filter.
- `ListResourcePage.jsx`: create/edit form.
- `ResourceDetailPage.jsx`: listing detail, booked periods and borrow submission.
- `MyActivityPage.jsx`: borrowings and owner actions.
- `DashboardPage.jsx`: summaries and quick actions.
- `ProfilePage.jsx`: public profile and counts.

### Backend

Feature routing is split by authentication, resources, borrowing requests and notifications:

- `authRoutes.js`
- `resourceRoutes.js`
- `requestRoutes.js`
- `notificationRoutes.js`

Controllers contain both HTTP orchestration and business logic; there is no separate domain/service layer for resources or auth. The reminder service is the only reusable backend service outside controllers.

## 5. Overall execution flow

```mermaid
sequenceDiagram
    actor Student
    participant React as React UI
    participant Wrapper as client/api/client.js
    participant Express as Express
    participant Middleware as Auth/Validation
    participant Controller
    participant Mongo as MongoDB

    Student->>React: Perform an action
    React->>Wrapper: Call api method
    Wrapper->>Express: fetch + optional Bearer JWT
    Express->>Middleware: Route and middleware chain
    Middleware->>Controller: req.user / req.params / req.body
    Controller->>Mongo: Mongoose query or mutation
    Mongo-->>Controller: Document or result
    Controller-->>Wrapper: JSON success/error
    Wrapper-->>React: Parsed data or thrown Error
    React-->>Student: Render state update
```

## 6. External integrations

No runtime AI provider or image-upload service is implemented. The `/api/health` response exposes `aiConfigured: Boolean(GEMINI_API_KEY)`, but no source code reads Gemini or calls an AI API. No image upload endpoint exists: resource `imageUrl` is either an allowed local path or an HTTP(S) URL.

Other operational integrations:

- MongoDB is the only persisted external system.
- `node-cron` is an in-process scheduler, not a durable queue or external job service.
- Browser `localStorage` is the JWT persistence mechanism.
- Vite proxies browser `/api` requests in development.
