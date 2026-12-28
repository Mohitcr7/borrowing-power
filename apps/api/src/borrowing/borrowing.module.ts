import { Module } from '@nestjs/common';
import { LendersModule } from '../lenders/lenders.module.js';
import { BorrowingController } from './borrowing.controller.js';
import { BorrowingService } from './borrowing.service.js';

@Module({
  imports: [LendersModule],
  controllers: [BorrowingController],
  providers: [BorrowingService],
  exports: [BorrowingService],
})
export class BorrowingModule {}
