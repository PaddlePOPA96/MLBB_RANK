import React, { useEffect, useState } from 'react';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { HStack, VStack } from '@astryxdesign/core/Layout';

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

export default function TargetModal({ isOpen, onOpenChange, state, ranks, onAction }) {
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

  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} width={540} padding={5}>
      <DialogHeader
        title="Target Push Rank"
        subtitle={sr && gr ? `Awal: ${sr.name} ★${sr.stars} → Target: ${gr.name} ★${gr.stars}` : undefined}
        onOpenChange={onOpenChange}
        hasDivider
      />

      <VStack gap={4} style={{ marginTop: 14 }}>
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

        <TextInput label="Label Target" value={goalLabel} onChange={setGoalLabel} width="100%" />

        <HStack gap={3} align="end" wrap="wrap">
          <div style={{ minWidth: 220, flex: 1 }}>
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
          <div style={{ width: 150 }}>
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
        </HStack>

        <HStack justify="between" align="center" wrap="wrap" gap={2}>
          <Button
            label="Set Titik Awal = Sekarang"
            variant="secondary"
            size="sm"
            onClick={() => onAction({ type: 'set-start-rank', useCurrent: true }, 'Titik awal diperbarui')}
          />
          <Button
            label="Simpan Target"
            variant="primary"
            onClick={() => {
              onAction({ type: 'set-goal', goalLabel, goalRankId, goalStars }, 'Target disimpan');
              onOpenChange(false);
            }}
          />
        </HStack>
      </VStack>
    </Dialog>
  );
}
