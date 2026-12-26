import React, { useMemo, useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Badge } from '@astryxdesign/core/Badge';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Table } from '@astryxdesign/core/Table';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import AvatarBox from './AvatarBox.jsx';

const ROLE_TABS = [
  { value: 'ALL', label: 'Semua' },
  { value: 'Tank', label: 'Tank' },
  { value: 'Fighter', label: 'Fighter' },
  { value: 'Assassin', label: 'Assassin' },
  { value: 'Mage', label: 'Mage' },
  { value: 'Marksman', label: 'Marksman' },
  { value: 'Support', label: 'Support' },
];

const SORT_OPTIONS = [
  { value: 'winRate', label: 'Win Rate Tertinggi' },
  { value: 'pickRate', label: 'Pick Rate Tertinggi' },
  { value: 'banRate', label: 'Ban Rate Tertinggi' },
  { value: 'name', label: 'Nama (A-Z)' },
];

export function HeroesTab({ heroesData, onUseHero }) {
  const heroes = heroesData?.items || [];
  const heroById = useMemo(() => new Map(heroes.map((h) => [h.id, h])), [heroes]);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('ALL');
  const [sort, setSort] = useState('winRate');
  const [selectedId, setSelectedId] = useState(null);

  const roleCounts = useMemo(() => {
    const counts = { ALL: heroes.length };
    for (const h of heroes) {
      for (const rl of h.roles || []) {
        counts[rl] = (counts[rl] || 0) + 1;
      }
    }
    return counts;
  }, [heroes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...heroes]
      .filter((h) => {
        if (q && !h.name.toLowerCase().includes(q)) return false;
        if (role !== 'ALL' && !(h.roles || []).includes(role)) return false;
        return true;
      })
      .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : (b[sort] || 0) - (a[sort] || 0)));
  }, [heroes, search, role, sort]);

  const selectedHero = selectedId ? heroById.get(selectedId) : null;

  const relationSections = selectedHero
    ? [
        ['Strong Against', (selectedHero.strongIds || []).map((id) => ({ h: heroById.get(id), extra: '' }))],
        ['Weak Against (Counter)', (selectedHero.weakIds || []).map((id) => ({ h: heroById.get(id), extra: '' }))],
        ['Sinergi Terbaik', (selectedHero.synergyTop || []).map((s) => ({ h: heroById.get(s.id), extra: s.deltaWr ? `+${s.deltaWr}%` : '' }))],
      ]
    : [];

  return (
    <div className="ml-page">
      <div className="ml-page-head">
        <div>
          <Heading level={1}>Hero &amp; Meta</Heading>
          <Text type="supporting" color="secondary">
            Snapshot lokal Patch {heroesData?.meta?.gameVersion || '-'} ({heroes.length} hero). Pilih tab role atau klik kartu hero untuk counter &amp; sinergi.
          </Text>
        </div>
      </div>

      {selectedHero && (
        <Card padding={5}>
          <VStack gap={4}>
            <HStack justify="between" align="center" wrap="wrap" gap={3}>
              <HStack align="center" gap={3}>
                <AvatarBox src={selectedHero.icon} name={selectedHero.name} />
                <VStack gap={0.5}>
                  <Heading level={3}>{selectedHero.name}</Heading>
                  <Text type="supporting" color="secondary">
                    {selectedHero.roles.join(' / ') || '-'} • {selectedHero.lanes.join(' / ') || '-'} • WR {selectedHero.winRate}% • Pick {selectedHero.pickRate}% • Ban {selectedHero.banRate}%
                  </Text>
                </VStack>
              </HStack>
              <HStack gap={2}>
                <Button label="Pakai untuk Sesi" variant="primary" size="sm" onClick={() => onUseHero(selectedHero.name)} />
                <Button label="Tutup" variant="secondary" size="sm" onClick={() => setSelectedId(null)} />
              </HStack>
            </HStack>

            <div className="ml-grid-3">
              {relationSections.map(([title, list]) => {
                const valid = list.filter((x) => x.h);
                return (
                  <div key={title} className="ml-adjust-box">
                    <div className="ml-adjust-title">{title}</div>
                    <HStack gap={2} wrap="wrap">
                      {valid.length === 0 ? (
                        <Text type="supporting" color="secondary">Tidak ada data</Text>
                      ) : (
                        valid.map(({ h, extra }) => (
                          <button
                            key={h.id}
                            type="button"
                            className="ml-rel-pill"
                            onClick={() => setSelectedId(h.id)}
                          >
                            <AvatarBox src={h.icon} name={h.name} sm />
                            <span>{extra ? `${h.name} (${extra})` : h.name}</span>
                          </button>
                        ))
                      )}
                    </HStack>
                  </div>
                );
              })}
            </div>
          </VStack>
        </Card>
      )}

      <Card padding={4}>
        <VStack gap={3}>
          <div className="ml-role-tabs" role="tablist" aria-label="Filter role hero">
            {ROLE_TABS.map((rt) => {
              const active = role === rt.value;
              return (
                <button
                  key={rt.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`ml-role-tab${active ? ' active' : ''}`}
                  onClick={() => setRole(rt.value)}
                >
                  <span>{rt.label}</span>
                  <span className="ml-role-count">({roleCounts[rt.value] || 0})</span>
                </button>
              );
            })}
          </div>

          <HStack gap={3} wrap="wrap" align="end">
            <div style={{ flex: 1, minWidth: 220 }}>
              <TextInput
                label="Cari hero"
                isLabelHidden
                type="search"
                placeholder="Cari nama hero..."
                value={search}
                hasClear
                onChange={setSearch}
                width="100%"
              />
            </div>
            <div style={{ minWidth: 220 }}>
              <Selector label="Urutkan" isLabelHidden options={SORT_OPTIONS} value={sort} onChange={setSort} width="100%" />
            </div>
          </HStack>
        </VStack>
      </Card>

      <div className="ml-hero-grid">
        {filtered.map((h) => (
          <button
            key={h.id}
            type="button"
            className={`ml-hero-card-btn${h.id === selectedId ? ' selected' : ''}`}
            onClick={() => setSelectedId(h.id)}
          >
            <Card padding={4}>
              <VStack gap={3}>
                <HStack align="center" gap={3}>
                  <AvatarBox src={h.icon} name={h.name} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="ml-hero-name">{h.name}</div>
                    <Text type="supporting" color="secondary" display="block">
                      {h.roles.join(' / ') || '-'}
                    </Text>
                    <Text type="supporting" color="secondary" display="block">
                      {h.lanes.join(' • ') || '-'}
                    </Text>
                  </div>
                </HStack>

                <HStack justify="between" align="center" wrap="wrap" gap={2}>
                  <Badge variant={h.winRate >= 50 ? 'success' : 'error'} label={`WR ${h.winRate}%`} />
                  <Text type="supporting" color="secondary">Pick {h.pickRate}%</Text>
                  <Text type="supporting" color="secondary">Ban {h.banRate}%</Text>
                </HStack>
              </VStack>
            </Card>
          </button>
        ))}
      </div>
    </div>
  );
}

export function AcademyTab({ academyData }) {
  const [active, setActive] = useState('equipment');
  const [search, setSearch] = useState('');

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (academyData?.[active] || []).filter((it) => {
      if (!q) return true;
      return (it.name || '').toLowerCase().includes(q) || (it.desc || it.shortDesc || '').toLowerCase().includes(q);
    });
  }, [academyData, active, search]);

  return (
    <div className="ml-page">
      <div className="ml-page-head">
        <div>
          <Heading level={1}>Item, Emblem &amp; Spell</Heading>
          <Text type="supporting" color="secondary">
            Snapshot lokal — {academyData?.equipment?.length || 0} item, {academyData?.emblems?.length || 0} emblem, {academyData?.spells?.length || 0} spell.
          </Text>
        </div>
      </div>

      <Card padding={4}>
        <HStack justify="between" align="center" wrap="wrap" gap={3}>
          <SegmentedControl label="Kategori" value={active} onChange={setActive}>
            <SegmentedControlItem value="equipment" label="Equipment" />
            <SegmentedControlItem value="emblems" label="Emblem" />
            <SegmentedControlItem value="spells" label="Battle Spell" />
          </SegmentedControl>
          <div style={{ minWidth: 260, flex: 1, maxWidth: 380 }}>
            <TextInput
              label="Cari item"
              isLabelHidden
              type="search"
              placeholder="Cari nama atau efek..."
              value={search}
              hasClear
              onChange={setSearch}
              width="100%"
            />
          </div>
        </HStack>
      </Card>

      <div className="ml-catalog-grid">
        {items.map((it, idx) => {
          const desc = it.desc || it.shortDesc || '';
          return (
            <Card key={it.id || `${active}-${idx}`} padding={3}>
              <HStack gap={3} align="start">
                <AvatarBox src={it.icon} name={it.name} />
                <div style={{ minWidth: 0 }}>
                  <Text weight="bold">{it.tier ? `${it.name} (Tier ${it.tier})` : it.name}</Text>
                  {desc && (
                    <Text type="supporting" color="secondary" display="block">
                      {desc.length > 130 ? `${desc.slice(0, 128)}...` : desc}
                    </Text>
                  )}
                </div>
              </HStack>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function EsportsTab({ esportsData }) {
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
