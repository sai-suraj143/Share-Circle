# ShareCircle API Documentation

Base URL in development: `http://127.0.0.1:5000`. The Vite frontend calls relative `/api/...` paths and Vite proxies them to port 5000.

All JSON requests use `Content-Type: application/json`. Protected routes require `Authorization: Bearer <JWT>`. The JSON body size limit is `1mb`.

## API inventory

| Feature | Method | Endpoint | Auth |
|---|---|---|---|
| Health | GET | `/api/health` | No |
| Register | POST | `/api/auth/register` | No |
| Login | POST | `/api/auth/login` | No |
| Demo accounts | GET | `/api/auth/demo-accounts` | No |
| Current profile/stats | GET | `/api/auth/me` | Yes |
| List/search resources | GET | `/api/resources` | No |
| Resource detail | GET | `/api/resources/:id` | No |
| Create resource | POST | `/api/resources` | Yes |
| Update resource | PATCH | `/api/resources/:id` | Owner |
| Delete resource | DELETE | `/api/resources/:id` | Owner |
| Activity | GET | `/api/requests/mine` | Yes |
| Create borrow request | POST | `/api/requests` | Yes |
| Transition request | PATCH | `/api/requests/:id/status` | Owner or borrower by action |
| List notifications | GET | `/api/notifications` | Yes |
| Mark one read | PATCH | `/api/notifications/:id/read` | Recipient |
| Mark all read | PATCH | `/api/notifications/read-all` | Yes |

## Health

**GET `/api/health`**

Returns database readiness, configured college domain and whether `GEMINI_API_KEY` is truthy. It does not verify the key or call Gemini.

```json
{
  "status": "ok",
  "database": "connected",
  "collegeDomain": "@paruluniversity.ac.in",
  "aiConfigured": false
}
```

HTTP 503 is returned when `mongoose.connection.readyState !== 1`.

## Authentication

### Register

**POST `/api/auth/register`**

Controller: `register` in `server/src/controllers/authController.js`. Validates name length, allowed college domain, password length and department. It also checks for an existing email, hashes the password with bcrypt cost 10, creates a `User`, signs a JWT and returns a public profile.

Accepted optional fields: `semester`, `enrollmentId`, `campusZone`. `verifiedCampusMember` is forced to `true`.

Success: 201:

```json
{
  "token": "<jwt>",
  "user": {
    "id": "<ObjectId>",
    "name": "Aarav Mehta",
    "email": "aarav.mehta22@paruluniversity.ac.in",
    "department": "B.Tech CSE",
    "semester": "6th Semester",
    "enrollmentId": "2203031050142",
    "campusZone": "PIET Academic Block B",
    "verifiedCampusMember": true,
    "createdAt": "..."
  }
}
```

### Login

**POST `/api/auth/login`**

Controller: `login`. The email is normalized and the query explicitly selects `+passwordHash`. Invalid credentials return 401. Success returns a JWT and public profile.

### Demo accounts

**GET `/api/auth/demo-accounts`**

Public endpoint. It returns public profiles for three fixed seeded emails. If the database is not seeded, it returns an empty `accounts` array.

### Current user

**GET `/api/auth/me`**

Middleware order: `requireAuth` → `getMe`. The middleware loads the full user from the JWT subject. `getMe` performs three count patterns plus a resource count and returns:

```json
{
  "user": {},
  "stats": {
    "itemsSharedCount": 0,
    "activeBorrowingsCount": 0,
    "pendingRequestsCount": 0
  }
}
```

## Resources

### List resources

**GET `/api/resources`**

Public. Query parameters:

- `category`: one of `Textbooks`, `Electronics`, `Lab Gear`, `Sports`, `Dorm & Studio`; `All` has no category filter.
- `search`: escaped, case-insensitive regex matched against title, description, pickup location and category.
- `status`: `available`, `borrowed`, `unavailable`, or `all`.
- `ownerId`: valid ObjectId.

The controller returns populated owner data, sorted newest first, plus `filteredCount`, `totalCount` and `availableCount`.

### Resource detail

**GET `/api/resources/:id`**

Public. Validates ObjectId, populates owner and adds all borrow requests with blocking statuses. The response includes `bookedPeriods` containing request ID, start/end date and status.

### Create resource

**POST `/api/resources`**

Middleware order: `requireAuth` → `createResource`.

Full body fields: `title`, `description`, `category`, `condition`, `imageUrl`, `pickupLocation`, `maxLoanDays`, and optional `status`. The status is forced to `available`; owner is forced from `req.user._id`. Success 201.

Validation is implemented both by `validateResourcePayload()` and Mongoose schema validation.

### Update resource

**PATCH `/api/resources/:id`**

Owner-only. Partial payload validation. The owner and only owner may edit. `borrowed` status is rejected because status is workflow-managed. `unavailable`/`available` changes are blocked while `ACTIVE`, `RETURN_REQUESTED`, or `OVERDUE` borrowing exists.

Success 200. Returns 403 for another user and 409 for protected availability changes.

### Delete resource

**DELETE `/api/resources/:id`**

Owner-only. Blocks deletion if an `APPROVED`, `ACTIVE`, `RETURN_REQUESTED`, or `OVERDUE` request exists. Otherwise it deletes matching notifications and requests, then the resource. It is not a MongoDB transaction.

## Borrow requests

### Get activity

**GET `/api/requests/mine`**

Protected by router-level `requireAuth`. `syncOverdueRequests()` first promotes active due-past requests to `OVERDUE`. It then returns the user's two directions:

- `myBorrowings`: documents where `borrower === user`
- `incomingRequests`: documents where `owner === user`

Both are populated and sorted newest first.

### Create borrowing request

**POST `/api/requests`**

Middleware order: `requireAuth` → `createBorrowRequest`.

Body:

```json
{
  "resourceId": "<ObjectId>",
  "startDate": "2026-12-20",
  "endDate": "2026-12-23",
  "note": "Pickup near the library"
}
```

Rules: valid resource, not owned by caller, not owner-paused, valid dates, no past dates, start before end, duration within `maxLoanDays`, no overlap in blocking statuses, and no overlapping pending request from the same borrower. Success 201.

### Transition borrowing request

**PATCH `/api/requests/:id/status`**

Body: `{ "action": "approve" }`.

| Action | Actor | Allowed current state | Next state |
|---|---|---|---|
| `approve` | Owner | `PENDING` | `APPROVED` |
| `reject` | Owner | `PENDING` | `REJECTED` |
| `handover` | Owner | `APPROVED` | `ACTIVE` |
| `request_return` | Borrower | `ACTIVE` or `OVERDUE` | `RETURN_REQUESTED` |
| `confirm_return` | Owner | `RETURN_REQUESTED` | `COMPLETED` |
| `cancel` | Borrower | `PENDING` | `CANCELLED` |

The action table and all owner/borrower checks are implemented in `TRANSITION_RULES` and `updateBorrowRequestStatus`.

## Notifications

### List

**GET `/api/notifications`**

Returns at most 50 newest notifications and the unread count.

### Mark one read

**PATCH `/api/notifications/:id/read`**

Only the recipient can read it. Sets `isRead=true` and `readAt` once, then returns the notification and recalculated unread count.

### Mark all read

**PATCH `/api/notifications/read-all`**

Updates all unread notifications for the authenticated recipient and returns `updatedCount` and `unreadCount: 0`.

## Error format

The global error middleware maps Mongoose validation errors to 400, invalid ObjectIds to 400, duplicate keys to 409, `ApiError.statusCode` to its status, and unknown errors to 500:

```json
{ "error": "Human-readable message", "details": ["Optional detail strings"] }
```

Unknown routes return 404. CORS rejects origins outside `CLIENT_ORIGIN` (default local Vite origins).
