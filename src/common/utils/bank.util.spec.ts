import { BankField } from '../enums/bank.enum';
import { accountMismatch, bankProblems } from './bank.util';

const mandate = {
  [BankField.AccountHolder]: 'Alex Morgan',
  [BankField.AccountNumber]: '66374958',
  [BankField.SortCode]: '08-99-99',
  [BankField.DateOfBirth]: '14/03/1985',
};

describe('the mandate rules', () => {
  it('no longer asks for an IBAN', () => {
    expect(bankProblems(mandate)).toEqual([]);
  });

  it("catches an account number that can't exist at the sort code", () => {
    expect(accountMismatch(mandate)).toBe(false);
    expect(accountMismatch({ ...mandate, [BankField.AccountNumber]: '66374959' })).toBe(true);
  });

  it('leaves a malformed number to the format check, and an uncovered sort code alone', () => {
    expect(accountMismatch({ ...mandate, [BankField.AccountNumber]: '6637' })).toBe(false);
    expect(bankProblems({ ...mandate, [BankField.AccountNumber]: '6637' })).toEqual([
      BankField.AccountNumber,
    ]);
    expect(accountMismatch({ ...mandate, [BankField.SortCode]: '00-00-00' })).toBe(false);
  });
});
