import React, { useState } from 'react';
import { AppShell } from '@astryxdesign/core/AppShell';
import { TopNav, TopNavHeading } from '@astryxdesign/core/TopNav';
import { SideNav, SideNavHeading } from '@astryxdesign/core/SideNav';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Banner } from '@astryxdesign/core/Banner';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { Switch } from '@astryxdesign/core/Switch';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Spinner } from '@astryxdesign/core/Spinner';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { useToast } from '@astryxdesign/core/Toast';
import { formatTime, useActionMutation, useAuthMutations, useDashboardQueries, useLiveSse } from './api.js';
import AvatarBox from './components/AvatarBox.jsx';
import { HistoryTab, OverlayTab, RankTab } from './components/TrackerTabs.jsx';
import { AcademyTab, EsportsTab, HeroesTab } from './components/ExploreTabs.jsx';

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

function ProfileButton({ auth, onOpen }) {
  const loggedIn = Boolean(auth?.loggedIn);
  const p = auth?.profile || {};
  const r = p.rank || {};
  const [imgFailed, setImgFailed] = useState(false);

  if (!loggedIn) {
    return (
      <HStack gap={2} align="center">
        <Button label="Pengaturan Akun" variant="secondary" size="sm" onClick={onOpen} />
        <Button label="Login Moonton" variant="primary" size="sm" href="/login" />
      </HStack>
    );
  }

  return (
    <button type="button" className="ml-profile-btn" onClick={onOpen} aria-label="Buka pengaturan akun">
      {p.avatar && !imgFailed ? (
        <img
          src={p.avatar}
          alt={p.name || 'Profil'}
          className="ml-profile-avatar-sm"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <span className="ml-profile-avatar-sm">{(p.name || 'ML').slice(0, 2).toUpperCase()}</span>
      )}
      <span className="ml-profile-meta">
        <span className="ml-profile-name">{p.name || 'Akun Moonton'}</span>
        <span className="ml-profile-sub">
          {r.name ? `${r.name} ★${r.stars}` : `ID ${p.roleId || auth?.roleId || '-'}`}
        </span>
      </span>
      <span aria-hidden="true" style={{ fontSize: '0.78rem', opacity: 0.75, paddingRight: 2 }}>▾</span>
    </button>
  );
}

export default function App({ colorMode = 'light', onChangeColorMode }) {
  const showToast = useToast();
  const [tab, setTab] = useState('rank');
  const [activeHero, setActiveHero] = useState('');
  const [accountOpen, setAccountOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  useLiveSse();
  const { ranks, state, auth, heroes, academy, esports } = useDashboardQueries();
  const actionMutation = useActionMutation(showToast);
  const authMutations = useAuthMutations(showToast);

  const onAction = (payload, msg) => actionMutation.mutate({ payload, msg });

  const authData = auth.data || {};
  const loggedIn = Boolean(authData.loggedIn);
  const p = authData.profile || {};
  const r = p.rank || {};
  const hr = p.historyRank || {};

  const topNav = (
    <TopNav
      heading={
        <TopNavHeading
          heading="MLBB Rank Tracker"
          subheading="Direct Moonton API"
        />
      }
      endContent={<ProfileButton auth={authData} onOpen={() => setAccountOpen(true)} />}
    />
  );

  const sideNav = (
    <SideNav
      collapsible
      header={
        <SideNavHeading
          heading="Menu Utama"
          subheading={colorMode === 'dark' ? 'Night Mode' : 'Light Mode'}
        />
      }
      footer={
        <VStack gap={2} style={{ padding: '8px 12px 14px' }}>
          <Divider />
          <SegmentedControl
            label="Mode tampilan"
            size="sm"
            layout="fill"
            value={colorMode}
            onChange={(next) => onChangeColorMode?.(next)}
          >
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

      <Dialog isOpen={accountOpen} onOpenChange={setAccountOpen} width={540} padding={5}>
        <DialogHeader
          title="Pengaturan Akun Moonton"
          subtitle="Koneksi langsung ke sg-api.mobilelegends.com/base/getBaseInfo"
          onOpenChange={setAccountOpen}
          hasDivider
        />

        <VStack gap={4} style={{ marginTop: 14 }}>
          {!loggedIn ? (
            <>
              <Banner
                status={authData.sessionExpired ? 'error' : 'info'}
                title={authData.sessionExpired ? 'Sesi JWT berakhir' : 'Belum terhubung ke akun Moonton'}
                description={authData.error || 'Login di halaman login untuk menarik profil & rank langsung dari Moonton.'}
              />
              <HStack justify="end" gap={2}>
                <Button label="Tutup" variant="secondary" onClick={() => setAccountOpen(false)} />
                <Button label="Login Moonton" variant="primary" href="/login" />
              </HStack>
            </>
          ) : (
            <>
              {authData.error && (
                <Banner status="error" title="Kendala Sinkronisasi" description={authData.error} />
              )}

              <HStack align="center" justify="between" gap={4} wrap="wrap">
                <HStack align="center" gap={3}>
                  <AvatarBox src={p.avatar} name={p.name || 'ML'} />
                  <VStack gap={0.5}>
                    <HStack gap={2} align="center">
                      <Heading level={4}>{p.name || '—'}</Heading>
                      <Badge variant="success" label="Terhubung" />
                    </HStack>
                    <Text type="supporting" color="secondary">
                      ID {p.roleId || authData.roleId || '-'} ({p.zoneId || authData.zoneId || '-'})
                      {p.level ? ` • Lv. ${p.level}` : ''}
                      {p.country ? ` • ${p.country}` : ''}
                    </Text>
                    <Text type="supporting" color="secondary">
                      Sync terakhir: {authData.lastSynced ? formatTime(authData.lastSynced) : 'Belum pernah'}
                    </Text>
                  </VStack>
                </HStack>

                <HStack align="center" gap={2}>
                  <div className="ml-rank-box md">
                    <img src={r.icon || '/icons/mythic.png'} alt={r.name || 'Rank'} />
                  </div>
                  <VStack gap={0}>
                    <Text weight="bold">{r.name || '—'}</Text>
                    <Text weight="bold" color="accent">★ {r.stars ?? '?'}</Text>
                    <Text type="supporting" color="secondary">raw {r.raw ?? '-'}</Text>
                  </VStack>
                </HStack>
              </HStack>

              <div className="ml-grid-2">
                <div className="ml-adjust-box">
                  <div className="ml-adjust-title">Rank Tertinggi</div>
                  <Text weight="semibold">
                    {hr.name ? `${hr.name} (★${hr.stars ?? '?'})` : '—'}
                  </Text>
                </div>
                <div className="ml-adjust-box">
                  <div className="ml-adjust-title">Sesi JWT Berakhir</div>
                  <Text weight="semibold">
                    {authData.jwtExp
                      ? new Date(authData.jwtExp).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
                      : '—'}
                  </Text>
                </div>
              </div>

              <div className="ml-adjust-box">
                <Switch
                  label={`Auto-sync Rank ke Overlay (setiap ${Math.round((authData.pollIntervalSec || 60) / 60)} mnt)`}
                  description="Setiap penambahan/pengurangan bintang dari Moonton otomatis masuk ke Log Bintang."
                  value={state.data?.syncRankToOverlay === true}
                  isLoading={authMutations.toggleSync.isPending}
                  onChange={(checked) => authMutations.toggleSync.mutate(checked)}
                />
              </div>

              <Divider />

              <HStack justify="between" align="center" wrap="wrap" gap={2}>
                <Button
                  label="Logout Lokal"
                  variant="destructive"
                  isLoading={authMutations.logout.isPending}
                  onClick={() => setLogoutConfirmOpen(true)}
                />
                <HStack gap={2} wrap="wrap">
                  <Button
                    label="Refresh Moonton"
                    variant="secondary"
                    isLoading={authMutations.refresh.isPending}
                    onClick={() => authMutations.refresh.mutate()}
                  />
                  <Button
                    label="Salin ke Overlay"
                    variant="primary"
                    isLoading={authMutations.applyRank.isPending}
                    onClick={() => authMutations.applyRank.mutate()}
                  />
                </HStack>
              </HStack>
            </>
          )}
        </VStack>
      </Dialog>

      <AlertDialog
        isOpen={logoutConfirmOpen}
        onOpenChange={setLogoutConfirmOpen}
        title="Logout dari sesi lokal?"
        description="File .session.json akan dihapus dari komputer ini. Kamu bisa login lagi kapan saja lewat halaman Login Moonton."
        actionLabel="Ya, Logout"
        cancelLabel="Batal"
        actionVariant="destructive"
        isActionLoading={authMutations.logout.isPending}
        onAction={() => {
          authMutations.logout.mutate(undefined, {
            onSuccess: () => {
              setLogoutConfirmOpen(false);
              setAccountOpen(false);
            },
          });
        }}
      />
    </>
  );
}
