import React from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  friendlyMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      friendlyMessage: '잠시 화면을 불러오는 중 문제가 생겼어요.',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let friendlyMessage = '잠시 화면을 불러오는 중 문제가 생겼어요.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed?.error?.includes('permission-denied') || parsed?.error?.includes('PERMISSION_DENIED')) {
        friendlyMessage =
          '클라우드 저장 권한을 확인하지 못했어요. Google 계정으로 다시 로그인한 뒤 새로고침해 주세요.';
      } else if (parsed?.error) {
        friendlyMessage = '클라우드와 데이터를 주고받는 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.';
      }
    } catch {
      // Non-JSON error
    }
    return {
      hasError: true,
      friendlyMessage,
    };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught an error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen paper-grid flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-3xl border border-[#E7E5E4] p-7 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#FEF2F2] text-[#E85D4A] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl text-[#1C1917]">잠깐 멈췄어요</h1>
            <p className="text-sm text-[#57534E] leading-relaxed">{this.state.friendlyMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E85D4A] hover:bg-[#D94A38] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>새로고침하기</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
