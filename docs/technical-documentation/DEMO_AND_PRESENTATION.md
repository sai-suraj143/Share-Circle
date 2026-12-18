# Demo and Presentation Guide

## Product pitch

ShareCircle is a college-only peer-to-peer marketplace for academic equipment and other campus resources. It combines listings, search, borrowing approval, handover and return confirmation with UTC reminder notifications.

Demonstration should emphasize that all authority is server-checked even where React exposes action buttons.

## Demo sequence

1. Open dashboard publicly and explain MongoDB-backed catalog counts.
2. Open Discover and search for “calculator”; add category and available filters.
3. Open an item detail and show owner, pickup location and booked periods.
4. Sign in as a seeded student and submit a borrow request.
5. Switch to owner in My Activity and approve.
6. Confirm handover and show the request/status/resource become active/borrowed.
7. Sign in as borrower and initiate return.
8. Switch to owner and confirm receipt.
9. Show `COMPLETED`, resource available, and notifications.
10. Open profile and explain stats.

## Seeded demo data

`server/src/seed.js` is destructive: it removes all four collections and recreates demo accounts/resources/requests. Run only in a development database.

Demo password: `demo1234`.

## Database observations

Use MongoDB Compass or shell to show:

- `users`: password hash, public profile fields.
- `resources`: owner ObjectId and status.
- `borrowrequests`: status, dates and reminder keys.
- `notifications`: recipient, dedupe key and read state.

## API demonstration

Show `GET /api/health`, `POST /api/auth/login`, `GET /api/resources`, borrow transition and notifications. Use DevTools Network to demonstrate Authorization headers and JSON responses.

## Technical differentiators

- College-domain registration.
- ObjectId population for owner/borrower details.
- UTC date normalization and overlap checking.
- Role-like owner/borrower action enforcement.
- Node-cron reminder generation and dedupe keys.
- Immediate UI refresh after mutations.

## Known limitations

- No AI even though Gemini flag exists.
- No file upload.
- No ratings/reviews.
- No admin portal or roles.
- No pagination.
- No Mongo transactions or distributed locks.
- No email/push delivery.
- No email verification or password reset.
- Reminder scheduling is process-local.

## Future improvements

Add transactions, availability reservations, Redis or distributed lock, pagination, text/search index, object storage, refresh tokens, verification, role-based admin, tests in CI, push notifications and a real AI provider with validated structured output.
