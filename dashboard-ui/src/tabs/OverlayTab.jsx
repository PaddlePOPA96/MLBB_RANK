import React, { useEffect, useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Badge } from '@astryxdesign/core/Badge';
import { Switch } from '@astryxdesign/core/Switch';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import PreviewIframe from '../components/PreviewIframe.jsx';
import { copyText } from '../hooks/useDashboardData.js';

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

export default function OverlayTab({ state, ranks, onAction, showToast }) {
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
                onAction({ type: 'toggle-options', showWL: checked, showStreak: state?.showStreak === true, showGoal: state?.showGoal === true })
              }
            />
            <Switch
              label="Tampilkan Streak"
              value={state?.showStreak === true}
              onChange={(checked) =>
                onAction({ type: 'toggle-options', showWL: state?.showWL !== false, showStreak: checked, showGoal: state?.showGoal === true })
              }
            />
            <Switch
              label="Tampilkan Progress Target"
              value={state?.showGoal === true}
              onChange={(checked) =>
                onAction({ type: 'toggle-options', showWL: state?.showWL !== false, showStreak: state?.showStreak === true, showGoal: checked })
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
