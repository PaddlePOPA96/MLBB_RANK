import React, { useEffect, useRef, useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Badge } from '@astryxdesign/core/Badge';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import OverlayModal from '../components/OverlayModal.jsx';
import TargetModal from '../components/TargetModal.jsx';
import { copyText } from '../hooks/useDashboardData.js';

function StreakBadge({ streak = 0 }) {
  if (streak > 0) return <Badge variant="success" label={`Win Streak ${streak}`} />;
  if (streak < 0) return <Badge variant="error" label={`Lose Streak ${Math.abs(streak)}`} />;
  return <Badge variant="neutral" label="Streak 0" />;
}

export default function RankTab({ state, ranks, activeHero, setActiveHero, onAction, heroes, showToast }) {
  const r = state?.rank;
  const sr = state?.startRank;
  const gr = state?.goalRank;
  const [confirmReset, setConfirmReset] = useState(false);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [targetOpen, setTargetOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const overlayUrl = 'https://mlbb.scoreboss.my.id/overlay';

  const copyOverlayUrl = async () => {
    await copyText(overlayUrl, showToast, `Link overlay disalin: ${overlayUrl}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  const [starFx, setStarFx] = useState(null); // { delta: number, key: number }
  const [rankBurn, setRankBurn] = useState(0);
  const prevRankRef = useRef({ id: r?.id, stars: r?.stars });

  useEffect(() => {
    const prev = prevRankRef.current;
    if (r?.id != null && prev.id != null && r.id !== prev.id) {
      setRankBurn((k) => k + 1);
    }
    if (typeof r?.stars === 'number' && typeof prev.stars === 'number' && r.stars !== prev.stars) {
      setStarFx({ delta: r.stars - prev.stars, key: Date.now() });
    }
    prevRankRef.current = { id: r?.id, stars: r?.stars };
  }, [r?.id, r?.stars]);

  useEffect(() => {
    if (!rankBurn) return;
    const t = setTimeout(() => setRankBurn(0), 1150);
    return () => clearTimeout(t);
  }, [rankBurn]);

  useEffect(() => {
    if (!starFx) return;
    const t = setTimeout(() => setStarFx(null), 900);
    return () => clearTimeout(t);
  }, [starFx]);

  const targetText = gr ? `${gr.name} ★${gr.stars}` : `${state?.goalStars ?? 50} ★`;
  const remText = state?.goalRemaining === 0 ? 'Tercapai!' : `kurang ${state?.goalRemaining ?? 0}★ • ${state?.goalPct ?? 0}%`;
  const heroOpts = heroes.map((h) => ({ value: h.name, label: h.name }));

  return (
    <div className="ml-page">
      <div className="ml-page-head">
        <HStack gap={3} align="center" wrap="wrap">
          <Heading level={1}>Rank &amp; W/L</Heading>
          {state?.syncRankToOverlay && <Badge variant="warning" label="Auto-sync Aktif" />}
          <StreakBadge streak={state?.streak || 0} />
        </HStack>
        <HStack gap={2} align="center" wrap="wrap">
          <Button label="Atur Target" variant="secondary" size="md" onClick={() => setTargetOpen(true)} />
          <Button label="Overlay OBS" variant="secondary" size="md" onClick={() => setOverlayOpen(true)} />
          <Button label={copied ? 'Tersalin ✓' : 'Salin ke TikTok/OBS'} variant="primary" size="md" onClick={copyOverlayUrl} />
        </HStack>
      </div>

      <Card padding={6}>
        <HStack justify="between" align="center" wrap="wrap" gap={6}>
          <HStack align="center" gap={5}>
            <div key={`rank-${rankBurn}`} className={`ml-rank-box${rankBurn ? ' is-burning' : ''}`}>
              <img src={r?.icon || '/icons/mythic.png'} alt={r?.name || 'Rank'} />
              {rankBurn > 0 && (
                <div className="ml-rank-burn-fx" aria-hidden="true">
                  <span className="ml-ember e1" />
                  <span className="ml-ember e2" />
                  <span className="ml-ember e3" />
                  <span className="ml-ember e4" />
                  <span className="ml-ember e5" />
                </div>
              )}
            </div>
            <VStack gap={1}>
              <Text type="label" color="secondary">RANK SAAT INI</Text>
              <Heading level={1}>{r?.name || '—'}</Heading>
              <div
                key={`star-${starFx?.key || 0}`}
                className={`ml-rank-stars${starFx ? (starFx.delta > 0 ? ' is-gain' : ' is-loss') : ''}`}
              >
                ★ {r?.stars ?? 0}
                {starFx && (
                  <span className={`ml-star-delta ${starFx.delta > 0 ? 'pos' : 'neg'}`}>
                    {starFx.delta > 0 ? `+${starFx.delta}★` : `${starFx.delta}★`}
                  </span>
                )}
              </div>
              <Text type="body" color="secondary">
                {sr && gr ? `${sr.name} ★${sr.stars} → ${gr.name} ★${gr.stars}` : ''}
              </Text>
            </VStack>
          </HStack>

          <HStack gap={4} wrap="wrap">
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

        <div style={{ marginTop: 24 }}>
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

      <Card padding={6}>
        <VStack gap={5}>
          <HStack justify="between" align="center" wrap="wrap" gap={3}>
            <Heading level={2}>Catat Hasil</Heading>
            <div style={{ minWidth: 260 }}>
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

          <HStack justify="between" align="center" wrap="wrap" gap={3}>
            <HStack gap={3} align="center" wrap="wrap">
              <HStack gap={2} align="center">
                <Text type="body" color="secondary">Koreksi Bintang:</Text>
                <Button label="-1★" variant="secondary" size="md" onClick={() => onAction({ type: 'star', delta: -1, hero: activeHero }, 'Log: -1★')} />
                <Button label="+1★" variant="secondary" size="md" onClick={() => onAction({ type: 'star', delta: 1, hero: activeHero }, 'Log: +1★')} />
              </HStack>
              <HStack gap={2} align="center">
                <Text type="body" color="secondary">Koreksi W/L:</Text>
                <Button
                  label="-1 W"
                  variant="secondary"
                  size="md"
                  onClick={() => onAction({ type: 'set-wl', wins: Math.max(0, (state?.wins ?? 0) - 1), losses: state?.losses ?? 0 }, 'Win dikurangi 1')}
                />
                <Button
                  label="+1 W"
                  variant="secondary"
                  size="md"
                  onClick={() => onAction({ type: 'set-wl', wins: (state?.wins ?? 0) + 1, losses: state?.losses ?? 0 }, 'Win ditambah 1')}
                />
                <Button
                  label="-1 L"
                  variant="secondary"
                  size="md"
                  onClick={() => onAction({ type: 'set-wl', wins: state?.wins ?? 0, losses: Math.max(0, (state?.losses ?? 0) - 1) }, 'Lose dikurangi 1')}
                />
                <Button
                  label="+1 L"
                  variant="secondary"
                  size="md"
                  onClick={() => onAction({ type: 'set-wl', wins: state?.wins ?? 0, losses: (state?.losses ?? 0) + 1 }, 'Lose ditambah 1')}
                />
              </HStack>
            </HStack>
            <Button label="Reset Sesi" variant="secondary" size="md" onClick={() => setConfirmReset(true)} />
          </HStack>
        </VStack>
      </Card>

      <OverlayModal
        isOpen={overlayOpen}
        onOpenChange={setOverlayOpen}
        state={state}
        onAction={onAction}
        showToast={showToast}
      />

      <TargetModal
        isOpen={targetOpen}
        onOpenChange={setTargetOpen}
        state={state}
        ranks={ranks}
        onAction={onAction}
      />

      <AlertDialog
        isOpen={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset seluruh sesi?"
        description="Win, Lose, Streak, dan Log Bintang akan dihapus."
        actionLabel="Ya, Reset Sesi"
        cancelLabel="Batal"
        actionVariant="destructive"
        onAction={() => {
          onAction({ type: 'reset-session' }, 'Sesi direset');
          setConfirmReset(false);
        }}
      />
    </div>
  );
}
