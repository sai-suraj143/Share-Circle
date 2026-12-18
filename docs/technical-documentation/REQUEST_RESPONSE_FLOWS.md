# Request-Response Flow Diagrams

## Authentication

```mermaid
sequenceDiagram
    actor Student
    participant UI as AuthDialog
    participant API as /api/auth
    participant Auth as authController
    participant DB as MongoDB

    Student->>UI: Submit login/register
    UI->>API: POST credentials/payload
    API->>Auth: login or register
    Auth->>DB: find/create User
    DB-->>Auth: User or duplicate/missing
    Auth-->>UI: 200/201 token + public profile
    UI->>UI: localStorage.setItem("sharecircle_jwt")
    UI-->>Student: Open authenticated UI
```

## Resource creation

```mermaid
sequenceDiagram
    actor Owner
    participant UI as ListResourcePage
    participant API as /api/resources
    participant Auth as requireAuth
    participant Controller as resourceController
    participant DB as MongoDB

    Owner->>UI: Submit valid listing
    UI->>API: POST JSON + Bearer JWT
    API->>Auth: jwt.verify, load User
    Auth-->>API: req.user
    API->>Controller: createResource
    Controller->>Controller: validate payload
    Controller->>DB: Resource.create(owner=req.user)
    DB-->>Controller: created Resource
    Controller->>DB: find/populate owner
    Controller-->>UI: 201 serialized resource
```

## Search

```mermaid
flowchart LR
    User -->|type text| DiscoverPage
    DiscoverPage -->|220 ms debounce| api.getResources
    api.getResources -->|category/search/status query| ResourcesRoute
    ResourcesRoute -->|listResources| MongoDB
    MongoDB -->|all matching docs| ResourcesRoute
    ResourcesRoute -->|populated resources/meta| React
    React --> ResourceCards
```

## AI-powered search

**NOT IMPLEMENTED.** There is no AI interpretation, no Gemini call and no structured natural-language search endpoint. The implemented search is the regex/enum flow above.

## AI listing assistant

**NOT IMPLEMENTED.** `ListResourcePage.jsx` accepts direct user input and does not call any AI endpoint.

## Borrowing request

```mermaid
sequenceDiagram
    actor Borrower
    participant UI as ResourceDetailPage
    participant API as /api/requests
    participant Auth as requireAuth
    participant Controller as requestController
    participant DB as MongoDB

    Borrower->>UI: Choose dates and submit
    UI->>API: POST resourceId/startDate/endDate/note
    API->>Auth: Validate JWT
    Auth-->>Controller: req.user
    Controller->>DB: find Resource
    Controller->>Controller: validate owner/dates/duration
    Controller->>DB: find overlapping blocking request
    DB-->>Controller: no overlap
    Controller->>DB: find overlapping PENDING duplicate
    DB-->>Controller: no duplicate
    Controller->>DB: create PENDING BorrowRequest
    DB-->>UI: 201 serialized request
```

## Booking conflict checking

```mermaid
flowchart TD
    A[Parse UTC dates] --> B{Past/start >= end?}
    B -->|yes| E400[400 validation error]
    B -->|no| C{Duration <= maxLoanDays?}
    C -->|no| E400
    C -->|yes| D[Query APPROVED, ACTIVE, RETURN_REQUESTED, OVERDUE]
    D --> E{startDate <= requestedEnd AND endDate >= requestedStart?}
    E -->|yes| E409[409 overlapping period]
    E -->|no| F[Check same borrower overlapping PENDING]
    F --> G{duplicate?}
    G -->|yes| E409
    G -->|no| H[Create PENDING]
```

## Owner approval

```mermaid
sequenceDiagram
    actor Owner
    participant UI as MyActivityPage
    participant API as PATCH status
    participant Controller
    participant DB as MongoDB

    Owner->>UI: Approve
    UI->>API: action=approve
    API->>Controller: requireAuth + transition
    Controller->>DB: load request/resource
    Controller->>DB: recheck blocking overlap
    Controller->>DB: set APPROVED
    Controller->>DB: reject overlapping PENDING requests
    Controller->>DB: recalculate Resource status
    Controller-->>UI: 200 updated request
```

## Handover

```mermaid
sequenceDiagram
    actor Owner
    participant Controller
    participant DB as MongoDB
    Owner->>Controller: action=handover
    Controller->>Controller: verify owner and APPROVED state
    Controller->>DB: check no other active loan
    Controller->>DB: set Resource.borrowed
    Controller->>DB: set request ACTIVE and handoverAt
    Controller-->>Owner: 200 request
```

## Borrower return initiation

```mermaid
sequenceDiagram
    actor Borrower
    participant UI
    participant Controller
    participant DB as MongoDB
    participant Notify as Notification

    Borrower->>UI: Initiate Return
    UI->>Controller: action=request_return
    Controller->>Controller: verify borrower + ACTIVE/OVERDUE
    Controller->>DB: set RETURN_REQUESTED/timestamps
    Controller->>Notify: create RETURN_INITIATED
    Notify->>Notify: unique dedupeKey prevents duplicate
    Controller-->>UI: 200 updated request
```

## Owner return confirmation

```mermaid
sequenceDiagram
    actor Owner
    participant Controller
    participant DB as MongoDB
    Owner->>Controller: action=confirm_return
    Controller->>Controller: verify owner + RETURN_REQUESTED
    Controller->>DB: set COMPLETED/timestamps
    Controller->>DB: recalculate availability
    Controller->>DB: create RETURN_CONFIRMED notification
    DB-->>Controller: result
    Controller-->>Owner: 200 updated request
```

## Reminder generation

```mermaid
sequenceDiagram
    participant Cron as node-cron
    participant Service as reminderService
    participant DB as MongoDB
    participant Notify as Notification

    Cron->>Service: run every 15 min
    Service->>DB: promote ACTIVE past due to OVERDUE
    Service->>DB: find ACTIVE/OVERDUE
    loop each request
        Service->>Service: classify tomorrow/today/past
        Service->>Notify: create with dedupeKey
        Notify-->>Service: created or duplicate
        Service->>DB: add remindersSent key
    end
```

## Notification retrieval and read

```mermaid
sequenceDiagram
    actor Student
    participant UI as NotificationBell
    participant API
    participant Controller
    participant DB as MongoDB

    UI->>API: GET /api/notifications
    Controller->>DB: newest 50 + unread count
    DB-->>UI: notifications/unreadCount
    Student->>UI: Mark one/all read
    UI->>API: PATCH read endpoint
    Controller->>DB: update recipient-owned notification(s)
    DB-->>UI: updated notification/count
```
