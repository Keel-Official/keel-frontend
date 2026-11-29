/**
 * Reading `GET /exposures` into what the page shows. Contract 1.12.0.
 *
 * NOTHING HERE COMPARES OR COMPUTES. The verdict, the ratios and their rounding are the
 * engine's, and the contract says a consumer must not recompute the verdict from any
 * other field. What is left is to split the rows by `coverage` and to name what the
 * engine sent.
 *
 * THE ORDER IS THE ENGINE'S. The contract fixes it: rows with an asset by code and then
 * issuer, then rows without one by contract address, and pools by address. Splitting
 * keeps the order within each group, so a re-sort here could only disagree with the
 * engine, never improve on it. Pools are sorted again regardless, by address, because a
 * breakdown that silently followed a changed server order would differ between two
 * screenshots of the same reading.
 */
import type {
  ExposurePool,
  ExposureResponse,
  ExposureRowMonitored,
  ExposureRowNotMonitored,
  ExposureRowQuoteAsset,
  ExposureVerdict,
} from '../api/types';

export interface ExposureGroups {
  readonly monitored: readonly ExposureRowMonitored[];
  readonly quoteAsset: readonly ExposureRowQuoteAsset[];
  readonly notMonitored: readonly ExposureRowNotMonitored[];
}

export function groupExposures(response: ExposureResponse): ExposureGroups {
  const monitored: ExposureRowMonitored[] = [];
  const quoteAsset: ExposureRowQuoteAsset[] = [];
  const notMonitored: ExposureRowNotMonitored[] = [];
  for (const row of response.items) {
    if (row.coverage === 'MONITORED') monitored.push(row);
    else if (row.coverage === 'QUOTE_ASSET') quoteAsset.push(row);
    else notMonitored.push(row);
  }
  return { monitored, quoteAsset, notMonitored };
}

/** Pools by address, byte order, the order the contract states. */
export function sortedPools(pools: readonly ExposurePool[]): ExposurePool[] {
  return [...pools].sort((a, b) =>
    a.poolAddress < b.poolAddress ? -1 : a.poolAddress > b.poolAddress ? 1 : 0,
  );
}

export interface VerdictPresentation {
  /** The word a reader sees. */
  readonly label: string;
  /**
   * Lucide icon name. Deliberately none of the four band silhouettes: a verdict is not
   * a band, and an EXCEEDS drawn with CRITICAL's octagon would put a risk classification
   * on screen that the engine did not make.
   */
  readonly icon:
    'arrow-up-from-line' | 'arrow-down-to-line' | 'circle-dashed' | 'minus';
  /** True for the two verdicts that state no comparison, drawn as unmeasured. */
  readonly unmeasured: boolean;
}

/**
 * `capacityIsZero` is part of the verdict's wording, not a separate fact: the contract
 * says the row 3 case is shown as "EXCEEDS (C_max = 0)" and carries no ratio.
 */
export function presentVerdict(
  verdict: ExposureVerdict,
  capacityIsZero: boolean,
): VerdictPresentation {
  switch (verdict) {
    case 'EXCEEDS':
      return {
        label: capacityIsZero ? 'Exceeds (C_max = 0)' : 'Exceeds',
        icon: 'arrow-up-from-line',
        unmeasured: false,
      };
    case 'WITHIN':
      return { label: 'Within', icon: 'arrow-down-to-line', unmeasured: false };
    case 'NO_EXPOSURE':
      return { label: 'No exposure', icon: 'minus', unmeasured: false };
    case 'UNKNOWN':
      return { label: 'Unknown', icon: 'circle-dashed', unmeasured: true };
    case 'EXPOSURE_UNPRICED':
      return {
        label: 'Exposure unpriced',
        icon: 'circle-dashed',
        unmeasured: true,
      };
  }
}

/** The binding term and the manipulation state, as words. Null stays unknown. */
export const BINDING_TERM_WORDS = {
  LIQUIDATION: 'Liquidation',
  MANIPULATION: 'Manipulation',
} as const;

export const MANIPULATION_STATE_WORDS = {
  REACHABLE: 'Reachable',
  UNREACHABLE: 'Unreachable',
  // The contract's own statement: shown as words and never as a ratio.
  FREE_TO_MOVE: 'The price can be moved for free',
} as const;
