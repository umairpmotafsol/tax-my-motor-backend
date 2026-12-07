import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * UK sort code and account number check — Vocalink's (Pay.UK) published
 * "modulus checking" rules, the ones the banks themselves use to catch a
 * mistyped account number.
 *
 * It answers one question: could this account number exist at this sort
 * code? A typo almost always makes the sums fail. A pass does not prove
 * the account is open, or that it is the customer's — the supplier's
 * review is still what signs a mandate off.
 *
 * The rules come in two files, kept next to this one exactly as
 * Vocalink publishes them, so updating is a matter of replacing them:
 *
 *   valacdos.txt   which check (and weights) each sort code range uses
 *   scsubtab.txt   sort codes swapped for another under exception 5
 *
 * Both are at https://www.vocalink.com/tools/modulus-checking/, with the
 * specification they implement (v9.20 when this was written). Vocalink
 * updates them a few times a year; the specification's test cases are
 * in modulus-check.spec.ts and should still pass after an update.
 */

export type ModulusResult =
  /** The sums add up: a possible account number for this sort code. */
  | 'valid'
  /** They do not: almost certainly a typo in one or the other. */
  | 'invalid'
  /**
   * The rules cannot say. The sort code is outside every range Vocalink
   * publishes rules for (some banks don't), or exception 6 marks the
   * account as a foreign currency one. Presumed fine, as the spec says.
   */
  | 'unchecked';

type Method = 'MOD10' | 'MOD11' | 'DBLAL';

interface Rule {
  start: string;
  end: string;
  method: Method;
  /** u v w x y z a b c d e f g h — sort code then account number. */
  weights: number[];
  exception: number;
}

const DATA_DIR = __dirname;

function parseRules(text: string): Rule[] {
  return text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const parts = line.split(/\s+/);
      return {
        start: parts[0],
        end: parts[1],
        method: parts[2] as Method,
        weights: parts.slice(3, 17).map(Number),
        exception: parts[17] ? Number(parts[17]) : 0,
      };
    });
}

function parseSubstitutions(text: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const [from, to] = line.trim().split(/\s+/);
    if (from && to) {
      map.set(from, to);
    }
  }
  return map;
}

let tables: { rules: Rule[]; substitutions: Map<string, string> } | null = null;

/** Read once, on first use. */
function load() {
  if (!tables) {
    tables = {
      rules: parseRules(readFileSync(join(DATA_DIR, 'valacdos.txt'), 'utf8')),
      substitutions: parseSubstitutions(readFileSync(join(DATA_DIR, 'scsubtab.txt'), 'utf8')),
    };
  }
  return tables;
}

/* Positions in the 14 digits (sort code, then account), in the specification's letters. */
const B = 7;
const G = 12;
const H = 13;

/* The same letters as positions in the 8 digit account number alone. */
const ACC_A = 0;
const ACC_C = 2;
const ACC_G = 6;
const ACC_H = 7;

/** Exception 2, a ≠ 0 and g ≠ 9. */
const EX2_WEIGHTS = [0, 0, 1, 2, 5, 3, 6, 4, 8, 7, 10, 9, 3, 1];
/** Exception 2, a ≠ 0 and g = 9. */
const EX2_WEIGHTS_G9 = [0, 0, 0, 0, 0, 0, 0, 0, 8, 7, 10, 9, 3, 1];

/** Exception 7 and 10: weights for u to b set to zero. */
const zeroiseUToB = (weights: number[]) => weights.map((w, i) => (i <= B ? 0 : w));

const toDigits = (value: string) => value.split('').map(Number);

/** The weighted total, as each method adds it up. */
function total(method: Method, digits: number[], weights: number[]): number {
  let sum = 0;
  for (let i = 0; i < 14; i += 1) {
    const product = digits[i] * weights[i];
    /* Double alternate adds the digits of each product: 16 counts as 1 + 6. */
    sum +=
      method === 'DBLAL'
        ? String(Math.abs(product))
            .split('')
            .reduce((acc, d) => acc + Number(d), 0)
        : product;
  }
  return sum;
}

/** One row of the table, applied with that row's exception. */
function passes(
  rule: Rule,
  sortCode: string,
  account: string,
  substitutions: Map<string, string>,
): boolean {
  const acc = toDigits(account);
  let sc = sortCode;
  let weights = rule.weights;

  switch (rule.exception) {
    case 2:
      if (acc[ACC_A] !== 0) {
        weights = acc[ACC_G] === 9 ? EX2_WEIGHTS_G9 : EX2_WEIGHTS;
      }
      break;
    case 5:
      sc = substitutions.get(sortCode) ?? sortCode;
      break;
    case 7:
      if (acc[ACC_G] === 9) {
        weights = zeroiseUToB(weights);
      }
      break;
    case 8:
      sc = '090126';
      break;
    case 9:
      /* Lloyds euro accounts, all held at 30-96-34. */
      sc = '309634';
      break;
    case 10: {
      const ab = account.slice(0, 2);
      if ((ab === '09' || ab === '99') && acc[ACC_G] === 9) {
        weights = zeroiseUToB(weights);
      }
      break;
    }
  }

  const digits = [...toDigits(sc), ...acc];
  let sum = total(rule.method, digits, weights);

  if (rule.exception === 1) {
    sum += 27;
  }

  if (rule.exception === 5) {
    if (rule.method === 'DBLAL') {
      const h = digits[H];
      const remainder = sum % 10;
      return remainder === 0 ? h === 0 : 10 - remainder === h;
    }
    const g = digits[G];
    const remainder = sum % 11;
    if (remainder === 0) {
      return g === 0;
    }
    if (remainder === 1) {
      return false;
    }
    return 11 - remainder === g;
  }

  const modulus = rule.method === 'MOD11' ? 11 : 10;

  if (rule.exception === 4) {
    /* The remainder has to be the account's last two digits. */
    return sum % modulus === Number(account.slice(6, 8));
  }

  if (sum % modulus === 0) {
    return true;
  }

  if (rule.exception === 14) {
    /*
     * Coutts. A last digit of 0, 1 or 9 is dropped, a 0 goes on the
     * front, and the same check is run again.
     */
    const last = account[7];
    if (last !== '0' && last !== '1' && last !== '9') {
      return false;
    }
    const moved = '0' + account.slice(0, 7);
    return total(rule.method, [...toDigits(sc), ...toDigits(moved)], weights) % modulus === 0;
  }

  return false;
}

/** "12-34-56" or "123456" -> "123456". Null for anything else. */
export function normaliseSortCode(value: string): string | null {
  const digits = String(value ?? '').replace(/[\s-]/g, '');
  return /^\d{6}$/.test(digits) ? digits : null;
}

/**
 * Checks a sort code and an 8 digit account number against the rules.
 * Anything that is not six and eight digits is 'invalid' — the format
 * checks elsewhere name which one.
 */
export function checkSortCodeAndAccount(sortCode: string, accountNumber: string): ModulusResult {
  const sc = normaliseSortCode(sortCode);
  const account = String(accountNumber ?? '').replace(/\s/g, '');
  if (!sc || !/^\d{8}$/.test(account)) {
    return 'invalid';
  }

  const { rules, substitutions } = load();
  const matching = rules.filter(rule => rule.start <= sc && sc <= rule.end);
  if (matching.length === 0) {
    return 'unchecked';
  }

  const [first, second] = matching;
  const acc = toDigits(account);

  /* Exception 6: a foreign currency account, which the sums cannot check. */
  if (
    matching.some(rule => rule.exception === 6) &&
    acc[ACC_A] >= 4 &&
    acc[ACC_A] <= 8 &&
    acc[ACC_G] === acc[ACC_H]
  ) {
    return 'unchecked';
  }

  const ok = (rule: Rule) => passes(rule, sc, account, substitutions);

  if (!second) {
    return ok(first) ? 'valid' : 'invalid';
  }

  /* Exception 2 and 9: a sterling account, else a Lloyds euro one. */
  if (first.exception === 2 && second.exception === 9) {
    return ok(first) || ok(second) ? 'valid' : 'invalid';
  }

  /* Exceptions 10 and 11, and 12 and 13: either check passing is enough. */
  if (
    (first.exception === 10 && second.exception === 11) ||
    (first.exception === 12 && second.exception === 13)
  ) {
    return ok(first) || ok(second) ? 'valid' : 'invalid';
  }

  /* Exception 3: with c = 6 or 9 the second check is skipped. */
  if (second.exception === 3 && (acc[ACC_C] === 6 || acc[ACC_C] === 9)) {
    return ok(first) ? 'valid' : 'invalid';
  }

  /* Everything else: both checks must pass. */
  return ok(first) && ok(second) ? 'valid' : 'invalid';
}
