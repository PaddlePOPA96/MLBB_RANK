import React, { useEffect, useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Badge } from '@astryxdesign/core/Badge';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Selector } from '@astryxdesign/core/Selector';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { HStack, VStack } from '@astryxdesign/core/Layout';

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

export default function RankTab({ state, ranks, activeHero, setActiveHero, onAction, heroes, showToast }) {
  const [copied, setCopied] = useState(false);
  const overlayUrl = `${window.location.origin}/overlay`;

  const copyOverlayUrl = async () => {
    try {
      await navigator.clipboard.writeText(overlayUrl);
      setCopied(true);
      showToast?.({ body: `Link overlay disalin: ${overlayUrl}`, type: 'success' });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast?.({ body: 'Gagal menyalin link overlay.', type: 'error' });
    }
  };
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
          <Button
            label={copied ? 'Tersalin!' : 'Salin Link Overlay'}
            variant="secondary"
            size="sm"
            onClick={copyOverlayUrl}
          />
        </HStack>
      </div>

      <Card padding={4}>
        <HStack justify="between" align="center" wrap="wrap" gap={3}>
          <HStack align="center" gap={2} wrap="wrap">
            <Text type="label" color="secondary">LINK OVERLAY OBS:</Text>
            <code className="ml-code">{overlayUrl}</code>
          </HStack>
          <HStack gap={2}>
            <Button label={copied ? 'Tersalin!' : 'Salin Link'} variant="primary" size="sm" onClick={copyOverlayUrl} />
            <Button label="Buka Overlay" variant="secondary" size="sm" href="/overlay" target="_blank" />
          </HStack>
        </HStack>
      </Card>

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
