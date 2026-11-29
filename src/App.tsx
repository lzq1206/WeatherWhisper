import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { loadStations, pickLeadStation, type StationListItem } from './shared/stations';
import UiModeSwitcher, { type UiMode } from './shared/UiModeSwitcher';
import SparkApp from './spark/SparkApp';

const LegacyApp = lazy(() => import('./legacy/LegacyApp'));

const STORAGE_KEY = 'ww-ui-mode';

function readInitialMode(): UiMode {
  if (typeof window === 'undefined') return 'almanac';
  const param = new URLSearchParams(window.location.search).get('ui');
  if (param === 'classic' || param === 'almanac') return param;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'classic' || stored === 'almanac') return stored;
  } catch {
    /* localStorage 不可用时忽略 */
  }
  return 'almanac';
}

function applyDocumentTheme(mode: UiMode) {
  const root = document.documentElement;
  root.dataset.ui = mode;
  const bg = mode === 'almanac' ? '#f6f8fb' : '#020617';
  root.style.colorScheme = mode === 'almanac' ? 'light' : 'dark';
  document.body.style.background = bg;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', mode === 'almanac' ? '#ffffff' : '#020617');
}

function App() {
  const [mode, setMode] = useState<UiMode>(readInitialMode);
  const [stations, setStations] = useState<StationListItem[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);

  useEffect(() => {
    loadStations()
      .then(setStations)
      .catch(err => console.error('Failed to load stations.geojson:', err));
  }, []);

  useEffect(() => {
    if (!stations.length) return;
    if (selectedStationId && stations.some(item => item.id === selectedStationId)) return;
    const lead = pickLeadStation(stations);
    if (lead) setSelectedStationId(lead.id);
  }, [stations, selectedStationId]);

  useEffect(() => {
    applyDocumentTheme(mode);
  }, [mode]);

  const changeMode = useCallback((next: UiMode) => {
    setMode(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
    const url = new URL(window.location.href);
    if (next === 'almanac') url.searchParams.delete('ui');
    else url.searchParams.set('ui', next);
    window.history.replaceState(null, '', url.toString());
    window.scrollTo({ top: 0 });
  }, []);

  const shared = {
    stations,
    selectedStationId,
    setSelectedStationId,
    selectedMonth,
    setSelectedMonth,
  };

  return (
    <>
      <UiModeSwitcher mode={mode} onChange={changeMode} />
      {mode === 'almanac' ? (
        <SparkApp {...shared} />
      ) : (
        <Suspense fallback={<div className="min-h-screen bg-[#020617]" />}>
          <LegacyApp {...shared} />
        </Suspense>
      )}
    </>
  );
}

export default App;
