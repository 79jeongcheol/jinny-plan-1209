/**
 * Security TDD Specification for `firestore.rules` (Dirty Dozen Verification Matrix).
 * All 12 adversarial payloads listed below MUST evaluate to PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  authUid: string | null;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read of planner root',
    operation: 'get',
    path: '/planners/userA',
    authUid: null,
    emailVerified: false,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-tenant read by another authenticated user',
    operation: 'get',
    path: '/planners/userA',
    authUid: 'userB',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Write with unverified email token',
    operation: 'create',
    path: '/planners/userA',
    authUid: 'userA',
    emailVerified: false,
    payload: { ownerId: 'userA', childName: '진서' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity spoofing via mismatched ownerId',
    operation: 'create',
    path: '/planners/userA/blocks/blk-1',
    authUid: 'userA',
    emailVerified: true,
    payload: { ownerId: 'userB', title: '숙제' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow field injection (isAdmin ghost key)',
    operation: 'create',
    path: '/planners/userA',
    authUid: 'userA',
    emailVerified: true,
    payload: { ownerId: 'userA', childName: '진서', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Document ID poisoning with illegal characters',
    operation: 'create',
    path: '/planners/userA/blocks/invalid$id!123',
    authUid: 'userA',
    emailVerified: true,
    payload: { ownerId: 'userA', title: '숙제' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Orphaned subcollection write without parent planner doc',
    operation: 'create',
    path: '/planners/userNoParent/blocks/blk-1',
    authUid: 'userNoParent',
    emailVerified: true,
    payload: { ownerId: 'userNoParent', title: '숙제' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-forged createdAt timestamp instead of request.time',
    operation: 'create',
    path: '/planners/userA/praiseNotes/note-1',
    authUid: 'userA',
    emailVerified: true,
    payload: { ownerId: 'userA', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable field tampering on update (ownerId / createdAt)',
    operation: 'update',
    path: '/planners/userA',
    authUid: 'userA',
    emailVerified: true,
    payload: { ownerId: 'userB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Terminal state violation updating completed DailyTodo',
    operation: 'update',
    path: '/planners/userA/dailyTodos/todo-completed',
    authUid: 'userA',
    emailVerified: true,
    payload: { status: 'running' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value/size poisoning on PraiseNote bonusStickers and message',
    operation: 'create',
    path: '/planners/userA/praiseNotes/note-2',
    authUid: 'userA',
    emailVerified: true,
    payload: { ownerId: 'userA', bonusStickers: 999, message: 'x'.repeat(500) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unbounded or wrong-type excludedDates array on ScheduleBlock',
    operation: 'create',
    path: '/planners/userA/blocks/blk-2',
    authUid: 'userA',
    emailVerified: true,
    payload: { ownerId: 'userA', excludedDates: [12345] },
    expected: 'PERMISSION_DENIED',
  },
];
