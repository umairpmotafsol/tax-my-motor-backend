/**
 * A Direct Debit order arrives with the customer's mandate details and
 * somebody at the supplier has to check them before the first
 * collection. When a field is wrong the order goes back to the customer
 * with that field named, and returns when they have fixed it — as many
 * times as it takes.
 */

/**
 * How many times a supplier can send the same mandate back before it
 * stops being a correction and becomes something an admin should see.
 * The loop itself is not cut off — the send-back after this many still
 * reaches the customer — but the order is flagged alongside it.
 */
export const BANK_ROUNDS_BEFORE_FLAG = 3;

export enum BankField {
  AccountHolder = 'accountHolder',
  AccountNumber = 'accountNumber',
  SortCode = 'sortCode',
  DateOfBirth = 'dateOfBirth',
  /**
   * No longer asked for. Kept so orders placed while it was — and the
   * review notes on them — still read back; it is not in BANK_FIELDS,
   * so nothing checks, edits or flags it any more.
   */
  Iban = 'iban',
}

/** What a mandate is made of now: the fields asked for, checked, and flagged. */
export const BANK_FIELDS: BankField[] = [
  BankField.AccountHolder,
  BankField.AccountNumber,
  BankField.SortCode,
  BankField.DateOfBirth,
];

export const BANK_FIELD_LABEL: Record<BankField, string> = {
  [BankField.AccountHolder]: 'Account holder name',
  [BankField.AccountNumber]: 'Account number',
  [BankField.SortCode]: 'Sort code',
  [BankField.DateOfBirth]: 'Date of birth',
  [BankField.Iban]: 'IBAN',
};

export enum BankReviewStatus {
  /** With the supplier, waiting to be looked at. */
  Submitted = 'submitted',
  /** Back with the customer, with the bad fields named. */
  ChangesRequested = 'changes_requested',
  /** Signed off; the mandate can be set up. */
  Approved = 'approved',
}

export enum BankReviewActor {
  Supplier = 'supplier',
  Customer = 'customer',
}
