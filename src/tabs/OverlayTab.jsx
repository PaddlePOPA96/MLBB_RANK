import React from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Badge } from '@astryxdesign/core/Badge';
import { Switch } from '@astryxdesign/core/Switch';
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

export default function OverlayTab({ state, onAction, showToast }) {
  const overlayUrl = 'https://mlbb.scoreboss.my.id/overlay';

  return (
    <div className="ml-page">
      <div className="ml-page-head">
        <div>
          <Heading level={1}>Overlay OBS</Heading>
          <Text type="supporting" color="secondary">
            Atur elemen yang tampil dan pilih 1 dari 5 tema overlay transparan.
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
    </div>
  );
}
