import { useState } from 'react';
import { Check, Cloud, Copy, KeyRound, RefreshCw, Wrench } from 'lucide-react';
import { FIREBASE_PROJECT_ID } from '../firebase';
import type { CloudSyncStatus } from '../store/usePlannerStore';

interface FamilySyncPanelProps {
  familyCode: string;
  cloudSyncStatus: CloudSyncStatus;
  isParentMode: boolean;
  onUpdateFamilyCode: (nextCode: string) => { ok: boolean; error?: string };
  onRetrySync: () => void;
}

export function FamilySyncPanel({
  familyCode,
  cloudSyncStatus,
  isParentMode,
  onUpdateFamilyCode,
  onRetrySync,
}: FamilySyncPanelProps) {
  const [draftCode, setDraftCode] = useState(familyCode);
  const [codeMessage, setCodeMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const needsSetup =
    cloudSyncStatus === 'needs_anonymous_auth' || cloudSyncStatus === 'unauthorized_domain';

  // Outside Parent Mode: keep UI completely clean for the child (no login UI!)
  // Only show a gentle 1-time setup notice if Firebase Console Anonymous Auth isn't enabled yet
  if (!isParentMode && !needsSetup) {
    return null;
  }

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?family=${encodeURIComponent(familyCode)}`
      : '';

  const handleCopyInvite = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCodeMessage({ type: 'err', text: '클립보드 복사를 지원하지 않는 브라우저예요.' });
    }
  };

  const handleSaveCode = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onUpdateFamilyCode(draftCode);
    if (!res.ok) {
      setCodeMessage({ type: 'err', text: res.error || '코드 형식을 확인해 주세요.' });
    } else {
      setCodeMessage({
        type: 'ok',
        text: '가족 공간 코드가 변경되었어요. 다른 기기에도 같은 코드를 적용하면 실시간으로 연결돼요.',
      });
    }
  };

  const authConsoleUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/providers`;

  return (
    <section
      aria-label="가족 기기 실시간 동기화 관리"
      className="mb-5 bg-white rounded-3xl border border-[#E7E5E4] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              cloudSyncStatus === 'synced'
                ? 'bg-[#ECFDF5] text-[#059669]'
                : needsSetup
                  ? 'bg-[#FEF3C7] text-[#B45309]'
                  : 'bg-[#FAF9F6] text-[#57534E] border border-[#E7E5E4]'
            }`}
          >
            {needsSetup ? <Wrench className="w-5 h-5" /> : <Cloud className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#1C1917]">
              {cloudSyncStatus === 'synced'
                ? '무로그인 가족 기기 실시간 동기화 연결됨'
                : cloudSyncStatus === 'needs_anonymous_auth'
                  ? '실시간 동기화를 켜려면 Firebase 익명 인증 설정이 필요해요'
                  : cloudSyncStatus === 'unauthorized_domain'
                    ? 'Firebase 승인된 도메인에 현재 배포 주소를 추가해 주세요'
                    : cloudSyncStatus === 'connecting'
                      ? '가족 클라우드에 자동 연결 중이에요...'
                      : '오프라인 기기 저장 모드로 동작 중이에요'}
            </h2>
            <p className="text-xs text-[#57534E]">
              {cloudSyncStatus === 'synced'
                ? '안드로이드 APK · 아이폰 · 태블릿 어디서나 로그인 없이 같은 일정과 스티커가 실시간 공유돼요.'
                : '지금도 기기 저장으로 바로 사용할 수 있으며, 아래 설정을 켜면 모든 기기가 실시간 연결돼요.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRetrySync}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#E7E5E4] hover:bg-[#F5F5F4] text-xs font-semibold text-[#1C1917] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>연결 다시 확인</span>
        </button>
      </div>

      {needsSetup && (
        <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-4 text-xs sm:text-sm text-[#78350F] space-y-2">
          <div className="font-bold">1분 완료 체크리스트 (부모님용)</div>
          <ol className="list-decimal list-inside space-y-1 leading-relaxed">
            <li>
              <a
                href={authConsoleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-[#B45309]"
              >
                Firebase 콘솔 Authentication 설정
              </a>
              에서 <strong>익명(Anonymous)</strong> 로그인을 <strong>사용 설정</strong> 후 저장해
              주세요.
            </li>
            <li>
              Vercel에 배포한 경우 <strong>Authentication → Settings → 승인된 도메인</strong>에
              배포 주소(예: <span className="font-num">*.vercel.app</span>)를 추가한 뒤 위{' '}
              <strong>연결 다시 확인</strong> 버튼을 눌러주세요.
            </li>
          </ol>
        </div>
      )}

      {isParentMode && (
        <div className="pt-3 border-t border-[#F5F5F4] grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <form onSubmit={handleSaveCode} className="lg:col-span-7 space-y-2">
            <label
              htmlFor="family-code-input"
              className="text-xs font-semibold text-[#57534E] inline-flex items-center gap-1.5"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#E85D4A]" />
              <span>가족 전용 공간 코드 (영문·숫자·하이픈 6~64자)</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="family-code-input"
                type="text"
                value={draftCode}
                onChange={(e) => {
                  setDraftCode(e.target.value);
                  setCodeMessage(null);
                }}
                placeholder="jinseo-family-home"
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#E7E5E4] text-sm font-num text-[#1C1917] focus:outline-none focus:border-[#E85D4A]"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer"
              >
                코드 적용
              </button>
            </div>
            {codeMessage && (
              <p
                className={`text-xs font-medium ${
                  codeMessage.type === 'ok' ? 'text-[#059669]' : 'text-[#E85D4A]'
                }`}
              >
                {codeMessage.text}
              </p>
            )}
          </form>

          <div className="lg:col-span-5 flex flex-col sm:flex-row lg:justify-end gap-2">
            <button
              type="button"
              onClick={handleCopyInvite}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FAF9F6] border border-[#E7E5E4] hover:bg-[#F5F5F4] text-xs sm:text-sm font-semibold text-[#1C1917] inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-[#059669]" />
                  <span>가족 연결 링크 복사됨</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-[#E85D4A]" />
                  <span>다른 기기 연결 링크 복사</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
