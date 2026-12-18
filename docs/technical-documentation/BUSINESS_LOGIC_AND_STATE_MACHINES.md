# Business Logic and State Machines

## Borrowing state machine

```mermaid
stateDiagram-v2
    [*] --> PENDING: create request
    PENDING --> APPROVED: owner approve
    PENDING --> REJECTED: owner reject
    PENDING --> CANCELLED: borrower cancel
    APPROVED --> ACTIVE: owner handover
    APPROVED --> REJECTED: overlapping request causes bulk reject
    ACTIVE --> RETURN_REQUESTED: borrower request_return
    ACTIVE --> OVERDUE: due date past
    OVERDUE --> RETURN_REQUESTED: borrower request_return
    RETURN_REQUESTED --> COMPLETED: owner confirm_return
    COMPLETED --> [*]
    REJECTED --> [*]
    CANCELLED --> [*]
```

Statuses `PENDING`, `APPROVED`, `REJECTED`, `ACTIVE`, `RETURN_REQUESTED`, `COMPLETED`, `CANCELLED`, `OVERDUE` are declared in `server/src/models/BorrowRequest.js`.

## Transition rules

Rules are in `TRANSITION_RULES` in `requestController.js`.

| Transition | Actor | Precondition | Fields changed |
|---|---|---|---|
| PENDING→APPROVED | Owner | No conflicting blocking period | `status=APPROVED`; overlapping pending requests bulk-rejected |
| PENDING→REJECTED | Owner | PENDING | `status=REJECTED` |
| APPROVED→ACTIVE | Owner | No other active loan | `status=ACTIVE`, `handoverAt=now`, resource `borrowed` |
| ACTIVE/OVERDUE→RETURN_REQUESTED | Borrower | ACTIVE or OVERDUE | status and return timestamps |
| RETURN_REQUESTED→COMPLETED | Owner | RETURN_REQUESTED | status/completion timestamps, availability recalculation |
| PENDING→CANCELLED | Borrower | PENDING | `status=CANCELLED` |

Invalid actor, invalid action and invalid current state return 403 or 409.

## Conflict detection

`findOverlappingBooking()` searches blocking statuses and intervals where:

```text
existing.startDate <= requested.endDate
AND existing.endDate >= requested.startDate
```

Blocking statuses exclude `PENDING`, `REJECTED`, `CANCELLED`, `COMPLETED`. Example: existing `ACTIVE` 2026-12-20 to 2026-12-24 blocks a request for 2026-12-23 to 2026-12-26. Adjacent dates do not overlap.

The approve action rechecks conflicts excluding the approved request itself. Pending duplicate checking uses the same interval logic for a specific borrower/resource.

## Resource availability

`recalculateResourceAvailability()`:

1. Leaves `unavailable` unchanged.
2. Sets `borrowed` if any `ACTIVE`, `RETURN_REQUESTED`, or `OVERDUE` request exists.
3. Otherwise sets `borrowed` if an `APPROVED` request includes today's UTC date.
4. Otherwise sets `available`.

Approval recalculates availability, handover forces borrowed, confirmation recalculates, and overdue promotion does not immediately recalculate availability. Handover/listing updates perform direct saves.

## Return lifecycle

`request_return` is intentionally separated from `confirm_return`. The borrower initiates and the owner confirms physical receipt. The notification is created after the request is saved. Confirmation creates borrower notification and recalculates availability.

## Reminder scheduling

`runReminderCheck()`:

- Runs once at startup and on a configurable UTC cron, default `*/15 * * * *`.
- Promotes `ACTIVE` requests with `endDate < today UTC` to `OVERDUE`.
- Checks `ACTIVE`/`OVERDUE` only.
- Tomorrow: `UPCOMING_RETURN`.
- Today: `DUE_TODAY`.
- Past: `OVERDUE` to borrower and owner.

Duplicate keys combine request, recipient and type. `remindersSent` also prevents repeated emissions. The service has an in-process `reminderRunInProgress` flag, but this prevents only overlap inside one process.

## Concurrency risks

- Conflict check and request/approval save are separate operations.
- There is no MongoDB transaction for approval, bulk rejection and availability recalculation.
- There is no compound unique/booking-lock index.
- Multiple server instances could both run reminders; unique notification key is the strongest duplicate guard.
- Concurrent resource updates can race availability.
- Multi-server cron runs will execute independently unless scheduled once centrally.
