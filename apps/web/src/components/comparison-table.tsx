import type { ReactNode } from 'react';
import type { ClientInputs, Comparison, LenderResult } from 'api/contracts';
import { cents, dollars, joinNames, limitName, number } from '@/lib/format';

export function ComparisonTable({ inputs, comparison }: { inputs: ClientInputs; comparison: Comparison }) {
  const { results, topLenderIds } = comparison;
  const isTop = (result: LenderResult) => topLenderIds.includes(result.lenderId);
  const tallest = Math.max(0, ...results.flatMap(({ breakdown }) => [breakdown.servicingLimit, breakdown.dtiLimit]));

  const row = (label: ReactNode, cell: (result: LenderResult) => ReactNode, className = '') => (
    <tr className={className}>
      <th
        scope="row"
        className="bg-surface text-muted sticky left-0 z-10 w-22 min-w-22 py-2 pr-1 pl-3 text-left align-top text-xs font-normal sm:w-48 sm:min-w-44 sm:pl-5 sm:text-sm"
      >
        {label}
      </th>
      {results.map((result) => (
        <td
          key={result.lenderId}
          className={`min-w-21 px-1.5 py-2 text-right align-top text-[0.8125rem] sm:px-4 sm:text-sm ${isTop(result) ? 'bg-brand-tint' : ''}`}
        >
          {cell(result)}
        </td>
      ))}
    </tr>
  );

  return (
    <div className="panel -mx-3 overflow-x-auto max-sm:rounded-none max-sm:border-x-0 sm:mx-0 print:border-0">
      <table className="w-full border-collapse">
        <caption className="sr-only">Borrowing power by lender, with the working behind each figure</caption>
        <thead>
          <tr>
            <td className="bg-surface sticky left-0 z-10" />
            {results.map((result) => (
              <th
                key={result.lenderId}
                scope="col"
                className={`px-1.5 pt-4 pb-1 text-right align-bottom sm:px-4 ${isTop(result) ? 'bg-brand-tint' : ''}`}
              >
                {isTop(result) && (
                  <span className="bg-brand mb-1 inline-block rounded px-1.5 py-0.5 text-[0.6875rem] font-semibold text-white">
                    Highest
                  </span>
                )}
                <span className="block text-[0.8125rem] font-semibold sm:text-sm">{result.lenderName}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {row(
            <strong className="text-ink font-semibold sm:leading-7">Maximum borrowing</strong>,
            (result) => <span className="text-base font-bold sm:text-xl">{dollars(result.maxBorrowing)}</span>,
          )}
          {row('Monthly repayment', (result) => cents(result.monthlyRepayment))}
          {row('Limit applied', limitWithReason)}
          {tallest > 0 &&
            row(
              <LimitKey />,
              (result) => <LimitBars breakdown={result.breakdown} tallest={tallest} />,
              'print:hidden',
            )}
        </tbody>
        <tbody className="border-line border-t">
          <tr>
            <th
              scope="rowgroup"
              colSpan={results.length + 1}
              className="px-3 pt-4 pb-1 text-left text-sm font-bold sm:px-5"
            >
              Why the numbers differ
            </th>
          </tr>
          {row('Income after tax', () => cents(inputs.netMonthlyIncome))}
          {row('Plus rent counted', ({ breakdown }) => cents(breakdown.rentalIncomeCounted))}
          {row('Less living expenses used', ({ breakdown }) => (
            <>
              {cents(breakdown.livingExpensesUsed)}
              <small className="text-muted block text-xs">
                {breakdown.livingExpensesUsed > inputs.monthlyLivingExpenses ? "lender's minimum" : 'as declared'}
              </small>
            </>
          ))}
          {row('Less loan repayments', () => cents(inputs.monthlyLoanRepayments))}
          {row('Less credit card commitment', ({ breakdown }) => cents(breakdown.cardCommitment))}
          {row(
            <strong className="text-ink font-semibold">Monthly surplus</strong>,
            ({ breakdown }) => (
              <strong className={`font-semibold ${breakdown.monthlySurplus < 0 ? 'text-danger' : ''}`}>
                {cents(breakdown.monthlySurplus)}
              </strong>
            ),
            'border-line border-t',
          )}
          {row('Tested at', ({ breakdown }) => (
            <>
              {number(breakdown.assessmentRatePct)}%
              <small className="text-muted block text-xs">{number(breakdown.interestRatePct)}% plus buffer</small>
            </>
          ))}
          {row('Servicing limit', ({ breakdown, limitApplied }) => (
            <Limit applies={limitApplied === 'SERVICING'}>{breakdown.servicingLimit}</Limit>
          ))}
          {row('DTI limit', ({ breakdown, limitApplied }) => (
            <Limit applies={limitApplied === 'DTI'}>{breakdown.dtiLimit}</Limit>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const Limit = ({ applies, children }: { applies: boolean; children: number }) => (
  <span className={applies ? 'font-bold' : 'text-muted'}>{dollars(children)}</span>
);

function limitWithReason({ limitApplied, breakdown }: LenderResult) {
  let reason = '';
  if (limitApplied === 'SERVICING' && breakdown.monthlySurplus < 0) reason = 'negative surplus';
  if (limitApplied === 'SERVICING' && breakdown.monthlySurplus === 0) reason = 'no surplus';
  if (limitApplied === 'DTI' && breakdown.dtiLimit < 0) reason = 'debts over the cap';
  return (
    <>
      {limitName(limitApplied)}
      {reason && <small className="text-danger block text-xs">{reason}</small>}
    </>
  );
}

const LimitKey = () => (
  <>
    The lower limit applies
    <span className="mt-2 flex items-center gap-1.5">
      <span aria-hidden className="bg-servicing size-2.5 rounded-xs" /> Servicing
    </span>
    <span className="mt-1 flex items-center gap-1.5">
      <span aria-hidden className="bg-dti size-2.5 rounded-xs" /> DTI
    </span>
  </>
);

/** Both limits on one scale across all lenders, with a dashed line at the one that applies. */
function LimitBars({ breakdown, tallest }: { breakdown: LenderResult['breakdown']; tallest: number }) {
  const height = (limit: number) => `${(Math.max(0, limit) / tallest) * 100}%`;
  const servicing = `Servicing limit ${dollars(breakdown.servicingLimit)}`;
  const dti = `DTI limit ${dollars(breakdown.dtiLimit)}`;
  return (
    <div
      role="img"
      aria-label={`${servicing}, ${dti}`}
      className="border-muted/50 relative ml-auto flex h-28 w-18 items-end justify-center gap-0.5 border-b sm:w-24"
    >
      <span title={servicing} className="bg-servicing w-6 rounded-t sm:w-7" style={{ height: height(breakdown.servicingLimit) }} />
      <span title={dti} className="bg-dti w-6 rounded-t sm:w-7" style={{ height: height(breakdown.dtiLimit) }} />
      <span
        className="border-ink pointer-events-none absolute inset-x-0 border-t-2 border-dashed"
        style={{ bottom: height(Math.min(breakdown.servicingLimit, breakdown.dtiLimit)) }}
      />
    </div>
  );
}

/** The result in one or two sentences, including ties and "nobody will lend". */
export function ComparisonHeadline({ comparison }: { comparison: Comparison }) {
  const { results, topLenderIds } = comparison;
  const top = results.filter((result) => topLenderIds.includes(result.lenderId));
  const best = top[0];
  if (results.length === 0) {
    return <Headline title="There are no lenders to compare yet" detail="Add one on the Lenders page." />;
  }
  if (!best) {
    return (
      <Headline
        title="No lender would lend on these figures"
        detail="Monthly costs use up the income, or existing debts are over the cap. The working below shows which."
      />
    );
  }
  const cheapest = top.reduce((a, b) => (b.monthlyRepayment < a.monthlyRepayment ? b : a));
  return (
    <Headline
      title={`${joinNames(top.map((result) => result.lenderName))} ${top.length > 1 ? 'offer' : 'offers'} the most: ${dollars(best.maxBorrowing)}`}
      detail={
        top.length > 1
          ? `Of these, ${cheapest.lenderName} has the lowest repayment: ${cents(cheapest.monthlyRepayment)} a month.`
          : `Repayments would be ${cents(best.monthlyRepayment)} a month at ${best.lenderName}'s current rate.`
      }
    />
  );
}

const Headline = ({ title, detail }: { title: string; detail: string }) => (
  <div aria-live="polite">
    <h2 className="amount text-xl font-bold text-balance sm:text-2xl">{title}</h2>
    <p className="amount text-muted mt-1 text-sm">{detail}</p>
  </div>
);
