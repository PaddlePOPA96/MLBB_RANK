import React, { useMemo, useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Table } from '@astryxdesign/core/Table';
import { HStack } from '@astryxdesign/core/Layout';
import { formatTime } from '../hooks/useDashboardData.js';

function chipClassFor(result) {
  if (result === 'W') return 'W';
  if (result === 'L') return 'L';
  if (result === '+') return 'ADD';
  return 'SUB';
}

export default function HistoryTab({ state, onAction }) {
  const items = state?.history || [];
  const [filter, setFilter] = useState('all');
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const stats = useMemo(() => {
    let added = 0;
    let subtracted = 0;
    for (const it of items) {
      if (it.deltaStars > 0) added += it.deltaStars;
      else if (it.deltaStars < 0) subtracted += Math.abs(it.deltaStars);
    }
    return { total: items.length, added, subtracted, net: added - subtracted };
  }, [items]);

  const filtered = useMemo(() => {
    if (filter === 'add') return items.filter((it) => it.deltaStars > 0);
    if (filter === 'sub') return items.filter((it) => it.deltaStars < 0);
    if (filter === 'sync') return items.filter((it) => /moonton|sync/i.test(it.note || '') || it.result === '+' || it.result === '-');
    return items;
  }, [items, filter]);

  const columns = [
    { key: 'ts', header: 'Waktu', width: 100, renderCell: (it) => formatTime(it.ts) },
    {
      key: 'result',
      header: 'Tipe',
      width: 72,
      renderCell: (it) => <span className={`ml-chip sm ${chipClassFor(it.result)}`}>{it.result}</span>,
    },
    {
      key: 'deltaStars',
      header: 'Δ Bintang',
      width: 105,
      renderCell: (it) => (
        <span className={it.deltaStars > 0 ? 'ml-delta-pos' : it.deltaStars < 0 ? 'ml-delta-neg' : 'ml-delta-zero'}>
          {it.deltaStars > 0 ? `+${it.deltaStars}★` : `${it.deltaStars}★`}
        </span>
      ),
    },
    {
      key: 'after',
      header: 'Perubahan Rank',
      renderCell: (it) =>
        it.prevRankName && it.prevStars !== null && it.prevStars !== undefined
          ? `${it.prevRankName} ★${it.prevStars} → ${it.rankName} ★${it.starsAfter}`
          : `${it.rankName} ★${it.starsAfter}`,
    },
    { key: 'hero', header: 'Hero', renderCell: (it) => it.hero || '—' },
    { key: 'note', header: 'Sumber / Catatan', renderCell: (it) => <Text color="secondary">{it.note || '—'}</Text> },
    {
      key: 'actions',
      header: '',
      width: 64,
      align: 'end',
      renderCell: (it) => (
        <Button label="×" variant="ghost" size="sm" onClick={() => onAction({ type: 'delete-history', id: it.id })} />
      ),
    },
  ];

  return (
    <div className="ml-page">
      <div className="ml-page-head">
        <div>
          <Heading level={1}>Log Penambahan &amp; Pengurangan Bintang</Heading>
          <Text type="supporting" color="secondary">
            Mencatat semua perubahan bintang dari Auto-sync Moonton, Salin Rank, WIN/LOSE, Koreksi ±1★, dan Set Rank Manual (maks 500 log).
          </Text>
        </div>
        <Button
          label="Hapus Semua Log"
          variant="secondary"
          size="sm"
          isDisabled={items.length === 0}
          onClick={() => setClearConfirmOpen(true)}
        />
      </div>

      <div className="ml-grid-4">
        <div className="ml-kpi">
          <div className="ml-kpi-label">Total Log</div>
          <div className="ml-kpi-val">{stats.total}</div>
        </div>
        <div className="ml-kpi">
          <div className="ml-kpi-label">Total Tambah</div>
          <div className="ml-kpi-val win">+{stats.added}★</div>
        </div>
        <div className="ml-kpi">
          <div className="ml-kpi-label">Total Kurang</div>
          <div className="ml-kpi-val lose">-{stats.subtracted}★</div>
        </div>
        <div className="ml-kpi">
          <div className="ml-kpi-label">Net Bintang</div>
          <div className={`ml-kpi-val ${stats.net > 0 ? 'win' : stats.net < 0 ? 'lose' : ''}`}>
            {stats.net > 0 ? `+${stats.net}★` : `${stats.net}★`}
          </div>
        </div>
      </div>

      <Card padding={4}>
        <HStack justify="between" align="center" wrap="wrap" gap={3}>
          <SegmentedControl label="Filter log" value={filter} onChange={setFilter}>
            <SegmentedControlItem value="all" label={`Semua (${items.length})`} />
            <SegmentedControlItem value="add" label="Tambah (+★)" />
            <SegmentedControlItem value="sub" label="Kurang (-★)" />
            <SegmentedControlItem value="sync" label="Sync / Koreksi" />
          </SegmentedControl>
          <HStack gap={2} wrap="wrap">
            {items.slice(0, 16).map((it) => (
              <span
                key={it.id}
                className={`ml-chip sm ${chipClassFor(it.result)}`}
                title={`${it.deltaStars > 0 ? `+${it.deltaStars}` : it.deltaStars}★ ${it.note || ''} → ${it.rankName} ★${it.starsAfter}`}
              >
                {it.result}
              </span>
            ))}
          </HStack>
        </HStack>
      </Card>

      <Card padding={4}>
        <Table data={filtered} columns={columns} idKey="id" hasHover density="balanced" />
      </Card>

      <AlertDialog
        isOpen={clearConfirmOpen}
        onOpenChange={setClearConfirmOpen}
        title="Hapus semua log riwayat bintang?"
        description="Seluruh catatan penambahan dan pengurangan bintang pada sesi ini akan dihapus permanen."
        actionLabel="Ya, Hapus Semua"
        cancelLabel="Batal"
        actionVariant="destructive"
        onAction={() => {
          onAction({ type: 'clear-history' }, 'Log dihapus');
          setClearConfirmOpen(false);
        }}
      />
    </div>
  );
}
