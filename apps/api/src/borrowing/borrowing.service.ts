import { Injectable } from '@nestjs/common';
import { type Comparison, compareLenders } from '../calculator/calculator.js';
import { type ClientInputs, findInputWarnings, type InputWarning } from '../calculator/client-inputs.js';
import { LendersService } from '../lenders/lenders.service.js';

export interface Calculation extends Comparison {
  warnings: InputWarning[];
}

/** Runs the calculator against the lenders currently in the database. */
@Injectable()
export class BorrowingService {
  constructor(private readonly lenders: LendersService) {}

  async calculate(inputs: ClientInputs): Promise<Calculation> {
    const comparison = compareLenders(inputs, await this.lenders.list());
    return { ...comparison, warnings: findInputWarnings(inputs) };
  }
}
