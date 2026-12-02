import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  type PasswordConfig,
  type SymbolMode,
} from '../types/password';
import { FULL_SYMBOL_CHARS, SAFE_SYMBOL_CHARS } from '../utils/passwordGenerator';

interface ConfigPanelProps {
  /** 現在のパスワード設定 */
  config: PasswordConfig;
  /** 設定変更時のコールバック */
  onChange: (nextConfig: PasswordConfig) => void;
  /** 最低1種類の文字種ロックでOFF操作がブロックされた際のコールバック */
  onBlockedMinType?: () => void;
}

/** 文字種トグル定義用のキー */
type CharacterFlagKey =
  | 'includeUppercase'
  | 'includeLowercase'
  | 'includeNumbers'
  | 'includeSymbols';

interface CharacterOption {
  key: CharacterFlagKey;
  label: string;
  sample: string;
}

const CHARACTER_OPTIONS: readonly CharacterOption[] = [
  { key: 'includeUppercase', label: '英大文字', sample: 'A-Z' },
  { key: 'includeLowercase', label: '英小文字', sample: 'a-z' },
  { key: 'includeNumbers', label: '数字', sample: '0-9' },
  { key: 'includeSymbols', label: '記号', sample: '!@#' },
];

const SYMBOL_MODE_OPTIONS: ReadonlyArray<{
  mode: SymbolMode;
  title: string;
  chars: string;
}> = [
  { mode: 'safe', title: '安全', chars: SAFE_SYMBOL_CHARS },
  { mode: 'full', title: 'すべて', chars: FULL_SYMBOL_CHARS },
];

/**
 * 共通のトグルスイッチ見た目コンポーネント
 * ロック中はノブ内に鍵アイコンを表示して解除不可である理由を視覚的に伝える
 */
function TogglePill({
  enabled,
  locked = false,
}: {
  enabled: boolean;
  locked?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-150 ${
        locked
          ? 'bg-emerald-500/80 border-amber-400/70'
          : enabled
            ? 'bg-emerald-500 border-emerald-400'
            : 'bg-slate-800 border-slate-700'
      }`}
    >
      <span
        className={`inline-flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-sm transition-transform duration-150 ${
          enabled ? 'translate-x-6' : 'translate-x-1'
        }`}
      >
        {locked && (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-3 w-3 text-slate-800"
          >
            <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        )}
      </span>
    </span>
  );
}

/**
 * 片手操作に最適化したパスワード設定コントロール群
 */
export function ConfigPanel({ config, onChange, onBlockedMinType }: ConfigPanelProps) {
  // 現在有効な文字種の数を数え、最後の1つを誤って無効化しないよう制御する
  const activeTypeCount = CHARACTER_OPTIONS.reduce(
    (count, option) => (config[option.key] ? count + 1 : count),
    0,
  );

  const handleLengthChange = (nextLength: number) => {
    const clamped = Math.min(
      MAX_PASSWORD_LENGTH,
      Math.max(MIN_PASSWORD_LENGTH, Math.round(nextLength)),
    );
    if (clamped !== config.length) {
      onChange({ ...config, length: clamped });
    }
  };

  const handleToggleCharacterType = (key: CharacterFlagKey) => {
    const currentlyEnabled = config[key];
    // 最後の1種類のOFF操作はブロックし、通知用のコールバックを発火させる
    if (currentlyEnabled && activeTypeCount <= 1) {
      onBlockedMinType?.();
      return;
    }
    onChange({
      ...config,
      [key]: !currentlyEnabled,
    });
  };

  const handleSymbolModeChange = (symbolMode: SymbolMode) => {
    if (config.symbolMode !== symbolMode) {
      onChange({ ...config, symbolMode });
    }
  };

  const handleToggleAmbiguous = () => {
    onChange({
      ...config,
      excludeAmbiguous: !config.excludeAmbiguous,
    });
  };

  const activeSymbolChars =
    config.symbolMode === 'full' ? FULL_SYMBOL_CHARS : SAFE_SYMBOL_CHARS;

  return (
    <div className="space-y-4">
      {/* セクション1: 文字数コントロール（上段に −/数値/+、下段にレンジスライダー） */}
      <section
        aria-labelledby="length-section-title"
        className="rounded-2xl bg-slate-900/70 border border-slate-800/80 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="length-section-title" className="text-sm font-semibold text-slate-200">
            文字数
          </h2>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            {MIN_PASSWORD_LENGTH}〜{MAX_PASSWORD_LENGTH}文字
          </span>
        </div>

        {/* 左右に 44px×44px 以上の − / ＋ ボタン、中央に文字数強調表示 */}
        <div className="flex items-center justify-between gap-3 mt-3">
          <button
            type="button"
            onClick={() => handleLengthChange(config.length - 1)}
            disabled={config.length <= MIN_PASSWORD_LENGTH}
            aria-label="文字数を1減らす"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl bg-slate-800 border border-slate-700 text-slate-100 hover:bg-slate-700 active:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 transition-colors"
          >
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
              <path d="M5 12h14" />
            </svg>
          </button>

          <div className="flex items-baseline justify-center gap-1.5">
            <span className="text-2xl font-bold font-mono tabular-nums text-emerald-400">
              {config.length}
            </span>
            <span className="text-xs font-medium text-slate-400">文字</span>
          </div>

          <button
            type="button"
            onClick={() => handleLengthChange(config.length + 1)}
            disabled={config.length >= MAX_PASSWORD_LENGTH}
            aria-label="文字数を1増やす"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl bg-slate-800 border border-slate-700 text-slate-100 hover:bg-slate-700 active:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 transition-colors"
          >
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
              <path d="M12 5v14" />
              <path d="M5 12h14" />
            </svg>
          </button>
        </div>

        {/* 指でつまみやすいカスタムレンジスライダー */}
        <div className="mt-2.5 flex items-center h-11">
          <input
            type="range"
            min={MIN_PASSWORD_LENGTH}
            max={MAX_PASSWORD_LENGTH}
            step={1}
            value={config.length}
            onChange={(event) => handleLengthChange(Number(event.target.value))}
            aria-label="パスワードの文字数"
            className="passforge-slider accent-emerald-500 w-full h-11"
          />
        </div>

        <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400 px-1">
          <span>{MIN_PASSWORD_LENGTH}</span>
          <span>16</span>
          <span>32</span>
          <span>{MAX_PASSWORD_LENGTH}</span>
        </div>
      </section>

      {/* セクション2: 使用する文字種と記号モード切替 */}
      <section
        aria-labelledby="chartypes-section-title"
        className="rounded-2xl bg-slate-900/70 border border-slate-800/80 p-4"
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 id="chartypes-section-title" className="text-sm font-semibold text-slate-200">
            使用する文字種
          </h2>
          {activeTypeCount <= 1 && (
            <span className="text-[11px] font-medium text-amber-300">最低1種類は必須です</span>
          )}
        </div>

        <div className="space-y-2">
          {CHARACTER_OPTIONS.map((option) => {
            const enabled = config[option.key];
            const isLastEnabled = enabled && activeTypeCount <= 1;

            return (
              <div key={option.key}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-disabled={isLastEnabled}
                  onClick={() => handleToggleCharacterType(option.key)}
                  className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-xl bg-slate-950/60 border flex items-center justify-between gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 transition-colors ${
                    isLastEnabled
                      ? 'border-amber-500/40 hover:border-amber-400/50 active:bg-slate-800/40'
                      : 'border-slate-800/90 hover:border-slate-700 active:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-sm font-medium text-slate-100">{option.label}</span>
                    <span className="font-mono text-xs text-slate-400 truncate">
                      {option.sample}
                    </span>
                    {isLastEnabled && (
                      <span className="text-[11px] font-medium text-amber-300 shrink-0">
                        必須ロック中
                      </span>
                    )}
                  </div>
                  <TogglePill enabled={enabled} locked={isLastEnabled} />
                </button>

                {/* 記号トグルがONのときだけ記号カードのすぐ下にセグメントコントロールを表示 */}
                {option.key === 'includeSymbols' && config.includeSymbols && (
                  <div className="mt-2 rounded-xl bg-slate-950/75 border border-slate-800/90 p-3">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-medium text-slate-300">記号モード</span>
                      <span className="text-[11px] text-slate-400">
                        {config.symbolMode === 'safe' ? '汎用性の高い記号' : 'ASCII記号全般'}
                      </span>
                    </div>

                    <div
                      className="grid grid-cols-2 gap-1 rounded-xl bg-slate-900 border border-slate-800 p-1"
                      role="radiogroup"
                      aria-label="記号モード"
                    >
                      {SYMBOL_MODE_OPTIONS.map((item) => {
                        const selected = config.symbolMode === item.mode;
                        return (
                          <button
                            key={item.mode}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => handleSymbolModeChange(item.mode)}
                            className={`min-h-11 px-3 py-2 rounded-lg text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 transition-colors ${
                              selected
                                ? 'bg-emerald-500/20 border border-emerald-500/60 text-emerald-300 shadow-sm'
                                : 'border border-transparent text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {item.title}
                          </button>
                        );
                      })}
                    </div>

                    {/* 選択中モードに含まれる記号一覧 */}
                    <p className="mt-2 font-mono text-xs text-slate-400 break-all leading-relaxed">
                      対象記号: {activeSymbolChars}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* セクション3: 紛らわしい文字除外オプション */}
      <section
        aria-labelledby="advanced-section-title"
        className="rounded-2xl bg-slate-900/70 border border-slate-800/80 p-4"
      >
        <h2 id="advanced-section-title" className="text-sm font-semibold text-slate-200 mb-3">
          高度なオプション
        </h2>

        <button
          type="button"
          role="switch"
          aria-checked={config.excludeAmbiguous}
          onClick={handleToggleAmbiguous}
          className="w-full min-h-[52px] px-3.5 py-2.5 rounded-xl bg-slate-950/60 border border-slate-800/90 hover:border-slate-700 active:bg-slate-800/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 flex items-center justify-between gap-3 text-left transition-colors"
        >
          <div className="min-w-0">
            <div className="text-sm font-medium text-slate-100">紛らわしい文字を除外</div>
            <div className="font-mono text-xs text-slate-400 mt-0.5">
              0, O, o, 1, l, I, | を除外
            </div>
          </div>
          <TogglePill enabled={config.excludeAmbiguous} />
        </button>
      </section>
    </div>
  );
}
