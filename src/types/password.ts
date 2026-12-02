/**
 * 記号モードの定義
 * - 'safe': 環境や入力欄による制約を受けにくい安全な記号のみ
 * - 'full': ASCII記号全般
 */
export type SymbolMode = 'safe' | 'full';

/**
 * パスワード生成の設定型
 */
export interface PasswordConfig {
  /** 生成する文字数（4〜64） */
  length: number;
  /** 英大文字（A-Z）を含めるか */
  includeUppercase: boolean;
  /** 英小文字（a-z）を含めるか */
  includeLowercase: boolean;
  /** 数字（0-9）を含めるか */
  includeNumbers: boolean;
  /** 記号を含めるか */
  includeSymbols: boolean;
  /** 記号セットの選択モード */
  symbolMode: SymbolMode;
  /** I, l, 1, O, 0 などの紛らわしい文字を除外するか */
  excludeAmbiguous: boolean;
}

/**
 * パスワード強度の5段階レベル
 */
export type StrengthLevel = 'danger' | 'weak' | 'fair' | 'strong' | 'fortress';

/**
 * パスワード強度の表示ラベル
 */
export type StrengthLabel = '危険' | '弱い' | '普通' | '強い' | '鉄壁';

/**
 * パスワード強度解析の結果型
 */
export interface StrengthResult {
  /** エントロピー（bit） */
  entropyBits: number;
  /** 強度レベル識別子 */
  level: StrengthLevel;
  /** 5段階スコア（1〜5） */
  score: 1 | 2 | 3 | 4 | 5;
  /** 日本語強度ラベル */
  label: StrengthLabel;
  /** 解読目安時間の表示文字列 */
  crackTimeLabel: string;
}

/**
 * メモリ内での一時生成履歴アイテム型
 * ※セキュリティ上、LocalStorage等への永続化は行わない
 */
export interface HistoryItem {
  /** 一意識別子 */
  id: string;
  /** 生成されたパスワード文字列 */
  password: string;
  /** エントロピー（bit） */
  entropyBits: number;
  /** 強度レベル */
  level: StrengthLevel;
  /** 強度ラベル */
  label: string;
  /** 生成日時（UNIXミリ秒） */
  createdAt: number;
}

/** パスワード文字数の下限 */
export const MIN_PASSWORD_LENGTH = 4;

/** パスワード文字数の上限 */
export const MAX_PASSWORD_LENGTH = 64;

/** デフォルトのパスワード生成設定 */
export const DEFAULT_PASSWORD_CONFIG: PasswordConfig = {
  length: 16,
  includeUppercase: true,
  includeLowercase: true,
  includeNumbers: true,
  includeSymbols: true,
  symbolMode: 'safe',
  excludeAmbiguous: true,
};
