import React, { useEffect, useRef, useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Banner } from '@astryxdesign/core/Banner';
import { Divider } from '@astryxdesign/core/Divider';
import { TextInput } from '@astryxdesign/core/TextInput';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { apiFetch } from '../hooks/useDashboardData.js';
import MlbbStinger from '../components/MlbbStinger.jsx';

export default function LoginPage({ colorMode = 'light', onChangeColorMode }) {
  const [stingerVisible, setStingerVisible] = useState(false);
  const [step, setStep] = useState(1);
  const [roleId, setRoleId] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [code, setCode] = useState('');
  const [jwtInput, setJwtInput] = useState('');
  const [showJwt, setShowJwt] = useState(false);

  const [step1Alert, setStep1Alert] = useState(null);
  const [step2Alert, setStep2Alert] = useState(null);
  const [autoAlert, setAutoAlert] = useState(null);
  const [jwtAlert, setJwtAlert] = useState(null);

  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [autoBusy, setAutoBusy] = useState(false);
  const [jwtBusy, setJwtBusy] = useState(false);

  const aliRef = useRef(null);
  const captchaUsedRef = useRef(false);
  const roleRef = useRef('');
  const zoneRef = useRef('');
  const aliBtnRef = useRef(null);
  const autoPollRef = useRef(null);

  useEffect(() => {
    return () => {
      if (autoPollRef.current) clearInterval(autoPollRef.current);
    };
  }, []);

  useEffect(() => {
    roleRef.current = roleId.trim();
    zoneRef.current = zoneId.trim();
  }, [roleId, zoneId]);

  const goToDashboard = () => {
    setStingerVisible(true);
    setTimeout(() => {
      window.location.href = '/dashboard';
    }, 520);
  };

  useEffect(() => {
    document.title = 'MLBB Rank Tracker — Login';

    apiFetch('/api/auth/status')
      .then((st) => {
        if (st.loggedIn) goToDashboard();
      })
      .catch(() => {});

    let disposed = false;
    const initCaptcha = () => {
      if (disposed || typeof window.initAliyunCaptcha !== 'function') return;
      window.initAliyunCaptcha({
        SceneId: '16ld6loc',
        mode: 'popup',
        button: '#aliCaptchaBtn',
        element: '#aliCaptchaBox',
        language: 'en',
        getInstance: (inst) => {
          aliRef.current = inst;
        },
        success: async (raw) => {
          captchaUsedRef.current = true;
          const validate = typeof raw === 'string' ? raw : raw?.captchaVerifyParam || JSON.stringify(raw || '');
          setStep1Alert({ status: 'info', msg: 'Mengirim kode verifikasi...' });
          try {
            const data = await apiFetch('/api/auth/send-code', {
              method: 'POST',
              body: JSON.stringify({ roleId: roleRef.current, zoneId: zoneRef.current, validate }),
            });
            if (!data.ok) {
              setStep1Alert({ status: 'error', msg: data.error || 'Gagal kirim kode. Ulangi verifikasi keamanan.' });
            } else {
              setStep(2);
              setCode('');
              setStep2Alert(null);
            }
          } catch (err) {
            setStep1Alert({ status: 'error', msg: err.message });
          } finally {
            setSending(false);
          }
        },
        fail: (err) => {
          setSending(false);
          setStep1Alert({ status: 'error', msg: `Verifikasi keamanan gagal: ${err?.message || 'coba geser ulang'}` });
        },
        onClose: () => setSending(false),
        onError: (err) => {
          setSending(false);
          setStep1Alert({ status: 'error', msg: `Widget verifikasi error: ${err?.message || 'tidak diketahui'}` });
        },
      });
    };

    window.AliyunCaptchaConfig = { prefix: '4vr4vr', region: 'sgp' };
    if (typeof window.initAliyunCaptcha === 'function') {
      initCaptcha();
    } else {
      const script = document.createElement('script');
      script.src = 'https://o.alicdn.com/captcha-frontend/aliyunCaptcha/AliyunCaptcha.js';
      script.async = true;
      script.onload = initCaptcha;
      script.onerror = () => {
        if (!disposed) {
          setStep1Alert({ status: 'error', msg: 'Gagal memuat widget verifikasi keamanan. Cek koneksi lalu refresh.' });
        }
      };
      document.body.appendChild(script);
    }

    return () => {
      disposed = true;
    };
  }, []);

  const handleSendCode = () => {
    if (!/^\d+$/.test(roleId.trim()) || !/^\d+$/.test(zoneId.trim())) {
      setStep1Alert({ status: 'error', msg: 'Isi Role ID dan Server ID (angka) dengan benar.' });
      return;
    }
    setSending(true);
    setStep1Alert({ status: 'info', msg: 'Selesaikan verifikasi keamanan: geser puzzle yang muncul.' });
    if (aliRef.current && captchaUsedRef.current && typeof aliRef.current.refresh === 'function') {
      try {
        aliRef.current.refresh();
      } catch {
        // Ignore refresh error
      }
    }
    aliBtnRef.current?.click();
  };

  const handleVerify = async () => {
    if (!code.trim()) {
      setStep2Alert({ status: 'error', msg: 'Masukkan kode verifikasi dulu.' });
      return;
    }
    setVerifying(true);
    setStep2Alert({ status: 'info', msg: 'Memverifikasi...' });
    try {
      const data = await apiFetch('/api/auth/verify-code', {
        method: 'POST',
        body: JSON.stringify({ roleId: roleId.trim(), zoneId: zoneId.trim(), code: code.trim() }),
      });
      if (!data.ok) {
        setStep2Alert({ status: 'error', msg: data.error || 'Kode salah / gagal login.' });
      } else {
        setStep2Alert({ status: 'success', msg: 'Berhasil! Mengarahkan ke dashboard...' });
        goToDashboard();
      }
    } catch (err) {
      setStep2Alert({ status: 'error', msg: err.message });
    } finally {
      setVerifying(false);
    }
  };

  const handleAutoLogin = async () => {
    setAutoBusy(true);
    setAutoAlert({ status: 'info', msg: 'Membuka jendela login Moonton (WebView)... silakan login di sana.' });
    try {
      const data = await apiFetch('/api/auth/login', { method: 'POST' });
      if (!data.ok) {
        setAutoAlert({ status: 'error', msg: data.error || 'Gagal membuka jendela login.' });
        setAutoBusy(false);
        return;
      }
      if (autoPollRef.current) clearInterval(autoPollRef.current);
      const deadline = Date.now() + 300_000;
      autoPollRef.current = setInterval(async () => {
        try {
          const st = await apiFetch('/api/auth/status');
          if (st.loggedIn) {
            clearInterval(autoPollRef.current);
            autoPollRef.current = null;
            goToDashboard();
          } else if (Date.now() > deadline) {
            clearInterval(autoPollRef.current);
            autoPollRef.current = null;
            setAutoAlert({ status: 'error', msg: 'Timeout 5 menit, belum ada token.' });
            setAutoBusy(false);
          }
        } catch {
          // Retry polling
        }
      }, 3000);
    } catch (err) {
      setAutoAlert({ status: 'error', msg: err.message });
      setAutoBusy(false);
    }
  };

  const handleSaveJwt = async () => {
    if (!jwtInput.trim()) {
      setJwtAlert({ status: 'error', msg: 'Tempel JWT dulu.' });
      return;
    }
    setJwtBusy(true);
    setJwtAlert({ status: 'info', msg: 'Memverifikasi JWT...' });
    try {
      const data = await apiFetch('/api/auth/set-token', {
        method: 'POST',
        body: JSON.stringify({ jwt: jwtInput.trim() }),
      });
      if (data.ok) {
        goToDashboard();
      } else {
        setJwtAlert({ status: 'error', msg: data.error || 'JWT ditolak.' });
      }
    } catch (err) {
      setJwtAlert({ status: 'error', msg: err.message });
    } finally {
      setJwtBusy(false);
    }
  };

  return (
    <div className="ml-login-shell">
      <MlbbStinger visible={stingerVisible} />
      <div className="ml-login-wrap">
        <div className="ml-login-brand">
          <img src="/bg/mlbb-logo.png" alt="Mobile Legends: Bang Bang" className="ml-login-logo" />
          <Heading level={1}>MLBB Tracker</Heading>
          <Text type="supporting" color="secondary">
            Login langsung ke akun Moonton — tanpa proxy pihak ketiga.
          </Text>
        </div>

        {step === 1 ? (
          <div className="ml-login-card-1">
          <Card padding={5}>
            <VStack gap={4}>
              <Heading level={3}>Login Verification Code</Heading>
              <TextInput
                label="Role ID (UID)"
                placeholder="contoh: 147373707"
                value={roleId}
                onChange={setRoleId}
                width="100%"
              />
              <TextInput
                label="Server / Zone ID"
                placeholder="contoh: 2744"
                value={zoneId}
                onChange={setZoneId}
                width="100%"
              />
              <Button
                label="Kirim Kode Verifikasi"
                variant="primary"
                size="lg"
                width="100%"
                isLoading={sending}
                onClick={handleSendCode}
              />
              <button id="aliCaptchaBtn" ref={aliBtnRef} type="button" style={{ display: 'none' }}>
                verifikasi
              </button>
              <div id="aliCaptchaBox" />
              {step1Alert && <Banner status={step1Alert.status} title={step1Alert.msg} />}
              <Text type="supporting" color="secondary">
                Kode dikirim otomatis ke email / mail in-game yang terikat akun ini.
              </Text>
            </VStack>
          </Card>
          </div>
        ) : (
          <div className="ml-login-card-1">
          <Card padding={5}>
            <VStack gap={4}>
              <Heading level={3}>Masukkan Kode Verifikasi</Heading>
              <Banner
                status="success"
                title={`Kode terkirim ke akun ${roleId} (server ${zoneId})`}
                description="Cek email atau mail in-game yang terikat akun ini."
              />
              <TextInput
                label="Kode Verifikasi"
                placeholder="contoh: 123456"
                value={code}
                onChange={setCode}
                width="100%"
              />
              <Button
                label="Masuk"
                variant="primary"
                size="lg"
                width="100%"
                isLoading={verifying}
                onClick={handleVerify}
              />
              {step2Alert && <Banner status={step2Alert.status} title={step2Alert.msg} />}
              <Button label="← Kembali" variant="secondary" width="100%" onClick={() => setStep(1)} />
            </VStack>
          </Card>
          </div>
        )}

        <div className="ml-login-card-2">
        <Card padding={5}>
          <VStack gap={3}>
            <Divider label="Opsi lain" />
            <Button
              label="Login Otomatis (WebView)"
              variant="secondary"
              width="100%"
              isLoading={autoBusy}
              onClick={handleAutoLogin}
            />
            {autoAlert && <Banner status={autoAlert.status} title={autoAlert.msg} />}

            <Button
              label={showJwt ? 'Sembunyikan JWT Manual' : 'Tempel JWT Manual'}
              variant="ghost"
              size="sm"
              width="100%"
              onClick={() => setShowJwt((s) => !s)}
            />
            {showJwt && (
              <VStack gap={2}>
                <TextInput
                  label="JWT Token"
                  type="password"
                  isLabelHidden
                  placeholder="authorization / x-token dari DevTools"
                  value={jwtInput}
                  onChange={setJwtInput}
                  width="100%"
                />
                <Button
                  label="Simpan JWT"
                  variant="secondary"
                  width="100%"
                  isLoading={jwtBusy}
                  onClick={handleSaveJwt}
                />
                {jwtAlert && <Banner status={jwtAlert.status} title={jwtAlert.msg} />}
              </VStack>
            )}

            <Divider />
            <HStack justify="between" align="center" wrap="wrap" gap={2}>
              <Button label="Lanjut tanpa login →" variant="ghost" size="sm" onClick={goToDashboard} />
              <SegmentedControl label="Mode tampilan" size="sm" value={colorMode} onChange={(next) => onChangeColorMode?.(next)}>
                <SegmentedControlItem value="light" label="Light" />
                <SegmentedControlItem value="dark" label="Dark" />
              </SegmentedControl>
            </HStack>
          </VStack>
        </Card>
        </div>
      </div>
    </div>
  );
}
