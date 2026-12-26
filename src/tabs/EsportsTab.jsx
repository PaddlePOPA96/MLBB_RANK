import React, { useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Table } from '@astryxdesign/core/Table';
import { HStack } from '@astryxdesign/core/Layout';
import AvatarBox from '../components/AvatarBox.jsx';

export default function EsportsTab({ esportsData }) {
  const [league, setLeague] = useState('id');
  const rows = esportsData?.leagues?.[league] || [];

  const columns = [
    { key: 'rank', header: '#', width: 52, renderCell: (r) => <strong>{r.rank ?? '-'}</strong> },
    {
      key: 'team',
      header: 'Tim',
      renderCell: (r) => (
        <HStack gap={2} align="center">
          <AvatarBox src={r.logo} name={r.name} sm />
          <Text weight="semibold">{r.fullName && r.fullName !== r.name ? `${r.fullName} (${r.name})` : r.name}</Text>
        </HStack>
      ),
    },
    { key: 'match', header: 'Match W-L', align: 'end', renderCell: (r) => `${r.matchWin}-${r.matchLose}` },
    { key: 'game', header: 'Game W-L', align: 'end', renderCell: (r) => `${r.gameWin}-${r.gameLose}` },
    {
      key: 'net',
      header: 'Net Game',
      align: 'end',
      renderCell: (r) => (
        <span className={r.netGameWin > 0 ? 'ml-delta-pos' : r.netGameWin < 0 ? 'ml-delta-neg' : 'ml-delta-zero'}>
          {r.netGameWin > 0 ? `+${r.netGameWin}` : r.netGameWin}
        </span>
      ),
    },
    { key: 'matchPoint', header: 'Poin', align: 'end', renderCell: (r) => <strong>{r.matchPoint}</strong> },
  ];

  return (
    <div className="ml-page">
      <div className="ml-page-head">
        <div>
          <Heading level={1}>Esports (MPL)</Heading>
          <Text type="supporting" color="secondary">Klasemen snapshot lokal liga MPL regional.</Text>
        </div>
        <SegmentedControl label="Pilih Liga" value={league} onChange={setLeague}>
          <SegmentedControlItem value="id" label="MPL ID" />
          <SegmentedControlItem value="ph" label="MPL PH" />
          <SegmentedControlItem value="my" label="MPL MY" />
          <SegmentedControlItem value="kh" label="MPL KH" />
        </SegmentedControl>
      </div>

      <Card padding={4}>
        <Table data={rows} columns={columns} idKey={(r) => `${league}-${r.rank}-${r.name}`} hasHover />
      </Card>
    </div>
  );
}
