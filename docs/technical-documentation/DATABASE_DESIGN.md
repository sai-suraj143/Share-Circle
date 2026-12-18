# ShareCircle Database Design

## 1. Database configuration

MongoDB is connected in `server/src/config/db.js` using `mongoose.connect(process.env.MONGODB_URI)`. Strict query mode is enabled and server selection times out after 15 seconds. Mongoose collection names are the conventional lowercase plural forms: `users`, `resources`, `borrowrequests`, and `notifications`.

## 2. Entity relationship diagram

```mermaid
erDiagram
    USER ||--o{ RESOURCE : owns
    USER ||--o{ BORROW_REQUEST : borrows
    USER ||--o{ BORROW_REQUEST : receives_as_owner
    RESOURCE ||--o{ BORROW_REQUEST : has
    USER ||--o{ NOTIFICATION : receives
    BORROW_REQUEST ||--o{ NOTIFICATION : relates_to
    RESOURCE ||--o{ NOTIFICATION : relates_to

    USER {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash
        string department
        string semester
        string enrollmentId
        string campusZone
        boolean verifiedCampusMember
        date createdAt
        date updatedAt
    }
    RESOURCE {
        ObjectId _id PK
        ObjectId owner FK
        string title
        string description
        string category
        string condition
        string imageUrl
        string pickupLocation
        number maxLoanDays
        string status
        date createdAt
        date updatedAt
    }
    BORROW_REQUEST {
        ObjectId _id PK
        ObjectId resource FK
        ObjectId borrower FK
        ObjectId owner FK
        date startDate
        date endDate
        string note
        string status
        date handoverAt
        date returnInitiatedAt
        date returnRequestedAt
        date returnConfirmedAt
        date completedAt
        string_array remindersSent
        date createdAt
        date updatedAt
    }
    NOTIFICATION {
        ObjectId _id PK
        ObjectId recipient FK
        ObjectId relatedRequest FK
        ObjectId relatedResource FK
        string type
        string title
        string message
        string dedupeKey UK
        boolean isRead
        date readAt
        date createdAt
        date updatedAt
    }
```

## 3. User model

Implemented in `server/src/models/User.js` as `User`.

| Field | Type | Requirement/default | Validation |
|---|---|---|---|
| `_id` | ObjectId | Generated | Mongoose |
| `name` | String | Required | Trimmed, 2–80 chars |
| `email` | String | Required | Unique, lowercase, trimmed |
| `passwordHash` | String | Required | `select: false` |
| `department` | String | Required | Trimmed, max 100 |
| `semester` | String | Optional | Default `4th Semester`, max 40 |
| `enrollmentId` | String | Optional | Default `''`, max 30 |
| `campusZone` | String | Optional | Default `PIET Academic Block`, max 80 |
| `verifiedCampusMember` | Boolean | Default `true` | No verification workflow |
| `createdAt`/`updatedAt` | Date | Automatic timestamps | Mongoose |

No role field exists. The application has no administrator role. Authorization is owner/borrower identity based.

## 4. Resource model

Implemented in `server/src/models/Resource.js` as `Resource`.

| Field | Type | Requirement/default | Validation |
|---|---|---|---|
| `owner` | ObjectId ref `User` | Required, indexed | |
| `title` | String | Required | 4–120 chars |
| `description` | String | Required | 12–1200 chars |
| `category` | String enum | Required, indexed | `Textbooks`, `Electronics`, `Lab Gear`, `Sports`, `Dorm & Studio` |
| `condition` | String enum | Required | `Like New`, `Good`, `Fair` |
| `imageUrl` | String | Required | Max 1000 chars |
| `pickupLocation` | String | Required | 3–120 chars |
| `maxLoanDays` | Number | Default 7 | 1–30 |
| `status` | String enum | Default `available`, indexed | `available`, `borrowed`, `unavailable` |
| timestamps | Dates | Automatic | |

## 5. BorrowRequest model

Implemented in `server/src/models/BorrowRequest.js`.

| Field | Type | Requirement/default |
|---|---|---|
| `resource` | ObjectId ref `Resource`, required/indexed | |
| `borrower` | ObjectId ref `User`, required/indexed | |
| `owner` | ObjectId ref `User`, required/indexed | |
| `startDate` | Date, required | UTC midnight values in normal API use |
| `endDate` | Date, required | UTC midnight values in normal API use |
| `note` | String | Default `''`, max 500 |
| `status` | String enum/indexed | Default `PENDING` |
| `handoverAt` | Date | Default `null` |
| `returnInitiatedAt` | Date | Default `null` |
| `returnRequestedAt` | Date | Alias-compatible return field |
| `returnConfirmedAt` | Date | Default `null` |
| `completedAt` | Date | Default `null` |
| `remindersSent` | String array | Default `[]` |
| timestamps | Dates | Automatic |

Actual status values are `PENDING`, `APPROVED`, `REJECTED`, `ACTIVE`, `RETURN_REQUESTED`, `COMPLETED`, `CANCELLED`, `OVERDUE`.

`BLOCKING_PERIOD_STATUSES` is `APPROVED`, `ACTIVE`, `RETURN_REQUESTED`, `OVERDUE`.

## 6. Notification model

Implemented in `server/src/models/Notification.js`.

| Field | Type | Requirement/default |
|---|---|---|
| `recipient` | ObjectId ref `User`, required/indexed | |
| `relatedRequest` | ObjectId ref `BorrowRequest` | Default `null`, indexed |
| `relatedResource` | ObjectId ref `Resource` | Default `null` |
| `type` | String enum, required | Listed below |
| `title` | String, required | Max 140 |
| `message` | String, required | Max 500 |
| `dedupeKey` | String, required/unique | Idempotency key |
| `isRead` | Boolean, indexed | Default `false` |
| `readAt` | Date | Default `null` |

Types: `UPCOMING_RETURN`, `DUE_TODAY`, `OVERDUE`, `RETURN_INITIATED`, `RETURN_CONFIRMED`.

## 7. Relationships and ObjectIds

Mongoose ObjectIds are stored as reference IDs rather than embedded copies. `populate()` replaces a reference with selected fields for API responses:

- Resources populate `owner`.
- Borrow requests populate `resource`, `borrower`, and `owner`.
- Notifications are not populated; controllers serialize the reference IDs.

Example serialized resource fields are in `serializeResource()` in `resourceController.js`, and serialized borrow requests are in `serializeRequest()` in `requestController.js`.

## 8. Important queries

- `Resource.find(filter).populate(...).sort({ createdAt: -1 })`
- `BorrowRequest.find({ resource, status: { $in: BLOCKING_PERIOD_STATUSES } })`
- `BorrowRequest.findOne({ resource, status: { $in: ... }, startDate: { $lte: end }, endDate: { $gte: start } })`
- `BorrowRequest.updateMany({ status: 'ACTIVE', endDate: { $lt: today } }, { $set: { status: 'OVERDUE' } })`
- `Notification.find({ recipient }).sort({ createdAt: -1 }).limit(50)`
- `Notification.updateMany({ recipient, isRead: false }, { $set: { isRead: true, readAt } })`

No aggregation pipeline is implemented. Counts use `countDocuments`, and existence checks use `exists`.

## 9. Data integrity limitations

- Deletion protection is checked with queries, but resource and request mutations are not wrapped in MongoDB transactions.
- Conflict detection has a check-then-insert/update race window.
- No compound unique index prevents overlapping bookings.
- There is no unique index for “one pending request by borrower/resource/date range.”
- Notification duplicate prevention combines `dedupeKey` uniqueness with request `remindersSent`.
- Seed and deletion scripts are destructive and should not be used against production data.
