import React, { useEffect, useState } from 'react';
import { AppShell } from '@astryxdesign/core/AppShell';
import { TopNav } from '@astryxdesign/core/TopNav';
import { SideNav, SideNavHeading } from '@astryxdesign/core/SideNav';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Spinner } from '@astryxdesign/core/Spinner';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { apiFetch, getJwtHoursLeft, useActionMutation, useAuthMutations, useDashboardQueries, useLiveSse } from './hooks/useDashboardData.js';
import ProfileButton from './components/ProfileButton.jsx';
import AccountModal from './components/AccountModal.jsx';
import MlbbStinger from './components/MlbbStinger.jsx';
import RankTab from './tabs/RankTab.jsx';
import HistoryTab from './tabs/HistoryTab.jsx';
import HeroesTab from './tabs/HeroesTab.jsx';
import AcademyTab from './tabs/AcademyTab.jsx';
import EsportsTab from './tabs/EsportsTab.jsx';

const NAV_SECTIONS = [
  {
    title: 'Tracker',
    items: [
      { id: 'rank', label: 'Rank & W/L', icon: '★', tone: 'blue' },
      { id: 'history', label: 'Log Bintang', icon: '⇅', tone: 'amber', showCount: true },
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

export default function App({ colorMode = 'dark', onChangeColorMode }) {
  const showToast = () => {};
  const [tab, setTab] = useState('rank');
  const [activeHero, setActiveHero] = useState('');
  const [accountOpen, setAccountOpen] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateNotice, setUpdateNotice] = useState(null);

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateNotice(null);
    try {
      const res = await apiFetch('/api/app/check-update', { method: 'POST' });
      const msg = res.message || 'Pengecekan update selesai.';
      const status = res.ok ? (res.status === 'updated' ? 'success' : 'info') : 'error';
      setUpdateNotice({ status, message: msg });
      showToast({ body: msg, type: status });
    } catch (err) {
      const msg = err.message || 'Gagal cek update.';
      setUpdateNotice({ status: 'error', message: msg });
      showToast({ body: msg, type: 'error' });
    } finally {
      setCheckingUpdate(false);
    }
  };

  useLiveSse(showToast);
  const { ranks, state, auth, heroes, academy, esports } = useDashboardQueries();
  const actionMutation = useActionMutation(showToast);
  const authMutations = useAuthMutations(showToast);
  const onAction = (payload, msg) => actionMutation.mutate({ payload, msg });

  const topNav = (
    <TopNav
      heading={
        <a
          href="/dashboard"
          className="ml-nav-logo-link"
          aria-label="Mobile Legends: Bang Bang"
          onClick={(e) => {
            e.preventDefault();
            setTab('rank');
          }}
        >
          <img src="/bg/mlbb-logo.png" alt="Mobile Legends: Bang Bang" className="ml-nav-logo" />
        </a>
      }
      endContent={
        <HStack gap={2} align="center">
          <Button
            label="Cek Update"
            variant="secondary"
            size="sm"
            isLoading={checkingUpdate}
            onClick={handleCheckUpdate}
          />
          <ProfileButton auth={auth.data} onOpen={() => setAccountOpen(true)} />
        </HStack>
      }
    />
  );

  const versionLabel = state.data?.appVersion
    ? `v${state.data.appVersion}${state.data.buildHash ? ` • ${state.data.buildHash.slice(0, 8)}` : ''}`
    : '';

  const sideNav = (
    <SideNav
      collapsible
      footer={
        <VStack gap={2} style={{ padding: '8px 12px 14px' }}>
          <Divider />
          <SegmentedControl label="Mode tampilan" size="sm" layout="fill" value={colorMode} onChange={(next) => onChangeColorMode?.(next)}>
            <SegmentedControlItem value="light" label="Light" />
            <SegmentedControlItem value="dark" label="Dark" />
          </SegmentedControl>
          {versionLabel && (
            <div style={{ fontSize: 11, opacity: 0.6, textAlign: 'center', paddingTop: 4, userSelect: 'text' }}>
              Build {versionLabel}
            </div>
          )}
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
  const [stingerDone, setStingerDone] = useState(false);
  const [stingerExiting, setStingerExiting] = useState(false);

  useEffect(() => {
    if (!isLoading && !stingerDone) {
      const t1 = setTimeout(() => setStingerExiting(true), 220);
      const t2 = setTimeout(() => setStingerDone(true), 640);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
  }, [isLoading, stingerDone]);

  const jwtHoursLeft = auth.data?.loggedIn ? getJwtHoursLeft(auth.data?.jwtExp) : null;
  const showJwtWarning = Boolean(
    auth.data?.sessionExpired || (jwtHoursLeft !== null && jwtHoursLeft < 24)
  );

  return (
    <>
      <MlbbStinger visible={!stingerDone} exiting={stingerExiting} />
      <AppShell topNav={topNav} sideNav={sideNav} contentPadding={5} variant="wash" height="fill">
        {isLoading ? (
          <VStack align="center" justify="center" style={{ minHeight: 320 }}>
            <Spinner />
          </VStack>
        ) : (
          <VStack gap={4} key={tab} className="ml-tab-enter">
            {updateNotice && (
              <Banner
                status={updateNotice.status}
                title={updateNotice.status === 'updated' ? 'Update Siap Diterapkan' : 'Status Pembaruan'}
                description={updateNotice.message}
                endContent={
                  <Button label="Tutup" variant="secondary" size="sm" onClick={() => setUpdateNotice(null)} />
                }
              />
            )}
            {showJwtWarning && (
              <Banner
                status={auth.data?.sessionExpired ? 'error' : 'warning'}
                title={
                  auth.data?.sessionExpired
                    ? 'Sesi JWT Moonton sudah berakhir'
                    : `Sesi JWT akan habis dalam ~${Math.max(1, Math.round(jwtHoursLeft || 0))} jam`
                }
                description="Klik Perpanjang JWT untuk membuka browser persisten (.chrome-profile) dan menangkap token baru secara otomatis."
                endContent={
                  <Button
                    label="Perpanjang JWT"
                    variant="primary"
                    size="sm"
                    isLoading={authMutations.reauthChrome.isPending}
                    onClick={() => authMutations.reauthChrome.mutate()}
                  />
                }
              />
            )}
            {tab === 'rank' && (
              <RankTab
                state={state.data}
                ranks={ranks.data || []}
                heroes={heroes.data?.items || []}
                activeHero={activeHero}
                setActiveHero={setActiveHero}
                onAction={onAction}
                showToast={showToast}
              />
            )}
            {tab === 'history' && <HistoryTab state={state.data} onAction={onAction} />}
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
            {versionLabel && (
              <div style={{ fontSize: 11, opacity: 0.55, textAlign: 'center', padding: '8px 0 4px', userSelect: 'text' }}>
                MLBB Rank Tracker {versionLabel}
              </div>
            )}
          </VStack>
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
