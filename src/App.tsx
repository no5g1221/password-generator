import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConfigPanel } from './components/ConfigPanel';
import { HistoryDrawer } from './components/HistoryDrawer';
import { PasswordDisplay } from './components/PasswordDisplay';
import type { HistoryItem, PasswordConfig, StrengthResult } from './types/password';
import { generatePassword } from './utils/passwordGenerator';
import { loadConfig, saveConfig } from './utils/storage';
import { analyzePasswordStrength } from './utils/strengthAnalyzer';

/** メモリ上に保持する一時生成履歴の最大件数 */
const MAX_HISTORY_ITEMS = 5;

/** 下部コピーボタンを「コピー完了」状態に維持する時間（ミリ秒） */
const COPY_FEEDBACK_MS = 1500;

/** トースト通知がフェードアウトを開始するまでの時間（ミリ秒） */
const TOAST_FADE_START_MS = 1900;

/** トースト通知を DOM から完全消去するまでの時間（ミリ秒） */
const TOAST_REMOVE_MS = 2200;

/** トースト通知の種別 */
type ToastVariant = 'success' | 'warning' | 'error';

/** トースト通知の状態 */
interface ToastState {
  message: string;
  variant: ToastVariant;
}

/**
 * テキストをクリップボードへコピーするヘルパー。
 * Clipboard API を優先使用し、非対応環境・権限エラー・例外時は
 * 非表示の読み取り専用 textarea と document.execCommand('copy') へフォールバックする。
 */
async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) {
    return false;
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 権限エラーや非セキュアコンテキストではフォールバック処理へ進む
    }
  }

  if (typeof document === 'undefined' || !document.body) {
    return false;
  }

  // 画面外に配置した読み取り専用 textarea を用いてフォールバックコピーを実行する
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.readOnly = true;
  textarea.setAttribute('aria-hidden', 'true');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';

  document.body.appendChild(textarea);
  try {
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    // 使用後は必ず DOM から削除する
    if (textarea.parentNode) {
      textarea.parentNode.removeChild(textarea);
    }
  }
}

/**
 * パスワード自動生成アプリのルートコンポーネント
 */
export function App() {
  // 初期表示時に保存済み設定を読み込み、即座に最初のパスワードを生成する
  const [config, setConfig] = useState<PasswordConfig>(() => loadConfig());
  const [password, setPassword] = useState<string>(() => generatePassword(config));
  // セキュリティ上、生成履歴は React state（メモリ上）のみで保持し永続化しない
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [isCopied, setIsCopied] = useState(false);
  const [regenRotation, setRegenRotation] = useState(0);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [isToastVisible, setIsToastVisible] = useState(false);

  const copyTimerRef = useRef<number | null>(null);
  const toastFadeTimerRef = useRef<number | null>(null);
  const toastRemoveTimerRef = useRef<number | null>(null);
  const historySeqRef = useRef(0);

  // 現在のパスワードと設定から強度解析結果をリアルタイムに算出する
  const strength = useMemo(
    () => analyzePasswordStrength(password, config),
    [password, config],
  );

  // アンマウント時に未完了のタイマーをすべてクリーンアップする
  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (toastFadeTimerRef.current !== null) {
        window.clearTimeout(toastFadeTimerRef.current);
      }
      if (toastRemoveTimerRef.current !== null) {
        window.clearTimeout(toastRemoveTimerRef.current);
      }
    };
  }, []);

  /** コピー完了表示のタイマーをリセットする */
  const resetCopyFeedback = useCallback(() => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    setIsCopied(false);
  }, []);

  /** トースト通知を表示し、フェードアウト後に自動消去する */
  const showToast = useCallback((message: string, variant: ToastVariant = 'success') => {
    if (toastFadeTimerRef.current !== null) {
      window.clearTimeout(toastFadeTimerRef.current);
    }
    if (toastRemoveTimerRef.current !== null) {
      window.clearTimeout(toastRemoveTimerRef.current);
    }

    setToast({ message, variant });
    setIsToastVisible(true);

    toastFadeTimerRef.current = window.setTimeout(() => {
      setIsToastVisible(false);
      toastFadeTimerRef.current = null;
    }, TOAST_FADE_START_MS);

    toastRemoveTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastRemoveTimerRef.current = null;
    }, TOAST_REMOVE_MS);
  }, []);

  /** crypto.randomUUID または連番カウンターを用いて履歴用の一意IDを生成する */
  const createHistoryId = useCallback((): string => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    historySeqRef.current += 1;
    return `${Date.now()}-${historySeqRef.current}`;
  }, []);

  /** 一時履歴の先頭へパスワードを追加する（先頭と同一ならスキップ、最大5件） */
  const pushHistory = useCallback(
    (targetPassword: string, targetStrength: StrengthResult) => {
      if (!targetPassword) {
        return;
      }
      setHistory((prev) => {
        if (prev[0]?.password === targetPassword) {
          return prev;
        }
        const nextItem: HistoryItem = {
          id: createHistoryId(),
          password: targetPassword,
          entropyBits: targetStrength.entropyBits,
          level: targetStrength.level,
          label: targetStrength.label,
          createdAt: Date.now(),
        };
        return [nextItem, ...prev].slice(0, MAX_HISTORY_ITEMS);
      });
    },
    [createHistoryId],
  );

  /** 設定変更時は即座に LocalStorage へ設定のみ保存し、パスワードを再生成する（履歴には追加しない） */
  const handleConfigChange = useCallback(
    (nextConfig: PasswordConfig) => {
      setConfig(nextConfig);
      saveConfig(nextConfig);
      setPassword(generatePassword(nextConfig));
      resetCopyFeedback();
    },
    [resetCopyFeedback],
  );

  /** 最低1種類の文字種ロックが働いた際の通知 */
  const handleBlockedMinType = useCallback(() => {
    showToast('文字種は最低1つ選択してください', 'warning');
  }, [showToast]);

  /** 再生成ボタン押下時: アイコンを180度回転させ、直前パスワードを履歴へ追加し再生成する */
  const handleRegenerate = useCallback(() => {
    setRegenRotation((prev) => prev + 180);
    pushHistory(password, strength);
    setPassword(generatePassword(config));
    resetCopyFeedback();
  }, [config, password, pushHistory, resetCopyFeedback, strength]);

  /** メインコピーボタンおよびパスワード表示欄タップ時のコピー処理 */
  const handleCopyCurrentPassword = useCallback(async () => {
    const targetPassword = password;
    const targetStrength = strength;
    const copied = await copyTextToClipboard(targetPassword);

    if (!copied) {
      showToast('コピーに失敗しました', 'error');
      return;
    }

    pushHistory(targetPassword, targetStrength);

    // 連続コピー時は既存タイマーをクリアして完了表示時間を延長する
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    setIsCopied(true);
    copyTimerRef.current = window.setTimeout(() => {
      setIsCopied(false);
      copyTimerRef.current = null;
    }, COPY_FEEDBACK_MS);

    showToast('パスワードをコピーしました', 'success');
  }, [password, pushHistory, showToast, strength]);

  /** 履歴ドロワー内のワンタップコピー処理 */
  const handleCopyHistoryItem = useCallback(
    async (item: HistoryItem) => {
      const copied = await copyTextToClipboard(item.password);
      if (!copied) {
        showToast('コピーに失敗しました', 'error');
        return;
      }
      showToast('履歴のパスワードをコピーしました', 'success');
    },
    [showToast],
  );

  /** メモリ上の一時履歴を全消去する */
  const handleClearHistory = useCallback(() => {
    setHistory([]);
    showToast('生成履歴を消去しました', 'success');
  }, [showToast]);

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100 overflow-x-clip">
      <div className="max-w-md mx-auto min-h-dvh flex flex-col relative">
        {/* 上部固定のパスワード表示＆強度メーター */}
        <PasswordDisplay
          password={password}
          strength={strength}
          onCopy={handleCopyCurrentPassword}
          copied={isCopied}
        />

        {/* 中央スクロール領域（下部固定バー分の十分な余白を確保） */}
        <main className="flex-1 px-4 pt-4 pb-28 space-y-4">
          <ConfigPanel
            config={config}
            onChange={handleConfigChange}
            onBlockedMinType={handleBlockedMinType}
          />
          <HistoryDrawer
            items={history}
            maxItems={MAX_HISTORY_ITEMS}
            onCopyItem={handleCopyHistoryItem}
            onClear={handleClearHistory}
          />
        </main>

        {/* 下部固定バーの少し上に表示する自動フェードアウト付きトースト通知 */}
        {toast && (
          <div
            className="fixed bottom-24 inset-x-0 z-40 pointer-events-none px-4"
            role={toast.variant === 'error' ? 'alert' : 'status'}
            aria-live="polite"
          >
            <div className="max-w-md mx-auto flex justify-center">
              <div
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-xl backdrop-blur-md transition-all duration-300 ${
                  isToastVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
                } ${
                  toast.variant === 'error'
                    ? 'bg-rose-950/95 border-rose-500/50 text-rose-100'
                    : toast.variant === 'warning'
                      ? 'bg-amber-950/95 border-amber-500/50 text-amber-100'
                      : 'bg-slate-900/95 border-emerald-500/50 text-slate-100'
                }`}
              >
                {toast.variant === 'error' ? (
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4 shrink-0 text-rose-400"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <path d="m15 9-6 6" />
                    <path d="m9 9 6 6" />
                  </svg>
                ) : toast.variant === 'warning' ? (
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4 shrink-0 text-amber-400"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" x2="12" y1="8" y2="12" />
                    <line x1="12" x2="12.01" y1="16" y2="16" />
                  </svg>
                ) : (
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
                <span>{toast.message}</span>
              </div>
            </div>
          </div>
        )}

        {/* 最下部の片手操作向けアクションバー（左1:右2 比率・safe-area対応） */}
        <div className="fixed bottom-0 inset-x-0 z-30 bg-slate-950/90 backdrop-blur-md border-t border-slate-800">
          <div className="max-w-md mx-auto px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={handleRegenerate}
              className="col-span-1 inline-flex min-h-12 px-3 items-center justify-center gap-1.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-100 font-semibold text-sm hover:bg-slate-700 active:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/80 transition-colors"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ transform: `rotate(${regenRotation}deg)` }}
                className="h-4 w-4 shrink-0 transition-transform duration-300 ease-out"
                aria-hidden="true"
              >
                <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
                <path d="M21 3v5h-5" />
                <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
                <path d="M8 16H3v5" />
              </svg>
              <span>再生成</span>
            </button>

            <button
              type="button"
              onClick={handleCopyCurrentPassword}
              className={`col-span-2 inline-flex min-h-12 px-5 items-center justify-center gap-2 rounded-xl font-bold text-base shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 transition-colors ${
                isCopied
                  ? 'bg-emerald-400 text-slate-950 shadow-emerald-400/25'
                  : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 active:bg-emerald-600 shadow-emerald-500/20'
              }`}
            >
              {isCopied ? (
                <>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-5 w-5"
                    aria-hidden="true"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>コピー完了</span>
                </>
              ) : (
                <>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-5 w-5"
                    aria-hidden="true"
                  >
                    <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                  </svg>
                  <span>コピー</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
