# ShareCircle — College Community Resource Sharing Platform

ShareCircle is a college-exclusive peer-to-peer resource-sharing platform built for the **Parul University** community (`@paruluniversity.ac.in`). Students can list academic gear, textbooks, lab equipment, electronics, and sports items, discover available resources on campus, manage borrowing requests end-to-end, and receive in-app return reminders.

---

## Tech Stack

- **Frontend:** React 19, Vite 6, Tailwind CSS 4, Lucide Icons (`client/`)
- **Backend:** Node.js, Express 5, Mongoose 8, JWT, BcryptJS, `node-cron` (`server/`)
- **Database:** MongoDB

---

## Project Structure

```text
Share_Circle/
├── client/
│   ├── public/images/              # Campus item SVG thumbnails
│   └── src/
│       ├── api/client.js           # Fetch wrapper & API endpoints
│       ├── components/             # AppLayout, Sidebar, NotificationBell, ResourceCard, AuthDialog, ConfirmDialog, StatCard, StatusBadge
│       ├── data/demoData.js        # Categories, conditions, presets, domain constant
│       ├── pages/                  # DashboardPage, DiscoverPage, ResourceDetailPage, ListResourcePage, MyActivityPage, ProfilePage
│       └── utils/borrowHelpers.js  # UTC date formatting & due-date reminder badges
└── server/
    ├── scripts/                    # Automated verification scripts (testCrud.js, testBorrowingWorkflow.js, testQaSuite.js, testReturnAndReminders.js)
    └── src/
        ├── config/db.js            # MongoDB connection
        ├── controllers/            # authController, resourceController, requestController, notificationController
        ├── middleware/             # auth.js (JWT), errorHandler.js
        ├── models/                 # User, Resource, BorrowRequest, Notification
        ├── routes/                 # authRoutes, resourceRoutes, requestRoutes, notificationRoutes
        ├── services/               # reminderService.js (UTC reminder checks & node-cron scheduler)
        ├── utils/validators.js     # College email domain & payload validators
        ├── app.js                  # Express app configuration
        ├── seed.js                 # Database seed script
        └── server.js               # Server & scheduler startup entrypoint
```

---

## Core Features

- **College-Exclusive Access:** Registration enforces `@paruluniversity.ac.in` email addresses (`ALLOWED_EMAIL_DOMAIN`), backed by JWT authentication and quick sign-in for seeded campus accounts.
- **Resource Marketplace:** Create, browse, search by keyword, filter by category and availability, view item detail pages with verified owner details, and edit or remove owned listings.
- **Borrowing Lifecycle:** Full state-machine validation on the backend:
  - `PENDING` → `APPROVED` / `REJECTED` / `CANCELLED`
  - `APPROVED` → `ACTIVE` (owner handover)
  - `ACTIVE` / `OVERDUE` → `RETURN_REQUESTED` (borrower initiates return)
  - `RETURN_REQUESTED` → `COMPLETED` (owner confirms return & recalculates availability)
- **Business Rule Enforcement:**
  - Owners cannot borrow their own resources.
  - Past dates and `startDate >= endDate` are rejected.
  - Overlapping `APPROVED`, `ACTIVE`, `RETURN_REQUESTED`, and `OVERDUE` periods are blocked.
  - Role-strict transitions enforced on the Express API.
- **In-App Reminders & Notifications:**
  - `UPCOMING_RETURN` (24 hours before due date — borrower)
  - `DUE_TODAY` (on due date — borrower)
  - `OVERDUE` (past due date — borrower & owner)
  - `RETURN_INITIATED` (owner) and `RETURN_CONFIRMED` (borrower)
  - Header notification bell with unread count, read/unread states, and duplicate prevention via `Notification.dedupeKey` and `BorrowRequest.remindersSent`.

---

## Getting Started

### 1. Prerequisites
- Node.js 20+ and npm
- A reachable MongoDB connection string (e.g., MongoDB Atlas with your current IP whitelisted, or local MongoDB)

### 2. Configure Backend Environment

Copy `server/.env.example` to `server/.env` and fill in your values:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/sharecircle?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_strong_secret
ALLOWED_EMAIL_DOMAIN=@paruluniversity.ac.in
CLIENT_ORIGIN=http://127.0.0.1:5173,http://localhost:5173
# Optional:
# REMINDER_CRON_SCHEDULE=*/15 * * * *
# GEMINI_API_KEY=your_key_if_enabled
```

### 3. Install Dependencies

```bash
cd server && npm install
cd ../client && npm install
```

### 4. Seed Demo Data

Seeds 6 verified Parul University student accounts (password: `demo1234`), 8 campus resources, and sample borrow requests/reminders:

```bash
cd server && npm run seed
```

Seeded demo accounts include:
- `aarav.mehta22@paruluniversity.ac.in`
- `priya.nair23@paruluniversity.ac.in`
- `rohan.kulkarni22@paruluniversity.ac.in`

### 5. Run the Application

Start the Express API (also starts the `node-cron` reminder scheduler):

```bash
cd server && npm run dev
```

In a second terminal, start the Vite React frontend (proxies `/api` to `http://localhost:5000`):

```bash
cd client && npm run dev
```

Open `http://localhost:5173` in your browser.

---

## API Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server, MongoDB, domain, and AI config status |
| `POST` | `/api/auth/register` | Public | Register a `@paruluniversity.ac.in` student |
| `POST` | `/api/auth/login` | Public | Sign in and receive JWT |
| `GET` | `/api/auth/me` | Bearer | Current student profile & activity counts |
| `GET` | `/api/auth/demo-accounts` | Public | List seeded demo accounts |
| `GET` | `/api/resources` | Public | List/search/filter resources (`category`, `search`, `status`, `ownerId`) |
| `GET` | `/api/resources/:id` | Public | Resource details, verified owner, and booked periods |
| `POST` | `/api/resources` | Bearer | Create a new resource listing |
| `PATCH` | `/api/resources/:id` | Bearer (Owner) | Update listing details or availability |
| `DELETE` | `/api/resources/:id` | Bearer (Owner) | Delete listing (blocked if active/approved loan exists) |
| `GET` | `/api/requests/mine` | Bearer | Borrower's outgoing and owner's incoming requests |
| `POST` | `/api/requests` | Bearer | Submit a borrowing request |
| `PATCH` | `/api/requests/:id/status` | Bearer | Transition request (`approve`, `reject`, `handover`, `request_return`, `confirm_return`, `cancel`) |
| `GET` | `/api/notifications` | Bearer | List user notifications and `unreadCount` |
| `PATCH` | `/api/notifications/:id/read` | Bearer | Mark a notification as read |
| `PATCH` | `/api/notifications/read-all` | Bearer | Mark all unread notifications as read |

---

## Verification & Scripts

Build the frontend for production:

```bash
cd client && npm run build
```

Run backend verification scripts (requires a reachable `MONGODB_URI` in `server/.env`):

```bash
cd server
node scripts/testCrud.js
node scripts/testBorrowingWorkflow.js
node scripts/testQaSuite.js
node scripts/testReturnAndReminders.js
```
