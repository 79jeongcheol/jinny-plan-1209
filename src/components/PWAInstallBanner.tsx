import { useState } from 'react';
import { Download, MoreVertical, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallBanner() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [guideTab, setGuideTab] = useState<'android' | 'ios'>(isIOS ? 'ios' : 'android');

  // Hide completely when already running as an installed standalone app
  if (isInstalled || dismissed) {
    return null;
  }

  const handlePrimaryClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setGuideTab(isIOS ? 'ios' : 'android');
    setShowGuideModal(true);
  };

  return (
    <>
      <section
        aria-label="앱 설치 안내"
        className="mb-5 bg-white rounded-2xl border border-[#E7E5E4] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/pwa-192x192.png"
            alt="진서의 하루 앱 아이콘"
            className="w-11 h-11 rounded-xl border border-[#E7E5E4] shrink-0 object-cover"
          />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#1C1917]">
              진서의 하루를 앱으로 설치해 보세요
            </div>
            <p className="text-xs text-[#57534E]">
              로그인 없이 휴대폰 홈 화면에 설치해 인터넷이 꺼져 있어도 바로 사용할 수 있어요.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handlePrimaryClick}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
          >
            {isInstallable ? (
              <>
                <Download className="w-4 h-4" />
                <span>홈 화면에 앱 설치</span>
              </>
            ) : isIOS ? (
              <>
                <Smartphone className="w-4 h-4" />
                <span>아이폰에 앱 설치</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>앱 설치 방법 보기</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="설치 안내 닫기"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-[#FAF9F6] border border-[#E7E5E4] hover:bg-[#F5F5F4] text-[#78716C] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </section>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white border border-[#E7E5E4] p-6 space-y-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="진서의 하루"
                  className="w-12 h-12 rounded-2xl border border-[#E7E5E4] object-cover"
                />
                <div>
                  <h2 className="font-display text-xl text-[#1C1917]">홈 화면에 앱 설치하기</h2>
                  <p className="text-xs text-[#57534E]">
                    스토어 없이 바로 설치해 일반 앱처럼 실행해요
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="닫기"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-[#FAF9F6] hover:bg-[#F5F5F4] text-[#57534E] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Platform Switcher */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4]">
              <button
                type="button"
                onClick={() => setGuideTab('android')}
                className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  guideTab === 'android'
                    ? 'bg-white text-[#1C1917] shadow-xs border border-[#E7E5E4]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                안드로이드 (Chrome)
              </button>
              <button
                type="button"
                onClick={() => setGuideTab('ios')}
                className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  guideTab === 'ios'
                    ? 'bg-white text-[#1C1917] shadow-xs border border-[#E7E5E4]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                아이폰 · 아이패드 (Safari)
              </button>
            </div>

            {guideTab === 'ios' ? (
              <ol className="space-y-3 text-sm text-[#1C1917]">
                <li className="flex items-start gap-3 p-3 rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4]">
                  <span className="w-6 h-6 rounded-lg bg-[#E85D4A] text-white font-num text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <div className="leading-relaxed">
                    <strong>Safari</strong> 브라우저에서 앱 주소를 열고 화면 아래의{' '}
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0284C7]">
                      <Share className="w-3.5 h-3.5" />
                      공유 버튼
                    </span>
                    을 눌러주세요.
                  </div>
                </li>
                <li className="flex items-start gap-3 p-3 rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4]">
                  <span className="w-6 h-6 rounded-lg bg-[#E85D4A] text-white font-num text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <div className="leading-relaxed">
                    메뉴를 아래로 내려{' '}
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <PlusSquare className="w-3.5 h-3.5" />홈 화면에 추가
                    </span>
                    를 선택해 주세요.
                  </div>
                </li>
                <li className="flex items-start gap-3 p-3 rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4]">
                  <span className="w-6 h-6 rounded-lg bg-[#E85D4A] text-white font-num text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <div className="leading-relaxed">
                    오른쪽 위의 <strong>추가</strong>를 누르면 홈 화면에 <strong>진서의 하루</strong>{' '}
                    아이콘이 생겨요.
                  </div>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-[#1C1917]">
                <li className="flex items-start gap-3 p-3 rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4]">
                  <span className="w-6 h-6 rounded-lg bg-[#E85D4A] text-white font-num text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <div className="leading-relaxed">
                    <strong>Chrome(크롬)</strong> 브라우저에서 앱 주소를 열고 오른쪽 위{' '}
                    <span className="inline-flex items-center gap-0.5 font-semibold">
                      <MoreVertical className="w-3.5 h-3.5" />
                      메뉴
                    </span>
                    를 눌러주세요.
                  </div>
                </li>
                <li className="flex items-start gap-3 p-3 rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4]">
                  <span className="w-6 h-6 rounded-lg bg-[#E85D4A] text-white font-num text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <div className="leading-relaxed">
                    <strong>앱 설치</strong> 또는 <strong>홈 화면에 추가</strong>를 눌러주세요.
                  </div>
                </li>
                <li className="flex items-start gap-3 p-3 rounded-2xl bg-[#FAF9F6] border border-[#E7E5E4]">
                  <span className="w-6 h-6 rounded-lg bg-[#E85D4A] text-white font-num text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <div className="leading-relaxed">
                    <strong>설치</strong>를 누르면 홈 화면에 <strong>진서의 하루</strong> 앱이
                    설치되어 오프라인에서도 바로 열 수 있어요.
                  </div>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#1C1917] hover:bg-[#292524] text-white text-sm font-semibold cursor-pointer"
            >
              확인했어요
            </button>
          </div>
        </div>
      )}
    </>
  );
}
