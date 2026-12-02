import type {
  PasswordConfig,
  StrengthLabel,
  StrengthLevel,
  StrengthResult,
} from '../types/password';
import { getActivePoolSize } from './passwordGenerator';

/** オフライン総当たり攻撃の想定試行速度（1秒あたり 10^10 回）の常用対数 */
const LOG10_GUESSES_PER_SECOND = 10;

/** 1分あたりの秒数 */
const SECONDS_PER_MINUTE = 60;

/** 1時間あたりの秒数 */
const SECONDS_PER_HOUR = 3600;

/** 1日あたりの秒数 */
const SECONDS_PER_DAY = 86400;

/** 1ヶ月あたりの概算秒数（30日換算） */
const SECONDS_PER_MONTH = SECONDS_PER_DAY * 30;

/** 1年あたりの概算秒数（365.25日換算） */
const SECONDS_PER_YEAR = SECONDS_PER_DAY * 365.25;

/** 解読時間ラベルのしきい値（秒数の常用対数と表示ラベルの対応表） */
const CRACK_TIME_THRESHOLDS: ReadonlyArray<{ readonly maxLog10Seconds: number; readonly label: string }> = [
  { maxLog10Seconds: Math.log10(1), label: '一瞬' },
  { maxLog10Seconds: Math.log10(SECONDS_PER_MINUTE), label: '数秒' },
  { maxLog10Seconds: Math.log10(SECONDS_PER_HOUR), label: '数分' },
  { maxLog10Seconds: Math.log10(SECONDS_PER_DAY), label: '数時間' },
  { maxLog10Seconds: Math.log10(SECONDS_PER_MONTH), label: '数日' },
  { maxLog10Seconds: Math.log10(SECONDS_PER_YEAR), label: '数ヶ月' },
  { maxLog10Seconds: Math.log10(SECONDS_PER_YEAR) + 1, label: '数年' },
  { maxLog10Seconds: Math.log10(SECONDS_PER_YEAR) + 2, label: '数十年' },
  { maxLog10Seconds: Math.log10(SECONDS_PER_YEAR) + 3, label: '数百年' },
  { maxLog10Seconds: Math.log10(SECONDS_PER_YEAR) + 4, label: '数千年' },
  { maxLog10Seconds: Math.log10(SECONDS_PER_YEAR) + 6, label: '数万年' },
  { maxLog10Seconds: Math.log10(SECONDS_PER_YEAR) + 8, label: '数百万年' },
];

/**
 * エントロピー（bit）から5段階の強度評価（スコア・レベル・日本語ラベル）を決定する。
 */
function evaluateStrengthGrade(entropyBits: number): {
  score: 1 | 2 | 3 | 4 | 5;
  level: StrengthLevel;
  label: StrengthLabel;
} {
  if (entropyBits < 40) {
    return { score: 1, level: 'danger', label: '危険' };
  }
  if (entropyBits < 60) {
    return { score: 2, level: 'weak', label: '弱い' };
  }
  if (entropyBits < 80) {
    return { score: 3, level: 'fair', label: '普通' };
  }
  if (entropyBits < 110) {
    return { score: 4, level: 'strong', label: '強い' };
  }
  return { score: 5, level: 'fortress', label: '鉄壁' };
}

/**
 * エントロピー（bit）に基づき、オフライン総当たり（10^10回/秒）での平均解読目安を
 * 日本語ラベルとして算出する。
 * 超高エントロピーでもオーバーフローや NaN が起きないよう常用対数空間で計算する。
 */
function estimateCrackTimeLabel(entropyBits: number): string {
  if (!Number.isFinite(entropyBits) || entropyBits <= 0) {
    return '一瞬';
  }

  // 平均解読時間 t = 2^(E - 1) / 10^10 秒の常用対数 log10(t)
  const log10Seconds = (entropyBits - 1) * Math.log10(2) - LOG10_GUESSES_PER_SECOND;

  for (const threshold of CRACK_TIME_THRESHOLDS) {
    if (log10Seconds < threshold.maxLog10Seconds) {
      return threshold.label;
    }
  }

  return '数億年以上';
}

/**
 * パスワード文字列と生成設定からエントロピー・5段階強度評価・想定解読時間を解析する。
 */
export function analyzePasswordStrength(
  password: string,
  config: PasswordConfig
): StrengthResult {
  const rawPoolSize = getActivePoolSize(config);
  const safePoolSize = rawPoolSize > 1 ? rawPoolSize : 1;
  const passwordLength = password.length;

  // 有効文字数が 1 以下または空文字の場合はエントロピーを安全に 0 とする
  const entropyBits =
    passwordLength > 0 && safePoolSize > 1
      ? Math.round(passwordLength * Math.log2(safePoolSize))
      : 0;

  const { score, level, label } = evaluateStrengthGrade(entropyBits);
  const crackTimeLabel = estimateCrackTimeLabel(entropyBits);

  return {
    entropyBits,
    level,
    score,
    label,
    crackTimeLabel,
  };
}
