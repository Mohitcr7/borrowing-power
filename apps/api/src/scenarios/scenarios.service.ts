import { Injectable, NotFoundException } from '@nestjs/common';
import { BorrowingService } from '../borrowing/borrowing.service.js';
import type { Comparison } from '../calculator/calculator.js';
import { PrismaService, prismaErrorCode } from '../common/prisma.service.js';
import type { Prisma, Scenario } from '../generated/prisma/client.js';
import type { SavedScenario, SaveScenario } from './scenario.schema.js';

const toSavedScenario = (row: Scenario): SavedScenario => ({
  id: row.id,
  name: row.name,
  inputs: {
    applicantType: row.applicantType,
    dependants: row.dependants,
    netMonthlyIncome: row.netMonthlyIncome.toNumber(),
    grossAnnualIncome: row.grossAnnualIncome.toNumber(),
    monthlyRentalIncome: row.monthlyRentalIncome.toNumber(),
    monthlyLivingExpenses: row.monthlyLivingExpenses.toNumber(),
    monthlyLoanRepayments: row.monthlyLoanRepayments.toNumber(),
    loanBalances: row.loanBalances.toNumber(),
    creditCardLimits: row.creditCardLimits.toNumber(),
    loanTermYears: row.loanTermYears,
  },
  // Written only by `toRow` below, so the shape is ours.
  comparison: row.comparison as unknown as Comparison,
  updatedAt: row.updatedAt.toISOString(),
});

@Injectable()
export class ScenariosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly borrowing: BorrowingService,
  ) {}

  /** Newest first. ponytail: no paging, capped at 200. Add a cursor when brokers have accounts. */
  async list(): Promise<SavedScenario[]> {
    const rows = await this.prisma.scenario.findMany({ orderBy: { updatedAt: 'desc' }, take: 200 });
    return rows.map(toSavedScenario);
  }

  async get(id: string): Promise<SavedScenario> {
    const row = await this.prisma.scenario.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('That scenario no longer exists.');
    return toSavedScenario(row);
  }

  async create(scenario: SaveScenario): Promise<SavedScenario> {
    return toSavedScenario(await this.prisma.scenario.create({ data: await this.toRow(scenario) }));
  }

  async update(id: string, scenario: SaveScenario): Promise<SavedScenario> {
    const data = await this.toRow(scenario);
    return toSavedScenario(await this.orNotFound(this.prisma.scenario.update({ where: { id }, data })));
  }

  async remove(id: string): Promise<void> {
    await this.orNotFound(this.prisma.scenario.delete({ where: { id } }));
  }

  private async toRow({ name, inputs }: SaveScenario) {
    const { results, topLenderIds } = await this.borrowing.calculate(inputs);
    const comparison = { results, topLenderIds } as unknown as Prisma.InputJsonObject;
    return { name, ...inputs, comparison };
  }

  private async orNotFound<T>(query: Promise<T>): Promise<T> {
    try {
      return await query;
    } catch (error) {
      if (prismaErrorCode(error) === 'P2025') {
        throw new NotFoundException('That scenario no longer exists.');
      }
      throw error;
    }
  }
}
