import {
  DEFAULT_PASSWORD_CONFIG,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  type PasswordConfig,
} from '../types/password';

/** 英大文字の文字プール */
export const UPPERCASE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** 英小文字の文字プール */
export const LOWERCASE_CHARS = 'abcdefghijklmnopqrstuvwxyz';

/** 数字の文字プール */
export const NUMBER_CHARS = '0123456789';

/** 環境や入力欄による制約を受けにくい安全な記号プール */
export const SAFE_SYMBOL_CHARS = '!@#$%^&*-_=+?';

/** ASCII記号全般のフル記号プール */
export const FULL_SYMBOL_CHARS = '!@#$%^&*()-_=+[]{};:,.<>?/~';

/** 視認時に紛らわしい除外対象文字 */
export const AMBIGUOUS_CHARS = '0Oo1lI|';

/** 32ビット符号なし整数の取り得る値域サイズ（2^32） */
const UINT32_RANGE = 0x100000000;

/** 除外判定を高速化するための紛らわしい文字セット */
const AMBIGUOUS_CHAR_SET = new Set<string>(AMBIGUOUS_CHARS);

/**
 * 暗号論的に安全な乱数を用いて [0, max) の範囲の一様な整数を返す。
 * 剰余による偏り（モジュロバイアス）を避けるため、リジェクションサンプリングを使用する。
 */
export function secureRandomInt(max: number): number {
  if (!Number.isInteger(max) || max < 1 || max > UINT32_RANGE) {
    throw new RangeError(
      `max は 1 以上 ${UINT32_RANGE} 以下の整数である必要があります（受け取った値: ${max}）`
    );
  }

  // 取り得る値が 0 のみの場合は抽選不要
  if (max === 1) {
    return 0;
  }

  if (typeof crypto === 'undefined' || typeof crypto.getRandomValues !== 'function') {
    throw new Error('Web Crypto API（crypto.getRandomValues）が利用できません');
  }

  // max の最大の倍数未満のみを採用することで、各値が出現する確率を完全に均等化する
  const limit = Math.floor(UINT32_RANGE / max) * max;
  const randomBuffer = new Uint32Array(1);

  let value = 0;
  do {
    crypto.getRandomValues(randomBuffer);
    value = randomBuffer[0];
  } while (value >= limit);

  return value % max;
}

/**
 * 紛らわしい文字の除外設定に応じて文字プールをフィルタリングする。
 */
function filterAmbiguousChars(pool: string, excludeAmbiguous: boolean): string {
  if (!excludeAmbiguous) {
    return pool;
  }

  return Array.from(pool)
    .filter((char) => !AMBIGUOUS_CHAR_SET.has(char))
    .join('');
}

/**
 * 設定で有効になっている各文字種の文字プール一覧を構築する。
 */
function getActivePools(config: PasswordConfig): string[] {
  const pools: string[] = [];

  if (config.includeUppercase) {
    const filtered = filterAmbiguousChars(UPPERCASE_CHARS, config.excludeAmbiguous);
    if (filtered.length > 0) {
      pools.push(filtered);
    }
  }

  if (config.includeLowercase) {
    const filtered = filterAmbiguousChars(LOWERCASE_CHARS, config.excludeAmbiguous);
    if (filtered.length > 0) {
      pools.push(filtered);
    }
  }

  if (config.includeNumbers) {
    const filtered = filterAmbiguousChars(NUMBER_CHARS, config.excludeAmbiguous);
    if (filtered.length > 0) {
      pools.push(filtered);
    }
  }

  if (config.includeSymbols) {
    const rawSymbols = config.symbolMode === 'full' ? FULL_SYMBOL_CHARS : SAFE_SYMBOL_CHARS;
    const filtered = filterAmbiguousChars(rawSymbols, config.excludeAmbiguous);
    if (filtered.length > 0) {
      pools.push(filtered);
    }
  }

  return pools;
}

/**
 * 指定された設定で有効な文字プール全体の重複を除いた文字数を返す。
 * すべての文字種が無効な場合は 0 を返す。
 */
export function getActivePoolSize(config: PasswordConfig): number {
  const activePools = getActivePools(config);
  if (activePools.length === 0) {
    return 0;
  }

  return new Set<string>(activePools.join('')).size;
}

/**
 * パスワード長を許容範囲（MIN_PASSWORD_LENGTH〜MAX_PASSWORD_LENGTH）に安全に丸める。
 */
function clampPasswordLength(length: number): number {
  const normalized =
    typeof length === 'number' && Number.isFinite(length)
      ? Math.round(length)
      : DEFAULT_PASSWORD_CONFIG.length;

  return Math.min(MAX_PASSWORD_LENGTH, Math.max(MIN_PASSWORD_LENGTH, normalized));
}

/**
 * 指定された設定に基づき、暗号論的に安全なパスワードを生成する。
 * - 有効な文字種それぞれから最低1文字ずつ確実に選出する
 * - 残りの文字数は全有効プールの結合文字列から一様に選出する
 * - 最後に Fisher-Yates シャッフルで全体の配置順を完全にランダム化する
 */
export function generatePassword(config: PasswordConfig): string {
  const targetLength = clampPasswordLength(config.length);

  // 全文字種OFFの不正な設定が渡された場合はデフォルト設定へフォールバックする
  const activePools = getActivePools(config);
  const poolsToUse =
    activePools.length > 0 ? activePools : getActivePools(DEFAULT_PASSWORD_CONFIG);

  const selectedChars: string[] = [];

  // ON になっている各文字種から最低1文字ずつ必ず選出する
  for (const pool of poolsToUse) {
    selectedChars.push(pool[secureRandomInt(pool.length)]);
  }

  // 残りの文字数を全有効プールの結合文字列から選出する
  const combinedPool = poolsToUse.join('');
  const remainingCount = targetLength - selectedChars.length;
  for (let i = 0; i < remainingCount; i++) {
    selectedChars.push(combinedPool[secureRandomInt(combinedPool.length)]);
  }

  // Fisher-Yates シャッフルで先頭への文字種偏りを解消する
  for (let i = selectedChars.length - 1; i > 0; i--) {
    const swapIndex = secureRandomInt(i + 1);
    const currentChar = selectedChars[i];
    selectedChars[i] = selectedChars[swapIndex];
    selectedChars[swapIndex] = currentChar;
  }

  return selectedChars.join('');
}
