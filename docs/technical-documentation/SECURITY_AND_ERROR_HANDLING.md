# Security and Error Handling

## Authentication

Passwords are hashed with `bcrypt.hash(password, 10)` and stored in `passwordHash`. The schema sets `select:false`, so normal queries do not return it. Login explicitly selects it and compares with bcrypt.

JWT payload contains `{ sub: userId }` and expires after 7 days. `requireAuth`:

1. requires `Bearer ` authorization,
2. verifies signature/expiry with `JWT_SECRET`,
3. loads the user,
4. returns 401 if the user no longer exists.

The JWT is stored in browser `localStorage` under `sharecircle_jwt`.

## Authorization

There is no role field or role middleware. Resources require owner equality for edit/delete. Borrow transitions require owner or borrower equality according to action. Notifications require recipient equality. Admin functionality is absent.

## Validation

Express parses JSON to 1 MB and route-specific controllers validate payloads and ObjectIds. Mongoose schemas also validate fields. Regex search text is escaped to prevent regex injection.

Resource image URLs permit `/` paths not beginning `//` or HTTP/HTTPS URLs; JavaScript/data URLs are rejected.

## CORS and environment

CORS accepts no origin or origins in comma-separated `CLIENT_ORIGIN`, defaulting to `127.0.0.1:5173` and `localhost:5173`.

Relevant environment variables: `PORT`, `MONGODB_URI`, `JWT_SECRET`, `ALLOWED_EMAIL_DOMAIN`, `CLIENT_ORIGIN`, `REMINDER_CRON_SCHEDULE`, and optional `GEMINI_API_KEY`. `JWT_SECRET` and MongoDB URI are required operationally; Gemini configuration is not actually used.

## Errors

The final error middleware handles:

- Mongoose `ValidationError` → 400
- Mongoose `CastError` ObjectId → 400
- Mongo duplicate key → 409
- `ApiError.statusCode` → specified status
- unknown error → 500

Unknown routes return 404. Frontend API wrapper converts non-2xx JSON payloads to JavaScript `Error` objects and preserves status/details.

## Security gaps

- No account email verification; domain suffix is only string matching.
- No refresh-token rotation or server-side session revocation.
- JWT secret rotation may invalidate all sessions.
- `localStorage` JWTs are accessible to same-origin JavaScript.
- No password reset.
- No public API rate limiting or login brute-force protection.
- No CSRF token is used, but cookie auth is not used.
- No security headers package or CSP.
- No Helmet.
- No MongoDB query allowlist issue for main filters, and regex is escaped.
- No file upload endpoint or server-side image hosting restriction beyond URL format.
- CORS origin policy is not the same as authentication.
- No audit log or notification for security-sensitive actions.
- No MongoDB transaction or distributed conflict lock.
- No HTTPS is configured in application startup.

## Sensitive data handling

Passwords are never returned. `passwordHash` is excluded by default. Public resource and activity serializers expose selected fields only. However, owner/borrower user email and department are included in API responses and resource detail responses.
