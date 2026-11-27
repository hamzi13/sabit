export interface TickerInfo {
  ticker: string;
  name: string;
  sector: string;
  aliases: readonly string[];
  delisted?: boolean;
  replacedBy?: string;
  delistedNote?: string;
}

export const ENGRO_DELISTED_NOTE =
  'ENGRO was delisted in Jan 2025; using ENGROH (Engro Holdings)';

export const PSX_TICKERS: readonly TickerInfo[] = [
  {
    ticker: 'OGDC',
    name: 'Oil & Gas Development Company Limited',
    sector: 'Oil & Gas Exploration',
    aliases: [
      'ogdc',
      'ogdcl',
      'oil and gas',
      'oil & gas',
      'oil and gas development',
      'oil & gas development',
      'او جی ڈی سی',
      'او جی ڈی سی ایل',
      'آئل اینڈ گیس',
    ],
  },
  {
    ticker: 'PPL',
    name: 'Pakistan Petroleum Limited',
    sector: 'Oil & Gas Exploration',
    aliases: [
      'ppl',
      'pakistan petroleum',
      'pak petroleum',
      'پی پی ایل',
      'پاکستان پٹرولیم',
    ],
  },
  {
    ticker: 'LUCK',
    name: 'Lucky Cement Limited',
    sector: 'Cement',
    aliases: [
      'luck',
      'lucky cement',
      'lucky',
      'لکی سیمنٹ',
      'لکی',
    ],
  },
  {
    ticker: 'EFERT',
    name: 'Engro Fertilizers Limited',
    sector: 'Fertilizer',
    aliases: [
      'efert',
      'engro fertilizers',
      'engro fertilizer',
      'engro fert',
      'اینگرو فرٹیلائزر',
      'اینگرو فرٹیلائزرز',
    ],
  },
  {
    ticker: 'ENGRO',
    name: 'Engro Corporation Limited',
    sector: 'Conglomerate',
    delisted: true,
    replacedBy: 'ENGROH',
    delistedNote: ENGRO_DELISTED_NOTE,
    aliases: [
      'engro',
      'engro corp',
      'engro corporation',
      'اینگرو',
      'اینگرو کارپوریشن',
    ],
  },
  {
    ticker: 'ENGROH',
    name: 'Engro Holdings Limited',
    sector: 'Conglomerate',
    aliases: [
      'engroh',
      'engro holdings',
      'engro holding',
      'اینگرو ہولڈنگز',
    ],
  },
  {
    ticker: 'HBL',
    name: 'Habib Bank Limited',
    sector: 'Commercial Banks',
    aliases: [
      'hbl',
      'habib bank',
      'habib bank limited',
      'ایچ بی ایل',
      'حبیب بینک',
    ],
  },
  {
    ticker: 'MCB',
    name: 'MCB Bank Limited',
    sector: 'Commercial Banks',
    aliases: [
      'mcb',
      'mcb bank',
      'muslim commercial bank',
      'ایم سی بی',
      'مسلم کمرشل بینک',
    ],
  },
  {
    ticker: 'UBL',
    name: 'United Bank Limited',
    sector: 'Commercial Banks',
    aliases: [
      'ubl',
      'united bank',
      'united bank limited',
      'یو بی ایل',
      'یونائیٹڈ بینک',
    ],
  },
  {
    ticker: 'MEBL',
    name: 'Meezan Bank Limited',
    sector: 'Commercial Banks',
    aliases: [
      'mebl',
      'meezan bank',
      'meezan',
      'میزان بینک',
      'میزان',
    ],
  },
  {
    ticker: 'BAHL',
    name: 'Bank AL Habib Limited',
    sector: 'Commercial Banks',
    aliases: [
      'bahl',
      'bank al habib',
      'al habib',
      'بینک الحبیب',
    ],
  },
  {
    ticker: 'BAFL',
    name: 'Bank Alfalah Limited',
    sector: 'Commercial Banks',
    aliases: [
      'bafl',
      'bank alfalah',
      'alfalah',
      'بینک الفلاح',
      'الفلاح',
    ],
  },
  {
    ticker: 'NBP',
    name: 'National Bank of Pakistan',
    sector: 'Commercial Banks',
    aliases: [
      'nbp',
      'national bank',
      'national bank of pakistan',
      'این بی پی',
      'نیشنل بینک',
    ],
  },
  {
    ticker: 'HUBC',
    name: 'Hub Power Company Limited',
    sector: 'Power Generation',
    aliases: [
      'hubc',
      'hubco',
      'hub power',
      'ہب پاور',
      'ہبکو',
    ],
  },
  {
    ticker: 'PSO',
    name: 'Pakistan State Oil Company Limited',
    sector: 'Oil & Gas Marketing',
    aliases: [
      'pso',
      'pakistan state oil',
      'state oil',
      'پی ایس او',
      'پاکستان اسٹیٹ آئل',
    ],
  },
  {
    ticker: 'MARI',
    name: 'Mari Energies Limited',
    sector: 'Oil & Gas Exploration',
    aliases: [
      'mari',
      'mari petroleum',
      'mari energies',
      'ماری پٹرولیم',
      'ماری انرجیز',
      'ماری',
    ],
  },
  {
    ticker: 'POL',
    name: 'Pakistan Oilfields Limited',
    sector: 'Oil & Gas Exploration',
    aliases: [
      'pol',
      'pakistan oilfields',
      'pak oilfields',
      'پی او ایل',
    ],
  },
  {
    ticker: 'SYS',
    name: 'Systems Limited',
    sector: 'Technology & Communication',
    aliases: [
      'sys',
      'systems limited',
      'systems ltd',
      'سسٹمز لمیٹڈ',
      'سسٹمز',
    ],
  },
  {
    ticker: 'TRG',
    name: 'TRG Pakistan Limited',
    sector: 'Technology & Communication',
    aliases: [
      'trg',
      'trg pakistan',
      'ٹی آر جی',
    ],
  },
  {
    ticker: 'FFC',
    name: 'Fauji Fertilizer Company Limited',
    sector: 'Fertilizer',
    aliases: [
      'ffc',
      'fauji fertilizer',
      'fauji fert',
      'ایف ایف سی',
      'فوجی فرٹیلائزر',
    ],
  },
  {
    ticker: 'DGKC',
    name: 'D.G. Khan Cement Company Limited',
    sector: 'Cement',
    aliases: [
      'dgkc',
      'dg khan cement',
      'd.g. khan cement',
      'dg cement',
      'ڈی جی خان سیمنٹ',
    ],
  },
  {
    ticker: 'MLCF',
    name: 'Maple Leaf Cement Factory Limited',
    sector: 'Cement',
    aliases: [
      'mlcf',
      'maple leaf cement',
      'maple leaf',
      'میپل لیف سیمنٹ',
      'میپل لیف',
    ],
  },
  {
    ticker: 'FCCL',
    name: 'Fauji Cement Company Limited',
    sector: 'Cement',
    aliases: [
      'fccl',
      'fauji cement',
      'فوجی سیمنٹ',
    ],
  },
  {
    ticker: 'PIOC',
    name: 'Pioneer Cement Limited',
    sector: 'Cement',
    aliases: [
      'pioc',
      'pioneer cement',
      'پائنیئر سیمنٹ',
    ],
  },
  {
    ticker: 'ATRL',
    name: 'Attock Refinery Limited',
    sector: 'Refinery',
    aliases: [
      'atrl',
      'attock refinery',
      'اٹک ریفائنری',
    ],
  },
  {
    ticker: 'NRL',
    name: 'National Refinery Limited',
    sector: 'Refinery',
    aliases: [
      'nrl',
      'national refinery',
      'نیشنل ریفائنری',
    ],
  },
  {
    ticker: 'SNGP',
    name: 'Sui Northern Gas Pipelines Limited',
    sector: 'Oil & Gas Marketing',
    aliases: [
      'sngp',
      'sui northern',
      'sui gas',
      'ایس این جی پی',
      'سوئی ناردرن',
      'سوئی گیس',
    ],
  },
  {
    ticker: 'SSGC',
    name: 'Sui Southern Gas Company Limited',
    sector: 'Oil & Gas Marketing',
    aliases: [
      'ssgc',
      'sui southern',
      'ایس ایس جی سی',
      'سوئی سدرن',
    ],
  },
  {
    ticker: 'SEARL',
    name: 'The Searle Company Limited',
    sector: 'Pharmaceuticals',
    aliases: [
      'searl',
      'searle',
      'سرل',
    ],
  },
  {
    ticker: 'ILP',
    name: 'Interloop Limited',
    sector: 'Textile Composite',
    aliases: [
      'ilp',
      'interloop',
      'انٹرلوپ',
    ],
  },
  {
    ticker: 'NML',
    name: 'Nishat Mills Limited',
    sector: 'Textile Composite',
    aliases: [
      'nml',
      'nishat mills',
      'نشاط ملز',
    ],
  },
  {
    ticker: 'KEL',
    name: 'K-Electric Limited',
    sector: 'Power Generation',
    aliases: [
      'kel',
      'k-electric',
      'k electric',
      'kelectric',
      'کے الیکٹرک',
    ],
  },
  {
    ticker: 'PTC',
    name: 'Pakistan Telecommunication Company Limited',
    sector: 'Technology & Communication',
    aliases: [
      'ptc',
      'ptcl',
      'پی ٹی سی ایل',
    ],
  },
  {
    ticker: 'PAEL',
    name: 'Pak Elektron Limited',
    sector: 'Cable & Electrical Goods',
    aliases: [
      'pael',
      'pak elektron',
      'پاک الیکٹران',
    ],
  },
  {
    ticker: 'UNITY',
    name: 'Unity Foods Limited',
    sector: 'Food & Personal Care',
    aliases: [
      'unity',
      'unity foods',
      'یونٹی فوڈز',
    ],
  },
  {
    ticker: 'AIRLINK',
    name: 'Air Link Communication Limited',
    sector: 'Technology & Communication',
    aliases: [
      'airlink',
      'air link',
      'ایئر لنک',
    ],
  },
  {
    ticker: 'SAZEW',
    name: 'Sazgar Engineering Works Limited',
    sector: 'Automobile Assembler',
    aliases: [
      'sazew',
      'sazgar',
      'سازگار',
    ],
  },
  {
    ticker: 'INDU',
    name: 'Indus Motor Company Limited',
    sector: 'Automobile Assembler',
    aliases: [
      'indu',
      'indus motor',
      'انڈس موٹر',
    ],
  },
  {
    ticker: 'HCAR',
    name: 'Honda Atlas Cars (Pakistan) Limited',
    sector: 'Automobile Assembler',
    aliases: [
      'hcar',
      'honda atlas',
      'ہونڈا اٹلس',
    ],
  },
  {
    ticker: 'AVN',
    name: 'Avanceon Limited',
    sector: 'Technology & Communication',
    aliases: [
      'avn',
      'avanceon',
      'ایوانسیون',
    ],
  },
  {
    ticker: 'NETSOL',
    name: 'NetSol Technologies Limited',
    sector: 'Technology & Communication',
    aliases: [
      'netsol',
      'نیٹ سول',
    ],
  },
] as const;

export const TICKER_MAP: ReadonlyMap<string, TickerInfo> = new Map(
  PSX_TICKERS.map((entry) => [entry.ticker, entry]),
);

export const VALID_TICKERS: readonly string[] = PSX_TICKERS.map((entry) => entry.ticker);

export const ACTIVE_TICKERS: readonly string[] = PSX_TICKERS.filter((entry) => !entry.delisted).map(
  (entry) => entry.ticker,
);

interface AliasEntry {
  alias: string;
  ticker: string;
  isUrdu: boolean;
  isExactTicker: boolean;
}

const URDU_CHAR_RE = /[\u0600-\u06FF]/;
const ASCII_WORD_CHAR_RE = /[A-Za-z0-9]/;

// Sort longest aliases first so "engro fertilizers" matches EFERT before "engro" matches ENGRO.
const ALIAS_ENTRIES: readonly AliasEntry[] = PSX_TICKERS.flatMap((info) =>
  info.aliases.map((alias) => ({
    alias: alias.toLowerCase(),
    ticker: info.ticker,
    isUrdu: URDU_CHAR_RE.test(alias),
    isExactTicker: alias.toUpperCase() === info.ticker,
  })),
).sort((a, b) => b.alias.length - a.alias.length);

const DIRECT_ALIAS_MAP: ReadonlyMap<string, string> = new Map(
  ALIAS_ENTRIES.map((entry) => [entry.alias, entry.ticker]),
);

export function isKnownTicker(symbol: string): boolean {
  return TICKER_MAP.has(symbol.trim().toUpperCase());
}

export function isActiveTicker(symbol: string): boolean {
  const info = TICKER_MAP.get(symbol.trim().toUpperCase());
  return Boolean(info && !info.delisted);
}

export interface ResolvedTicker {
  ticker: string;
  replacedFrom?: string;
  note?: string;
}

function resolveCanonicalInfo(rawTicker: string): ResolvedTicker | null {
  const info = TICKER_MAP.get(rawTicker);
  if (!info) return null;
  if (!info.delisted) {
    return { ticker: info.ticker };
  }
  if (!info.replacedBy) {
    return null;
  }
  const replacement = TICKER_MAP.get(info.replacedBy);
  if (!replacement || replacement.delisted) {
    return null;
  }
  return {
    ticker: replacement.ticker,
    replacedFrom: info.ticker,
    note: info.delistedNote,
  };
}

export function resolveActiveTicker(input: string): ResolvedTicker | null {
  const cleaned = input.trim().replace(/^\$/, '').replace(/\s+/g, ' ');
  if (!cleaned) return null;

  const upper = cleaned.toUpperCase();
  if (TICKER_MAP.has(upper)) {
    return resolveCanonicalInfo(upper);
  }

  const lower = cleaned.toLowerCase();
  const direct = DIRECT_ALIAS_MAP.get(lower);
  if (direct) {
    return resolveCanonicalInfo(direct);
  }

  // Try matching within a longer company name string (e.g., "Lucky Cement Ltd.")
  const matches = findTickersInText(cleaned);
  if (matches.length === 0) return null;
  const first = matches[0]!;
  return {
    ticker: first.ticker,
    replacedFrom: first.replacedFrom,
    note: first.note,
  };
}

export function resolveStockName(input: string): string | null {
  return resolveActiveTicker(input)?.ticker ?? null;
}

export interface TickerMatch {
  ticker: string;
  index: number;
  endIndex: number;
  matched: string;
  isExactTicker: boolean;
  replacedFrom?: string;
  note?: string;
}

function hasValidBoundary(text: string, start: number, end: number, isUrdu: boolean): boolean {
  const prev = start > 0 ? text[start - 1]! : '';
  const next = end < text.length ? text[end]! : '';

  if (isUrdu) {
    const prevBad = prev !== '' && URDU_CHAR_RE.test(prev);
    const nextBad = next !== '' && URDU_CHAR_RE.test(next);
    return !prevBad && !nextBad;
  }

  const prevBad = prev !== '' && ASCII_WORD_CHAR_RE.test(prev);
  const nextBad = next !== '' && ASCII_WORD_CHAR_RE.test(next);
  return !prevBad && !nextBad;
}

export function findTickersInText(text: string): TickerMatch[] {
  const lower = text.toLowerCase();
  const rawMatches: TickerMatch[] = [];
  const occupied = new Array<boolean>(text.length).fill(false);

  for (const entry of ALIAS_ENTRIES) {
    let searchFrom = 0;
    while (searchFrom < lower.length) {
      const idx = lower.indexOf(entry.alias, searchFrom);
      if (idx === -1) break;
      const end = idx + entry.alias.length;
      searchFrom = idx + 1;

      if (!hasValidBoundary(lower, idx, end, entry.isUrdu)) {
        continue;
      }

      let overlaps = false;
      for (let i = idx; i < end; i++) {
        if (occupied[i]) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      const resolved = resolveCanonicalInfo(entry.ticker);
      if (!resolved) continue;

      for (let i = idx; i < end; i++) {
        occupied[i] = true;
      }
      rawMatches.push({
        ticker: resolved.ticker,
        index: idx,
        endIndex: end,
        matched: text.slice(idx, end),
        isExactTicker: entry.isExactTicker,
        ...(resolved.replacedFrom ? { replacedFrom: resolved.replacedFrom } : {}),
        ...(resolved.note ? { note: resolved.note } : {}),
      });
    }
  }

  rawMatches.sort((a, b) => a.index - b.index);

  // Deduplicate by resolved ticker, keeping first occurrence in text order
  const seen = new Set<string>();
  const unique: TickerMatch[] = [];
  for (const match of rawMatches) {
    if (!seen.has(match.ticker)) {
      seen.add(match.ticker);
      unique.push(match);
    }
  }
  return unique;
}
