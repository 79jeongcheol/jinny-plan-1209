export type RepeatRule = 'once' | 'daily' | 'weekday' | 'weekend' | 'saturday' | 'sunday';

export type ColorKey =
  | 'coral'
  | 'sunshine'
  | 'sky'
  | 'mint'
  | 'lavender'
  | 'peach'
  | 'rose'
  | 'cobalt';

export type StickerKey =
  | 'star'
  | 'crown'
  | 'carrot'
  | 'rainbow'
  | 'heart'
  | 'rocket'
  | 'clover'
  | 'music';

export type AppTab = 'clock' | 'rewards' | 'reports' | 'todos';

export type TodoStatus = 'pending' | 'running' | 'completed';

export interface DailyTodoItem {
  id: string;
  /** YYYY-MM-DD date when this todo was created */
  date: string;
  title: string;
  status: TodoStatus;
  color: ColorKey;
  sticker: StickerKey;
  /** ISO timestamp when [시작] was clicked */
  startedAt?: string;
  /** YYYY-MM-DD when [시작] was clicked */
  startDate?: string;
  /** Minute of day (0..1439) when [시작] was clicked */
  startMinutes?: number;
  /** ISO timestamp when [종료] was clicked */
  endedAt?: string;
  /** Reflected end minute on the 24h clock (0..1440) */
  endMinutes?: number;
  crossesMidnight?: boolean;
  /** True if elapsed < 5 min and adjusted to 10 min for clock visibility */
  adjustedToTenMin?: boolean;
  /** ID of the automatically created ScheduleBlock */
  linkedBlockId?: string;
}

export interface ActiveTrackingOverlay {
  title: string;
  startMinutes: number;
  currentMinutes: number;
  startedAt: string;
}

export interface ScheduleBlock {
  id: string;
  title: string;
  /** Start time in minutes from 00:00 (0..1439) */
  startMinutes: number;
  /** End time in minutes from 00:00 (0..1440). If crossesMidnight is true, endMinutes is on the next day (1..1439). */
  endMinutes: number;
  /** True when the schedule crosses midnight into the next day (e.g. 23:00 -> 08:00) */
  crossesMidnight: boolean;
  color: ColorKey;
  sticker: StickerKey;
  repeat: RepeatRule;
  /** YYYY-MM-DD when repeat === 'once' */
  date?: string;
  memo?: string;
  /** Individual alarm toggle for this schedule */
  alarmEnabled: boolean;
  /** Specific YYYY-MM-DD dates where this repeating block was skipped/removed */
  excludedDates?: string[];
}

export type SegmentType = 'full' | 'starts-today-continues' | 'carried-from-yesterday';

export interface ProjectedBlock {
  block: ScheduleBlock;
  /** The YYYY-MM-DD date on which this schedule started */
  originDate: string;
  /** Display start minute on target date's 24h clock (0..1440) */
  displayStart: number;
  /** Display end minute on target date's 24h clock (0..1440) */
  displayEnd: number;
  segmentType: SegmentType;
  /** Stable key tying completion across midnight: `${block.id}::${originDate}` */
  instanceKey: string;
}

export interface CompletionEntry {
  instanceKey: string;
  blockId: string;
  originDate: string;
  completedAt: string;
  sticker: StickerKey;
  title: string;
  color: ColorKey;
}

export interface PraiseNote {
  id: string;
  targetDate: string;
  createdAt: string;
  author: string;
  message: string;
  bonusStickers: number;
  childThanked: boolean;
}

export interface RewardCoupon {
  id: string;
  title: string;
  description: string;
  requiredStickers: number;
  used: boolean;
  usedAt?: string;
}

export interface AlarmSettings {
  enabled: boolean;
  melodyEnabled: boolean;
  voiceEnabled: boolean;
}

export interface AppState {
  version: number;
  childName: string;
  blocks: ScheduleBlock[];
  dailyTodos: DailyTodoItem[];
  todoVoiceCount: number;
  completions: Record<string, CompletionEntry>;
  praiseNotes: PraiseNote[];
  coupons: RewardCoupon[];
  stickersPerLevel: number;
  parentPin: string;
  alarmSettings: AlarmSettings;
}

export interface ActiveAlarmPayload {
  previousBlock: ProjectedBlock | null;
  nextBlock: ProjectedBlock;
  triggeredAt: string;
  isPreview?: boolean;
}

export interface CelebrationPayload {
  type: 'sticker' | 'levelup' | 'coupon';
  title: string;
  subtitle: string;
  sticker?: StickerKey;
  newLevel?: number;
  couponTitle?: string;
}
