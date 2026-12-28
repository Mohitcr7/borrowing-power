import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { type ClientInputs, clientInputsSchema } from '../calculator/client-inputs.js';
import { BorrowingService } from './borrowing.service.js';

@Controller('calculations')
export class BorrowingController {
  constructor(private readonly borrowing: BorrowingService) {}

  /** POST because the inputs are private: they should not end up in a URL. Nothing is stored. */
  @Post()
  @HttpCode(200)
  calculate(@Body({ schema: clientInputsSchema }) inputs: ClientInputs) {
    return this.borrowing.calculate(inputs);
  }
}
