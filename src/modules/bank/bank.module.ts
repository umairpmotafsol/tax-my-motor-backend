import { Module } from '@nestjs/common';

import { BankController } from './bank.controller';

/** The sort code and account number check. Bank review itself lives with the orders. */
@Module({
  controllers: [BankController],
})
export class BankModule {}
