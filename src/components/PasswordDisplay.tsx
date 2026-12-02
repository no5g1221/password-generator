import { useEffect, useRef, useState } from 'react';
import type { StrengthLevel, StrengthResult } from '../types/password';

interface PasswordDisplayProps {
  /** 表示するパスワード文字列 */
  password: string;
  /** 強度解析結果 */
  strength: StrengthResult;
  /** パスワード表示領域タップ時のコピーコールバック */
  onCopy: () => void;
  /** コピー完了状態かどうか */
  copied?: boolean;
}

/** 強度レベル別のバー点灯色・テキスト色・ランクバッジスタイル定義 */
const STRENGTH_STYLE_MAP: Record<
  StrengthLevel,
  { bar: string; text: string; badge: string }
> = {
  danger: {
    bar: 'bg-rose-500',
    text: 'text-rose-400',
    badge: 'bg-rose-500/15 border-rose-500/35 text-rose-400',
  },
  weak: {
    bar: 'bg-orange-500',
    text: 'text-orange-400',
    badge: 'bg-orange-500/15 border-orange-500/35 text-orange-400',
  },
  fair: {
    bar: 'bg-amber-400',
    text: 'text-amber-300',
    badge: 'bg-amber-400/15 border-amber-400/35 text-amber-300',
  },
  strong: {
    bar: 'bg-emerald-400',
    text: 'text-emerald-400',
    badge: 'bg-emerald-400/15 border-emerald-400/35 text-emerald-400',
  },
  fortress: {
    bar: 'bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.45)]',
    text: 'text-cyan-300',
    badge: 'bg-cyan-400/15 border-cyan-400/35 text-cyan-300',
  },
};

/** タップ直後の枠線ハイライト持続時間（ミリ秒） */
const TAP_HIGHLIGHT_MS = 350;

/**
 * 1文字の文字種を判定し、視認性を高めるカラークラスを返す
 */
function getCharacterColorClass(char: string): string {
  if (/[A-Za-z]/.test(char)) {
    return 'text-slate-100';
  }
  if (/[0-9]/.test(char)) {
    return 'text-cyan-400';
  }
  return 'text-amber-400';
}

/**
 * パスワード長に応じてフォントサイズと行間を自動調整し、
 * sticky 領域が縦に伸びすぎて設定パネルを圧迫しないようにする
 */
function getPasswordSizeClass(length: number): string {
  if (length <= 24) {
    return 'text-xl leading-relaxed';
  }
  if (length <= 40) {
    return 'text-lg leading-snug';
  }
  return 'text-base leading-snug';
}

/**
 * 画面上部に固定表示されるパスワード表示＆強度メーターヘッダー
 */
export function PasswordDisplay({
  password,
  strength,
  onCopy,
  copied = false,
}: PasswordDisplayProps) {
  const [isHighlighted, setIsHighlighted] = useState(false);
  const highlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const handleBoxClick = () => {
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    setIsHighlighted(true);
    highlightTimerRef.current = window.setTimeout(() => {
      setIsHighlighted(false);
      highlightTimerRef.current = null;
    }, TAP_HIGHLIGHT_MS);
    onCopy();
  };

  const style = STRENGTH_STYLE_MAP[strength.level];
  const segments = [1, 2, 3, 4, 5] as const;
  const isBoxHighlighted = copied || isHighlighted;

  // 強度解析側のラベルがプレフィックスを含まない場合は「解読目安：」を付与する
  const formattedCrackTime = strength.crackTimeLabel.startsWith('解読目安')
    ? strength.crackTimeLabel
    : `解読目安：${strength.crackTimeLabel}`;

  return (
    <header className="sticky top-0 z-20 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80 px-4 pt-3 pb-3.5">
      {/* コンパクトなアプリタイトルとローカル処理バッジ */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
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
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </span>
          <h1 className="text-base font-bold tracking-tight text-slate-100">PassForge</h1>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 border border-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
          端末内生成
        </span>
      </div>

      {/* タップでコピー可能なパスワード表示ボックス */}
      <button
        type="button"
        onClick={handleBoxClick}
        aria-label={
          copied
            ? 'パスワードをコピーしました。再度タップしてコピー'
            : '生成されたパスワードをタップしてコピー'
        }
        className={`mt-2.5 w-full min-h-14 rounded-2xl border px-4 pt-2.5 pb-3.5 text-left shadow-inner transition-all duration-200 active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 ${
          isBoxHighlighted
            ? 'bg-emerald-950/20 border-emerald-500/60 shadow-[0_0_0_1px_rgba(16,185,129,0.2)]'
            : 'bg-slate-900 border-slate-800 hover:border-slate-700'
        }`}
      >
        {/* ボックス右上の操作ヒント／完了表示（パスワードと重ならない独立行） */}
        <span className="mb-1.5 flex items-center justify-end">
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-medium transition-colors duration-200 ${
              copied ? 'text-emerald-400' : 'text-slate-400'
            }`}
          >
            {copied ? (
              <>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3.5 w-3.5"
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
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                >
                  <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                  <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                </svg>
                <span>タップでコピー</span>
              </>
            )}
          </span>
        </span>

        {password.length > 0 ? (
          <span
            className={`block font-mono font-semibold tracking-wider break-all ${getPasswordSizeClass(
              password.length,
            )}`}
          >
            {Array.from(password).map((char, index) => (
              <span key={`${index}-${char}`} className={getCharacterColorClass(char)}>
                {char}
              </span>
            ))}
          </span>
        ) : (
          <span className="block font-mono text-sm text-slate-400">
            パスワードが生成されていません
          </span>
        )}
      </button>

      {/* 5分割の強度バー */}
      <div
        className="grid grid-cols-5 gap-1.5 mt-3"
        role="meter"
        aria-valuemin={1}
        aria-valuemax={5}
        aria-valuenow={strength.score}
        aria-label={`パスワード強度: ${strength.label}`}
      >
        {segments.map((segment) => {
          const isActive = segment <= strength.score;
          return (
            <div
              key={segment}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                isActive ? style.bar : 'bg-slate-800'
              }`}
            />
          );
        })}
      </div>

      {/* ランクバッジ・エントロピー・解読目安の整理行 */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 mt-2.5 text-xs">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold tracking-wide transition-colors duration-300 ${style.badge}`}
          >
            {strength.label}
          </span>
          <span className="font-mono font-medium tabular-nums text-slate-300">
            {strength.entropyBits} bit
          </span>
        </div>
        <span className={`font-medium ${style.text === 'text-rose-400' ? 'text-rose-300' : 'text-slate-400'}`}>
          {formattedCrackTime}
        </span>
      </div>
    </header>
  );
}
