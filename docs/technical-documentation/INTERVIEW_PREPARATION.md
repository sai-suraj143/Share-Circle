# Interview Preparation Guide

The answers below reflect the actual source. Code locations are abbreviated from repository paths.

## 20 architecture questions

| # | Question | Answer / implementation | Follow-up |
|---|---|---|---|
|1|What does ShareCircle do?|Verified-student resource marketplace with borrowing lifecycle.|What student problem does this solve?|
|2|What is the frontend stack?|React 19, Vite 6, Tailwind CSS 4, Lucide; `client/src/main.jsx`. |Why Vite?|
|3|How is backend organized?|Express routes/controllers/middleware/models/services.|Why no service module for resources?|
|4|How does browser reach API?|Relative `/api` fetch and Vite proxy or direct configured server.|How would deployments differ?|
|5|Where is application state?|React `useState/useEffect` in `App.jsx` and pages.|Why not Redux?|
|6|What database is used?|MongoDB through Mongoose 8.|What is a collection?|
|7|How does startup work?|Load env, connect DB, start cron, create app/listen.|What if DB connection fails?|
|8|What are core models?|User, Resource, BorrowRequest, Notification.|Which relationships exist?|
|9|How is identity represented?|JWT subject contains user ObjectId.|How are claims checked?|
|10|Where are routes mounted?|`app.js` mounts `/api/auth`, `/resources`, `/requests`, `/notifications`.|
|11|Where is business logic?|Mostly controllers; reminder logic in `reminderService.js`.|
|12|How are API errors handled?|Central `errorHandler.js` with status/details.|
|13|How are notifications generated?|Lifecycle actions and `node-cron` create Notification documents.|
|14|Is there AI?|No runtime AI integration exists despite health flag.|
|15|What is not an implemented feature?|Admin, ratings, AI search, file upload, email reset.|
|16|How are resources displayed?|Populated owner fields serialized in resource controller.|
|17|How is activity separated?|Borrower and owner arrays from different borrower/owner queries.|
|18|How is scheduler deployed?|In-process cron per server process.|How does restart behave?|
|19|How are ObjectIds used?|Mongoose refs populated for API serialization.|
|20|What is the biggest architecture gap?|No transaction lock, AI, durable queue or role model.|

## 20 MERN implementation questions

1. **React entry:** `main.jsx` mounts `App.jsx`.
2. **State ownership:** `App.jsx` owns authenticated user, resource/activity/notification state.
3. **Navigation:** it is in-component page state, not React Router.
4. **API wrapper:** `api/client.js` prepends bearer token and JSON serialization.
5. **Debounce:** `DiscoverPage` waits 220 ms before search API calls.
6. **Express routing:** route modules export `Router`; `app.js` mounts them.
7. **Middleware order:** route middleware runs before controller; request router uses `router.use(requireAuth)`.
8. **CORS:** allowlist from `CLIENT_ORIGIN`.
9. **JSON:** Express limit is 1 MB.
10. **Controller responsibility:** HTTP parsing, authorization, validation and database operations.
11. **Mongoose populate:** owner and request parties are populated.
12. **React error handling:** API wrapper throws `Error`, pages catch and display.
13. **Strict Mode:** React mounts in `StrictMode`; browser effects may run extra in development.
14. **Local storage:** JWT key `sharecircle_jwt`.
15. **Dialog UI:** native `<dialog>` elements.
16. **Frontend validation:** key listing fields are checked before API submission.
17. **Backend validation:** authoritative controller/schema checks.
18. **Tailwind:** utility styling compiled by Vite plugin.
19. **Seed:** `seed.js` destructively resets collections and creates demo users/resources.
20. **Build:** `npm run build` produces the Vite bundle.

## 15 MongoDB/Mongoose questions

| Question | Actual answer |
|---|---|
|How many collections?|4: users, resources, borrowrequests, notifications.|
|How is owner stored?|ObjectId with `ref: 'User'`.|
|What is populate?|Replaces ObjectId refs with selected fields for serialization.|
|How are timestamps created?|`timestamps: true` in all schemas.|
|How is unique email enforced?|Mongoose `unique:true` plus duplicate-key handling.|
|How is notification dedupe enforced?|Unique `dedupeKey` index.|
|Are compound indexes used?|No overlap-prevention compound index.|
|How is search implemented?|Escaped case-insensitive regex and `$or`.|
|How is conflict found?|`findOne` with status and inclusive date boundaries.|
|How are active counts done?|`countDocuments` in parallel in `getMe`.|
|How is overdue promoted?|`updateMany({ status:'ACTIVE', endDate:<today })`.|
|How are documents deleted?|Delete notifications/requests/resource sequentially.|
|Are transactions used?|No.|
|How are Mongoose casts handled?|CastError becomes 400 via global middleware.|
|How are public profiles made?|`toPublicProfile()` and explicit controller serializers.|

## 15 REST/backend questions

1. **Route matching:** Express matches method and mounted path, exact or parameterized.
2. **Controller:** `getResourceById` is reached only after `/:id` routing.
3. **Middleware:** `requireAuth` calls `next()` after attaching `req.user`.
4. **Protected requests:** bearer token header.
5. **Public resources:** list/detail routes have no auth middleware.
6. **Request status:** action is a body field, not status enum sent directly.
7. **Approval:** owner identity is checked against request.owner.
8. **Ownership:** resource.owner equality is checked for edits/deletes.
9. **Borrower:** request.borrower equality is checked for cancel/return.
10. **Health:** 503 indicates MongoDB disconnected.
11. **404:** route caught by `notFoundHandler`.
12. **500:** unknown errors logged server-side.
13. **Conflict:** overlap uses inclusive dates.
14. **No pagination:** list resource and notification endpoints have limits only for notifications.
15. **No API versioning:** routes are directly under `/api`.

## 10 authentication/security questions

1. **How is password stored?** bcrypt hash cost 10.
2. **How is password verified?** `bcrypt.compare`.
3. **How is domain verified?** normalized email `endsWith(ALLOWED_EMAIL_DOMAIN)`.
4. **How long is JWT valid?** 7 days.
5. **Where is JWT stored?** localStorage.
6. **How is JWT invalidated?** expiry or account deletion; no revocation list.
7. **No CSRF?** Bearer localStorage and no cookie auth avoids cookie CSRF but XSS remains.
8. **Authorization gap:** no server role system.
9. **Rate limiting:** none.
10. **Key protection:** environment variable and not frontend.

## 10 AI questions

1. **Is Gemini integrated?** No.
2. **Why does health expose `aiConfigured`?** It only checks environment key presence.
3. **Can frontend use Gemini?** No.
4. **Is search AI?** No; regex search.
5. **Any embeddings?** No.
6. **Any listing assistant?** No.
7. **How should structured AI search be added?** Server-side provider call, JSON schema, validation and fallback.
8. **What fallback exists today?** Normal regex search; AI has no effect.
9. **Prompt injection concern?** No AI is currently exposed, so no active prompt channel.
10. **API key leakage?** Key is not returned to frontend in this implementation.

## 10 debugging/problem-solving questions

1. **User seen as logged out:** check token, `/api/auth/me`, JWT_SECRET consistency.
2. **CORS failure:** compare request Origin with `CLIENT_ORIGIN`.
3. **Registration rejection:** inspect normalized email/domain and validations.
4. **Resource 400:** validate all required fields and image URL.
5. **Borrow conflict:** inspect blocking statuses and inclusive dates.
6. **Approval 409:** another blocking period exists.
7. **Overdue not updating:** scheduler or UTC date logic.
8. **Duplicate notifications:** inspect unique dedupe key and `remindersSent`.
9. **Delete 409:** protected loan exists.
10. **Mongo disconnected:** check URI and `serverSelectionTimeoutMS`.

## 10 scalability/system-design questions

1. **10,000 users:** add indexes, pagination and caching.
2. **Scale frontend:** deploy static Vite build behind CDN.
3. **Scale API:** stateless instances are possible; JWT state is local.
4. **Scale MongoDB:** indexes and replica/set/cluster configuration.
5. **Cron:** run one scheduler instance or external queue.
6. **Conflict prevention:** transactions plus unique/availability reservation model.
7. **Search:** text index or dedicated search service.
8. **Images:** object storage/CDN instead of URL fields.
9. **Notifications:** durable worker and push provider.
10. **Observability:** structured logs, metrics and distributed tracing.
