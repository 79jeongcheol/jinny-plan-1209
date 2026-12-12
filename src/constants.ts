import { AppState, ColorKey, RepeatRule, ScheduleBlock, StickerKey } from './types';

export interface CrayonColorSpec {
  key: ColorKey;
  label: string;
  fill: string;
  wedgeFill: string;
  softBg: string;
  border: string;
  text: string;
}

export const CRAYON_COLORS: Record<ColorKey, CrayonColorSpec> = {
  coral: {
    key: 'coral',
    label: '딸기 크레파스',
    fill: '#EF4444',
    wedgeFill: '#FCA5A5',
    softBg: '#FEF2F2',
    border: '#F87171',
    text: '#991B1B',
  },
  peach: {
    key: 'peach',
    label: '귤빛 주황',
    fill: '#F97316',
    wedgeFill: '#FDBA74',
    softBg: '#FFF7ED',
    border: '#FB923C',
    text: '#9A3412',
  },
  sunshine: {
    key: 'sunshine',
    label: '병아리 노랑',
    fill: '#EAB308',
    wedgeFill: '#FDE047',
    softBg: '#FEFCE8',
    border: '#FACC15',
    text: '#854D0E',
  },
  mint: {
    key: 'mint',
    label: '새싹 민트',
    fill: '#10B981',
    wedgeFill: '#6EE7B7',
    softBg: '#ECFDF5',
    border: '#34D399',
    text: '#065F46',
  },
  sky: {
    key: 'sky',
    label: '맑은 하늘',
    fill: '#0EA5E9',
    wedgeFill: '#7DD3FC',
    softBg: '#F0F9FF',
    border: '#38BDF8',
    text: '#075985',
  },
  cobalt: {
    key: 'cobalt',
    label: '밤하늘 파랑',
    fill: '#3B82F6',
    wedgeFill: '#93C5FD',
    softBg: '#EFF6FF',
    border: '#60A5FA',
    text: '#1E40AF',
  },
  lavender: {
    key: 'lavender',
    label: '포도 보라',
    fill: '#8B5CF6',
    wedgeFill: '#C4B5FD',
    softBg: '#F5F3FF',
    border: '#A78BFA',
    text: '#5B21B6',
  },
  rose: {
    key: 'rose',
    label: '복숭아 분홍',
    fill: '#EC4899',
    wedgeFill: '#F9A8D4',
    softBg: '#FDF2F8',
    border: '#F472B6',
    text: '#9D174D',
  },
};

export const COLOR_ORDER: ColorKey[] = [
  'coral',
  'peach',
  'sunshine',
  'mint',
  'sky',
  'cobalt',
  'lavender',
  'rose',
];

export interface StickerSpec {
  key: StickerKey;
  label: string;
  accent: string;
  bg: string;
}

export const STICKER_SPECS: Record<StickerKey, StickerSpec> = {
  star: { key: 'star', label: '반짝 별', accent: '#F59E0B', bg: '#FEF3C7' },
  crown: { key: 'crown', label: '최고 왕관', accent: '#D97706', bg: '#FEF9C3' },
  carrot: { key: 'carrot', label: '토끼 당근', accent: '#EA580C', bg: '#FFEDD5' },
  rainbow: { key: 'rainbow', label: '무지개', accent: '#0EA5E9', bg: '#E0F2FE' },
  heart: { key: 'heart', label: '칭찬 하트', accent: '#E11D48', bg: '#FFE4E6' },
  rocket: { key: 'rocket', label: '도전 로켓', accent: '#7C3AED', bg: '#EDE9FE' },
  clover: { key: 'clover', label: '행운 네잎', accent: '#059669', bg: '#D1FAE5' },
  music: { key: 'music', label: '신난 음표', accent: '#2563EB', bg: '#DBEAFE' },
};

export const STICKER_ORDER: StickerKey[] = [
  'star',
  'heart',
  'carrot',
  'crown',
  'rainbow',
  'clover',
  'rocket',
  'music',
];

export const REPEAT_LABELS: Record<RepeatRule, string> = {
  once: '오늘만',
  daily: '매일',
  weekday: '평일 (월~금)',
  weekend: '주말 (토~일)',
  saturday: '토요일만',
  sunday: '일요일만',
};

export const EDITOR_REPEAT_OPTIONS: RepeatRule[] = [
  'once',
  'weekday',
  'saturday',
  'sunday',
];

export const QUICK_TASK_PRESETS: Array<{
  title: string;
  color: ColorKey;
  sticker: StickerKey;
}> = [
  { title: '일어나서 세수·아침밥', color: 'sunshine', sticker: 'star' },
  { title: '학교 수업', color: 'sky', sticker: 'clover' },
  { title: '숙제·수학 익힘책', color: 'coral', sticker: 'rocket' },
  { title: '재미있는 책 읽기', color: 'mint', sticker: 'rainbow' },
  { title: '태권도·줄넘기 운동', color: 'peach', sticker: 'carrot' },
  { title: '자유 놀이 시간', color: 'rose', sticker: 'music' },
  { title: '저녁밥·정리정돈', color: 'lavender', sticker: 'heart' },
  { title: '꿈나라 취침', color: 'cobalt', sticker: 'crown' },
];

export interface MascotStage {
  level: number;
  name: string;
  subtitle: string;
  cheer: string;
  image: string;
  accentColor: string;
}

export const MASCOT_STAGES: MascotStage[] = [
  {
    level: 1,
    name: '시간표 새싹',
    subtitle: '아기 토끼와 꼬마 고양이',
    cheer: '오늘도 한 걸음씩 차근차근 해보자!',
    image: '/src/assets/images/mascot_lv1_sprout_1796537071629.jpg',
    accentColor: '#10B981',
  },
  {
    level: 2,
    name: '문구점 대장',
    subtitle: '색연필과 스티커북 친구들',
    cheer: '와! 스티커북이 알록달록 채워지고 있어!',
    image: '/src/assets/images/mascot_lv2_stationery_1796537072230.jpg',
    accentColor: '#EF4444',
  },
  {
    level: 3,
    name: '크레파스 화가',
    subtitle: '무지개 팔레트 시간 예술가',
    cheer: '스스로 시간을 지키는 모습이 정말 멋져!',
    image: '/src/assets/images/mascot_lv3_painter_1796537074298.jpg',
    accentColor: '#8B5CF6',
  },
  {
    level: 4,
    name: '별빛 시간표 마스터',
    subtitle: '황금 왕관 24시간 챔피언',
    cheer: '최고의 생활습관 챔피언이 되었어! 축하해!',
    image: '/src/assets/images/mascot_lv4_master_1796537075243.jpg',
    accentColor: '#D97706',
  },
];

export function createDefaultBlocks(): ScheduleBlock[] {
  return [
    // Daily cross-midnight sleep block: 23:00 ~ next day 08:00
    {
      id: 'blk-sleep-daily',
      title: '꿈나라 취침 ~ 기상',
      startMinutes: 23 * 60,
      endMinutes: 8 * 60,
      crossesMidnight: true,
      color: 'cobalt',
      sticker: 'crown',
      repeat: 'daily',
      memo: '밤 11시에 불 끄고 푹 자고, 아침 8시에 일어나기',
      alarmEnabled: true,
    },
    // Weekday blocks (Mon~Fri)
    {
      id: 'blk-wd-morning',
      title: '아침밥·등교 준비',
      startMinutes: 8 * 60,
      endMinutes: 8 * 60 + 45,
      crossesMidnight: false,
      color: 'sunshine',
      sticker: 'star',
      repeat: 'weekday',
      memo: '이 닦고, 가방이랑 알림장 챙기기',
      alarmEnabled: true,
    },
    {
      id: 'blk-wd-school',
      title: '학교 수업·점심',
      startMinutes: 9 * 60,
      endMinutes: 13 * 60 + 30,
      crossesMidnight: false,
      color: 'sky',
      sticker: 'clover',
      repeat: 'weekday',
      memo: '수업 시간에 선생님 말씀 잘 듣기',
      alarmEnabled: false,
    },
    {
      id: 'blk-wd-snack',
      title: '간식 먹고 쉬기',
      startMinutes: 14 * 60,
      endMinutes: 15 * 60,
      crossesMidnight: false,
      color: 'peach',
      sticker: 'carrot',
      repeat: 'weekday',
      memo: '손 깨끗이 씻고 맛있는 간식 먹기',
      alarmEnabled: true,
    },
    {
      id: 'blk-wd-homework',
      title: '숙제·받아쓰기 연습',
      startMinutes: 15 * 60,
      endMinutes: 16 * 60 + 30,
      crossesMidnight: false,
      color: 'coral',
      sticker: 'rocket',
      repeat: 'weekday',
      memo: '오늘 학교 숙제와 수학 익힘책 풀기',
      alarmEnabled: true,
    },
    {
      id: 'blk-wd-play',
      title: '운동·자유 놀이',
      startMinutes: 16 * 60 + 30,
      endMinutes: 18 * 60 + 30,
      crossesMidnight: false,
      color: 'mint',
      sticker: 'music',
      repeat: 'weekday',
      memo: '줄넘기 50번 하고 신나게 놀기',
      alarmEnabled: true,
    },
    {
      id: 'blk-wd-dinner',
      title: '저녁밥·씻기',
      startMinutes: 18 * 60 + 30,
      endMinutes: 20 * 60,
      crossesMidnight: false,
      color: 'rose',
      sticker: 'heart',
      repeat: 'weekday',
      memo: '골고루 먹고 개운하게 샤워하기',
      alarmEnabled: true,
    },
    {
      id: 'blk-wd-reading',
      title: '책 읽기·내일 준비',
      startMinutes: 20 * 60,
      endMinutes: 21 * 60 + 30,
      crossesMidnight: false,
      color: 'lavender',
      sticker: 'rainbow',
      repeat: 'weekday',
      memo: '동화책 2권 읽고 필통 정리하기',
      alarmEnabled: true,
    },
    // Weekend blocks (Sat~Sun)
    {
      id: 'blk-we-morning',
      title: '느긋한 아침·이불 정리',
      startMinutes: 8 * 60,
      endMinutes: 9 * 60 + 30,
      crossesMidnight: false,
      color: 'sunshine',
      sticker: 'star',
      repeat: 'weekend',
      memo: '일어나서 내 이불 스스로 개기',
      alarmEnabled: true,
    },
    {
      id: 'blk-we-reading',
      title: '도서관·그림책 읽기',
      startMinutes: 10 * 60,
      endMinutes: 11 * 60 + 30,
      crossesMidnight: false,
      color: 'mint',
      sticker: 'rainbow',
      repeat: 'weekend',
      memo: '좋아하는 책 골라 읽고 한 줄 그림일기',
      alarmEnabled: true,
    },
    {
      id: 'blk-we-family',
      title: '가족 나들이·점심',
      startMinutes: 12 * 60,
      endMinutes: 15 * 60 + 30,
      crossesMidnight: false,
      color: 'peach',
      sticker: 'carrot',
      repeat: 'weekend',
      memo: '엄마 아빠랑 신나는 주말 나들이',
      alarmEnabled: false,
    },
    {
      id: 'blk-we-craft',
      title: '만들기·그림 그리기',
      startMinutes: 16 * 60,
      endMinutes: 18 * 60,
      crossesMidnight: false,
      color: 'rose',
      sticker: 'music',
      repeat: 'weekend',
      memo: '종이접기나 색칠놀이 하며 창의력 쑥쑥',
      alarmEnabled: true,
    },
    {
      id: 'blk-we-dinner',
      title: '저녁밥·방 정리정돈',
      startMinutes: 18 * 60 + 30,
      endMinutes: 20 * 60 + 30,
      crossesMidnight: false,
      color: 'coral',
      sticker: 'heart',
      repeat: 'weekend',
      memo: '장난감 제자리에 넣고 깨끗이 씻기',
      alarmEnabled: true,
    },
    {
      id: 'blk-we-boardgame',
      title: '가족 보드게임·이야기',
      startMinutes: 20 * 60 + 30,
      endMinutes: 22 * 60,
      crossesMidnight: false,
      color: 'lavender',
      sticker: 'clover',
      repeat: 'weekend',
      memo: '오늘 재미있었던 일 나누기',
      alarmEnabled: true,
    },
  ];
}

export const TODO_COMPLETION_VOICE_MESSAGES: readonly string[] = [
  '우리 진서 참 잘했어. 너무 이쁘다!',
  '자기일을 척척 해내는 멋진 진서! 너무 대단해',
  '짱 멋있어~ 우리 진서 사랑해. 화이팅!',
];

export function createInitialAppState(): AppState {
  return {
    version: 2,
    childName: '진서',
    blocks: [],
    dailyTodos: [],
    todoVoiceCount: 0,
    completions: {},
    praiseNotes: [],
    coupons: [
      {
        id: 'coupon-icecream',
        title: '좋아하는 아이스크림 쿠폰',
        description: '원하는 맛 아이스크림 1개 고르기',
        requiredStickers: 10,
        used: false,
      },
      {
        id: 'coupon-boardgame',
        title: '가족 보드게임 1시간 쿠폰',
        description: '아이가 고른 보드게임으로 신나게 놀기',
        requiredStickers: 18,
        used: false,
      },
      {
        id: 'coupon-stationery',
        title: '문구점 보물찾기 쿠폰',
        description: '예쁜 스티커나 색연필 1개 선물 받기',
        requiredStickers: 28,
        used: false,
      },
      {
        id: 'coupon-picnic',
        title: '주말 놀이공원·영화관 나들이',
        description: '시간표 마스터 달성 특별 가족 나들이',
        requiredStickers: 40,
        used: false,
      },
    ],
    stickersPerLevel: 8,
    parentPin: '1234',
    alarmSettings: {
      enabled: true,
      melodyEnabled: true,
      voiceEnabled: true,
    },
  };
}
