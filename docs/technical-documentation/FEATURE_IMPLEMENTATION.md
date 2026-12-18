# Feature Implementation Status

## Authentication and registration

A. **Overview:** Registration is restricted to the college domain, credentials are bcrypt-hashed, and JWT bearer authentication provides 7-day sessions. Sign-in and registration do not require email verification; domain text matching plus `verifiedCampusMember=true` is the only verification mechanism.

B. **Frontend:** `AuthDialog.jsx` supports login/register and three seeded quick-login accounts. `App.jsx` stores the JWT in `localStorage`, fetches `/api/auth/me`, and refreshes resources/activity/notifications.

C. **Backend:** `authRoutes.js`, `authController.js`, `requireAuth` and `signToken` in `auth.js`. Registration performs validation and bcrypt hashing. Login uses `bcrypt.compare`.

D. **Flow:** UI submit → API wrapper → auth route → controller → `User` collection → JWT/profile response.

E. **Database:** reads/inserts `users`.

F. **Response:** public profile plus token.

G. **Rules:** password ≥6 characters, name ≥2, department ≥2, college domain match.

H. **Errors:** 400 validation/domain/password; 409 duplicate email; 401 invalid credentials.

I. **Example:** Aarav registers and receives a 7-day JWT.

J. **Interview questions:** Why JWT instead of cookie? Is domain-only verification sufficient? How are password hashes protected? What happens after token expiry? How should account recovery work? How could account enumeration be reduced? What role does bcrypt cost play? How should secrets rotate? What if MongoDB is down? How would refresh tokens improve this design?

## Profiles and dashboard

The profile page reads `/api/auth/me` and presents public user fields and counts: shared listings, active borrowings and combined pending incoming/outgoing requests. The dashboard also reads `/api/requests/mine` and `/api/resources` to show active borrows, pending highlights and recent listings.

## Resource creation

**Frontend:** `ListResourcePage.jsx` has required text fields, category/condition selects, image preset controls, `maxLoanDays`, status editing and local validation.

**Backend:** `POST /api/resources`, `requireAuth`, `validateResourcePayload`, `createResource`.

**Data:** creates one `Resource` owned by `req.user._id` with forced `available` status.

**Limitations:** no file upload or object storage. An HTTP(S) URL or local `/...` path is stored. No malware/content checking or image resize exists.

## Editing and deletion

`PATCH /api/resources/:id` is owner-only. The update payload is partial and status `borrowed` is rejected. `unavailable` and `available` changes are blocked during active loan states.

`DELETE /api/resources/:id` is owner-only and blocks protected booking states. It removes matching notifications and borrowing requests before deleting the resource, not atomically.

## Search and filtering

`DiscoverPage.jsx` debounces input for 220 ms and requests `/api/resources` whenever search/category/availability changes. `escapeRegex()` protects regex syntax. MongoDB performs a case-insensitive regex on title, description, pickup location and category. Pagination does not exist; the API returns all matching documents.

## Resource details

`ResourceDetailPage.jsx` loads a fresh listing and its reserved periods from `/api/resources/:id`. It also displays owner identity and pickup details.

## Borrowing requests

The detail page submits `resourceId`, `startDate`, `endDate` and `note`. The controller parses date-only values as UTC midnight, rejects past dates and start ≥ end, enforces the owner limit, blocks overlap in blocking statuses, and prevents an overlapping pending duplicate.

## Approval/rejection

Owner actions in `MyActivityPage.jsx` call `PATCH /api/requests/:id/status`. Approval rechecks conflicts, marks the selected request `APPROVED`, rejects overlapping pending requests for the same resource and recalculates availability. Reject changes only the request status. No owner notification is generated for the requester.

## Handover

Only the owner can execute `handover` from `APPROVED`. It sets `ACTIVE`, `handoverAt`, and resource `borrowed`.

## Active borrowings

Both dashboard and activity pages derive active borrowings from request status. The backend promotes `ACTIVE` to `OVERDUE` if `endDate < today UTC` whenever activity or reminders are checked.

## Return initiation

Borrower or overdue borrower can execute `request_return`. The request becomes `RETURN_REQUESTED` and both alias fields are set. It creates a `RETURN_INITIATED` notification for the owner with a request/resource-specific dedupe key.

## Return confirmation

Only the owner can execute `confirm_return`. The request becomes `COMPLETED`, sets confirmation/completion timestamps, recalculates availability and creates a `RETURN_CONFIRMED` notification for the borrower.

Availability recalculation respects manual `unavailable`, gives ongoing states priority, then checks a current `APPROVED` reservation and otherwise sets `available`.

## Reminders

The in-process reminder service runs immediately at startup and every 15 minutes by default. An active/overdue request due tomorrow generates `UPCOMING_RETURN`; due today generates `DUE_TODAY`; due before today or already overdue generates borrower and owner `OVERDUE` notifications.

Duplicate prevention is the combination of `Notification.dedupeKey` uniqueness and `BorrowRequest.remindersSent`.

## Notification management

The header bell loads at most 50 notifications and an unread count. Individual and bulk read endpoints exist. The frontend updates state optimistically from the response.

## NOT IMPLEMENTED

- AI-powered search
- AI listing assistant
- Semantic search/vector embeddings/recommendations
- Reviews and ratings
- External image uploads
- Admin panel and role-based admin authorization
- Password reset and email verification
- User profile editing
- Push/email/SMS notifications
- Pagination
- Public API rate limiting
- Transactions and distributed locking
- WebSocket/live updates

## PARTIALLY IMPLEMENTED

- `GEMINI_API_KEY` is exposed through `/api/health`; no AI provider is called.
- `verifiedCampusMember` defaults to true and is not based on a verification workflow.
- `APPROVED` reservations affect resource availability only when current today.
- The frontend shows owner/borrower controls, but all authority is enforced again on the backend.
