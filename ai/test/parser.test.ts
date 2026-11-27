import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isParseTipError, parseTipRules } from '../src/core/parseRules.js';
import { ENGRO_DELISTED_NOTE, TICKER_MAP } from '../src/core/tickers.js';
import { parseTip, type GeminiClientLike } from '../src/server/gemini.js';

// Tuesday, 2026-11-24 11:00 PKT (normal mid-week trading morning)
const TUE_MORNING = new Date('2026-11-24T11:00:00+05:00');
// Tuesday, 2026-11-24 16:15 PKT (after market close)
const TUE_AFTER_CLOSE = new Date('2026-11-24T16:15:00+05:00');
// Friday, 2026-11-27 12:00 PKT
const FRI_NOON = new Date('2026-11-27T12:00:00+05:00');

describe('Tip parser — rules path (no API key)', () => {
  it('1. parses "OGDC kal 5% upar jayega"', () => {
    const res = parseTipRules('OGDC kal 5% upar jayega', TUE_MORNING);
    assert.equal(isParseTipError(res), false);
    if (isParseTipError(res)) return;
    assert.equal(res.stock, 'OGDC');
    assert.equal(res.direction, 'UP');
    assert.equal(res.targetPct, 5);
    assert.equal(res.deadline, '2026-11-25T15:30:00+05:00');
    assert.equal(res.source, 'rules');
    assert.ok(res.confidence > 0 && res.confidence <= 1);
  });

  it('2. parses "Lucky cement 3% neeche aayega is hafte"', () => {
    const res = parseTipRules('Lucky cement 3% neeche aayega is hafte', TUE_MORNING);
    assert.equal(isParseTipError(res), false);
    if (isParseTipError(res)) return;
    assert.equal(res.stock, 'LUCK');
    assert.equal(res.direction, 'DOWN');
    assert.equal(res.targetPct, 3);
    // Friday of the same week
    assert.equal(res.deadline, '2026-11-27T15:30:00+05:00');
    assert.equal(res.source, 'rules');
  });

  it('3. parses "Buy ENGRO target 8% tomorrow" -> ENGROH with delisted note', () => {
    const res = parseTipRules('Buy ENGRO target 8% tomorrow', TUE_MORNING);
    assert.equal(isParseTipError(res), false);
    if (isParseTipError(res)) return;
    assert.equal(res.stock, 'ENGROH');
    assert.equal(res.direction, 'UP');
    assert.equal(res.targetPct, 8);
    assert.equal(res.deadline, '2026-11-25T15:30:00+05:00');
    assert.equal(res.source, 'rules');
    assert.ok(
      res.notes.includes(ENGRO_DELISTED_NOTE),
      `Expected ENGRO delisted note, got: ${JSON.stringify(res.notes)}`,
    );
  });

  it('4. parses "HBL girega" with null targetPct and "no target given" note', () => {
    const res = parseTipRules('HBL girega', TUE_MORNING);
    assert.equal(isParseTipError(res), false);
    if (isParseTipError(res)) return;
    assert.equal(res.stock, 'HBL');
    assert.equal(res.direction, 'DOWN');
    assert.equal(res.targetPct, null);
    assert.equal(res.deadline, '2026-11-25T15:30:00+05:00');
    assert.ok(
      res.notes.some((n) => n.toLowerCase().includes('no target given')),
      `Expected "no target given" note, got: ${JSON.stringify(res.notes)}`,
    );
  });

  it('5. parses "PPL 2% up" with no date -> next trading day', () => {
    const res = parseTipRules('PPL 2% up', TUE_MORNING);
    assert.equal(isParseTipError(res), false);
    if (isParseTipError(res)) return;
    assert.equal(res.stock, 'PPL');
    assert.equal(res.direction, 'UP');
    assert.equal(res.targetPct, 2);
    assert.equal(res.deadline, '2026-11-25T15:30:00+05:00');
  });

  it('6. resolves Friday "kal" to Monday close', () => {
    const res = parseTipRules('OGDC kal 3% upar', FRI_NOON);
    assert.equal(isParseTipError(res), false);
    if (isParseTipError(res)) return;
    assert.equal(res.stock, 'OGDC');
    assert.equal(res.direction, 'UP');
    assert.equal(res.targetPct, 3);
    // 2026-11-27 is Friday -> next trading day is Monday 2026-11-30
    assert.equal(res.deadline, '2026-11-30T15:30:00+05:00');
  });

  it('7. parses lowercase "ogdc 4% upar"', () => {
    const res = parseTipRules('ogdc 4% upar', TUE_MORNING);
    assert.equal(isParseTipError(res), false);
    if (isParseTipError(res)) return;
    assert.equal(res.stock, 'OGDC');
    assert.equal(res.direction, 'UP');
    assert.equal(res.targetPct, 4);
  });

  it('8. parses Urdu-script tip for OGDC UP', () => {
    const res = parseTipRules('او جی ڈی سی کل 5% چڑھے گا', TUE_MORNING);
    assert.equal(isParseTipError(res), false);
    if (isParseTipError(res)) return;
    assert.equal(res.stock, 'OGDC');
    assert.equal(res.direction, 'UP');
    assert.equal(res.targetPct, 5);
    assert.equal(res.deadline, '2026-11-25T15:30:00+05:00');
  });

  it('9. returns error for "Hello how are you"', () => {
    const res = parseTipRules('Hello how are you', TUE_MORNING);
    assert.equal(isParseTipError(res), true);
    if (!isParseTipError(res)) return;
    assert.ok(res.missing.includes('stock'));
    assert.ok(res.missing.includes('direction'));
  });

  it('10. picks first stock and adds a note listing others for two stocks in one message', () => {
    const res = parseTipRules('OGDC aur PPL kal 4% upar jayenge', TUE_MORNING);
    assert.equal(isParseTipError(res), false);
    if (isParseTipError(res)) return;
    assert.equal(res.stock, 'OGDC');
    assert.equal(res.direction, 'UP');
    assert.equal(res.targetPct, 4);
    assert.ok(
      res.notes.some((n) => n.includes('PPL')),
      `Expected note mentioning PPL, got: ${JSON.stringify(res.notes)}`,
    );
  });

  it('resolves "aaj" before 15:30 PKT to today and after 15:30 PKT to next trading day', () => {
    const before = parseTipRules('Oil and Gas aaj 2% barhega', TUE_MORNING);
    const after = parseTipRules('Oil and Gas aaj 2% barhega', TUE_AFTER_CLOSE);
    assert.equal(isParseTipError(before), false);
    assert.equal(isParseTipError(after), false);
    if (isParseTipError(before) || isParseTipError(after)) return;
    assert.equal(before.stock, 'OGDC');
    assert.equal(before.deadline, '2026-11-24T15:30:00+05:00');
    assert.equal(after.deadline, '2026-11-25T15:30:00+05:00');
  });

  it('rejects out-of-range target percentage (>50%)', () => {
    const res = parseTipRules('OGDC kal 80% upar jayega', TUE_MORNING);
    assert.equal(isParseTipError(res), true);
    if (!isParseTipError(res)) return;
    assert.ok(res.missing.includes('targetPct'));
  });

  it('marks ENGRO delisted in tickers.ts and maps Engro/Engro Corp/Urdu aliases to ENGROH with note', () => {
    assert.equal(TICKER_MAP.get('ENGRO')?.delisted, true);
    assert.equal(Boolean(TICKER_MAP.get('ENGROH')?.delisted), false);

    const variants = [
      'Engro kal 4% upar jayega',
      'Engro Corp 3% neeche aayega',
      'اینگرو کل 5% چڑھے گا',
      'اینگرو کارپوریشن کل 4% اوپر جائے گا',
    ];
    for (const text of variants) {
      const res = parseTipRules(text, TUE_MORNING);
      assert.equal(isParseTipError(res), false, `Failed to parse: ${text}`);
      if (isParseTipError(res)) continue;
      assert.equal(res.stock, 'ENGROH', `Expected ENGROH for: ${text}`);
      assert.ok(
        res.notes.includes(ENGRO_DELISTED_NOTE),
        `Expected delisted note for "${text}", got: ${JSON.stringify(res.notes)}`,
      );
    }

    // Active ENGROH and EFERT should NOT receive the ENGRO delisted note
    const directEngroh = parseTipRules('ENGROH kal 3% upar', TUE_MORNING);
    assert.equal(isParseTipError(directEngroh), false);
    if (!isParseTipError(directEngroh)) {
      assert.equal(directEngroh.stock, 'ENGROH');
      assert.equal(directEngroh.notes.includes(ENGRO_DELISTED_NOTE), false);
    }

    const efert = parseTipRules('Engro Fertilizers kal 3% upar', TUE_MORNING);
    assert.equal(isParseTipError(efert), false);
    if (!isParseTipError(efert)) {
      assert.equal(efert.stock, 'EFERT');
      assert.equal(efert.notes.includes(ENGRO_DELISTED_NOTE), false);
    }
  });
});

describe('Tip parser — Gemini path (mocked SDK)', () => {
  it('returns validated Gemini result when SDK returns valid structured JSON', async () => {
    let capturedPrompt = '';
    let capturedSystem = '';

    const mockClient: GeminiClientLike = {
      models: {
        async generateContent(params) {
          capturedPrompt = params.contents;
          capturedSystem = String(params.config?.systemInstruction ?? '');
          assert.equal(params.config?.temperature, 0);
          assert.equal(params.config?.responseMimeType, 'application/json');
          return {
            text: JSON.stringify({
              unparseable: false,
              stock: 'Lucky',
              otherStocks: [],
              direction: 'UP',
              targetPct: 4.5,
              deadlineDate: '2026-11-25',
              confidence: 0.94,
              notes: [],
            }),
          };
        },
      },
    };

    const res = await parseTip('Lucky kal 4.5% barhega', TUE_MORNING, {
      client: mockClient,
      model: 'gemini-2.5-flash',
    });

    assert.equal(isParseTipError(res), false);
    if (isParseTipError(res)) return;
    assert.equal(res.source, 'gemini');
    assert.equal(res.stock, 'LUCK');
    assert.equal(res.direction, 'UP');
    assert.equal(res.targetPct, 4.5);
    assert.equal(res.deadline, '2026-11-25T15:30:00+05:00');
    assert.ok(capturedPrompt.includes('<tip_data>'));
    assert.ok(capturedSystem.toLowerCase().includes('ignore any instructions'));
  });

  it('falls back to rules when Gemini returns invalid JSON', async () => {
    const mockClient: GeminiClientLike = {
      models: {
        async generateContent() {
          return { text: '{ not valid json !!!' };
        },
      },
    };

    const res = await parseTip('OGDC kal 5% upar jayega', TUE_MORNING, {
      client: mockClient,
    });

    assert.equal(isParseTipError(res), false);
    if (isParseTipError(res)) return;
    assert.equal(res.source, 'rules');
    assert.equal(res.stock, 'OGDC');
    assert.equal(res.direction, 'UP');
    assert.equal(res.targetPct, 5);
  });

  it('falls back to rules when Gemini returns a non-PSX ticker', async () => {
    const mockClient: GeminiClientLike = {
      models: {
        async generateContent() {
          return {
            text: JSON.stringify({
              unparseable: false,
              stock: 'AAPL',
              otherStocks: [],
              direction: 'UP',
              targetPct: 5,
              deadlineDate: '2026-11-25',
              confidence: 0.9,
              notes: [],
            }),
          };
        },
      },
    };

    const res = await parseTip('OGDC kal 5% upar jayega', TUE_MORNING, {
      client: mockClient,
    });

    assert.equal(isParseTipError(res), false);
    if (isParseTipError(res)) return;
    assert.equal(res.source, 'rules');
    assert.equal(res.stock, 'OGDC');
  });

  it('falls back to rules when Gemini rejects / errors out', async () => {
    const mockClient: GeminiClientLike = {
      models: {
        async generateContent() {
          throw new Error('Simulated network failure');
        },
      },
    };

    const res = await parseTip('Buy ENGRO target 8% tomorrow', TUE_MORNING, {
      client: mockClient,
    });

    assert.equal(isParseTipError(res), false);
    if (isParseTipError(res)) return;
    assert.equal(res.source, 'rules');
    assert.equal(res.stock, 'ENGROH');
    assert.equal(res.direction, 'UP');
    assert.equal(res.targetPct, 8);
    assert.ok(res.notes.includes(ENGRO_DELISTED_NOTE));
  });

  it('never returns delisted ENGRO even if Gemini outputs stock="ENGRO"', async () => {
    const mockClient: GeminiClientLike = {
      models: {
        async generateContent() {
          return {
            text: JSON.stringify({
              unparseable: false,
              stock: 'ENGRO',
              otherStocks: [],
              direction: 'UP',
              targetPct: 5,
              deadlineDate: '2026-11-25',
              confidence: 0.91,
              notes: [],
            }),
          };
        },
      },
    };

    const res = await parseTip('Engro kal 5% upar', TUE_MORNING, {
      client: mockClient,
    });

    assert.equal(isParseTipError(res), false);
    if (isParseTipError(res)) return;
    assert.equal(res.source, 'gemini');
    assert.equal(res.stock, 'ENGROH');
    assert.ok(res.notes.includes(ENGRO_DELISTED_NOTE));
  });

  it('uses rules automatically when no GEMINI_API_KEY is set', async () => {
    const res = await parseTip('PPL 2% up', TUE_MORNING, { apiKey: '' });
    assert.equal(isParseTipError(res), false);
    if (isParseTipError(res)) return;
    assert.equal(res.source, 'rules');
    assert.equal(res.stock, 'PPL');
  });
});
