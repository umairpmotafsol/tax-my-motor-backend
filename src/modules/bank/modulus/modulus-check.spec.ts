import { checkSortCodeAndAccount, normaliseSortCode } from './modulus-check';

/**
 * Every test case in Vocalink's specification (v9.20, chapter 3), with
 * its number and the result the specification expects. After replacing
 * valacdos.txt / scsubtab.txt with a newer download, these should all
 * still pass.
 */
const VOCALINK_CASES: [number, string, string, boolean][] = [
  [1, '089999', '66374958', true],
  [2, '107999', '88837491', true],
  [3, '202959', '63748472', true],
  [4, '871427', '46238510', true],
  [5, '872427', '46238510', true],
  [6, '871427', '09123496', true],
  [7, '871427', '99123496', true],
  [8, '820000', '73688637', true],
  [9, '827999', '73988638', true],
  [10, '827101', '28748352', true],
  [11, '134020', '63849203', true],
  [12, '118765', '64371389', true],
  [13, '200915', '41011166', true],
  [14, '938611', '07806039', true],
  [15, '938600', '42368003', true],
  [16, '938063', '55065200', true],
  [17, '772798', '99345694', true],
  [18, '086090', '06774744', true],
  [19, '309070', '02355688', true],
  [20, '309070', '12345668', true],
  [21, '309070', '12345677', true],
  [22, '309070', '99345694', true],
  [23, '938063', '15764273', false],
  [24, '938063', '15764264', false],
  [25, '938063', '15763217', false],
  [26, '118765', '64371388', false],
  [27, '203099', '66831036', false],
  [28, '203099', '58716970', false],
  [29, '089999', '66374959', false],
  [30, '107999', '88837493', false],
  [31, '074456', '12345112', true],
  [32, '070116', '34012583', true],
  [33, '074456', '11104102', true],
  [34, '180002', '00000190', true],
];

describe("Vocalink's sort code and account number check", () => {
  it.each(VOCALINK_CASES)(
    'specification test case %i: %s %s',
    (_n, sortCode, account, valid) => {
      const result = checkSortCodeAndAccount(sortCode, account);
      /* Case 13 is a foreign currency account: valid because it cannot be checked. */
      expect(result === 'valid' || result === 'unchecked').toBe(valid);
    },
  );

  it("says it cannot check exception 6's foreign currency accounts, rather than calling them valid", () => {
    expect(checkSortCodeAndAccount('200915', '41011166')).toBe('unchecked');
  });

  it('catches a single mistyped digit', () => {
    expect(checkSortCodeAndAccount('089999', '66374958')).toBe('valid');
    expect(checkSortCodeAndAccount('089999', '66374968')).toBe('invalid');
    expect(checkSortCodeAndAccount('089999', '66347958')).toBe('invalid');
  });

  it('takes the sort code with or without dashes', () => {
    expect(checkSortCodeAndAccount('08-99-99', '66374958')).toBe('valid');
    expect(normaliseSortCode('08-99-99')).toBe('089999');
    expect(normaliseSortCode('08-99-9')).toBeNull();
  });

  it('cannot check a sort code no published rule covers', () => {
    expect(checkSortCodeAndAccount('000000', '12345678')).toBe('unchecked');
  });

  it('refuses anything that is not six and eight digits', () => {
    expect(checkSortCodeAndAccount('08999', '66374958')).toBe('invalid');
    expect(checkSortCodeAndAccount('089999', '6637495')).toBe('invalid');
    expect(checkSortCodeAndAccount('089999', '6637495a')).toBe('invalid');
  });
});
