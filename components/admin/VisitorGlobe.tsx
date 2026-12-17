'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';

type Location = { name: string; value: number };
type GlobeData = { foci: { c: string; name: string }[]; countries: [string, string, unknown][]; states: [string, string, unknown, string?][] };
type GlobeController = { go: (where: string) => void; zoom: (factor: number) => void; destroy: () => void };
declare global {
  interface Window {
    H8GlobeData?: GlobeData;
    H8GlobeView?: { mount: (box: HTMLElement, options: {
      data: GlobeData;
      countries: { c: string; name: string; v: number }[];
      states: { s: string; name: string; v: number }[];
      onPick: (selection: { kind: 'c' | 's'; name: string; data: { v: number } | null } | null) => void;
    }) => GlobeController };
  }
}

const scriptLoads = new Map<string, Promise<void>>();
function loadScript(src: string) {
  if (!scriptLoads.has(src)) scriptLoads.set(src, new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = false;
    script.onload = () => resolve();
    script.onerror = () => { scriptLoads.delete(src); reject(new Error('The globe could not load.')); };
    document.head.appendChild(script);
  }));
  return scriptLoads.get(src)!;
}

function normalize(name: string) {
  return name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
}

export default function VisitorGlobe({ locations, regions, metric }: { locations: Location[]; regions: Location[]; metric: 'visitors' | 'pageviews' }) {
  const box = useRef<HTMLDivElement>(null);
  const globe = useRef<GlobeController | null>(null);
  const [selected, setSelected] = useState('Drag to spin. Select Nigeria to zoom in.');
  const [mode, setMode] = useState('globe');
  const [error, setError] = useState('');
  const total = useMemo(() => locations.reduce((sum, row) => sum + (Number(row.value) || 0), 0), [locations]);

  useEffect(() => {
    let cancelled = false;
    async function mount() {
      try {
        await loadScript('/h8te-globe-data.js');
        await loadScript('/h8te-globe.js');
        if (cancelled || !box.current || !window.H8GlobeData || !window.H8GlobeView) return;
        const displayNames = new Intl.DisplayNames(['en'], { type: 'region' });
        const names = new Map<string, string>();
        for (const [code, name] of window.H8GlobeData.countries) {
          names.set(normalize(name), code);
          const display = displayNames.of(code);
          if (display) names.set(normalize(display), code);
        }
        const countries = locations.map(row => {
          const input = row.name.trim();
          const code = /^[a-z]{2}$/i.test(input) ? input.toUpperCase() : names.get(normalize(input)) ||
            ({ unitedstatesofamerica: 'US', unitedkingdom: 'GB', southkorea: 'KR', russia: 'RU', ivorycoast: 'CI' } as Record<string, string>)[normalize(input)];
          return code ? { c: code, name: /^[a-z]{2}$/i.test(input) ? displayNames.of(code) || code : input, v: Number(row.value) || 0 } : null;
        }).filter((row): row is { c: string; name: string; v: number } => Boolean(row));
        const statesByName = new Map(window.H8GlobeData.states.map(([code, name]) => [normalize(name).replace(/state$/, ''), code]));
        const states = regions.map(row => {
          const key = normalize(row.name).replace(/^nigeria/, '').replace(/state$/, '');
          const code = statesByName.get(key);
          return code ? { s: code, name: row.name, v: Number(row.value) || 0 } : null;
        }).filter((row): row is { s: string; name: string; v: number } => Boolean(row));
        globe.current = window.H8GlobeView.mount(box.current, {
          data: window.H8GlobeData, countries, states,
          onPick: hit => setSelected(hit ? `${hit.name}: ${hit.data?.v?.toLocaleString('en-NG') || 0} ${hit.kind === 's' ? 'visitors' : metric}` : 'Drag to spin. Select a country to inspect it.'),
        });
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'The globe could not load.');
      }
    }
    void mount();
    return () => { cancelled = true; globe.current?.destroy(); globe.current = null; };
  }, [locations, regions, metric]);

  return <section className="visitor-globe" aria-label="Visitors by location">
    <div className="visitor-globe-head"><div><h2>{metric === 'pageviews' ? 'Page views by location' : 'Visitors by location'}</h2><p>{total.toLocaleString('en-NG')} located {metric} across {locations.length} countries</p></div>
      <div className="visitor-globe-views" role="group" aria-label="Map view">
        {['globe', 'focus:NG'].map(value => <button key={value} type="button" aria-pressed={mode === value} onClick={() => { globe.current?.go(value); setMode(value); }}>{value === 'globe' ? 'Globe' : 'Nigeria'}</button>)}
      </div>
    </div>
    <div className="visitor-globe-stage" ref={box}>
      {error && <p role="alert" className="visitor-globe-error">{error}</p>}
      <div className="visitor-globe-zoom" role="group" aria-label="Map zoom"><button type="button" aria-label="Zoom in" onClick={() => globe.current?.zoom(1.5)}><Plus size={18} /></button><button type="button" aria-label="Zoom out" onClick={() => globe.current?.zoom(1 / 1.5)}><Minus size={18} /></button></div>
    </div>
    <p className="visitor-globe-read" aria-live="polite">{selected}</p>
  </section>;
}
