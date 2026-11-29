import {
  MonitoredExposureTable,
  UncomparedReserveTable,
} from '@/components/dashboard/exposure-table';
import { Notice } from '@/components/dashboard/notice';
import {
  AppShell,
  PageHeader,
  Section,
} from '@/components/dashboard/layout/app-shell';
import { fetchExposures, fetchHealth } from '@/lib/keel/api/server';
import type { ExposureResponse } from '@/lib/keel/api/types';
import { groupExposures } from '@/lib/keel/exposure/rows';

/**
 * Blend v2 lending exposure beside Keel's capacity. SOW 2, Deliverable 1.
 *
 * Every reserve the pools hold is on this page, compared or not. A reserve Keel does not
 * monitor is a row with a quantity rather than a gap in the table, and the counts of each
 * kind are stated before the table, so a reader sees how much of the lending market was
 * compared before reading a single verdict.
 *
 * Never prerendered, for the same reason as every dashboard page: the ledgers and the
 * staleness are the claim, and a build-time render would freeze them.
 */
export const dynamic = 'force-dynamic';

export default async function ExposuresPage() {
  const [health, exposures] = await Promise.all([
    fetchHealth(),
    fetchExposures(),
  ]);

  return (
    <AppShell
      methodologyVersion={
        exposures.data?.methodologyVersion ??
        exposures.provenance.methodologyVersion ??
        health.data?.methodologyVersion ??
        null
      }
      ledgerSeq={health.data?.latestScanLedgerSeq}
      buildRevision={health.data?.buildRevision}
      stalenessSeconds={exposures.provenance.stalenessSeconds}
    >
      <PageHeader title="How do Blend reserves compare with Keel's capacity?">
        <p>
          {/* TODO(copy): one or two sentences, in Al's words, on what the comparison
              is and is not. Kept visible so it cannot ship unnoticed. */}
          <span className="font-medium text-[var(--keel-ink)]">TODO(copy)</span>{' '}
          Every supplied amount and every exposure on this page is an upper
          bound. Verdicts, ratios and their rounding are the engine&apos;s,
          shown as served.
        </p>
      </PageHeader>

      {exposures.failure ? (
        <Notice
          tone="problem"
          title={
            exposures.failure.kind === 'transport'
              ? 'The Keel API could not be reached'
              : `The engine reported ${exposures.failure.code}`
          }
          detail={exposures.failure.message}
        />
      ) : exposures.data === null ? (
        <Notice tone="empty" title="The engine returned no exposure document" />
      ) : (
        <ExposureView served={exposures.data} />
      )}
    </AppShell>
  );
}

function ExposureView({ served }: { served: ExposureResponse }) {
  const groups = groupExposures(served);
  const counts = served.coverageCounts;
  const total = counts.monitored + counts.quoteAsset + counts.notMonitored;

  if (total === 0) {
    return (
      <Notice
        tone="empty"
        title="No Blend reserve has been read yet"
        detail="The engine holds no stored pool reading, so there is nothing to compare."
      />
    );
  }

  return (
    <div className="flex flex-col gap-10">
      {/* How much of the table was compared, before any verdict. A sentence rather than
          three tiles: it is one statement about coverage, not three metrics. */}
      <p className="max-w-3xl text-sm text-[var(--keel-ink)]">
        <span className="font-semibold text-[var(--keel-ink-strong)]">
          <span className="tabular">{total}</span> reserve assets
        </span>{' '}
        across the Blend pools read.{' '}
        <span className="tabular">{counts.monitored}</span> compared with
        Keel&apos;s capacity,{' '}
        <span className="tabular">{counts.quoteAsset}</span> the quote asset,{' '}
        <span className="tabular">{counts.notMonitored}</span> not monitored by
        Keel.
      </p>

      {groups.monitored.length > 0 ? (
        <Section
          title="Compared with Keel's capacity"
          standfirst={
            <>
              Exposure is the supplied amount at Keel&apos;s own mid price, in
              USDC. Ratios are shown to {served.ratioDisplay.decimalPlaces}{' '}
              places, rounded up. The caveats under each asset are part of its
              verdict.
            </>
          }
        >
          <MonitoredExposureTable rows={groups.monitored} />
        </Section>
      ) : null}

      {groups.quoteAsset.length > 0 ? (
        <Section
          title="The quote asset"
          standfirst="Every figure on this page is written in this asset, so it has no verdict. Shown as read."
        >
          <UncomparedReserveTable
            rows={groups.quoteAsset}
            label="Quote asset reserves, scrollable"
          />
        </Section>
      ) : null}

      {groups.notMonitored.length > 0 ? (
        <Section
          title="Not monitored by Keel"
          standfirst="Keel has no capacity figure and no price for these tokens, so nothing was compared. They are identified by contract address, and amounts are in each token's own units."
        >
          <UncomparedReserveTable
            rows={groups.notMonitored}
            label="Reserves Keel does not monitor, scrollable"
          />
        </Section>
      ) : null}
    </div>
  );
}
