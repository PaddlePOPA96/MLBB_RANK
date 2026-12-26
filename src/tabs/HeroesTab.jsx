import React, { useMemo, useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import AvatarBox from '../components/AvatarBox.jsx';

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

export default function HeroesTab({ heroesData, onUseHero }) {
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
            Snapshot lokal Patch {heroesData?.meta?.gameVersion || '-'} ({heroes.length} hero). Portrait resmi 500×500 dari Moonton — klik kartu untuk counter &amp; sinergi.
          </Text>
        </div>
      </div>

      {selectedHero && (
        <Card padding={5}>
          <VStack gap={4}>
            <HStack justify="between" align="center" wrap="wrap" gap={3}>
              <HStack align="center" gap={4}>
                <img
                  src={selectedHero.portrait || selectedHero.icon}
                  alt={selectedHero.name}
                  className="ml-hero-detail-img"
                />
                <VStack gap={0.5}>
                  <Heading level={2}>{selectedHero.name}</Heading>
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
                          <button key={h.id} type="button" className="ml-rel-pill" onClick={() => setSelectedId(h.id)}>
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
            className={`ml-hero-poster${h.id === selectedId ? ' selected' : ''}`}
            onClick={() => setSelectedId(h.id)}
          >
            <img
              src={h.portrait || h.icon}
              alt={h.name}
              loading="lazy"
              className="ml-hero-poster-img"
            />
            <div className="ml-hero-poster-scrim" aria-hidden="true" />
            <div className="ml-hero-poster-top">
              <span className={`ml-hero-wr-pill ${h.winRate >= 50 ? 'hi' : 'lo'}`}>
                WR {h.winRate}%
              </span>
            </div>
            <div className="ml-hero-poster-body">
              <div className="ml-hero-poster-name">{h.name}</div>
              <div className="ml-hero-poster-meta">
                {h.roles.join(' / ') || '-'}{h.lanes?.length ? ` • ${h.lanes.join(', ')}` : ''}
              </div>
              <div className="ml-hero-poster-stats">
                <span>Pick {h.pickRate}%</span>
                <span>Ban {h.banRate}%</span>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
