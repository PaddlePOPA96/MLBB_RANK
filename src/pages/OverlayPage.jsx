import React, { useEffect, useRef, useState } from 'react';
import '../overlay.css';

const VALID_THEMES = new Set(['esports', 'pixel', 'minimal', 'cyber', 'royal']);

export default function OverlayPage() {
  const params = new URLSearchParams(window.location.search);
  const queryTheme = params.get('theme');
  const lockedTheme = VALID_THEMES.has(queryTheme) ? queryTheme : null;
  const isPreview = params.get('preview') === '1';

  const [state, setState] = useState(null);
  const [popKey, setPopKey] = useState(0);
  const [starFx, setStarFx] = useState(null);
  const [rankBurn, setRankBurn] = useState(0);
  const prevRef = useRef({ id: null, stars: null, key: '' });

  useEffect(() => {
    document.title = 'MLBB Rank Overlay';
    document.documentElement.setAttribute('data-ml-page', 'overlay');
    return () => document.documentElement.removeAttribute('data-ml-page');
  }, []);

  useEffect(() => {
    const apply = (next) => {
      if (!next || !next.rank) return;
      const r = next.rank;
      const key = `${r.id}|${r.stars}|${next.wins}|${next.losses}`;
      const prev = prevRef.current;
      if (prev.key && prev.key !== key) {
        setPopKey((k) => k + 1);
      }
      if (prev.id != null && r.id != null && prev.id !== r.id) {
        setRankBurn((k) => k + 1);
      }
      if (typeof prev.stars === 'number' && typeof r.stars === 'number' && prev.stars !== r.stars) {
        setStarFx({ delta: r.stars - prev.stars, key: Date.now() });
      }
      prevRef.current = { id: r.id, stars: r.stars, key };
      setState(next);
    };

    fetch('/api/state', { cache: 'no-store' })
      .then((res) => res.json())
      .then(apply)
      .catch(() => {});

    if (isPreview) {
      const onMsg = (evt) => {
        if (evt.origin !== window.location.origin) return;
        if (evt.data?.type === 'mlbb-state' && evt.data.state) {
          apply(evt.data.state);
        }
      };
      window.addEventListener('message', onMsg);
      return () => window.removeEventListener('message', onMsg);
    }

    let es = null;
    let timer = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      es = new EventSource('/api/events');
      es.onmessage = (evt) => {
        try {
          apply(JSON.parse(evt.data));
        } catch {
          // Ignore malformed event
        }
      };
      es.onerror = () => {
        es?.close();
        if (!disposed) timer = setTimeout(connect, 2000);
      };
    };

    connect();
    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      es?.close();
    };
  }, [isPreview]);

  useEffect(() => {
    if (!rankBurn) return;
    const t = setTimeout(() => setRankBurn(0), 1150);
    return () => clearTimeout(t);
  }, [rankBurn]);

  useEffect(() => {
    if (!starFx) return;
    const t = setTimeout(() => setStarFx(null), 950);
    return () => clearTimeout(t);
  }, [starFx]);

  const r = state?.rank || { tierClass: 'mythic', icon: '/icons/mythic.png', name: 'Mythic', stars: 0 };
  const theme = lockedTheme || (VALID_THEMES.has(state?.theme) ? state.theme : 'esports');
  const showWL = state ? state.showWL !== false : true;
  const st = state?.streak || 0;
  const showStreak = Boolean(state?.showStreak && st !== 0);
  const g = state?.goalRank;

  return (
    <div className={`ml-ov-root theme-${theme}`}>
      <div className="wrap">
        <div className={`badge tier-${r.tierClass || 'mythic'}${popKey > 0 ? ' pop' : ''}${rankBurn ? ' is-burning' : ''}`}>
          <span className="ornament tl" aria-hidden="true" />
          <span className="ornament br" aria-hidden="true" />
          <div key={`icon-${rankBurn}`} className={`icon-wrap${rankBurn ? ' is-burning' : ''}`}>
            <img src={r.icon} alt="Rank Icon" />
            {rankBurn > 0 && (
              <div className="ov-burn-fx" aria-hidden="true">
                <span className="ov-ember e1" />
                <span className="ov-ember e2" />
                <span className="ov-ember e3" />
                <span className="ov-ember e4" />
                <span className="ov-ember e5" />
              </div>
            )}
          </div>
          <div className="info">
            <div className="rank-name">{r.name}</div>
            <div className="stars-row">
              <div
                key={`star-${starFx?.key || 0}`}
                className={`stars${starFx ? (starFx.delta > 0 ? ' is-gain' : ' is-loss') : ''}`}
              >
                <svg className="star-svg" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2.2l2.92 5.91 6.53.95-4.72 4.6 1.11 6.5L12 17.09l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.2z" />
                </svg>
                <svg className="star-pixel" viewBox="0 0 11 11" shapeRendering="crispEdges" aria-hidden="true">
                  <rect x="5" y="0" width="1" height="2" fill="#ffe999" />
                  <rect x="4" y="2" width="3" height="2" fill="#ffd84d" />
                  <rect x="0" y="4" width="11" height="1" fill="#ffd84d" />
                  <rect x="1" y="5" width="9" height="1" fill="#ffd84d" />
                  <rect x="2" y="6" width="7" height="1" fill="#f2b824" />
                  <rect x="3" y="7" width="5" height="1" fill="#f2b824" />
                  <rect x="2" y="8" width="2" height="1" fill="#e09a12" />
                  <rect x="7" y="8" width="2" height="1" fill="#e09a12" />
                  <rect x="1" y="9" width="2" height="1" fill="#c97e0a" />
                  <rect x="8" y="9" width="2" height="1" fill="#c97e0a" />
                </svg>
                <span>{r.stars}</span>
                {starFx && (
                  <span className={`ov-star-delta ${starFx.delta > 0 ? 'pos' : 'neg'}`}>
                    {starFx.delta > 0 ? `+${starFx.delta}★` : `${starFx.delta}★`}
                  </span>
                )}
              </div>
              {showStreak && (
                <span className={`streak-tag ${st > 0 ? 'win' : 'lose'}`}>
                  {st > 0 ? `${st}W` : `${Math.abs(st)}L`}
                </span>
              )}
            </div>
          </div>
          {showWL && (
            <>
              <div className="divider" />
              <div className="wl-box">
                <div className="wl-item win">
                  <span className="wl-lbl">W</span>
                  <span className="wl-val">{state?.wins ?? 0}</span>
                </div>
                <div className="wl-item lose">
                  <span className="wl-lbl">L</span>
                  <span className="wl-val">{state?.losses ?? 0}</span>
                </div>
              </div>
            </>
          )}
        </div>

        {state?.showGoal && (
          <div className="goal-pill">
            <span>{state.goalLabel || 'Road to Glory'}</span>
            <div className="goal-track">
              <div className="goal-fill" style={{ width: `${state.goalPct ?? 0}%` }} />
            </div>
            <span>{g ? `${g.name} ★${g.stars}` : `${state.goalCurrent ?? 0}/${state.goalStars ?? 50}★`}</span>
          </div>
        )}
      </div>
    </div>
  );
}
