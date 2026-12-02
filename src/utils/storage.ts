import {
  DEFAULT_PASSWORD_CONFIG,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  type PasswordConfig,
  type SymbolMode,
} from '../types/password';

/** 設定保存用の LocalStorage キー */
export const CONFIG_STORAGE_KEY = 'passforge_config_v1';

/**
 * 任意の入力値を検証・正規化し、安全な PasswordConfig を返す。
 * 不正な型や範囲外の値、全文字種OFFの状態を防ぎ、余計なプロパティを除去する。
 */
function sanitizeConfig(raw: unknown): PasswordConfig {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ...DEFAULT_PASSWORD_CONFIG };
  }

  const candidate = raw as Record<string, unknown>;

  // 文字数は有限数値を四捨五入し、4〜64の範囲に丸める
  const length =
    typeof candidate.length === 'number' && Number.isFinite(candidate.length)
      ? Math.min(MAX_PASSWORD_LENGTH, Math.max(MIN_PASSWORD_LENGTH, Math.round(candidate.length)))
      : DEFAULT_PASSWORD_CONFIG.length;

  const includeUppercase =
    typeof candidate.includeUppercase === 'boolean'
      ? candidate.includeUppercase
      : DEFAULT_PASSWORD_CONFIG.includeUppercase;

  const includeLowercase =
    typeof candidate.includeLowercase === 'boolean'
      ? candidate.includeLowercase
      : DEFAULT_PASSWORD_CONFIG.includeLowercase;

  const includeNumbers =
    typeof candidate.includeNumbers === 'boolean'
      ? candidate.includeNumbers
      : DEFAULT_PASSWORD_CONFIG.includeNumbers;

  const includeSymbols =
    typeof candidate.includeSymbols === 'boolean'
      ? candidate.includeSymbols
      : DEFAULT_PASSWORD_CONFIG.includeSymbols;

  const symbolMode: SymbolMode =
    candidate.symbolMode === 'safe' || candidate.symbolMode === 'full'
      ? candidate.symbolMode
      : DEFAULT_PASSWORD_CONFIG.symbolMode;

  const excludeAmbiguous =
    typeof candidate.excludeAmbiguous === 'boolean'
      ? candidate.excludeAmbiguous
      : DEFAULT_PASSWORD_CONFIG.excludeAmbiguous;

  // 4つの文字種フラグがすべて false の場合はデフォルト設定へフォールバックする
  if (!includeUppercase && !includeLowercase && !includeNumbers && !includeSymbols) {
    return { ...DEFAULT_PASSWORD_CONFIG };
  }

  // セキュリティ上、許可された設定フィールドのみを明示的に構築して返す
  return {
    length,
    includeUppercase,
    includeLowercase,
    includeNumbers,
    includeSymbols,
    symbolMode,
    excludeAmbiguous,
  };
}

/**
 * LocalStorage からパスワード設定を安全に読み込む。
 * JSON破損・型不正・Safariプライベートモード等による例外時はデフォルト設定を返す。
 */
export function loadConfig(): PasswordConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_PASSWORD_CONFIG };
    }

    const stored = window.localStorage.getItem(CONFIG_STORAGE_KEY);
    if (stored === null) {
      return { ...DEFAULT_PASSWORD_CONFIG };
    }

    const parsed: unknown = JSON.parse(stored);
    return sanitizeConfig(parsed);
  } catch {
    // ストレージアクセス制限やJSONパース失敗時は安全に初期値へ戻す
    return { ...DEFAULT_PASSWORD_CONFIG };
  }
}

/**
 * パスワード設定のみを LocalStorage へ安全に保存する。
 * 生成パスワードや履歴はセキュリティ要件に基づき一切保存しない。
 */
export function saveConfig(config: PasswordConfig): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }

    // 7つの設定フィールドのみを抽出・正規化してから保存する
    const safeConfig = sanitizeConfig(config);
    window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(safeConfig));
  } catch {
    // プライベートモードや容量超過時の例外はアプリ動作を止めないよう握りつぶす
  }
}
