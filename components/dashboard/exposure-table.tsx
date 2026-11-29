import Link from 'next/link';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CircleDashed,
  Minus,
} from 'lucide-react';

import type {
  Asset,
  ExposurePool,
  ExposureRowMonitored,
  ExposureRowNotMonitored,
  ExposureRowQuoteAsset,
} from '@/lib/keel/api/types';
import { UNMEASURED_TOKEN } from '@/lib/keel/design/tokens';
import {
  BINDING_TERM_WORDS,
  MANIPULATION_STATE_WORDS,
  presentVerdict,
  sortedPools,
  type VerdictPresentation,
} from '@/lib/keel/exposure/rows';
import { assetId, truncateIssuer } from '@/lib/keel/format/decimal';
import { classify } from '@/lib/keel/format/value';
import { dashboardAssetPath } from '@/lib/keel/routes';
import { cn } from '@/lib/keel/utils';

import { Value } from './value';

/**
 * Blend reserves beside Keel's capacity, one row per asset.
 *
 * THE VERDICT IS NOT A BAND AND IS NOT DRAWN AS ONE. It carries no band colour and none
 * of the band silhouettes. An EXCEEDS in CRITICAL red would be a risk classification the
 * engine did not make: the comparison is against chosen, uncalibrated thresholds, and
 * the row's own caveats say so. The verdict is carried by its word, its icon and its
 * weight, in the same ink as the figures beside it.
 *
 * THE CAVEATS ARE ON THE ROW, NOT BEHIND IT. The contract says they are always shown
 * beside the headline and never only in a detail view, so each row is followed by its
 * caveats in full. The detail figures the contract names as detail (`ratioLiq`,
 * `ratioMan`, both terms of `C_max`, the per-pool breakdown) are behind a disclosure.
 *
 * Every amount is labelled an upper bound where it is shown, because the response says
 * every supplied amount and exposure in it is one.
 */

const VERDICT_ICONS = {
  'arrow-up-from-line': ArrowUpFromLine,
  'arrow-down-to-line': ArrowDownToLine,
  'circle-dashed': CircleDashed,
  minus: Minus,
} as const;

export function VerdictMark({
  verdict,
  className,
}: {
  verdict: VerdictPresentation;
  className?: string;
}) {
  const Icon = VERDICT_ICONS[verdict.icon];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap',
        verdict.unmeasured
          ? 'italic text-[var(--unmeasured)]'
          : 'font-semibold text-[var(--keel-ink-strong)]',
        className,
      )}
    >
      <Icon
        aria-hidden="true"
        className="size-4 shrink-0"
        strokeWidth={2}
        style={
          verdict.unmeasured ? { color: UNMEASURED_TOKEN.mark } : undefined
        }
      />
      {verdict.label}
    </span>
  );
}

function AssetName({ asset }: { asset: Asset }) {
  return (
    <span className="block min-w-0">
      <Link
        href={dashboardAssetPath(assetId(asset.code, asset.issuer))}
        className="font-medium text-[var(--keel-ink-strong)] underline-offset-2 hover:text-[var(--keel-accent)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--keel-accent)]"
      >
        {asset.code}
      </Link>
      {asset.issuer ? (
        <span
          className="tabular block text-xs text-[var(--keel-muted)]"
          title={asset.issuer}
        >
          {truncateIssuer(asset.issuer)}
        </span>
      ) : (
        <span className="block text-xs text-[var(--keel-muted)]">native</span>
      )}
    </span>
  );
}

/** A contract StrKey, shortened in the middle, whole in the title and on copy. */
function Address({ value, className }: { value: string; className?: string }) {
  return (
    <code className={cn('tabular text-xs', className)} title={value}>
      {truncateIssuer(value, 6)}
    </code>
  );
}

/**
 * Every ledger the row was read at, so the direction of the gap is recoverable: the
 * contract sends the gap as an absolute value and every ledger number beside it.
 */
function Ledgers({ row }: { row: ExposureRowMonitored }) {
  const pools =
    row.poolLedgerSeqMin === row.poolLedgerSeqMax
      ? String(row.poolLedgerSeqMin)
      : `${row.poolLedgerSeqMin} to ${row.poolLedgerSeqMax}`;
  return (
    <dl className="tabular grid grid-cols-[auto_1fr] gap-x-2 text-xs whitespace-nowrap">
      <dt className="text-[var(--keel-muted)]">Keel</dt>
      <dd>{row.keelLedgerSeq}</dd>
      <dt className="text-[var(--keel-muted)]">Pools</dt>
      <dd>{pools}</dd>
      <dt className="text-[var(--keel-muted)]">Gap</dt>
      <dd>{row.ledgerGap}</dd>
    </dl>
  );
}

function Caveats({ row }: { row: ExposureRowMonitored }) {
  return (
    <ul className="flex flex-col gap-1 text-xs text-[var(--keel-ink)]">
      {row.caveats.map((caveat) => (
        <li key={caveat.code} data-caveat={caveat.code}>
          {caveat.text}
        </li>
      ))}
      {row.caveatsNotShown.map((removed) => (
        <li
          key={removed.code}
          data-caveat-not-shown={removed.code}
          className="text-[var(--keel-muted)]"
        >
          {removed.text}
        </li>
      ))}
    </ul>
  );
}

function PoolBreakdown({
  pools,
  unit,
  priced,
}: {
  pools: readonly ExposurePool[];
  unit: string | null;
  /** False where the contract carries no price, so no exposure column is drawn. */
  priced: boolean;
}) {
  return (
    <div className="min-w-0 overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-[var(--keel-border)] text-[var(--keel-muted)]">
            <th scope="col" className="py-1.5 pr-3 text-left font-medium">
              Pool
            </th>
            <th scope="col" className="py-1.5 pr-3 text-right font-medium">
              Ledger
            </th>
            <th scope="col" className="py-1.5 pr-3 text-right font-medium">
              Supplied, upper bound
            </th>
            {priced ? (
              <th scope="col" className="py-1.5 text-right font-medium">
                Exposure, upper bound
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {sortedPools(pools).map((pool) => (
            <tr
              key={pool.poolAddress}
              className="border-b border-[var(--keel-border)] last:border-0"
            >
              <td className="py-1.5 pr-3">
                <Address value={pool.poolAddress} />
              </td>
              <td className="tabular py-1.5 pr-3 text-right">
                {pool.poolLedgerSeq}
              </td>
              <td className="py-1.5 pr-3 text-right">
                <SuppliedValue raw={pool.suppliedUnits} unit={unit} />
              </td>
              {priced ? (
                <td className="py-1.5 text-right">
                  <Value
                    value={classify(pool.exposureUsdc, 'USDC')}
                    maxFractionDigits={2}
                  />
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * A supplied amount. A reserve Keel does not monitor has no code to name its unit by,
 * so the unit is said to be the token's own rather than left off or guessed.
 */
function SuppliedValue({ raw, unit }: { raw: string; unit: string | null }) {
  return (
    <>
      <Value value={classify(raw, unit)} maxFractionDigits={2} />
      {unit === null ? (
        <span className="text-[var(--keel-muted)]"> units</span>
      ) : null}
    </>
  );
}

function MonitoredDetail({ row }: { row: ExposureRowMonitored }) {
  const ratioNote = 'No threshold, and not on the scale of ratio A';
  return (
    <details className="group mt-2">
      <summary className="inline-flex min-h-9 cursor-pointer items-center rounded-sm text-xs font-medium text-[var(--keel-accent)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--keel-accent)]">
        Terms, detail ratios and {row.pools.length}{' '}
        {row.pools.length === 1 ? 'pool' : 'pools'}
      </summary>
      <div className="mt-2 grid gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          <dt className="text-[var(--keel-muted)]">Keel mid price</dt>
          <dd className="text-right">
            <Value value={classify(row.midPrice, 'USDC')} />
          </dd>
          <dt className="text-[var(--keel-muted)]">Liquidation term</dt>
          <dd className="text-right">
            <Value
              value={classify(row.maxSafeCollateralLiquidation, 'USDC')}
              maxFractionDigits={2}
            />
          </dd>
          <dt className="text-[var(--keel-muted)]">Manipulation term</dt>
          <dd className="text-right">
            <Value
              value={classify(row.maxSafeCollateralManipulation, 'USDC')}
              maxFractionDigits={2}
            />
          </dd>
          <dt className="text-[var(--keel-muted)]">Manipulation</dt>
          <dd className="text-right">
            {row.manipulationState === null ? (
              <Value value={classify(null)} />
            ) : (
              MANIPULATION_STATE_WORDS[row.manipulationState]
            )}
          </dd>
          <dt className="text-[var(--keel-muted)]" title={ratioNote}>
            Ratio, liquidation
          </dt>
          <dd className="text-right">
            <Value value={classify(row.ratioLiq)} />
          </dd>
          <dt className="text-[var(--keel-muted)]" title={ratioNote}>
            Ratio, manipulation
          </dt>
          <dd className="text-right">
            <Value value={classify(row.ratioMan)} />
          </dd>
          <dd className="col-span-2 mt-1 text-[var(--keel-muted)]">
            {ratioNote}.
          </dd>
        </dl>
        <PoolBreakdown pools={row.pools} unit={row.asset.code} priced />
      </div>
    </details>
  );
}

export function MonitoredExposureTable({
  rows,
}: {
  rows: readonly ExposureRowMonitored[];
}) {
  return (
    <>
      <div
        tabIndex={0}
        role="region"
        aria-label="Compared assets, scrollable"
        // From lg up only: seven columns and a ledger block do not fit 768px, and a
        // table that scrolls inside its panel hides the ledgers a reader needs to see.
        className="keel-panel hidden overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--keel-accent)] lg:block"
      >
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--keel-border)] bg-[var(--keel-surface-subtle)]">
              <th scope="col" className="keel-marker px-3 py-2.5 text-left">
                Asset
              </th>
              <th scope="col" className="keel-marker px-3 py-2.5 text-left">
                Verdict
              </th>
              <th scope="col" className="keel-marker px-3 py-2.5 text-right">
                Exposure, upper bound
              </th>
              <th scope="col" className="keel-marker px-3 py-2.5 text-right">
                Max safe collateral
              </th>
              <th scope="col" className="keel-marker px-3 py-2.5 text-right">
                Ratio A
              </th>
              <th scope="col" className="keel-marker px-3 py-2.5 text-left">
                Binding term
              </th>
              <th scope="col" className="keel-marker px-3 py-2.5 text-left">
                Ledgers
              </th>
            </tr>
          </thead>
          {rows.map((row) => (
            // One tbody per asset, so the caveat row below the figures belongs to
            // that asset for anyone reading the table by rows.
            <tbody
              key={row.contractAddress}
              className="border-b border-[var(--keel-border)] last:border-0"
            >
              <tr className="align-top">
                <td className="px-3 pt-3">
                  <AssetName asset={row.asset} />
                </td>
                <td className="px-3 pt-3">
                  <VerdictMark
                    verdict={presentVerdict(row.verdict, row.capacityIsZero)}
                  />
                </td>
                <td className="px-3 pt-3 text-right">
                  <Value
                    value={classify(row.exposureUsdc, 'USDC')}
                    maxFractionDigits={2}
                  />
                  <span className="block text-xs text-[var(--keel-muted)]">
                    <SuppliedValue
                      raw={row.suppliedUnits}
                      unit={row.asset.code}
                    />
                  </span>
                </td>
                <td className="px-3 pt-3 text-right">
                  <Value
                    value={classify(row.maxSafeCollateral, 'USDC')}
                    maxFractionDigits={2}
                  />
                </td>
                <td className="px-3 pt-3 text-right">
                  <Value value={classify(row.ratioA)} />
                </td>
                <td className="px-3 pt-3">
                  {row.bindingTerm === null ? (
                    <Value value={classify(null)} />
                  ) : (
                    BINDING_TERM_WORDS[row.bindingTerm]
                  )}
                </td>
                <td className="px-3 pt-3">
                  <Ledgers row={row} />
                </td>
              </tr>
              <tr>
                <td colSpan={7} className="px-3 pt-2 pb-3">
                  <Caveats row={row} />
                  <MonitoredDetail row={row} />
                </td>
              </tr>
            </tbody>
          ))}
        </table>
      </div>

      <ul className="flex flex-col gap-2 lg:hidden">
        {rows.map((row) => (
          <li key={row.contractAddress} className="keel-panel p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <AssetName asset={row.asset} />
              <VerdictMark
                verdict={presentVerdict(row.verdict, row.capacityIsZero)}
              />
            </div>
            <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
              <dt className="text-[var(--keel-muted)]">
                Exposure, upper bound
              </dt>
              <dd className="text-right">
                <Value
                  value={classify(row.exposureUsdc, 'USDC')}
                  maxFractionDigits={2}
                />
              </dd>
              <dt className="text-[var(--keel-muted)]">
                Supplied, upper bound
              </dt>
              <dd className="text-right">
                <SuppliedValue raw={row.suppliedUnits} unit={row.asset.code} />
              </dd>
              <dt className="text-[var(--keel-muted)]">Max safe collateral</dt>
              <dd className="text-right">
                <Value
                  value={classify(row.maxSafeCollateral, 'USDC')}
                  maxFractionDigits={2}
                />
              </dd>
              <dt className="text-[var(--keel-muted)]">Ratio A</dt>
              <dd className="text-right">
                <Value value={classify(row.ratioA)} />
              </dd>
              <dt className="text-[var(--keel-muted)]">Binding term</dt>
              <dd className="text-right">
                {row.bindingTerm === null ? (
                  <Value value={classify(null)} />
                ) : (
                  BINDING_TERM_WORDS[row.bindingTerm]
                )}
              </dd>
            </dl>
            <div className="mt-2.5 border-t border-[var(--keel-border)] pt-2.5">
              <Ledgers row={row} />
            </div>
            <div className="mt-2.5 border-t border-[var(--keel-border)] pt-2.5">
              <Caveats row={row} />
              <MonitoredDetail row={row} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * The rows that were read and not compared: the quote asset, and the reserves Keel does
 * not monitor. Each is a status with a quantity, never an error and never a zero.
 */
export function UncomparedReserveTable({
  rows,
  label,
}: {
  rows: readonly (ExposureRowQuoteAsset | ExposureRowNotMonitored)[];
  label: string;
}) {
  return (
    <>
      <div
        tabIndex={0}
        role="region"
        aria-label={label}
        className="keel-panel hidden overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--keel-accent)] md:block"
      >
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--keel-border)] bg-[var(--keel-surface-subtle)]">
              <th scope="col" className="keel-marker px-3 py-2.5 text-left">
                Reserve
              </th>
              <th scope="col" className="keel-marker px-3 py-2.5 text-right">
                Supplied, upper bound
              </th>
              <th scope="col" className="keel-marker px-3 py-2.5 text-right">
                Pools
              </th>
              <th scope="col" className="keel-marker px-3 py-2.5 text-right">
                Ledger
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.contractAddress}
                className="border-b border-[var(--keel-border)] align-top last:border-0"
              >
                <td className="px-3 py-2.5">
                  {row.asset === null ? (
                    <Address value={row.contractAddress} />
                  ) : (
                    <>
                      <AssetName asset={row.asset} />
                      <Address
                        value={row.contractAddress}
                        className="text-[var(--keel-muted)]"
                      />
                    </>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right">
                  <SuppliedValue
                    raw={row.suppliedUnits}
                    unit={row.asset?.code ?? null}
                  />
                </td>
                <td className="tabular px-3 py-2.5 text-right">
                  {row.pools.length}
                </td>
                <td className="tabular px-3 py-2.5 text-right">
                  {row.ledgerSeq}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile: the same rows as cards, as the asset table does, rather than four
        columns scrolling inside a panel narrower than they are. */}
      <ul className="flex flex-col gap-2 md:hidden" aria-label={label}>
        {rows.map((row) => (
          <li key={row.contractAddress} className="keel-panel p-3">
            {row.asset === null ? (
              <Address value={row.contractAddress} />
            ) : (
              <>
                <AssetName asset={row.asset} />
                <Address
                  value={row.contractAddress}
                  className="text-[var(--keel-muted)]"
                />
              </>
            )}
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
              <dt className="text-[var(--keel-muted)]">
                Supplied, upper bound
              </dt>
              <dd className="text-right">
                <SuppliedValue
                  raw={row.suppliedUnits}
                  unit={row.asset?.code ?? null}
                />
              </dd>
              <dt className="text-[var(--keel-muted)]">Pools</dt>
              <dd className="tabular text-right">{row.pools.length}</dd>
              <dt className="text-[var(--keel-muted)]">Ledger</dt>
              <dd className="tabular text-right">{row.ledgerSeq}</dd>
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
