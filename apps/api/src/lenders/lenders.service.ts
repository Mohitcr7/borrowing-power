import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { LenderRules } from '../calculator/calculator.js';
import { PrismaService, prismaErrorCode } from '../common/prisma.service.js';
import type { ValidationError } from '../common/validation.js';
import type { Lender } from '../generated/prisma/client.js';
import type { LenderRulesInput } from './lender-rules.schema.js';

const toRules = (row: Lender): LenderRules => ({
  id: row.id,
  name: row.name,
  interestRatePct: row.interestRatePct.toNumber(),
  bufferPct: row.bufferPct.toNumber(),
  rentalSharePct: row.rentalSharePct.toNumber(),
  cardCommitmentPct: row.cardCommitmentPct.toNumber(),
  minExpensesSingle: row.minExpensesSingle.toNumber(),
  minExpensesCouple: row.minExpensesCouple.toNumber(),
  minExpensesPerDependant: row.minExpensesPerDependant.toNumber(),
  maxDti: row.maxDti.toNumber(),
});

@Injectable()
export class LendersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<LenderRules[]> {
    return (await this.prisma.lender.findMany({ orderBy: { name: 'asc' } })).map(toRules);
  }

  async create(data: LenderRulesInput): Promise<LenderRules> {
    return toRules(await this.explainErrors(this.prisma.lender.create({ data })));
  }

  async update(id: string, data: LenderRulesInput): Promise<LenderRules> {
    return toRules(await this.explainErrors(this.prisma.lender.update({ where: { id }, data })));
  }

  async remove(id: string): Promise<void> {
    await this.explainErrors(this.prisma.lender.delete({ where: { id } }));
  }

  private async explainErrors<T>(query: Promise<T>): Promise<T> {
    try {
      return await query;
    } catch (error) {
      const code = prismaErrorCode(error);
      if (code === 'P2025') throw new NotFoundException('That lender no longer exists.');
      if (code === 'P2002') {
        const conflict: ValidationError = {
          message: 'Some details need fixing.',
          fieldErrors: { name: 'Another lender already has this name' },
        };
        throw new ConflictException(conflict);
      }
      throw error;
    }
  }
}
