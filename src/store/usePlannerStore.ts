import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  COLOR_ORDER,
  createDefaultBlocks,
  createInitialAppState,
  MASCOT_STAGES,
  STICKER_ORDER,
  TODO_COMPLETION_VOICE_MESSAGES,
} from '../constants';
import {
  AlarmSettings,
  AppState,
  CelebrationPayload,
  ColorKey,
  CompletionEntry,
  DailyTodoItem,
  PraiseNote,
  ProjectedBlock,
  RepeatRule,
  RewardCoupon,
  ScheduleBlock,
  StickerKey,
} from '../types';
import { addDays, formatDateKey, projectBlocksForDate } from '../utils/timeUtils';
import {
  auth,
  db,
  ensureAnonymousAuth,
  handleFirestoreError,
  OperationType,
} from '../firebase';

const LEGACY_STORAGE_KEY = 'donggle_timetable_state_v1';
const STORAGE_KEY = 'jinseo_day_state_v2';
const FAMILY_CODE_STORAGE_KEY = 'jinseo_family_code_v1';
export const DEFAULT_FAMILY_CODE = 'jinseo-family-home';

export type CloudSyncStatus =
  | 'connecting'
  | 'synced'
  | 'needs_anonymous_auth'
  | 'unauthorized_domain'
  | 'offline'
  | 'error';

export function isValidFamilyCode(code: string): boolean {
  return /^[a-zA-Z0-9_-]{6,64}$/.test(code);
}

function loadInitialFamilyCode(): string {
  if (typeof window === 'undefined') return DEFAULT_FAMILY_CODE;
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('family')?.trim();
    if (fromUrl && isValidFamilyCode(fromUrl)) {
      window.localStorage.setItem(FAMILY_CODE_STORAGE_KEY, fromUrl);
      params.delete('family');
      const nextSearch = params.toString();
      const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', cleanUrl);
      return fromUrl;
    }
    const stored = window.localStorage.getItem(FAMILY_CODE_STORAGE_KEY)?.trim();
    if (stored && isValidFamilyCode(stored)) {
      return stored;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_FAMILY_CODE;
}

function loadInitialState(): AppState {
  if (typeof window === 'undefined') return createInitialAppState();
  try {
    if (window.localStorage.getItem(LEGACY_STORAGE_KEY)) {
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialAppState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || !Array.isArray(parsed.blocks)) {
      return createInitialAppState();
    }
    const fallback = createInitialAppState();
    return {
      ...fallback,
      ...parsed,
      blocks: parsed.blocks.map((b) => ({
        ...b,
        alarmEnabled: typeof b.alarmEnabled === 'boolean' ? b.alarmEnabled : true,
      })),
      dailyTodos: Array.isArray(parsed.dailyTodos) ? parsed.dailyTodos : [],
      todoVoiceCount:
        typeof parsed.todoVoiceCount === 'number' && parsed.todoVoiceCount >= 0
          ? parsed.todoVoiceCount
          : 0,
      alarmSettings: {
        ...fallback.alarmSettings,
        ...(parsed.alarmSettings || {}),
      },
    };
  } catch {
    return createInitialAppState();
  }
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

function toCompletionDocId(blockId: string, originDate: string): string {
  return sanitizeId(`${blockId}__${originDate}`);
}

function clampString(val: string | undefined, max: number, fallback = ''): string {
  const trimmed = (val ?? '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, max);
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return new Date().toISOString();
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) {
    return val.toMillis();
  }
  if (typeof val === 'string') {
    const ms = Date.parse(val);
    return Number.isNaN(ms) ? 0 : ms;
  }
  return 0;
}

export function computeLevelFromStickers(totalStickers: number, stickersPerLevel: number): number {
  const safePerLevel = Math.max(1, stickersPerLevel);
  const rawLevel = Math.floor(totalStickers / safePerLevel) + 1;
  return Math.min(MASCOT_STAGES.length, Math.max(1, rawLevel));
}

export function usePlannerStore() {
  const [state, setState] = useState<AppState>(loadInitialState);
  const stateRef = useRef<AppState>(state);
  stateRef.current = state;

  const [familyCode, setFamilyCode] = useState<string>(loadInitialFamilyCode);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('connecting');
  const [syncAttempt, setSyncAttempt] = useState(0);

  const reportFirestoreError = useCallback(
    (err: unknown, op: OperationType, path: string | null) => {
      try {
        handleFirestoreError(err, op, path);
      } catch {
        // Keep app running seamlessly in local mode instead of hard-crashing child's screen
        setCloudSyncStatus('error');
      }
    },
    []
  );

  // Always cache locally for instant startup and offline reliability
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  // Silent background anonymous authentication (no login screen ever shown)
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      if (!active) return;
      setUser(firebaseUser);
      setAuthReady(true);
    });

    const connectAnon = async () => {
      setCloudSyncStatus('connecting');
      const res = await ensureAnonymousAuth();
      if (!active) return;
      if (res.status === 'ok') {
        setUser(res.user);
        setAuthReady(true);
      } else {
        setAuthReady(true);
        setCloudSyncStatus(res.status);
      }
    };

    void connectAnon();

    return () => {
      active = false;
      unsub();
    };
  }, [syncAttempt]);

  // Retry sync when browser comes back online
  useEffect(() => {
    const onOnline = () => {
      if (!user) {
        setSyncAttempt((n) => n + 1);
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [user]);

  const retryCloudSync = useCallback(() => {
    setSyncAttempt((n) => n + 1);
  }, []);

  const updateFamilyCode = useCallback((nextCodeRaw: string): { ok: boolean; error?: string } => {
    const trimmed = nextCodeRaw.trim();
    if (!isValidFamilyCode(trimmed)) {
      return {
        ok: false,
        error: '코드는 영문, 숫자, 하이픈(-), 밑줄(_)로 6~64자 이내로 입력해 주세요.',
      };
    }
    try {
      window.localStorage.setItem(FAMILY_CODE_STORAGE_KEY, trimmed);
    } catch {
      // ignore
    }
    setFamilyCode(trimmed);
    return { ok: true };
  }, []);

  // Initialize family room if absent, then subscribe to 6 live Firestore listeners
  useEffect(() => {
    if (!authReady || !user || !isValidFamilyCode(familyCode)) return;

    let cancelled = false;
    const unsubscribes: Array<() => void> = [];
    const familyPath = `families/${familyCode}`;
    const familyRef = doc(db, 'families', familyCode);

    const setupFamilySync = async () => {
      setCloudSyncStatus('connecting');

      try {
        const snap = await getDoc(familyRef);
        if (cancelled) return;

        if (!snap.exists()) {
          // Create parent family document FIRST so hasParentFamily() passes on subcollections
          const local = stateRef.current;
          const safePin = /^\d{4}$/.test(local.parentPin) ? local.parentPin : '1234';
          await setDoc(familyRef, {
            familyId: familyCode,
            childName: clampString(local.childName, 30, '진서'),
            stickersPerLevel: Math.max(3, Math.min(30, Math.round(local.stickersPerLevel || 6))),
            todoVoiceCount: Math.max(0, Math.min(100000, Math.round(local.todoVoiceCount || 0))),
            parentPin: safePin,
            alarmEnabled: Boolean(local.alarmSettings.enabled),
            melodyEnabled: Boolean(local.alarmSettings.melodyEnabled),
            voiceEnabled: Boolean(local.alarmSettings.voiceEnabled),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          if (cancelled) return;

          // Migrate existing local records or default coupons cleanly into subcollections
          const batch = writeBatch(db);
          let hasBatchWrites = false;

          for (const b of local.blocks.slice(0, 100)) {
            const bId = sanitizeId(b.id);
            batch.set(doc(db, 'families', familyCode, 'blocks', bId), {
              familyId: familyCode,
              title: clampString(b.title, 60, '일정'),
              startMinutes: Math.max(0, Math.min(1439, Math.round(b.startMinutes))),
              endMinutes: Math.max(0, Math.min(1440, Math.round(b.endMinutes))),
              crossesMidnight: Boolean(b.crossesMidnight),
              color: b.color,
              sticker: b.sticker,
              repeat: b.repeat,
              date: b.date && /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : '',
              memo: clampString(b.memo, 120, ''),
              alarmEnabled: Boolean(b.alarmEnabled),
              excludedDates: (b.excludedDates || [])
                .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
                .slice(0, 30),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            hasBatchWrites = true;
          }

          for (const c of Object.values(local.completions).slice(0, 150)) {
            const bId = sanitizeId(c.blockId);
            const cDocId = toCompletionDocId(bId, c.originDate);
            if (!/^\d{4}-\d{2}-\d{2}$/.test(c.originDate)) continue;
            batch.set(doc(db, 'families', familyCode, 'completions', cDocId), {
              familyId: familyCode,
              blockId: bId,
              originDate: c.originDate,
              completedAt: clampString(c.completedAt, 40, new Date().toISOString()),
              sticker: c.sticker,
              title: clampString(c.title, 60, '완료한 일정'),
              color: c.color,
              createdAt: serverTimestamp(),
            });
            hasBatchWrites = true;
          }

          const couponsToSeed =
            local.coupons.length > 0 ? local.coupons : createInitialAppState().coupons;
          const usedCouponsToUpdate: RewardCoupon[] = [];
          for (const cp of couponsToSeed.slice(0, 50)) {
            const cpId = sanitizeId(cp.id);
            batch.set(doc(db, 'families', familyCode, 'coupons', cpId), {
              familyId: familyCode,
              title: clampString(cp.title, 60, '보상 쿠폰'),
              description: clampString(cp.description, 120, ''),
              requiredStickers: Math.max(1, Math.min(1000, Math.round(cp.requiredStickers))),
              used: false,
              usedAt: '',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            hasBatchWrites = true;
            if (cp.used) {
              usedCouponsToUpdate.push({ ...cp, id: cpId });
            }
          }

          const thankedNotesToUpdate: PraiseNote[] = [];
          for (const note of local.praiseNotes.slice(0, 50)) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(note.targetDate)) continue;
            const nId = sanitizeId(note.id);
            batch.set(doc(db, 'families', familyCode, 'praiseNotes', nId), {
              familyId: familyCode,
              targetDate: note.targetDate,
              author: clampString(note.author, 20, '엄마'),
              message: clampString(note.message, 300, '참 잘했어요!'),
              bonusStickers: Math.max(0, Math.min(3, Math.round(note.bonusStickers || 0))),
              childThanked: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            hasBatchWrites = true;
            if (note.childThanked) {
              thankedNotesToUpdate.push({ ...note, id: nId });
            }
          }

          const todosToAdvance: DailyTodoItem[] = [];
          for (const todo of local.dailyTodos.slice(0, 100)) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(todo.date)) continue;
            const tId = sanitizeId(todo.id);
            batch.set(doc(db, 'families', familyCode, 'dailyTodos', tId), {
              familyId: familyCode,
              date: todo.date,
              title: clampString(todo.title, 60, '할 일'),
              status: 'pending',
              color: todo.color,
              sticker: todo.sticker,
              startedAt: '',
              startDate: '',
              startMinutes: -1,
              endedAt: '',
              endMinutes: -1,
              crossesMidnight: false,
              adjustedToTenMin: false,
              linkedBlockId: '',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            hasBatchWrites = true;
            if (todo.status === 'running' || todo.status === 'completed') {
              todosToAdvance.push({ ...todo, id: tId });
            }
          }

          if (hasBatchWrites) {
            await batch.commit();
          }

          if (cancelled) return;

          for (const cp of usedCouponsToUpdate) {
            await updateDoc(doc(db, 'families', familyCode, 'coupons', cp.id), {
              used: true,
              usedAt: clampString(cp.usedAt, 40, new Date().toISOString()),
              updatedAt: serverTimestamp(),
            });
          }
          for (const note of thankedNotesToUpdate) {
            await updateDoc(doc(db, 'families', familyCode, 'praiseNotes', note.id), {
              childThanked: true,
              updatedAt: serverTimestamp(),
            });
          }
          for (const todo of todosToAdvance) {
            const todoRef = doc(db, 'families', familyCode, 'dailyTodos', todo.id);
            const safeStartDate =
              todo.startDate && /^\d{4}-\d{2}-\d{2}$/.test(todo.startDate)
                ? todo.startDate
                : todo.date;
            const safeStartMin =
              typeof todo.startMinutes === 'number'
                ? Math.max(0, Math.min(1439, Math.round(todo.startMinutes)))
                : 0;
            await updateDoc(todoRef, {
              status: 'running',
              startedAt: clampString(todo.startedAt, 40, new Date().toISOString()),
              startDate: safeStartDate,
              startMinutes: safeStartMin,
              updatedAt: serverTimestamp(),
            });
            if (todo.status === 'completed') {
              await updateDoc(todoRef, {
                status: 'completed',
                endedAt: clampString(todo.endedAt, 40, new Date().toISOString()),
                endMinutes:
                  typeof todo.endMinutes === 'number'
                    ? Math.max(0, Math.min(1440, Math.round(todo.endMinutes)))
                    : Math.min(1440, safeStartMin + 10),
                crossesMidnight: Boolean(todo.crossesMidnight),
                adjustedToTenMin: Boolean(todo.adjustedToTenMin),
                linkedBlockId: sanitizeId(todo.linkedBlockId || `blk-todo-${todo.id}`),
                updatedAt: serverTimestamp(),
              });
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          reportFirestoreError(err, OperationType.WRITE, familyPath);
        }
        return;
      }

      if (cancelled) return;

      // 1. Family Profile listener
      unsubscribes.push(
        onSnapshot(
          familyRef,
          (docSnap) => {
            if (!docSnap.exists()) return;
            const data = docSnap.data();
            setState((prev) => ({
              ...prev,
              childName: typeof data.childName === 'string' ? data.childName : prev.childName,
              stickersPerLevel:
                typeof data.stickersPerLevel === 'number'
                  ? data.stickersPerLevel
                  : prev.stickersPerLevel,
              todoVoiceCount:
                typeof data.todoVoiceCount === 'number'
                  ? data.todoVoiceCount
                  : prev.todoVoiceCount,
              parentPin: typeof data.parentPin === 'string' ? data.parentPin : prev.parentPin,
              alarmSettings: {
                enabled:
                  typeof data.alarmEnabled === 'boolean'
                    ? data.alarmEnabled
                    : prev.alarmSettings.enabled,
                melodyEnabled:
                  typeof data.melodyEnabled === 'boolean'
                    ? data.melodyEnabled
                    : prev.alarmSettings.melodyEnabled,
                voiceEnabled:
                  typeof data.voiceEnabled === 'boolean'
                    ? data.voiceEnabled
                    : prev.alarmSettings.voiceEnabled,
              },
            }));
            setCloudSyncStatus('synced');
          },
          (err) => reportFirestoreError(err, OperationType.GET, familyPath)
        )
      );

      // 2. Schedule Blocks listener
      const blocksPath = `families/${familyCode}/blocks`;
      unsubscribes.push(
        onSnapshot(
          query(
            collection(db, 'families', familyCode, 'blocks'),
            where('familyId', '==', familyCode),
            limit(200)
          ),
          (snap) => {
            const nextBlocks: ScheduleBlock[] = snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                title: String(data.title || ''),
                startMinutes: Number(data.startMinutes ?? 0),
                endMinutes: Number(data.endMinutes ?? 60),
                crossesMidnight: Boolean(data.crossesMidnight),
                color: (data.color as ColorKey) || 'coral',
                sticker: (data.sticker as StickerKey) || 'star',
                repeat: (data.repeat as RepeatRule) || 'once',
                date: typeof data.date === 'string' && data.date.length === 10 ? data.date : undefined,
                memo: typeof data.memo === 'string' ? data.memo : '',
                alarmEnabled: typeof data.alarmEnabled === 'boolean' ? data.alarmEnabled : true,
                excludedDates: Array.isArray(data.excludedDates) ? data.excludedDates : [],
              };
            });
            setState((prev) => ({ ...prev, blocks: nextBlocks }));
          },
          (err) => reportFirestoreError(err, OperationType.LIST, blocksPath)
        )
      );

      // 3. Daily Todos listener
      const todosPath = `families/${familyCode}/dailyTodos`;
      unsubscribes.push(
        onSnapshot(
          query(
            collection(db, 'families', familyCode, 'dailyTodos'),
            where('familyId', '==', familyCode),
            limit(200)
          ),
          (snap) => {
            const itemsWithOrder = snap.docs.map((d) => {
              const data = d.data();
              const item: DailyTodoItem = {
                id: d.id,
                date: String(data.date || ''),
                title: String(data.title || ''),
                status: (data.status as DailyTodoItem['status']) || 'pending',
                color: (data.color as ColorKey) || 'coral',
                sticker: (data.sticker as StickerKey) || 'star',
                startedAt:
                  typeof data.startedAt === 'string' && data.startedAt.length > 0
                    ? data.startedAt
                    : undefined,
                startDate:
                  typeof data.startDate === 'string' && data.startDate.length === 10
                    ? data.startDate
                    : undefined,
                startMinutes:
                  typeof data.startMinutes === 'number' && data.startMinutes >= 0
                    ? data.startMinutes
                    : undefined,
                endedAt:
                  typeof data.endedAt === 'string' && data.endedAt.length > 0
                    ? data.endedAt
                    : undefined,
                endMinutes:
                  typeof data.endMinutes === 'number' && data.endMinutes >= 0
                    ? data.endMinutes
                    : undefined,
                crossesMidnight: Boolean(data.crossesMidnight),
                adjustedToTenMin: Boolean(data.adjustedToTenMin),
                linkedBlockId:
                  typeof data.linkedBlockId === 'string' && data.linkedBlockId.length > 0
                    ? data.linkedBlockId
                    : undefined,
              };
              return { item, order: toMillis(data.createdAt) };
            });
            itemsWithOrder.sort((a, b) => a.order - b.order);
            setState((prev) => ({ ...prev, dailyTodos: itemsWithOrder.map((x) => x.item) }));
          },
          (err) => reportFirestoreError(err, OperationType.LIST, todosPath)
        )
      );

      // 4. Completions (Stickers) listener
      const completionsPath = `families/${familyCode}/completions`;
      unsubscribes.push(
        onSnapshot(
          query(
            collection(db, 'families', familyCode, 'completions'),
            where('familyId', '==', familyCode),
            limit(500)
          ),
          (snap) => {
            const nextMap: Record<string, CompletionEntry> = {};
            snap.docs.forEach((d) => {
              const data = d.data();
              const blockId = String(data.blockId || '');
              const originDate = String(data.originDate || '');
              const instanceKey = `${blockId}::${originDate}`;
              nextMap[instanceKey] = {
                instanceKey,
                blockId,
                originDate,
                completedAt: String(data.completedAt || new Date().toISOString()),
                sticker: (data.sticker as StickerKey) || 'star',
                title: String(data.title || ''),
                color: (data.color as ColorKey) || 'coral',
              };
            });
            setState((prev) => ({ ...prev, completions: nextMap }));
          },
          (err) => reportFirestoreError(err, OperationType.LIST, completionsPath)
        )
      );

      // 5. Praise Notes listener
      const praisePath = `families/${familyCode}/praiseNotes`;
      unsubscribes.push(
        onSnapshot(
          query(
            collection(db, 'families', familyCode, 'praiseNotes'),
            where('familyId', '==', familyCode),
            limit(200)
          ),
          (snap) => {
            const notesWithOrder = snap.docs.map((d) => {
              const data = d.data();
              const note: PraiseNote = {
                id: d.id,
                targetDate: String(data.targetDate || ''),
                createdAt: toIsoString(data.createdAt),
                author: String(data.author || '엄마'),
                message: String(data.message || ''),
                bonusStickers: Number(data.bonusStickers ?? 0),
                childThanked: Boolean(data.childThanked),
              };
              return { note, order: toMillis(data.createdAt) };
            });
            notesWithOrder.sort((a, b) => b.order - a.order);
            setState((prev) => ({ ...prev, praiseNotes: notesWithOrder.map((x) => x.note) }));
          },
          (err) => reportFirestoreError(err, OperationType.LIST, praisePath)
        )
      );

      // 6. Reward Coupons listener
      const couponsPath = `families/${familyCode}/coupons`;
      unsubscribes.push(
        onSnapshot(
          query(
            collection(db, 'families', familyCode, 'coupons'),
            where('familyId', '==', familyCode),
            limit(100)
          ),
          (snap) => {
            const nextCoupons: RewardCoupon[] = snap.docs
              .map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  title: String(data.title || ''),
                  description: String(data.description || ''),
                  requiredStickers: Number(data.requiredStickers ?? 10),
                  used: Boolean(data.used),
                  usedAt:
                    typeof data.usedAt === 'string' && data.usedAt.length > 0
                      ? data.usedAt
                      : undefined,
                };
              })
              .sort((a, b) => a.requiredStickers - b.requiredStickers);
            setState((prev) => ({ ...prev, coupons: nextCoupons }));
          },
          (err) => reportFirestoreError(err, OperationType.LIST, couponsPath)
        )
      );
    };

    void setupFamilySync();

    return () => {
      cancelled = true;
      unsubscribes.forEach((u) => u());
    };
  }, [authReady, user, familyCode, reportFirestoreError]);

  const canWriteCloud = Boolean(user && cloudSyncStatus === 'synced');

  const totalStickers = useMemo(() => {
    const completionCount = Object.keys(state.completions).length;
    const bonusCount = state.praiseNotes.reduce((sum, n) => sum + (n.bonusStickers || 0), 0);
    return completionCount + bonusCount;
  }, [state.completions, state.praiseNotes]);

  const currentLevel = useMemo(
    () => computeLevelFromStickers(totalStickers, state.stickersPerLevel),
    [totalStickers, state.stickersPerLevel]
  );

  const currentStage = MASCOT_STAGES[currentLevel - 1] || MASCOT_STAGES[0];
  const isMaxLevel = currentLevel >= MASCOT_STAGES.length;
  const currentLevelBase = (currentLevel - 1) * state.stickersPerLevel;
  const nextLevelThreshold = currentLevel * state.stickersPerLevel;
  const stickersIntoLevel = isMaxLevel
    ? state.stickersPerLevel
    : Math.max(0, totalStickers - currentLevelBase);
  const stickersToNextLevel = isMaxLevel ? 0 : Math.max(0, nextLevelThreshold - totalStickers);

  const streakDays = useMemo(() => {
    const todayKey = formatDateKey(new Date());
    let streak = 0;
    for (let i = 0; i < 60; i++) {
      const dKey = addDays(todayKey, -i);
      const hasAny = Object.values(state.completions).some((c) => c.originDate === dKey);
      if (hasAny) {
        streak++;
      } else if (i > 0) {
        break;
      }
    }
    return streak;
  }, [state.completions]);

  const upsertBlock = useCallback(
    (block: ScheduleBlock) => {
      const safeId = sanitizeId(block.id);
      const safeBlock: ScheduleBlock = {
        ...block,
        id: safeId,
        title: clampString(block.title, 60, '일정'),
        startMinutes: Math.max(0, Math.min(1439, Math.round(block.startMinutes))),
        endMinutes: Math.max(0, Math.min(1440, Math.round(block.endMinutes))),
        memo: clampString(block.memo, 120, ''),
        excludedDates: (block.excludedDates || [])
          .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
          .slice(0, 30),
      };
      const exists = stateRef.current.blocks.some((b) => b.id === safeId);

      setState((prev) => {
        const nextBlocks = exists
          ? prev.blocks.map((b) => (b.id === safeId ? safeBlock : b))
          : [...prev.blocks, safeBlock];
        return { ...prev, blocks: nextBlocks };
      });

      if (canWriteCloud) {
        const path = `families/${familyCode}/blocks/${safeId}`;
        const ref = doc(db, 'families', familyCode, 'blocks', safeId);
        const commonFields = {
          title: safeBlock.title,
          startMinutes: safeBlock.startMinutes,
          endMinutes: safeBlock.endMinutes,
          crossesMidnight: Boolean(safeBlock.crossesMidnight),
          color: safeBlock.color,
          sticker: safeBlock.sticker,
          repeat: safeBlock.repeat,
          date:
            safeBlock.date && /^\d{4}-\d{2}-\d{2}$/.test(safeBlock.date) ? safeBlock.date : '',
          memo: safeBlock.memo || '',
          alarmEnabled: Boolean(safeBlock.alarmEnabled),
          excludedDates: safeBlock.excludedDates || [],
          updatedAt: serverTimestamp(),
        };

        void (async () => {
          try {
            if (exists) {
              await updateDoc(ref, commonFields);
            } else {
              await setDoc(ref, {
                familyId: familyCode,
                ...commonFields,
                createdAt: serverTimestamp(),
              });
            }
          } catch (err) {
            reportFirestoreError(err, exists ? OperationType.UPDATE : OperationType.CREATE, path);
          }
        })();
      }
    },
    [canWriteCloud, familyCode, reportFirestoreError]
  );

  const deleteBlock = useCallback(
    (blockId: string, onlyForDate?: string) => {
      const target = stateRef.current.blocks.find((b) => b.id === blockId);

      setState((prev) => {
        if (onlyForDate) {
          return {
            ...prev,
            blocks: prev.blocks
              .map((b) => {
                if (b.id !== blockId) return b;
                if (b.repeat === 'once') return b;
                const prevEx = b.excludedDates || [];
                return {
                  ...b,
                  excludedDates: prevEx.includes(onlyForDate) ? prevEx : [...prevEx, onlyForDate],
                };
              })
              .filter((b) => !(b.id === blockId && b.repeat === 'once')),
          };
        }
        return {
          ...prev,
          blocks: prev.blocks.filter((b) => b.id !== blockId),
        };
      });

      if (canWriteCloud && target) {
        const path = `families/${familyCode}/blocks/${blockId}`;
        const ref = doc(db, 'families', familyCode, 'blocks', blockId);

        void (async () => {
          try {
            if (onlyForDate && target.repeat !== 'once') {
              const prevEx = target.excludedDates || [];
              const nextEx = prevEx.includes(onlyForDate)
                ? prevEx
                : [...prevEx, onlyForDate].slice(0, 30);
              await updateDoc(ref, {
                excludedDates: nextEx,
                updatedAt: serverTimestamp(),
              });
            } else {
              await deleteDoc(ref);
            }
          } catch (err) {
            reportFirestoreError(
              err,
              onlyForDate && target.repeat !== 'once' ? OperationType.UPDATE : OperationType.DELETE,
              path
            );
          }
        })();
      }
    },
    [canWriteCloud, familyCode, reportFirestoreError]
  );

  const toggleBlockAlarm = useCallback(
    (blockId: string, enabled?: boolean) => {
      const target = stateRef.current.blocks.find((b) => b.id === blockId);
      const nextEnabled =
        typeof enabled === 'boolean' ? enabled : !(target ? target.alarmEnabled : true);

      setState((prev) => ({
        ...prev,
        blocks: prev.blocks.map((b) =>
          b.id === blockId ? { ...b, alarmEnabled: nextEnabled } : b
        ),
      }));

      if (canWriteCloud && target) {
        const path = `families/${familyCode}/blocks/${blockId}`;
        void (async () => {
          try {
            await updateDoc(doc(db, 'families', familyCode, 'blocks', blockId), {
              alarmEnabled: nextEnabled,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            reportFirestoreError(err, OperationType.UPDATE, path);
          }
        })();
      }
    },
    [canWriteCloud, familyCode, reportFirestoreError]
  );

  const setAllBlockAlarmsForIds = useCallback(
    (blockIds: string[], enabled: boolean) => {
      const idSet = new Set(blockIds);
      setState((prev) => ({
        ...prev,
        blocks: prev.blocks.map((b) => (idSet.has(b.id) ? { ...b, alarmEnabled: enabled } : b)),
      }));

      if (canWriteCloud && blockIds.length > 0) {
        const path = `families/${familyCode}/blocks`;
        void (async () => {
          try {
            const batch = writeBatch(db);
            blockIds.forEach((id) => {
              batch.update(doc(db, 'families', familyCode, 'blocks', id), {
                alarmEnabled: enabled,
                updatedAt: serverTimestamp(),
              });
            });
            await batch.commit();
          } catch (err) {
            reportFirestoreError(err, OperationType.UPDATE, path);
          }
        })();
      }
    },
    [canWriteCloud, familyCode, reportFirestoreError]
  );

  const toggleCompletion = useCallback(
    (projected: ProjectedBlock): CelebrationPayload | null => {
      const alreadyDone = Boolean(state.completions[projected.instanceKey]);
      let celebration: CelebrationPayload | null = null;
      const nowIso = new Date().toISOString();

      if (!alreadyDone) {
        const beforeStickers = totalStickers;
        const afterStickers = beforeStickers + 1;
        const beforeLevel = computeLevelFromStickers(beforeStickers, state.stickersPerLevel);
        const afterLevel = computeLevelFromStickers(afterStickers, state.stickersPerLevel);
        const newlyUnlockedCoupon = state.coupons.find(
          (c) => !c.used && c.requiredStickers > beforeStickers && c.requiredStickers <= afterStickers
        );

        if (afterLevel > beforeLevel) {
          const nextStage = MASCOT_STAGES[afterLevel - 1];
          celebration = {
            type: 'levelup',
            title: `레벨 ${afterLevel} 진화! ${nextStage.name}`,
            subtitle: nextStage.cheer,
            newLevel: afterLevel,
            sticker: projected.block.sticker,
          };
        } else if (newlyUnlockedCoupon) {
          celebration = {
            type: 'coupon',
            title: '보상 쿠폰이 열렸어요!',
            subtitle: `'${newlyUnlockedCoupon.title}' 목표 스티커 ${newlyUnlockedCoupon.requiredStickers}개를 달성했어요!`,
            couponTitle: newlyUnlockedCoupon.title,
            sticker: projected.block.sticker,
          };
        } else {
          celebration = {
            type: 'sticker',
            title: `'${projected.block.title}' 완료!`,
            subtitle: '토끼와 고양이가 반짝이는 칭찬 스티커를 붙여주었어요.',
            sticker: projected.block.sticker,
          };
        }
      }

      setState((prev) => {
        const nextCompletions = { ...prev.completions };
        if (nextCompletions[projected.instanceKey]) {
          delete nextCompletions[projected.instanceKey];
        } else {
          nextCompletions[projected.instanceKey] = {
            instanceKey: projected.instanceKey,
            blockId: projected.block.id,
            originDate: projected.originDate,
            completedAt: nowIso,
            sticker: projected.block.sticker,
            title: projected.block.title,
            color: projected.block.color,
          };
        }
        return { ...prev, completions: nextCompletions };
      });

      if (canWriteCloud) {
        const cDocId = toCompletionDocId(projected.block.id, projected.originDate);
        const path = `families/${familyCode}/completions/${cDocId}`;
        const ref = doc(db, 'families', familyCode, 'completions', cDocId);

        void (async () => {
          try {
            if (alreadyDone) {
              await deleteDoc(ref);
            } else {
              await setDoc(ref, {
                familyId: familyCode,
                blockId: sanitizeId(projected.block.id),
                originDate: projected.originDate,
                completedAt: nowIso,
                sticker: projected.block.sticker,
                title: clampString(projected.block.title, 60, '완료한 일정'),
                color: projected.block.color,
                createdAt: serverTimestamp(),
              });
            }
          } catch (err) {
            reportFirestoreError(
              err,
              alreadyDone ? OperationType.DELETE : OperationType.CREATE,
              path
            );
          }
        })();
      }

      return celebration;
    },
    [
      state.completions,
      state.coupons,
      state.stickersPerLevel,
      totalStickers,
      canWriteCloud,
      familyCode,
      reportFirestoreError,
    ]
  );

  const addPraiseNote = useCallback(
    (targetDate: string, author: string, message: string, bonusStickers: number) => {
      const safeAuthor = clampString(author, 20, '엄마');
      const safeMessage = clampString(message, 300, '');
      if (!safeMessage) return;
      const safeBonus = Math.max(0, Math.min(3, Math.round(bonusStickers)));

      const note: PraiseNote = {
        id: `praise-${Date.now()}`,
        targetDate,
        createdAt: new Date().toISOString(),
        author: safeAuthor,
        message: safeMessage,
        bonusStickers: safeBonus,
        childThanked: false,
      };
      setState((prev) => ({
        ...prev,
        praiseNotes: [note, ...prev.praiseNotes],
      }));

      if (canWriteCloud) {
        const path = `families/${familyCode}/praiseNotes/${note.id}`;
        void (async () => {
          try {
            await setDoc(doc(db, 'families', familyCode, 'praiseNotes', note.id), {
              familyId: familyCode,
              targetDate,
              author: safeAuthor,
              message: safeMessage,
              bonusStickers: safeBonus,
              childThanked: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            reportFirestoreError(err, OperationType.CREATE, path);
          }
        })();
      }
    },
    [canWriteCloud, familyCode, reportFirestoreError]
  );

  const thankPraiseNote = useCallback(
    (noteId: string) => {
      setState((prev) => ({
        ...prev,
        praiseNotes: prev.praiseNotes.map((n) =>
          n.id === noteId ? { ...n, childThanked: true } : n
        ),
      }));

      if (canWriteCloud) {
        const path = `families/${familyCode}/praiseNotes/${noteId}`;
        void (async () => {
          try {
            await updateDoc(doc(db, 'families', familyCode, 'praiseNotes', noteId), {
              childThanked: true,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            reportFirestoreError(err, OperationType.UPDATE, path);
          }
        })();
      }
    },
    [canWriteCloud, familyCode, reportFirestoreError]
  );

  const deletePraiseNote = useCallback(
    (noteId: string) => {
      setState((prev) => ({
        ...prev,
        praiseNotes: prev.praiseNotes.filter((n) => n.id !== noteId),
      }));

      if (canWriteCloud) {
        const path = `families/${familyCode}/praiseNotes/${noteId}`;
        void (async () => {
          try {
            await deleteDoc(doc(db, 'families', familyCode, 'praiseNotes', noteId));
          } catch (err) {
            reportFirestoreError(err, OperationType.DELETE, path);
          }
        })();
      }
    },
    [canWriteCloud, familyCode, reportFirestoreError]
  );

  const addCoupon = useCallback(
    (title: string, description: string, requiredStickers: number) => {
      const safeTitle = clampString(title, 60, '');
      if (!safeTitle) return;
      const safeDesc = clampString(description, 120, '');
      const safeReq = Math.max(1, Math.min(1000, Math.round(requiredStickers)));

      const coupon: RewardCoupon = {
        id: `coupon-${Date.now()}`,
        title: safeTitle,
        description: safeDesc,
        requiredStickers: safeReq,
        used: false,
      };
      setState((prev) => ({
        ...prev,
        coupons: [...prev.coupons, coupon].sort(
          (a, b) => a.requiredStickers - b.requiredStickers
        ),
      }));

      if (canWriteCloud) {
        const path = `families/${familyCode}/coupons/${coupon.id}`;
        void (async () => {
          try {
            await setDoc(doc(db, 'families', familyCode, 'coupons', coupon.id), {
              familyId: familyCode,
              title: safeTitle,
              description: safeDesc,
              requiredStickers: safeReq,
              used: false,
              usedAt: '',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            reportFirestoreError(err, OperationType.CREATE, path);
          }
        })();
      }
    },
    [canWriteCloud, familyCode, reportFirestoreError]
  );

  const deleteCoupon = useCallback(
    (couponId: string) => {
      setState((prev) => ({
        ...prev,
        coupons: prev.coupons.filter((c) => c.id !== couponId),
      }));

      if (canWriteCloud) {
        const path = `families/${familyCode}/coupons/${couponId}`;
        void (async () => {
          try {
            await deleteDoc(doc(db, 'families', familyCode, 'coupons', couponId));
          } catch (err) {
            reportFirestoreError(err, OperationType.DELETE, path);
          }
        })();
      }
    },
    [canWriteCloud, familyCode, reportFirestoreError]
  );

  const toggleCouponUsed = useCallback(
    (couponId: string) => {
      const target = stateRef.current.coupons.find((c) => c.id === couponId);
      if (!target) return;
      const nextUsed = !target.used;
      const nextUsedAt = nextUsed ? new Date().toISOString() : '';

      setState((prev) => ({
        ...prev,
        coupons: prev.coupons.map((c) =>
          c.id === couponId
            ? { ...c, used: nextUsed, usedAt: nextUsed ? nextUsedAt : undefined }
            : c
        ),
      }));

      if (canWriteCloud) {
        const path = `families/${familyCode}/coupons/${couponId}`;
        void (async () => {
          try {
            await updateDoc(doc(db, 'families', familyCode, 'coupons', couponId), {
              used: nextUsed,
              usedAt: nextUsedAt,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            reportFirestoreError(err, OperationType.UPDATE, path);
          }
        })();
      }
    },
    [canWriteCloud, familyCode, reportFirestoreError]
  );

  const updateAlarmSettings = useCallback(
    (patch: Partial<AlarmSettings>) => {
      const nextAlarm: AlarmSettings = {
        ...stateRef.current.alarmSettings,
        ...patch,
      };

      setState((prev) => ({
        ...prev,
        alarmSettings: nextAlarm,
      }));

      if (canWriteCloud) {
        const path = `families/${familyCode}`;
        void (async () => {
          try {
            await updateDoc(doc(db, 'families', familyCode), {
              alarmEnabled: Boolean(nextAlarm.enabled),
              melodyEnabled: Boolean(nextAlarm.melodyEnabled),
              voiceEnabled: Boolean(nextAlarm.voiceEnabled),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            reportFirestoreError(err, OperationType.UPDATE, path);
          }
        })();
      }
    },
    [canWriteCloud, familyCode, reportFirestoreError]
  );

  const updateChildName = useCallback(
    (childName: string) => {
      const safeName = clampString(childName, 30, '우리 아이');
      setState((prev) => ({ ...prev, childName: safeName }));

      if (canWriteCloud) {
        const path = `families/${familyCode}`;
        void (async () => {
          try {
            await updateDoc(doc(db, 'families', familyCode), {
              childName: safeName,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            reportFirestoreError(err, OperationType.UPDATE, path);
          }
        })();
      }
    },
    [canWriteCloud, familyCode, reportFirestoreError]
  );

  const updateStickersPerLevel = useCallback(
    (count: number) => {
      const safeCount = Math.max(3, Math.min(30, Math.round(count)));
      setState((prev) => ({
        ...prev,
        stickersPerLevel: safeCount,
      }));

      if (canWriteCloud) {
        const path = `families/${familyCode}`;
        void (async () => {
          try {
            await updateDoc(doc(db, 'families', familyCode), {
              stickersPerLevel: safeCount,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            reportFirestoreError(err, OperationType.UPDATE, path);
          }
        })();
      }
    },
    [canWriteCloud, familyCode, reportFirestoreError]
  );

  const updateParentPin = useCallback(
    (newPin: string) => {
      if (!/^\d{4}$/.test(newPin)) return;
      setState((prev) => ({ ...prev, parentPin: newPin }));

      if (canWriteCloud) {
        const path = `families/${familyCode}`;
        void (async () => {
          try {
            await updateDoc(doc(db, 'families', familyCode), {
              parentPin: newPin,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            reportFirestoreError(err, OperationType.UPDATE, path);
          }
        })();
      }
    },
    [canWriteCloud, familyCode, reportFirestoreError]
  );

  const resetToDefaultTemplates = useCallback(() => {
    const existingIds = stateRef.current.blocks.map((b) => b.id);
    const defaults = createDefaultBlocks();
    setState((prev) => ({
      ...prev,
      blocks: defaults,
    }));

    if (canWriteCloud) {
      const path = `families/${familyCode}/blocks`;
      void (async () => {
        try {
          const batch = writeBatch(db);
          existingIds.forEach((id) => {
            batch.delete(doc(db, 'families', familyCode, 'blocks', id));
          });
          defaults.forEach((b) => {
            batch.set(doc(db, 'families', familyCode, 'blocks', sanitizeId(b.id)), {
              familyId: familyCode,
              title: clampString(b.title, 60, '일정'),
              startMinutes: b.startMinutes,
              endMinutes: b.endMinutes,
              crossesMidnight: Boolean(b.crossesMidnight),
              color: b.color,
              sticker: b.sticker,
              repeat: b.repeat,
              date: b.date || '',
              memo: b.memo || '',
              alarmEnabled: Boolean(b.alarmEnabled),
              excludedDates: b.excludedDates || [],
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          });
          await batch.commit();
        } catch (err) {
          reportFirestoreError(err, OperationType.WRITE, path);
        }
      })();
    }
  }, [canWriteCloud, familyCode, reportFirestoreError]);

  const addDailyTodo = useCallback(
    (dateKey: string, title: string) => {
      const trimmed = clampString(title, 60, '');
      if (!trimmed) return;
      const idx = stateRef.current.dailyTodos.length;
      const newTodo: DailyTodoItem = {
        id: `todo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: dateKey,
        title: trimmed,
        status: 'pending',
        color: COLOR_ORDER[idx % COLOR_ORDER.length],
        sticker: STICKER_ORDER[idx % STICKER_ORDER.length],
      };

      setState((prev) => ({
        ...prev,
        dailyTodos: [...prev.dailyTodos, newTodo],
      }));

      if (canWriteCloud) {
        const path = `families/${familyCode}/dailyTodos/${newTodo.id}`;
        void (async () => {
          try {
            await setDoc(doc(db, 'families', familyCode, 'dailyTodos', newTodo.id), {
              familyId: familyCode,
              date: dateKey,
              title: trimmed,
              status: 'pending',
              color: newTodo.color,
              sticker: newTodo.sticker,
              startedAt: '',
              startDate: '',
              startMinutes: -1,
              endedAt: '',
              endMinutes: -1,
              crossesMidnight: false,
              adjustedToTenMin: false,
              linkedBlockId: '',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            reportFirestoreError(err, OperationType.CREATE, path);
          }
        })();
      }
    },
    [canWriteCloud, familyCode, reportFirestoreError]
  );

  const startDailyTodo = useCallback(
    (todoId: string): { ok: boolean; runningTitle?: string } => {
      const existingRunning = state.dailyTodos.find((t) => t.status === 'running');
      if (existingRunning && existingRunning.id !== todoId) {
        return { ok: false, runningTitle: existingRunning.title };
      }

      const nowDate = new Date();
      const startMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();
      const startDate = formatDateKey(nowDate);
      const startedAt = nowDate.toISOString();

      setState((prev) => ({
        ...prev,
        dailyTodos: prev.dailyTodos.map((t) =>
          t.id === todoId
            ? {
                ...t,
                status: 'running',
                startedAt,
                startDate,
                startMinutes,
              }
            : t
        ),
      }));

      if (canWriteCloud) {
        const path = `families/${familyCode}/dailyTodos/${todoId}`;
        void (async () => {
          try {
            await updateDoc(doc(db, 'families', familyCode, 'dailyTodos', todoId), {
              status: 'running',
              startedAt,
              startDate,
              startMinutes,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            reportFirestoreError(err, OperationType.UPDATE, path);
          }
        })();
      }

      return { ok: true };
    },
    [state.dailyTodos, canWriteCloud, familyCode, reportFirestoreError]
  );

  const finishDailyTodo = useCallback(
    (
      todoId: string
    ): { celebration: CelebrationPayload | null; adjustedToTenMin: boolean; voiceMessage?: string } => {
      const target = state.dailyTodos.find((t) => t.id === todoId);
      if (!target || target.status !== 'running') {
        return { celebration: null, adjustedToTenMin: false };
      }

      const endNow = new Date();
      const endedAt = endNow.toISOString();
      const startMs = target.startedAt ? new Date(target.startedAt).getTime() : endNow.getTime();
      const elapsedMinutesRaw = Math.max(0, (endNow.getTime() - startMs) / 60000);
      const startMinutes =
        typeof target.startMinutes === 'number'
          ? target.startMinutes
          : endNow.getHours() * 60 + endNow.getMinutes();
      const originDate = target.startDate || target.date;

      let endMinutes: number;
      let crossesMidnight = false;
      let adjustedToTenMin = false;

      if (elapsedMinutesRaw < 5) {
        adjustedToTenMin = true;
        const rawEnd = startMinutes + 10;
        if (rawEnd === 1440) {
          endMinutes = 1440;
          crossesMidnight = false;
        } else if (rawEnd > 1440) {
          endMinutes = rawEnd % 1440;
          crossesMidnight = true;
        } else {
          endMinutes = rawEnd;
          crossesMidnight = false;
        }
      } else {
        const actualEndMin = endNow.getHours() * 60 + endNow.getMinutes();
        if (actualEndMin === startMinutes) {
          const rawEnd = startMinutes + 10;
          endMinutes = rawEnd >= 1440 ? (rawEnd === 1440 ? 1440 : rawEnd % 1440) : rawEnd;
          crossesMidnight = rawEnd > 1440;
          adjustedToTenMin = true;
        } else if (actualEndMin === 0) {
          endMinutes = 1440;
          crossesMidnight = false;
        } else {
          endMinutes = actualEndMin;
          crossesMidnight = endMinutes < startMinutes;
        }
      }

      const newBlockId = sanitizeId(`blk-todo-${target.id}`);
      const memoText = adjustedToTenMin
        ? '오늘 해야할 일에서 완료 (5분 미만 → 10분 보정)'
        : '오늘 해야할 일에서 완료';
      const newBlock: ScheduleBlock = {
        id: newBlockId,
        title: target.title,
        startMinutes,
        endMinutes,
        crossesMidnight,
        color: target.color,
        sticker: target.sticker,
        repeat: 'once',
        date: originDate,
        memo: memoText,
        alarmEnabled: false,
      };

      const instanceKey = `${newBlockId}::${originDate}`;
      const beforeStickers = totalStickers;
      const afterStickers = beforeStickers + 1;
      const beforeLevel = computeLevelFromStickers(beforeStickers, state.stickersPerLevel);
      const afterLevel = computeLevelFromStickers(afterStickers, state.stickersPerLevel);
      const newlyUnlockedCoupon = state.coupons.find(
        (c) => !c.used && c.requiredStickers > beforeStickers && c.requiredStickers <= afterStickers
      );

      const voiceIdx =
        (state.todoVoiceCount || 0) % TODO_COMPLETION_VOICE_MESSAGES.length;
      const voiceMessage = TODO_COMPLETION_VOICE_MESSAGES[voiceIdx];

      let celebration: CelebrationPayload;
      if (afterLevel > beforeLevel) {
        const nextStage = MASCOT_STAGES[afterLevel - 1];
        celebration = {
          type: 'levelup',
          title: `레벨 ${afterLevel} 진화! ${nextStage.name}`,
          subtitle: `${voiceMessage} ${nextStage.cheer}`,
          newLevel: afterLevel,
          sticker: target.sticker,
        };
      } else if (newlyUnlockedCoupon) {
        celebration = {
          type: 'coupon',
          title: '보상 쿠폰이 열렸어요!',
          subtitle: `${voiceMessage} '${newlyUnlockedCoupon.title}' 목표 스티커 ${newlyUnlockedCoupon.requiredStickers}개를 달성했어요!`,
          couponTitle: newlyUnlockedCoupon.title,
          sticker: target.sticker,
        };
      } else {
        celebration = {
          type: 'sticker',
          title: voiceMessage,
          subtitle: adjustedToTenMin
            ? `'${target.title}' 완료! 시계에 10분 구간으로 기록하고 칭찬 스티커를 붙였어요.`
            : `'${target.title}' 완료! 시계에 자동으로 기록하고 칭찬 스티커를 붙였어요.`,
          sticker: target.sticker,
        };
      }

      setState((prev) => ({
        ...prev,
        todoVoiceCount: (prev.todoVoiceCount || 0) + 1,
        blocks: [...prev.blocks, newBlock],
        completions: {
          ...prev.completions,
          [instanceKey]: {
            instanceKey,
            blockId: newBlockId,
            originDate,
            completedAt: endedAt,
            sticker: target.sticker,
            title: target.title,
            color: target.color,
          },
        },
        dailyTodos: prev.dailyTodos.map((t) =>
          t.id === todoId
            ? {
                ...t,
                status: 'completed',
                endedAt,
                endMinutes,
                crossesMidnight,
                adjustedToTenMin,
                linkedBlockId: newBlockId,
              }
            : t
        ),
      }));

      if (canWriteCloud) {
        const batchPath = `families/${familyCode}/dailyTodos/${todoId}`;
        void (async () => {
          try {
            const batch = writeBatch(db);
            batch.update(doc(db, 'families', familyCode, 'dailyTodos', todoId), {
              status: 'completed',
              endedAt,
              endMinutes,
              crossesMidnight,
              adjustedToTenMin,
              linkedBlockId: newBlockId,
              updatedAt: serverTimestamp(),
            });
            batch.set(doc(db, 'families', familyCode, 'blocks', newBlockId), {
              familyId: familyCode,
              title: clampString(target.title, 60, '할 일'),
              startMinutes,
              endMinutes,
              crossesMidnight,
              color: target.color,
              sticker: target.sticker,
              repeat: 'once',
              date: originDate,
              memo: memoText,
              alarmEnabled: false,
              excludedDates: [],
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            batch.set(
              doc(db, 'families', familyCode, 'completions', toCompletionDocId(newBlockId, originDate)),
              {
                familyId: familyCode,
                blockId: newBlockId,
                originDate,
                completedAt: endedAt,
                sticker: target.sticker,
                title: clampString(target.title, 60, '할 일'),
                color: target.color,
                createdAt: serverTimestamp(),
              }
            );
            batch.update(doc(db, 'families', familyCode), {
              todoVoiceCount: increment(1),
              updatedAt: serverTimestamp(),
            });
            await batch.commit();
          } catch (err) {
            reportFirestoreError(err, OperationType.WRITE, batchPath);
          }
        })();
      }

      return { celebration, adjustedToTenMin, voiceMessage };
    },
    [
      state.coupons,
      state.dailyTodos,
      state.stickersPerLevel,
      state.todoVoiceCount,
      totalStickers,
      canWriteCloud,
      familyCode,
      reportFirestoreError,
    ]
  );

  const deleteDailyTodo = useCallback(
    (todoId: string) => {
      setState((prev) => ({
        ...prev,
        dailyTodos: prev.dailyTodos.filter((t) => t.id !== todoId),
      }));

      if (canWriteCloud) {
        const path = `families/${familyCode}/dailyTodos/${todoId}`;
        void (async () => {
          try {
            await deleteDoc(doc(db, 'families', familyCode, 'dailyTodos', todoId));
          } catch (err) {
            reportFirestoreError(err, OperationType.DELETE, path);
          }
        })();
      }
    },
    [canWriteCloud, familyCode, reportFirestoreError]
  );

  const getDailyStats = useCallback(
    (dateKey: string) => {
      const projected = projectBlocksForDate(state.blocks, dateKey);
      const total = projected.length;
      const completed = projected.filter((p) => Boolean(state.completions[p.instanceKey])).length;
      const rate = total > 0 ? Math.round((completed / total) * 100) : 0;
      return { projected, total, completed, rate };
    },
    [state.blocks, state.completions]
  );

  return {
    state,
    familyCode,
    cloudSyncStatus,
    updateFamilyCode,
    retryCloudSync,
    totalStickers,
    currentLevel,
    currentStage,
    isMaxLevel,
    stickersIntoLevel,
    stickersToNextLevel,
    streakDays,
    upsertBlock,
    deleteBlock,
    toggleBlockAlarm,
    setAllBlockAlarmsForIds,
    toggleCompletion,
    addDailyTodo,
    startDailyTodo,
    finishDailyTodo,
    deleteDailyTodo,
    addPraiseNote,
    thankPraiseNote,
    deletePraiseNote,
    addCoupon,
    deleteCoupon,
    toggleCouponUsed,
    updateAlarmSettings,
    updateChildName,
    updateStickersPerLevel,
    updateParentPin,
    resetToDefaultTemplates,
    getDailyStats,
  };
}
