import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsString, MaxLength } from 'class-validator';

import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { BANK_MISMATCH_MESSAGE } from '../../common/utils/bank.util';
import { checkSortCodeAndAccount, ModulusResult } from './modulus/modulus-check';

class CheckAccountDto {
  @IsString()
  @MaxLength(12)
  sortCode!: string;

  @IsString()
  @MaxLength(12)
  accountNumber!: string;
}

@ApiTags('bank')
@Controller('bank')
@Roles(Role.Customer)
export class BankController {
  /**
   * The bank details screens ask this once a sort code and account
   * number are both typed, so a typo is pointed out before the order is
   * placed rather than by the supplier afterwards.
   *
   * Always 200: the answer is the result, not the status. The app lets
   * the customer carry on when it cannot reach this at all — placing the
   * order runs the same check again.
   */
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('check')
  @HttpCode(200)
  @ApiOperation({ summary: 'Does this account number fit this sort code? (Vocalink modulus check)' })
  check(@Body() dto: CheckAccountDto): { result: ModulusResult; message: string | null } {
    const result = checkSortCodeAndAccount(dto.sortCode, dto.accountNumber);
    return { result, message: result === 'invalid' ? BANK_MISMATCH_MESSAGE : null };
  }
}
