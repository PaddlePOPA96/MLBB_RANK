import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Badge } from '@astryxdesign/core/Badge';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Switch } from '@astryxdesign/core/Switch';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Table } from '@astryxdesign/core/Table';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { copyText, formatTime } from '../api.js';

const OVERLAY_THEMES = [
  { id: 'esports', name: 'Esports Glass', desc: 'Pill gelap frosted & glow tier' },
  { id: 'pixel', name: 'Retro 8-Bit Pixel', desc: 'RPG arcade frame & scanlines' },
  { id: 'minimal', name: 'Clean Minimal', desc: 'Tanpa box berat, editorial tipis' },
  { id: 'cyber', name: 'Cyber Sci-Fi HUD', desc: 'Sudut chamfered & neon cyan' },
  { id: 'royal', name: 'Royal Gold', desc: 'Crest emas klasik ala MLBB' },
];

const GOAL_PRESETS = [
  { label: 'Road to Mythic', rankId: 'mythic', stars: 0 },
  { label: 'Road to Honor', rankId: 'honor', stars: 25 },
  { label: 'Road to Glory', rankId: 'glory', stars: 50 },
  { label: 'Road to Immortal', rankId: 'immortal', stars: 100 },
];

function rankOptions(ranks) {
  return ranks.map((r) => ({
    value: r.id,
    label: r.id === 'immortal' ? `${r.name} (${r.minStars}+ ★)` : `${r.name} (${r.minStars}-${r.maxStars} ★)`,
  }));
}

function StreakBadge({ streak = 0 }) {
  if (streak > 0) return <Badge variant="success" label={`Win Streak ${streak}`} />;
  if (streak < 0) return <Badge variant="error" label={`Lose Streak ${Math.abs(streak)}`} />;
  return <Badge variant="neutral" label="Streak 0" />;
}

function chipClassFor(result) {
  if (result === 'W') return 'W';
  if (result === 'L') return 'L';
  if (result === '+') return 'ADD';
  return 'SUB';
}

export function RankTab({ state, ranks, activeHero, setActiveHero, onAction, heroes }) {
  const r = state?.rank;
  const sr = state?.startRank;
  const gr = state?.goalRank;
  const [selectedRankId, setSelectedRankId] = useState(r?.id || 'legend-5');
  const [stars, setStars] = useState(r?.stars ?? 0);
  const [setAsStart, setSetAsStart] = useState(false);

  useEffect(() => {
    if (r) {
      setSelectedRankId(r.id);
      setStars(r.stars);
    }
  }, [r?.id, r?.stars]);

  const selRank = ranks.find((x) => x.id === selectedRankId);
  const minS = selRank?.minStars ?? 0;
  const maxS = selRank?.maxStars ?? 9999;

  const targetText = gr ? `${gr.name} ★${gr.stars}` : `${state?.goalStars ?? 50} ★`;
  const remText = state?.goalRemaining === 0 ? 'Tercapai!' : `kurang ${state?.goalRemaining ?? 0}★ • ${state?.goalPct ?? 0}%`;

  const heroOpts = heroes.map((h) => ({ value: h.name, label: h.name }));

  return (
    <div className="ml-page">
      <div className="ml-page-head">
        <div>
          <Heading level={1}>Rank &amp; W/L Tracker</Heading>
          <Text type="supporting" color="secondary">
            Pantau rank langsung dari Moonton. Setiap penambahan &amp; pengurangan bintang otomatis tercatat di Log Bintang.
          </Text>
        </div>
        <HStack gap={2} align="center" wrap="wrap">
          {state?.syncRankToOverlay && <Badge variant="warning" label="Auto-sync Aktif (1 mnt)" />}
          <StreakBadge streak={state?.streak || 0} />
        </HStack>
      </div>

      <Card padding={5}>
        <HStack justify="between" align="center" wrap="wrap" gap={5}>
          <HStack align="center" gap={4}>
            <div className="ml-rank-box">
              <img src={r?.icon || '/icons/mythic.png'} alt={r?.name || 'Rank'} />
            </div>
            <VStack gap={1}>
              <Text type="label" color="secondary">RANK SAAT INI</Text>
              <Heading level={2}>{r?.name || '—'}</Heading>
              <div className="ml-rank-stars">★ {r?.stars ?? 0}</div>
              <Text type="supporting" color="secondary">
                {sr && gr ? `Awal: ${sr.name} ★${sr.stars} → Target: ${gr.name} ★${gr.stars}` : ''}
              </Text>
            </VStack>
          </HStack>

          <HStack gap={3} wrap="wrap">
            <div className="ml-kpi">
              <div className="ml-kpi-label">Win</div>
              <div className="ml-kpi-val win">{state?.wins ?? 0}</div>
            </div>
            <div className="ml-kpi">
              <div className="ml-kpi-label">Lose</div>
              <div className="ml-kpi-val lose">{state?.losses ?? 0}</div>
            </div>
            <div className="ml-kpi">
              <div className="ml-kpi-label">Win Rate</div>
              <div className="ml-kpi-val">{state?.winRate ?? 0}%</div>
            </div>
          </HStack>
        </HStack>

        <div style={{ marginTop: 18 }}>
          <ProgressBar
            label={`${state?.goalLabel || 'Road to Glory'} → ${targetText}`}
            value={state?.goalPct ?? 0}
            max={100}
            hasValueLabel
            formatValueLabel={() => remText}
            variant={(state?.goalPct ?? 0) >= 100 ? 'success' : 'accent'}
          />
        </div>
      </Card>

      <Card padding={5}>
        <VStack gap={4}>
          <HStack justify="between" align="center" wrap="wrap" gap={3}>
            <Heading level={3}>Catat Hasil / Koreksi Bintang</Heading>
            <div style={{ minWidth: 240 }}>
              <Selector
                label="Hero aktif (opsional)"
                isLabelHidden
                placeholder="Hero aktif (opsional)"
                options={heroOpts}
                value={activeHero || null}
                hasSearch
                hasClear
                onChange={(v) => setActiveHero(v || '')}
                width="100%"
              />
            </div>
          </HStack>

          <div className="ml-grid-2">
            <Button
              label="WIN (+1 W, +1★)"
              variant="primary"
              size="lg"
              width="100%"
              className="ml-win-btn"
              onClick={() => onAction({ type: 'win', deltaStars: 1, hero: activeHero }, 'WIN tercatat')}
            />
            <Button
              label="LOSE (+1 L, -1★)"
              variant="destructive"
              size="lg"
              width="100%"
              className="ml-lose-btn"
              onClick={() => onAction({ type: 'lose', deltaStars: 1, hero: activeHero }, 'LOSE tercatat')}
            />
          </div>

          <div className="ml-grid-2">
            <Button
              label="WIN Double Star (+1 W, +2★)"
              variant="secondary"
              width="100%"
              onClick={() => onAction({ type: 'win', deltaStars: 2, hero: activeHero }, 'WIN Double Star')}
            />
            <Button
              label="LOSE Star Protect (+1 L, 0★)"
              variant="secondary"
              width="100%"
              onClick={() => onAction({ type: 'lose', deltaStars: 0, hero: activeHero }, 'LOSE Star Protect')}
            />
          </div>

          <div className="ml-grid-3">
            <div className="ml-adjust-box">
              <div className="ml-adjust-title">Koreksi Bintang (Tercatat)</div>
              <HStack gap={2}>
                <Button label="-1★" variant="secondary" size="sm" onClick={() => onAction({ type: 'star', delta: -1, hero: activeHero }, 'Log: -1★')} />
                <Button label="+1★" variant="secondary" size="sm" onClick={() => onAction({ type: 'star', delta: 1, hero: activeHero }, 'Log: +1★')} />
              </HStack>
            </div>
            <div className="ml-adjust-box">
              <div className="ml-adjust-title">Koreksi Win</div>
              <HStack gap={2}>
                <Button label="-1 W" variant="secondary" size="sm" onClick={() => onAction({ type: 'win-only', delta: -1 })} />
                <Button label="+1 W" variant="secondary" size="sm" onClick={() => onAction({ type: 'win-only', delta: 1 })} />
              </HStack>
            </div>
            <div className="ml-adjust-box">
              <div className="ml-adjust-title">Koreksi Lose</div>
              <HStack gap={2}>
                <Button label="-1 L" variant="secondary" size="sm" onClick={() => onAction({ type: 'lose-only', delta: -1 })} />
                <Button label="+1 L" variant="secondary" size="sm" onClick={() => onAction({ type: 'lose-only', delta: 1 })} />
              </HStack>
            </div>
          </div>

          <HStack gap={2} wrap="wrap">
            <Button
              label="Reset W/L"
              variant="secondary"
              size="sm"
              onClick={() => {
                if (confirm('Reset W/L dan streak ke 0?')) onAction({ type: 'reset-wl' }, 'W/L direset');
              }}
            />
            <Button
              label="Reset Sesi (W/L + Log)"
              variant="secondary"
              size="sm"
              onClick={() => {
                if (confirm('Reset W/L, streak, dan seluruh log bintang sesi? (Rank tetap)')) {
                  onAction({ type: 'reset-session' }, 'Sesi direset');
                }
              }}
            />
          </HStack>
        </VStack>
      </Card>

      <Card padding={5}>
        <VStack gap={4}>
          <HStack justify="between" align="center" wrap="wrap" gap={2}>
            <Heading level={3}>Set Rank Manual</Heading>
            <Text type="supporting" color="secondary">
              Menimpa rank, mencatat perubahan bintang ke log, &amp; mematikan Auto-sync.
            </Text>
          </HStack>

          <HStack gap={3} align="end" wrap="wrap">
            <div style={{ minWidth: 260, flex: 1 }}>
              <Selector
                label="Rank"
                options={rankOptions(ranks)}
                value={selectedRankId}
                hasSearch
                onChange={(val) => {
                  setSelectedRankId(val);
                  const next = ranks.find((x) => x.id === val);
                  if (next) setStars((cur) => Math.min(next.maxStars, Math.max(next.minStars, cur)));
                }}
                width="100%"
              />
            </div>
            <div style={{ width: 170 }}>
              <NumberInput
                label={selRank?.id === 'immortal' ? `Bintang (${minS}+)` : `Bintang (${minS}-${maxS})`}
                value={stars}
                min={minS}
                max={maxS}
                isIntegerOnly
                hasNumberSteppers
                onChange={(val) => setStars(Number.isFinite(val) ? val : minS)}
                width="100%"
              />
            </div>
            <Button
              label="Terapkan Rank"
              variant="primary"
              onClick={() => onAction({ type: 'set-rank', rankId: selectedRankId, stars, setAsStart }, 'Rank diperbarui')}
            />
          </HStack>

          <CheckboxInput
            label="Jadikan rank ini sebagai titik awal progress target"
            value={setAsStart}
            onChange={(checked) => setSetAsStart(checked)}
          />
        </VStack>
      </Card>
    </div>
  );
}

export function HistoryTab({ state, onAction }) {
  const items = state?.history || [];
  const [filter, setFilter] = useState('all');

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
        <Button
          label="×"
          variant="ghost"
          size="sm"
          onClick={() => onAction({ type: 'delete-history', id: it.id })}
        />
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
          onClick={() => {
            if (confirm('Hapus semua log riwayat bintang?')) onAction({ type: 'clear-history' }, 'Log dihapus');
          }}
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
    </div>
  );
}

function PreviewIframe({ src, title, state, large = false }) {
  const ref = useRef(null);

  const push = () => {
    if (!state || !ref.current?.contentWindow) return;
    try {
      ref.current.contentWindow.postMessage({ type: 'mlbb-state', state }, window.location.origin);
    } catch {
      // Frame not ready
    }
  };

  useEffect(push, [state]);

  return (
    <div className={`ml-preview-stage${large ? ' lg' : ''}`}>
      <iframe ref={ref} src={src} title={title} onLoad={push} />
    </div>
  );
}

export function OverlayTab({ state, ranks, onAction, showToast }) {
  const gr = state?.goalRank;
  const sr = state?.startRank;
  const [goalLabel, setGoalLabel] = useState(state?.goalLabel || 'Road to Glory');
  const [goalRankId, setGoalRankId] = useState(gr?.id || 'glory');
  const [goalStars, setGoalStars] = useState(gr?.stars ?? 50);

  useEffect(() => {
    if (state?.goalLabel) setGoalLabel(state.goalLabel);
    if (gr) {
      setGoalRankId(gr.id);
      setGoalStars(gr.stars);
    }
  }, [state?.goalLabel, gr?.id, gr?.stars]);

  const selGoal = ranks.find((x) => x.id === goalRankId);
  const overlayUrl = `${window.location.origin}/overlay`;

  return (
    <div className="ml-page">
      <div className="ml-page-head">
        <div>
          <Heading level={1}>Target &amp; Overlay OBS</Heading>
          <Text type="supporting" color="secondary">
            Atur target push rank, elemen yang tampil, dan pilih 1 dari 5 tema overlay transparan.
          </Text>
        </div>
        <HStack gap={2}>
          <Button label="Copy URL Overlay" variant="secondary" onClick={() => copyText(overlayUrl, showToast, 'URL Overlay tersalin!')} />
          <Button label="Buka Overlay" variant="primary" href="/overlay" target="_blank" rel="noopener noreferrer" />
        </HStack>
      </div>

      <Card padding={5}>
        <VStack gap={3}>
          <HStack justify="between" align="center" wrap="wrap" gap={2}>
            <Heading level={3}>Preview Live Overlay</Heading>
            <code className="ml-code">{overlayUrl}</code>
          </HStack>
          <PreviewIframe src="/overlay?preview=1" title="Live Overlay Preview" state={state} large />
          <HStack gap={5} wrap="wrap">
            <Switch
              label="Tampilkan W / L"
              value={state?.showWL !== false}
              onChange={(checked) =>
                onAction({
                  type: 'toggle-options',
                  showWL: checked,
                  showStreak: state?.showStreak === true,
                  showGoal: state?.showGoal === true,
                })
              }
            />
            <Switch
              label="Tampilkan Streak"
              value={state?.showStreak === true}
              onChange={(checked) =>
                onAction({
                  type: 'toggle-options',
                  showWL: state?.showWL !== false,
                  showStreak: checked,
                  showGoal: state?.showGoal === true,
                })
              }
            />
            <Switch
              label="Tampilkan Progress Target"
              value={state?.showGoal === true}
              onChange={(checked) =>
                onAction({
                  type: 'toggle-options',
                  showWL: state?.showWL !== false,
                  showStreak: state?.showStreak === true,
                  showGoal: checked,
                })
              }
            />
          </HStack>
        </VStack>
      </Card>

      <Card padding={5}>
        <VStack gap={4}>
          <Heading level={3}>Pilih Tema Overlay</Heading>
          <div className="ml-theme-grid">
            {OVERLAY_THEMES.map((t) => {
              const active = state?.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`ml-theme-card${active ? ' active' : ''}`}
                  onClick={() => onAction({ type: 'set-theme', theme: t.id }, `Tema overlay: ${t.name}`)}
                >
                  <HStack justify="between" align="center">
                    <Text weight="bold">{t.name}</Text>
                    {active ? <Badge variant="success" label="Aktif" /> : <Text type="supporting" color="secondary">{t.desc}</Text>}
                  </HStack>
                  <PreviewIframe src={`/overlay?theme=${t.id}&preview=1`} title={t.name} state={state} />
                </button>
              );
            })}
          </div>
        </VStack>
      </Card>

      <Card padding={5}>
        <VStack gap={4}>
          <HStack justify="between" align="center" wrap="wrap" gap={2}>
            <Heading level={3}>Target Push Rank</Heading>
            <Button
              label="Set Titik Awal = Rank Sekarang"
              variant="secondary"
              size="sm"
              onClick={() => onAction({ type: 'set-start-rank', useCurrent: true }, 'Titik awal diperbarui')}
            />
          </HStack>

          <Text type="supporting" color="secondary">
            {sr && gr
              ? `Titik awal: ${sr.name} ★${sr.stars} → Target: ${gr.name} ★${gr.stars} (${state?.goalCurrent ?? 0}/${state?.goalTotal ?? 0}★, ${state?.goalPct ?? 0}%)`
              : '—'}
          </Text>

          <HStack gap={2} wrap="wrap">
            {GOAL_PRESETS.map((p) => (
              <Button
                key={p.rankId}
                label={p.label}
                variant="secondary"
                size="sm"
                onClick={() => onAction({ type: 'set-goal', goalLabel: p.label, goalRankId: p.rankId, goalStars: p.stars }, 'Target diperbarui')}
              />
            ))}
          </HStack>

          <HStack gap={3} align="end" wrap="wrap">
            <div style={{ minWidth: 220, flex: 1 }}>
              <TextInput label="Label Target" value={goalLabel} onChange={setGoalLabel} width="100%" />
            </div>
            <div style={{ minWidth: 240, flex: 1 }}>
              <Selector
                label="Rank Target"
                options={rankOptions(ranks)}
                value={goalRankId}
                hasSearch
                onChange={(val) => {
                  setGoalRankId(val);
                  const next = ranks.find((x) => x.id === val);
                  if (next) setGoalStars(next.minStars);
                }}
                width="100%"
              />
            </div>
            <div style={{ width: 160 }}>
              <NumberInput
                label="Bintang Target"
                value={goalStars}
                min={selGoal?.minStars ?? 0}
                max={selGoal?.maxStars ?? 9999}
                isIntegerOnly
                hasNumberSteppers
                onChange={(val) => setGoalStars(Number.isFinite(val) ? val : 0)}
                width="100%"
              />
            </div>
            <Button
              label="Simpan Target"
              variant="primary"
              onClick={() => onAction({ type: 'set-goal', goalLabel, goalRankId, goalStars }, 'Target disimpan')}
            />
          </HStack>
        </VStack>
      </Card>
    </div>
  );
}
