import React, { useState } from 'react';
import { AppShell } from '@astryxdesign/core/AppShell';
import { TopNav, TopNavHeading } from '@astryxdesign/core/TopNav';
import { SideNav, SideNavHeading } from '@astryxdesign/core/SideNav';
import { Divider } from '@astryxdesign/core/Divider';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Spinner } from '@astryxdesign/core/Spinner';
import { VStack } from '@astryxdesign/core/Layout';
import { useToast } from '@astryxdesign/core/Toast';
import { useActionMutation, useAuthMutations, useDashboardQueries, useLiveSse } from './hooks/useDashboardData.js';
import ProfileButton from './components/ProfileButton.jsx';
import AccountModal from './components/AccountModal.jsx';
import RankTab from './tabs/RankTab.jsx';
import HistoryTab from './tabs/HistoryTab.jsx';
import OverlayTab from './tabs/OverlayTab.jsx';
import HeroesTab from './tabs/HeroesTab.jsx';
import AcademyTab from './tabs/AcademyTab.jsx';
import EsportsTab from './tabs/EsportsTab.jsx';

const NAV_SECTIONS = [
  {
    title: 'Tracker',
    items: [
      { id: 'rank', label: 'Rank & W/L', icon: '★', tone: 'blue' },
      { id: 'history', label: 'Log Bintang', icon: '⇅', tone: 'amber', showCount: true },
      { id: 'overlay', label: 'Target & Overlay', icon: '◈', tone: 'purple' },
    ],
  },
  {
    title: 'Data & Meta',
    items: [
      { id: 'heroes', label: 'Hero & Meta', icon: '⚔', tone: 'rose' },
      { id: 'academy', label: 'Item, Emblem & Spell', icon: '▤', tone: 'teal' },
      { id: 'esports', label: 'Esports (MPL)', icon: '♛', tone: 'indigo' },
    ],
  },
];

export default function App({ colorMode = 'light', onChangeColorMode }) {
  const showToast = useToast();
  const [tab, setTab] = useState('rank');
  const [activeHero, setActiveHero] = useState('');
  const [accountOpen, setAccountOpen] = useState(false);

  useLiveSse();
  const { ranks, state, auth, heroes, academy, esports } = useDashboardQueries();
  const actionMutation = useActionMutation(showToast);
  const authMutations = useAuthMutations(showToast);
  const onAction = (payload, msg) => actionMutation.mutate({ payload, msg });

  const topNav = (
    <TopNav
      heading={<TopNavHeading heading="MLBB Rank Tracker" subheading="Direct Moonton API" />}
      endContent={<ProfileButton auth={auth.data} onOpen={() => setAccountOpen(true)} />}
    />
  );

  const sideNav = (
    <SideNav
      collapsible
      header={<SideNavHeading heading="Menu Utama" subheading={colorMode === 'dark' ? 'Night Mode' : 'Light Mode'} />}
      footer={
        <VStack gap={2} style={{ padding: '8px 12px 14px' }}>
          <Divider />
          <SegmentedControl label="Mode tampilan" size="sm" layout="fill" value={colorMode} onChange={(next) => onChangeColorMode?.(next)}>
            <SegmentedControlItem value="light" label="Light" />
            <SegmentedControlItem value="dark" label="Dark" />
          </SegmentedControl>
        </VStack>
      }
    >
      <div className="ml-sidebar">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title} className="ml-nav-group">
            <div className="ml-nav-group-title">{section.title}</div>
            {section.items.map((item) => {
              const active = tab === item.id;
              const count = item.showCount ? (state.data?.history?.length || 0) : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`ml-nav-btn tone-${item.tone}${active ? ' active' : ''}`}
                  onClick={() => setTab(item.id)}
                >
                  <span className="ml-nav-btn-left">
                    <span className="ml-nav-dot" aria-hidden="true">{item.icon}</span>
                    <span>{item.label}</span>
                  </span>
                  {item.showCount && count > 0 && <span className="ml-nav-count">{count}</span>}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </SideNav>
  );

  const isLoading = state.isLoading || ranks.isLoading;

  return (
    <>
      <AppShell topNav={topNav} sideNav={sideNav} contentPadding={5} variant="wash" height="fill">
        {isLoading ? (
          <VStack align="center" justify="center" style={{ minHeight: 320 }}>
            <Spinner />
          </VStack>
        ) : (
          <>
            {tab === 'rank' && (
              <RankTab
                state={state.data}
                ranks={ranks.data || []}
                heroes={heroes.data?.items || []}
                activeHero={activeHero}
                setActiveHero={setActiveHero}
                onAction={onAction}
              />
            )}
            {tab === 'history' && <HistoryTab state={state.data} onAction={onAction} />}
            {tab === 'overlay' && (
              <OverlayTab state={state.data} ranks={ranks.data || []} onAction={onAction} showToast={showToast} />
            )}
            {tab === 'heroes' && (
              <HeroesTab
                heroesData={heroes.data}
                onUseHero={(name) => {
                  setActiveHero(name);
                  setTab('rank');
                  showToast({ body: `Hero aktif: ${name}`, type: 'info' });
                }}
              />
            )}
            {tab === 'academy' && <AcademyTab academyData={academy.data} />}
            {tab === 'esports' && <EsportsTab esportsData={esports.data} />}
          </>
        )}
      </AppShell>

      <AccountModal
        isOpen={accountOpen}
        onOpenChange={setAccountOpen}
        auth={auth.data}
        state={state.data}
        authMutations={authMutations}
      />
    </>
  );
}
