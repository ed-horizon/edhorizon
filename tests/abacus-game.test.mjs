import test from "node:test";
import assert from "node:assert/strict";
import {
    DEFAULT_ABACUS_CONFIG,
    fromRods,
    generateQuestions,
    generateTerms,
    hintFor,
    movesFor,
    normalizeAbacusConfig,
    termRank,
    toRods,
} from "../lib/games/abacus.ts";

const LEVELS = ["direct", "five", "ten", "mixed"];

test("Rods round-trip every number", () => {
    for (let n = 0; n <= 9999; n++) assert.equal(fromRods(toRods(n, 4)), n);
});

test("Soroban moves are classified by the technique they need", () => {
    const kind = (total, term) => movesFor(total, term)[0].kind;
    assert.equal(kind(2, 2), "direct");
    assert.equal(kind(2, 6), "direct");
    assert.equal(kind(9, -6), "direct");
    assert.equal(kind(4, 1), "five");
    assert.equal(kind(3, 4), "five");
    assert.equal(kind(5, -1), "five");
    assert.equal(kind(9, 1), "ten");
    assert.equal(kind(8, 7), "ten");
    assert.equal(kind(11, -9), "ten");
    assert.equal(kind(6, 7), "combo"); // +10 -3, where -3 itself needs a five friend
    assert.equal(kind(49, 1), "combo"); // carry onto a rod already showing 4
});

test("Hints give the correct friend", () => {
    assert.equal(hintFor(3, 4), "Ones rod: +4 is +5 −1");
    assert.equal(hintFor(8, 7), "Ones rod: +7 is +10 −3");
    assert.equal(hintFor(12, -4), "Ones rod: −4 is −10 +6");
});

test("Every teacher setting produces a full sum at exactly the chosen level", () => {
    for (const level of LEVELS)
        for (const digits of [1, 2, 3])
            for (const termsPerSum of [2, 3, 4, 5])
                for (const allowSubtraction of [true, false])
                    for (let i = 0; i < 5; i++) {
                        const config = { ...DEFAULT_ABACUS_CONFIG, level, digits, termsPerSum, allowSubtraction };
                        const terms = generateTerms(config);
                        const label = JSON.stringify({ level, digits, termsPerSum, allowSubtraction, terms });
                        assert.equal(terms.length, termsPerSum, label);
                        let total = terms[0];
                        let rank = 0;
                        for (const term of terms.slice(1)) {
                            rank = Math.max(rank, termRank(total, term));
                            total += term;
                            assert.ok(total >= 1 && total < 10 ** (digits + 1), label);
                            if (!allowSubtraction) assert.ok(term > 0, label);
                        }
                        assert.equal(rank, LEVELS.indexOf(level), label);
                    }
});

test("Read questions always offer four different options including the answer", () => {
    for (const digits of [1, 2, 3]) {
        const config = { ...DEFAULT_ABACUS_CONFIG, digits, questionsPerMode: 10 };
        for (let i = 0; i < 50; i++)
            for (const q of generateQuestions(config, ["read"])) {
                assert.equal(new Set(q.options).size, 4);
                assert.ok(q.options.includes(q.answer));
            }
    }
});

test("Broken saved configs fall back to safe settings", () => {
    assert.deepEqual(normalizeAbacusConfig({}), DEFAULT_ABACUS_CONFIG);
    assert.deepEqual(normalizeAbacusConfig(null), DEFAULT_ABACUS_CONFIG);
    const fixed = normalizeAbacusConfig({ modes: ["bogus"], digits: 99, termsPerSum: NaN, level: "x" });
    assert.equal(fixed.digits, 3);
    assert.equal(fixed.modes.length, 4);
    assert.equal(fixed.level, "direct");
    assert.equal(fixed.termsPerSum, DEFAULT_ABACUS_CONFIG.termsPerSum);
});
