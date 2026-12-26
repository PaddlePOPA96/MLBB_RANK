import React, { useState } from 'react';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Banner } from '@astryxdesign/core/Banner';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import AvatarBox from './AvatarBox.jsx';
import { formatTime, getJwtHoursLeft } from '../hooks/useDashboardData.js';

export default function AccountModal({ isOpen, onOpenChange, auth, state, authMutations }) {
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const authData = auth || {};
  const loggedIn = Boolean(authData.loggedIn);
  const p = authData.profile || {};
  const r = p.rank || {};
  const hr = p.historyRank || {};
  const hoursLeft = getJwtHoursLeft(authData.jwtExp);
  const jwtExpiringSoon = hoursLeft !== null && hoursLeft < 24;
  const remainingLabel = hoursLeft === null
    ? ''
    : hoursLeft <= 0
      ? 'sudah berakhir'
      : hoursLeft < 24
        ? `sisa ~${Math.max(1, Math.round(hoursLeft))} jam`
        : `sisa ~${Math.round(hoursLeft / 24)} hari`;

  return (
    <>
      <Dialog isOpen={isOpen} onOpenChange={onOpenChange} width={600} padding={5}>
        <DialogHeader
          title="Pengaturan Akun Moonton"
          subtitle="Koneksi langsung ke sg-api.mobilelegends.com/base/getBaseInfo"
          onOpenChange={onOpenChange}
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
                <Button label="Tutup" variant="secondary" onClick={() => onOpenChange(false)} />
                <Button label="Login Moonton" variant="primary" href="/login" />
              </HStack>
            </>
          ) : (
            <>
              {authData.error && (
                <Banner status="error" title="Kendala Sinkronisasi" description={authData.error} />
              )}

              {jwtExpiringSoon && (
                <Banner
                  status="warning"
                  title={`JWT hampir habis (${remainingLabel})`}
                  description="Klik Perpanjang JWT (Browser) untuk mengambil token baru otomatis lewat profil persisten (.chrome-profile)."
                />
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
                  <Text weight="semibold">{hr.name ? `${hr.name} (★${hr.stars ?? '?'})` : '—'}</Text>
                </div>
                <div className="ml-adjust-box">
                  <div className="ml-adjust-title">Sesi JWT Berakhir</div>
                  <Text weight="semibold">
                    {authData.jwtExp
                      ? `${new Date(authData.jwtExp).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}${remainingLabel ? ` (${remainingLabel})` : ''}`
                      : '—'}
                  </Text>
                </div>
              </div>

              <div className="ml-adjust-box">
                <Switch
                  label={`Auto-sync Rank ke Overlay (setiap ${Math.round((authData.pollIntervalSec || 60) / 60)} mnt)`}
                  description="Setiap penambahan/pengurangan bintang dari Moonton otomatis masuk ke Log Bintang & W/L."
                  value={state?.syncRankToOverlay === true}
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
                    label="Refresh JWT (Browser)"
                    variant="secondary"
                    isLoading={authMutations.reauthChrome.isPending}
                    onClick={() => authMutations.reauthChrome.mutate()}
                  />
                  <Button
                    label="Refresh Data"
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
              onOpenChange(false);
            },
          });
        }}
      />
    </>
  );
}
