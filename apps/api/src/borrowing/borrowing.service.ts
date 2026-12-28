import { Injectable } from '@nestjs/common';
import { type Calculation, compareLenders } from '../calculator/calculator.js';
import { type ClientInputs, findInputWarnings } from '../calculator/client-inputs.js';
import { LendersService } from '../lenders/lenders.service.js';

/** Runs the calculator against the lenders currently in the database. */
@Injectable()
export class BorrowingService {
  constructor(private readonly lenders: LendersService) {}

  async calculate(inputs: ClientInputs): Promise<Calculation> {
    const comparison = compareLenders(inputs, await this.lenders.list());
    return { ...comparison, warnings: findInputWarnings(inputs) };
  }
}
