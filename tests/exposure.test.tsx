import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  MonitoredExposureTable,
  UncomparedReserveTable,
} from '../components/dashboard/exposure-table';
import { groupExposures, presentVerdict } from '../lib/keel/exposure/rows';
import { exposures } from '../lib/keel/fixtures/fixtures';

/**
 * The exposure view against the contract's own example (`ExposureMixed`, contract
 * 1.12.0), which carries one row for each verdict and each coverage. Nothing here checks
 * a verdict or a ratio for correctness: those are the engine's and are tested against
 * the hand-computed fixture in keel-backend. What is tested is that what was served is
 * what is shown.
 */
describe('exposure rows', () => {
  it('splits by coverage, keeps the engine order, and agrees with the counts', () => {
    const groups = groupExposures(exposures);
    expect(groups.monitored.map((r) => r.asset.code)).toEqual([
      'TSTA',
      'TSTB',
      'TSTC',
      'TSTD',
      'TSTE',
      'TSTF',
    ]);
    expect(groups.monitored).toHaveLength(exposures.coverageCounts.monitored);
    expect(groups.quoteAsset).toHaveLength(exposures.coverageCounts.quoteAsset);
    expect(groups.notMonitored).toHaveLength(
      exposures.coverageCounts.notMonitored,
    );
  });

  it('names the C_max = 0 case in the verdict, and never with a band icon', () => {
    expect(presentVerdict('EXCEEDS', true).label).toBe('Exceeds (C_max = 0)');
    expect(presentVerdict('EXCEEDS', false).label).toBe('Exceeds');
    const bandIcons = [
      'circle-check',
      'triangle-alert',
      'octagon-alert',
      'octagon-x',
    ];
    for (const v of [
      'NO_EXPOSURE',
      'UNKNOWN',
      'EXCEEDS',
      'WITHIN',
      'EXPOSURE_UNPRICED',
    ] as const) {
      expect(bandIcons).not.toContain(presentVerdict(v, false).icon);
    }
  });
});

describe('the compared table', () => {
  const { monitored } = groupExposures(exposures);

  it('shows the ratio exactly as served, never re-rounded', () => {
    render(<MonitoredExposureTable rows={monitored} />);
    // 1.000001 beside EXCEEDS is the case a second rounding would turn into 1.000000.
    expect(screen.getAllByText('1.000001').length).toBeGreaterThan(0);
  });

  it('puts every caveat beside its asset, outside the disclosure', () => {
    const { container } = render(<MonitoredExposureTable rows={monitored} />);
    const table = container.querySelector('table')!;
    for (const row of monitored) {
      const body = within(table)
        .getAllByText(row.asset.code)[0]
        .closest('tbody')!;
      for (const caveat of row.caveats) {
        const shown = body.querySelector(`[data-caveat="${caveat.code}"]`);
        expect(shown?.textContent).toBe(caveat.text);
        expect(shown?.closest('details')).toBeNull();
      }
    }
  });

  it('renders a missing capacity as unknown and a capacity of zero as zero', () => {
    const { container } = render(<MonitoredExposureTable rows={monitored} />);
    const table = container.querySelector('table')!;
    const unknownRow = within(table).getAllByText('TSTF')[0].closest('tbody')!;
    expect(unknownRow.textContent).toContain('not computed');
    const zeroRow = within(table).getAllByText('TSTC')[0].closest('tbody')!;
    expect(zeroRow.querySelector('[data-exact="0.0000000"]')).not.toBeNull();
  });
});

describe('the rows that were not compared', () => {
  const { notMonitored } = groupExposures(exposures);

  it('names a reserve by its whole contract address and its own units', () => {
    render(
      <UncomparedReserveTable rows={notMonitored} label="Not monitored" />,
    );
    // Rendered twice, as the desktop table and the mobile cards; CSS picks one.
    for (const row of notMonitored) {
      expect(screen.getAllByTitle(row.contractAddress)).toHaveLength(2);
    }
    expect(screen.getAllByText('units')).toHaveLength(notMonitored.length * 2);
  });
});
