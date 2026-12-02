import { useState } from 'react';
import type { HistoryItem, StrengthLevel } from '../types/password';

interface HistoryDrawerProps {
  /** メモリ上の一時生成履歴配列 */
  items: HistoryItem[];
  /** 最大表示件数（デフォルト5） */
  maxItems?: number;
  /** 履歴アイテムをワンタップコピーする際のコールバック */
  onCopyItem: (item: HistoryItem) => void;
  /** 履歴を全消去する際のコールバック */
  onClear: () => void;
}

/** 強度レベル別の小ドット・文字色スタイル */
const LEVEL_STYLE_MAP: Record<StrengthLevel, { dot: string; text: string }> = {
  danger: { dot: 'bg-rose-500', text: 'text-rose-400' },
  weak: { dot: 'bg-orange-500', text: 'text-orange-400' },
  fair: { dot: 'bg-amber-400', text: 'text-amber-300' },
  strong: { dot: 'bg-emerald-400', text: 'text-emerald-400' },
  fortress: { dot: 'bg-cyan-400', text: 'text-cyan-300' },
};

/**
 * デフォルト折りたたみ式の生成履歴アコーディオン
 * セキュリティ上、履歴はメモリ上にのみ保持し永続化しない
 */
export function HistoryDrawer({
  items,
  maxItems = 5,
  onCopyItem,
  onClear,
}: HistoryDrawerProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section
      aria-label="生成履歴"
      className="rounded-2xl bg-slate-900/70 border border-slate-800/80 overflow-hidden"
    >
      {/* 1行ヘッダー（高さ48px以上） */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="history-drawer-content"
        className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-800/40 active:bg-slate-800/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-400/80 transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4 shrink-0 text-slate-400"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          <span className="text-sm font-semibold text-slate-200">生成履歴</span>
          <span className="rounded-full bg-slate-800 border border-slate-700/80 px-2.5 py-0.5 text-xs font-mono tabular-nums text-slate-300">
            {items.length} / {maxItems}
          </span>
        </div>

        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {isOpen && (
        <div id="history-drawer-content" className="border-t border-slate-800/80 px-4 py-4">
          {items.length === 0 ? (
            <div className="flex flex-col items-center text-center py-4">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-slate-800/80 border border-slate-700/60 text-slate-400 mb-3">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <polyline points="12 7 12 12 15 14" />
                </svg>
              </span>
              <p className="text-sm font-semibold text-slate-200">まだ履歴はありません</p>
              <p className="text-xs text-slate-400 leading-relaxed mt-1 max-w-xs">
                再生成またはコピーすると直近{maxItems}件まで一時保存されます
              </p>
            </div>
          ) : (
            <div>
              <ul className="space-y-2">
                {items.map((item, index) => {
                  const levelStyle = LEVEL_STYLE_MAP[item.level];
                  return (
                    <li
                      key={item.id}
                      className="rounded-xl bg-slate-950/70 border border-slate-800/90 pl-3.5 pr-2 py-2 flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 flex-1 py-0.5">
                        <p className="font-mono text-sm text-slate-100 truncate">
                          {item.password}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium">
                            <span
                              className={`h-2 w-2 rounded-full shrink-0 ${levelStyle.dot}`}
                              aria-hidden="true"
                            />
                            <span className={levelStyle.text}>{item.label}</span>
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-slate-400">
                            {item.entropyBits} bit
                          </span>
                        </div>
                      </div>

                      {/* 履歴パスワードのワンタップコピーボタン（最小44px以上） */}
                      <button
                        type="button"
                        onClick={() => onCopyItem(item)}
                        aria-label={`履歴 ${index + 1} のパスワードをコピー`}
                        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700 hover:text-emerald-300 active:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 transition-colors"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-4 w-4"
                          aria-hidden="true"
                        >
                          <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                          <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                        </svg>
                      </button>
                    </li>
                  );
                })}
              </ul>

              <p className="mt-3 text-[11px] text-slate-400 leading-relaxed">
                ※パスワードは端末に保存されず、ページを閉じると自動消去されます
              </p>

              {/* 一時履歴の全消去ボタン（最小44px以上） */}
              <button
                type="button"
                onClick={onClear}
                className="mt-2.5 w-full min-h-11 px-3.5 py-2 rounded-xl bg-slate-950/60 border border-slate-800 text-slate-300 hover:text-rose-300 hover:border-rose-500/40 active:bg-slate-800/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 inline-flex items-center justify-center gap-2 text-xs font-medium transition-colors"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <path d="M3 6h18" />
                  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                </svg>
                <span>履歴を消去</span>
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
