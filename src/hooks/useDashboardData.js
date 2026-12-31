import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export const QUERY_KEYS = {
  ranks: ['ranks'],
  state: ['state'],
  auth: ['auth'],
  heroes: ['heroes'],
  academy: ['academy'],
  esports: ['esports'],
};

export async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    cache: 'no-store',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

export function useDashboardQueries() {
  const ranks = useQuery({
    queryKey: QUERY_KEYS.ranks,
    queryFn: () => apiFetch('/api/ranks').then((d) => d.items || []),
    staleTime: 5 * 60_000,
  });
  const state = useQuery({
    queryKey: QUERY_KEYS.state,
    queryFn: () => apiFetch('/api/state'),
  });
  const auth = useQuery({
    queryKey: QUERY_KEYS.auth,
    queryFn: () => apiFetch('/api/auth/status'),
  });
  const heroes = useQuery({
    queryKey: QUERY_KEYS.heroes,
    queryFn: () => apiFetch('/api/data/heroes'),
    staleTime: 5 * 60_000,
  });
  const academy = useQuery({
    queryKey: QUERY_KEYS.academy,
    queryFn: () => apiFetch('/api/data/academy'),
    staleTime: 5 * 60_000,
  });
  const esports = useQuery({
    queryKey: QUERY_KEYS.esports,
    queryFn: () => apiFetch('/api/data/esports'),
    staleTime: 5 * 60_000,
  });

  return { ranks, state, auth, heroes, academy, esports };
}

export function useLiveSse(showToast) {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const lastHistoryIdRef = useRef(undefined);
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  useEffect(() => {
    let es = null;
    let reconnectTimer = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (es) {
        es.close();
        es = null;
      }

      const source = new EventSource('/api/events');
      es = source;

      source.onopen = () => {
        if (!disposed) setConnected(true);
      };

      source.onmessage = (evt) => {
        try {
          const nextState = JSON.parse(evt.data);
          const latest = nextState?.history?.[0];
          const latestId = latest?.id ?? null;

          if (lastHistoryIdRef.current !== undefined && latest && latestId && latestId !== lastHistoryIdRef.current) {
            if (latest.deltaStars > 0) {
              showToastRef.current?.({
                body: `★ +${latest.deltaStars} Bintang → ${latest.rankName} ★${latest.starsAfter}${latest.note ? ` (${latest.note})` : ''}`,
                type: 'success',
              });
            } else if (latest.deltaStars < 0) {
              showToastRef.current?.({
                body: `★ ${latest.deltaStars} Bintang → ${latest.rankName} ★${latest.starsAfter}${latest.note ? ` (${latest.note})` : ''}`,
                type: 'warning',
              });
            }
          }
          lastHistoryIdRef.current = latestId;
          queryClient.setQueryData(QUERY_KEYS.state, nextState);
        } catch {
          // Ignore malformed event
        }
      };

      source.addEventListener('auth', (evt) => {
        try {
          queryClient.setQueryData(QUERY_KEYS.auth, JSON.parse(evt.data));
        } catch {
          // Ignore malformed event
        }
      });

      source.onerror = () => {
        if (!disposed) setConnected(false);
        if (es === source) es = null;
        source.close();
        if (!disposed && !reconnectTimer) {
          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            connect();
          }, 2000);
        }
      };
    };

    const onVisibility = () => {
      if (!document.hidden) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.state });
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.auth });
        if (!es || es.readyState === EventSource.CLOSED) {
          connect();
        }
      }
    };

    connect();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (es) es.close();
    };
  }, [queryClient]);

  return connected;
}

export function useActionMutation(showToast) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ payload }) =>
      apiFetch('/api/action', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (data, variables) => {
      if (data.state) queryClient.setQueryData(QUERY_KEYS.state, data.state);
      if (data.autoSyncDisabled) {
        showToast({ body: 'Rank diperbarui (Auto-sync dimatikan agar tidak tertimpa)', type: 'info' });
      } else if (variables.msg) {
        showToast({ body: variables.msg, type: 'info' });
      }
    },
    onError: (err) => {
      showToast({ body: err.message || 'Gagal memperbarui state', type: 'error' });
    },
  });
}

export function useAuthMutations(showToast) {
  const queryClient = useQueryClient();

  const refresh = useMutation({
    mutationFn: () => apiFetch('/api/auth/refresh', { method: 'POST' }),
    onSuccess: (data) => {
      if (data.auth) queryClient.setQueryData(QUERY_KEYS.auth, data.auth);
      showToast({ body: data.ok ? 'Data akun diperbarui' : (data.auth?.error || 'Gagal refresh'), type: data.ok ? 'info' : 'error' });
    },
    onError: (err) => showToast({ body: err.message, type: 'error' }),
  });

  const applyRank = useMutation({
    mutationFn: () => apiFetch('/api/auth/apply-rank', { method: 'POST' }),
    onSuccess: (data) => {
      if (data.state) queryClient.setQueryData(QUERY_KEYS.state, data.state);
      showToast({ body: 'Rank terbaru akun disalin ke overlay', type: 'info' });
    },
    onError: (err) => showToast({ body: err.message, type: 'error' }),
  });

  const toggleSync = useMutation({
    mutationFn: (enabled) =>
      apiFetch('/api/auth/sync-toggle', {
        method: 'POST',
        body: JSON.stringify({ enabled }),
      }),
    onSuccess: (data, enabled) => {
      if (data.auth) queryClient.setQueryData(QUERY_KEYS.auth, data.auth);
      if (data.state) queryClient.setQueryData(QUERY_KEYS.state, data.state);
      showToast({ body: enabled ? 'Auto-sync rank aktif (1 mnt)' : 'Auto-sync rank dimatikan', type: 'info' });
    },
    onError: (err) => showToast({ body: err.message, type: 'error' }),
  });

  const logout = useMutation({
    mutationFn: () => apiFetch('/api/auth/logout', { method: 'POST' }),
    onSuccess: (data) => {
      if (data.auth) queryClient.setQueryData(QUERY_KEYS.auth, data.auth);
      showToast({ body: 'Sesi lokal dihapus', type: 'info' });
    },
    onError: (err) => showToast({ body: err.message, type: 'error' }),
  });

  const reauthChrome = useMutation({
    mutationFn: () => apiFetch('/api/auth/login', { method: 'POST' }),
    onSuccess: (data) => {
      showToast({
        body: data.msg || 'Jendela browser dibuka — JWT baru akan tersimpan otomatis.',
        type: 'info',
      });
    },
    onError: (err) => showToast({ body: err.message, type: 'error' }),
  });

  return { refresh, applyRank, toggleSync, logout, reauthChrome };
}

export function getJwtHoursLeft(jwtExp) {
  if (!jwtExp) return null;
  const ms = new Date(jwtExp).getTime() - Date.now();
  if (!Number.isFinite(ms)) return null;
  return ms / 3_600_000;
}

export async function copyText(text, showToast, label = 'Tersalin!') {
  try {
    await navigator.clipboard.writeText(text);
    showToast({ body: label, type: 'info' });
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast({ body: label, type: 'info' });
  }
}

export function formatTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('id-ID', { hour12: false });
}
