import React, { useMemo, useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { HStack } from '@astryxdesign/core/Layout';
import AvatarBox from '../components/AvatarBox.jsx';

export default function AcademyTab({ academyData }) {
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
