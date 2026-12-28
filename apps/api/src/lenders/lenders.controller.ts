import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../common/admin.guard.js';
import { type LenderRulesInput, lenderRulesSchema } from './lender-rules.schema.js';
import { LendersService } from './lenders.service.js';

@Controller('lenders')
export class LendersController {
  constructor(private readonly lenders: LendersService) {}

  @Get()
  list() {
    return this.lenders.list();
  }

  @Post()
  @UseGuards(AdminGuard)
  create(@Body({ schema: lenderRulesSchema }) rules: LenderRulesInput) {
    return this.lenders.create(rules);
  }

  @Put(':id')
  @UseGuards(AdminGuard)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: lenderRulesSchema }) rules: LenderRulesInput,
  ) {
    return this.lenders.update(id, rules);
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(AdminGuard)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.lenders.remove(id);
  }
}
