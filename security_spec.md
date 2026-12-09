# Security Specification — 진서의 하루 (Firestore Rules TDD)

## 1. Data Invariants

1. **Master Source of Truth**: Every planner root document resides at `/planners/{ownerId}` where `ownerId == request.auth.uid` and `request.auth.token.email_verified == true`.
2. **Master Gate Relational Sync**: Every subcollection document (`blocks`, `dailyTodos`, `completions`, `praiseNotes`, `coupons`) MUST verify parent `/planners/{ownerId}` existence and ownership via `get()` on create/update/delete, and `resource.data.ownerId == request.auth.uid` on `list`.
3. **Strict Keys & No Shadow Fields**: All `create` operations enforce `keys().hasAll(...) && keys().hasOnly(...)`; all `update` operations enforce action-based `affectedKeys().hasOnly(...)`.
4. **Path Variable Hardening**: Every single-document target (`get`, `create`, `update`, `delete`) validates `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
5. **Immutable Identity & Server Timestamps**: `ownerId` and `createdAt` are immutable after creation; `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
6. **Terminal State Locking**: Once a `DailyTodo` reaches `status == 'completed'`, no subsequent updates are allowed.
7. **Bounded Arrays**: `ScheduleBlock.excludedDates` is strictly bounded to `.size() <= 30` with element type checks.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)

1. **Unauthenticated Read**: `GET /planners/userA` with `auth == null`.
2. **Cross-Tenant Read (PII / Data Leak)**: `GET /planners/userA` authenticated as `userB`.
3. **Unverified Email Write**: `CREATE /planners/userA` with `email_verified: false`.
4. **Identity Spoofing**: `CREATE /planners/userA/blocks/blk1` with `{ ownerId: "userB", ... }`.
5. **Shadow Field Injection**: `CREATE /planners/userA` with an extra ghost key `{ isAdmin: true }`.
6. **ID Poisoning**: `CREATE /planners/userA/blocks/bad..id/with$chars` (fails `isValidId`).
7. **Orphaned Subcollection Write**: `CREATE /planners/userA/blocks/blk1` when `/planners/userA` does not exist.
8. **Client Timestamp Spoofing**: `CREATE /planners/userA/praiseNotes/n1` with client-forged `createdAt` (`!= request.time`).
9. **Immutable Field Tampering**: `UPDATE /planners/userA` attempting to alter `ownerId` or `createdAt`.
10. **Terminal State Violation**: `UPDATE /planners/userA/dailyTodos/t1` when existing `status == 'completed'`.
11. **Value / Size Poisoning**: `CREATE /planners/userA/praiseNotes/n1` with `bonusStickers: 999` or 500-char `message`.
12. **Unbounded Array / Invalid Element**: `CREATE /planners/userA/blocks/blk1` with `excludedDates` having >30 items or non-string element `[123]`.
