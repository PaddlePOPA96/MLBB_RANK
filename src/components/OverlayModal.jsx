import React from 'react';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Badge } from '@astryxdesign/core/Badge';
import { Switch } from '@astryxdesign/core/Switch';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import PreviewIframe from './PreviewIframe.jsx';
import { copyText } from '../hooks/useDashboardData.js';

const OVERLAY_THEMES = [
  { id: 'esports', name: 'Esports Glass', desc: 'Pill gelap frosted' },
  { id: 'pixel', name: 'Retro 8-Bit Pixel', desc: 'RPG arcade frame' },
  { id: 'minimal', name: 'Clean Minimal', desc: 'Editorial tipis' },
  { id: 'cyber', name: 'Cyber Sci-Fi HUD', desc: 'Neon cyan' },
  { id: 'royal', name: 'Royal Gold', desc: 'Crest emas klasik' },
];

export default function OverlayModal({ isOpen, onOpenChange, state, onAction, showToast }) {
  const overlayUrl = `${window.location.origin}/overlay`;

  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} width={880} padding={5}>
      <DialogHeader
        title="Overlay OBS"
        subtitle={overlayUrl}
        onOpenChange={onOpenChange}
        hasDivider
      />

      <div className="ml-modal-scroll">
        <VStack gap={4}>
        <HStack justify="between" align="center" wrap="wrap" gap={2}>
          <HStack gap={4} wrap="wrap">
            <Switch
              label="W / L"
              value={state?.showWL !== false}
              onChange={(checked) =>
                onAction({ type: 'toggle-options', showWL: checked, showStreak: state?.showStreak === true, showGoal: state?.showGoal === true })
              }
            />
            <Switch
              label="Streak"
              value={state?.showStreak === true}
              onChange={(checked) =>
                onAction({ type: 'toggle-options', showWL: state?.showWL !== false, showStreak: checked, showGoal: state?.showGoal === true })
              }
            />
            <Switch
              label="Target"
              value={state?.showGoal === true}
              onChange={(checked) =>
                onAction({ type: 'toggle-options', showWL: state?.showWL !== false, showStreak: state?.showStreak === true, showGoal: checked })
              }
            />
          </HStack>
          <HStack gap={2}>
            <Button label="Salin Link TikTok" variant="secondary" size="sm" onClick={() => copyText('https://mlbb.scoreboss.my.id/overlay', showToast, 'Link TikTok Overlay tersalin!')} />
            <Button label="Salin URL Lokal" variant="secondary" size="sm" onClick={() => copyText(overlayUrl, showToast, 'URL Overlay tersalin!')} />
            <Button label="Buka Overlay" variant="primary" size="sm" href="/overlay" target="_blank" rel="noopener noreferrer" />
          </HStack>
        </HStack>

        <PreviewIframe src="/overlay?preview=1" title="Live Overlay Preview" state={state} large />

        <div className="ml-theme-grid">
          {OVERLAY_THEMES.map((t) => {
            const active = state?.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                className={`ml-theme-card${active ? ' active' : ''}`}
                onClick={() => onAction({ type: 'set-theme', theme: t.id }, `Tema: ${t.name}`)}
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
      </div>
    </Dialog>
  );
}
