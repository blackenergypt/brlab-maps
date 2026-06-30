'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import mapboxgl from 'mapbox-gl'
import { Deck, ScatterplotLayer, PolygonLayer } from 'deck.gl'

const TOKEN = 'pk.eyJ1IjoiZmlsaXBlb3BjIiwiYSI6ImNqdnhqNXl1ZzA1NXU0NW1xaXp4YnU1dGcifQ.m14EvAraiar9o8UiQ9BCIw'
const INITIAL_LNG = -53.727503
const INITIAL_LAT = -3.71814
const INITIAL_ZOOM = 15
const GOLD: [number, number, number] = [201, 160, 80]

const STYLES = [
  { id: 'satellite-v9', label: 'Satélite' },
  { id: 'satellite-streets-v12', label: 'Híbrido' },
  { id: 'dark-v11', label: 'Escuro' },
  { id: 'streets-v12', label: 'Ruas' },
] as const

type StyleId = (typeof STYLES)[number]['id']

// Build a circle polygon (GeoJSON ring) around a point
function circleRing(center: [number, number], radiusKm: number, steps = 64): [number, number][] {
  const pts: [number, number][] = []
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI
    const lat = center[1] + (radiusKm / 111.32) * Math.cos(a)
    const lng = center[0] + (radiusKm / (111.32 * Math.cos((center[1] * Math.PI) / 180))) * Math.sin(a)
    pts.push([lng, lat])
  }
  return pts
}

const MONITOR_POINT: { position: [number, number] }[] = [{ position: [INITIAL_LNG, INITIAL_LAT] }]
const MONITOR_AREA = [{ polygon: circleRing([INITIAL_LNG, INITIAL_LAT], 0.35) }]

// ---------- Icon helpers ----------
function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
      <path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
    </svg>
  )
}

function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
      <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
      <path d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46A11.804 11.804 0 0 0 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78 3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z" />
    </svg>
  )
}

function LayersIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
      <path d="M11.99 18.54l-7.37-5.73L3 14.07l9 7 9-7-1.63-1.27zM12 16l7.36-5.73L21 9l-9-7-9 7 1.63 1.27L12 16z" />
    </svg>
  )
}

function PanelToggleIcon({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="currentColor"
      style={{ transform: open ? 'rotate(0deg)' : 'rotate(180deg)', transition: 'transform 0.3s' }}
    >
      <path d="M15.41 16.59L10.83 12l4.58-4.59L14 6l-6 6 6 6z" />
    </svg>
  )
}

// ---------- Main component ----------
export default function MapView() {
  const containerRef = useRef<HTMLDivElement>(null)
  const deckCanvasRef = useRef<HTMLCanvasElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const deckRef = useRef<Deck | null>(null)
  const terrainRef = useRef(false)

  const [coords, setCoords] = useState({ lat: INITIAL_LAT, lng: INITIAL_LNG })
  const [zoom, setZoom] = useState(INITIAL_ZOOM)
  const [bearing, setBearing] = useState(0)
  const [pitch, setPitch] = useState(45)
  const [activeStyle, setActiveStyle] = useState<StyleId>('satellite-v9')
  const [terrain3d, setTerrain3d] = useState(false)
  const [monitoring, setMonitoring] = useState(true)
  const [uiVisible, setUiVisible] = useState(true)
  const [panelOpen, setPanelOpen] = useState(true)
  const [layersOpen, setLayersOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')

  // Build Deck.gl layers based on current state
  const buildLayers = useCallback(
    (active: boolean) => {
      if (!active) return []
      return [
        // Monitoring zone boundary
        new PolygonLayer({
          id: 'monitor-area',
          data: MONITOR_AREA,
          getPolygon: (d) => d.polygon,
          getFillColor: [...GOLD, 18] as [number, number, number, number],
          getLineColor: [...GOLD, 160] as [number, number, number, number],
          lineWidthMinPixels: 1.5,
          stroked: true,
          filled: true,
        }),
        // Outer pulse ring
        new ScatterplotLayer({
          id: 'pulse-outer',
          data: MONITOR_POINT,
          getPosition: (d) => d.position,
          getRadius: 320,
          radiusUnits: 'meters',
          getFillColor: [...GOLD, 20] as [number, number, number, number],
          getLineColor: [...GOLD, 90] as [number, number, number, number],
          lineWidthMinPixels: 1,
          stroked: true,
          filled: true,
        }),
        // Middle ring
        new ScatterplotLayer({
          id: 'pulse-mid',
          data: MONITOR_POINT,
          getPosition: (d) => d.position,
          getRadius: 160,
          radiusUnits: 'meters',
          getFillColor: [...GOLD, 40] as [number, number, number, number],
          getLineColor: [...GOLD, 160] as [number, number, number, number],
          lineWidthMinPixels: 1.5,
          stroked: true,
          filled: true,
        }),
        // Core dot
        new ScatterplotLayer({
          id: 'pulse-core',
          data: MONITOR_POINT,
          getPosition: (d) => d.position,
          getRadius: 40,
          radiusUnits: 'meters',
          getFillColor: [...GOLD, 220] as [number, number, number, number],
          stroked: false,
          filled: true,
        }),
      ]
    },
    [],
  )

  // Init map
  useEffect(() => {
    if (!containerRef.current) return

    mapboxgl.accessToken = TOKEN

    const m = new mapboxgl.Map({
      container: containerRef.current,
      style: `mapbox://styles/mapbox/satellite-v9`,
      center: [INITIAL_LNG, INITIAL_LAT],
      zoom: INITIAL_ZOOM,
      pitch: 45,
      bearing: 0,
      antialias: true,
    })

    m.addControl(new mapboxgl.NavigationControl({ showCompass: true, visualizePitch: true }), 'bottom-right')

    // Deck.gl canvas overlay — synced to Mapbox view state
    const deck = new Deck({
      canvas: deckCanvasRef.current!,
      controller: false, // Mapbox owns the camera
      initialViewState: {
        longitude: INITIAL_LNG,
        latitude: INITIAL_LAT,
        zoom: INITIAL_ZOOM,
        pitch: 45,
        bearing: 0,
      },
      layers: buildLayers(true),
    })
    deckRef.current = deck

    m.on('move', () => {
      const c = m.getCenter()
      const viewState = {
        longitude: c.lng,
        latitude: c.lat,
        zoom: m.getZoom(),
        bearing: m.getBearing(),
        pitch: m.getPitch(),
      }
      deck.setProps({ viewState })
      setCoords({ lat: c.lat, lng: c.lng })
      setZoom(m.getZoom())
      setBearing(m.getBearing())
      setPitch(m.getPitch())
    })

    mapRef.current = m

    return () => {
      try { m.remove() } catch {}
      try { deck.finalize() } catch {}
      mapRef.current = null
      deckRef.current = null
    }
  }, [buildLayers])

  // Sync Deck.gl layers when monitoring changes
  useEffect(() => {
    deckRef.current?.setProps({ layers: buildLayers(monitoring) })
  }, [monitoring, buildLayers])

  const applyTerrain = useCallback(() => {
    const m = mapRef.current
    if (!m) return
    if (!m.getSource('mapbox-dem')) {
      m.addSource('mapbox-dem', {
        type: 'raster-dem',
        url: 'mapbox://mapbox.mapbox-terrain-dem-v1',
        tileSize: 512,
        maxzoom: 14,
      })
    }
    m.setTerrain({ source: 'mapbox-dem', exaggeration: 1.5 })
  }, [])

  const handleStyleChange = useCallback(
    (id: StyleId) => {
      const m = mapRef.current
      if (!m) return
      setActiveStyle(id)
      m.setStyle(`mapbox://styles/mapbox/${id}`)
      m.once('style.load', () => {
        if (terrainRef.current) applyTerrain()
      })
    },
    [applyTerrain],
  )

  const toggle3d = useCallback(() => {
    const m = mapRef.current
    if (!m) return
    const next = !terrainRef.current
    terrainRef.current = next
    setTerrain3d(next)
    if (next) {
      applyTerrain()
      m.easeTo({ pitch: 60, duration: 1000 })
    } else {
      m.setTerrain(null)
      m.easeTo({ pitch: 0, duration: 1000 })
    }
  }, [applyTerrain])

  const reCenter = useCallback(() => {
    mapRef.current?.flyTo({
      center: [INITIAL_LNG, INITIAL_LAT],
      zoom: INITIAL_ZOOM,
      pitch: 45,
      bearing: 0,
      essential: true,
      duration: 2200,
    })
  }, [])

  const performSearch = useCallback(async () => {
    const q = searchQuery.trim()
    if (!q || !mapRef.current) return
    setSearchError('')

    const coordMatch = q.match(/^([-+]?\d*\.?\d+)[,\s]+([-+]?\d*\.?\d+)$/)
    if (coordMatch) {
      mapRef.current.flyTo({ center: [parseFloat(coordMatch[2]), parseFloat(coordMatch[1])], zoom: 15, essential: true })
      return
    }

    setSearching(true)
    try {
      const res = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json?access_token=${TOKEN}`,
      )
      const data = await res.json()
      if (data.features?.length > 0) {
        const [lng, lat] = data.features[0].center as [number, number]
        mapRef.current.flyTo({ center: [lng, lat], zoom: 15, essential: true })
      } else {
        setSearchError('Local não encontrado')
      }
    } catch {
      setSearchError('Erro na busca')
    } finally {
      setSearching(false)
    }
  }, [searchQuery])

  return (
    <div className="relative h-screen w-full overflow-hidden bg-black">
      {/* Map canvas */}
      <div ref={containerRef} className="absolute inset-0" />
      {/* Deck.gl canvas — sits above mapbox, no pointer events */}
      <canvas ref={deckCanvasRef} className="absolute inset-0 h-full w-full pointer-events-none" />

      {/* ---- Overlay UI ---- */}
      <div
        className="pointer-events-none absolute inset-0 z-10"
        style={{ transition: 'opacity 0.4s', opacity: uiVisible ? 1 : 0 }}
      >
        {/* Top-left: Logo + status */}
        <div className="pointer-events-auto absolute left-6 top-6 flex flex-col gap-2">
          <div className="text-2xl font-semibold tracking-[0.2em]">
            <span className="text-[#c9a050]">BR</span>
            <span className="text-white/80">LAB</span>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/70 px-4 py-1.5 text-[10px] font-semibold tracking-[0.15em] backdrop-blur-xl">
            <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-red-500 shadow-[0_0_6px_rgba(255,77,77,0.8)]" />
            LIVE SATELLITE
          </div>
        </div>

        {/* Top-center: Search */}
        <div className="pointer-events-auto absolute left-1/2 top-6 w-[400px] max-w-[calc(100vw-160px)] -translate-x-1/2">
          <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-black/75 p-2 shadow-2xl backdrop-blur-xl">
            <span className="pl-2 text-white/40">
              <SearchIcon />
            </span>
            <input
              type="text"
              placeholder="Pesquisar localização ou coordenadas..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setSearchError('') }}
              onKeyDown={(e) => e.key === 'Enter' && performSearch()}
              className="flex-1 bg-transparent text-sm text-white placeholder-white/35 outline-none"
            />
            <button
              onClick={performSearch}
              disabled={searching}
              className="rounded-xl bg-[#c9a050] px-4 py-2 text-xs font-semibold text-black transition-all hover:bg-[#e0b460] disabled:opacity-50"
            >
              {searching ? '···' : 'IR'}
            </button>
          </div>
          {searchError && <p className="mt-1 text-center text-xs text-red-400">{searchError}</p>}
        </div>

        {/* Top-right: controls */}
        <div className="pointer-events-auto absolute right-6 top-6 flex flex-col gap-3">
          <button
            onClick={() => setUiVisible(false)}
            title="Esconder UI"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-black/70 text-[#c9a050] shadow-lg backdrop-blur-xl transition-all hover:bg-[#c9a050] hover:text-black"
          >
            <EyeIcon open={true} />
          </button>
          <button
            onClick={() => setLayersOpen((v) => !v)}
            title="Camadas"
            className={`flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 shadow-lg backdrop-blur-xl transition-all hover:bg-[#c9a050] hover:text-black ${layersOpen ? 'bg-[#c9a050] text-black' : 'bg-black/70 text-white/70'}`}
          >
            <LayersIcon />
          </button>
        </div>

        {/* Layers panel */}
        <div
          className="pointer-events-auto absolute right-6 top-24"
          style={{
            transition: 'opacity 0.3s, transform 0.3s',
            opacity: layersOpen ? 1 : 0,
            transform: layersOpen ? 'translateX(0)' : 'translateX(16px)',
            pointerEvents: layersOpen ? 'auto' : 'none',
          }}
        >
          <div className="rounded-2xl border border-white/10 bg-black/80 p-3 shadow-2xl backdrop-blur-xl">
            <p className="mb-2 text-center text-[10px] font-semibold uppercase tracking-[0.15em] text-white/50">Camadas</p>
            <div className="flex flex-col gap-1.5">
              {STYLES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => handleStyleChange(s.id)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                    activeStyle === s.id
                      ? 'bg-[#c9a050] text-black'
                      : 'border border-white/10 bg-white/5 text-white/60 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Left info panel */}
        <div
          className="pointer-events-auto absolute bottom-8 left-6 w-[300px]"
          style={{
            transition: 'transform 0.45s cubic-bezier(0.16,1,0.3,1), opacity 0.45s',
            transform: panelOpen ? 'translateX(0)' : 'translateX(calc(-100% - 24px))',
            opacity: panelOpen ? 1 : 0,
          }}
        >
          <div className="rounded-3xl border border-white/10 bg-black/80 p-6 shadow-2xl backdrop-blur-xl">
            {/* Monitoring toggle */}
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-4">
              <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-white/60">Monitoramento</span>
              <button
                onClick={() => setMonitoring((v) => !v)}
                className={`relative h-6 w-10 rounded-full transition-colors ${monitoring ? 'bg-[#c9a050]' : 'bg-white/15'}`}
              >
                <span
                  className="absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-transform"
                  style={{ transform: monitoring ? 'translateX(20px)' : 'translateX(4px)' }}
                />
              </button>
            </div>

            <h2 className="mb-1 text-base font-semibold">Monitoramento de Área</h2>
            <p className="mb-5 font-mono text-[11px] text-white/45">
              {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
            </p>

            {/* Stats */}
            <div className="mb-5 grid grid-cols-3 gap-2">
              {[
                { label: 'Zoom', value: zoom.toFixed(1) },
                { label: 'Bearing', value: `${bearing.toFixed(0)}°` },
                { label: 'Pitch', value: `${pitch.toFixed(0)}°` },
              ].map((s) => (
                <div key={s.label} className="rounded-xl border border-white/5 bg-white/5 p-3">
                  <span className="mb-1 block text-[9px] uppercase tracking-widest text-white/40">{s.label}</span>
                  <span className="text-base font-semibold">{s.value}</span>
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-2.5">
              <button
                onClick={reCenter}
                className="w-full rounded-xl bg-[#c9a050] py-3 text-xs font-semibold uppercase tracking-widest text-black transition-all hover:-translate-y-0.5 hover:bg-[#e0b460] hover:shadow-lg hover:shadow-[#c9a050]/25"
              >
                Re-centralizar
              </button>
              <button
                onClick={toggle3d}
                className="w-full rounded-xl border border-white/10 bg-white/5 py-3 text-xs font-semibold uppercase tracking-widest text-white transition-all hover:bg-white/12"
              >
                {terrain3d ? 'Modo 2D' : 'Modo 3D'}
              </button>
            </div>
          </div>
        </div>

        {/* Panel toggle tab */}
        <div
          className="pointer-events-auto absolute bottom-8"
          style={{ left: panelOpen ? '318px' : '24px', transition: 'left 0.45s cubic-bezier(0.16,1,0.3,1)' }}
        >
          <button
            onClick={() => setPanelOpen((v) => !v)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-black/80 text-white/60 shadow-lg backdrop-blur-xl transition-all hover:bg-white/10 hover:text-white"
          >
            <PanelToggleIcon open={panelOpen} />
          </button>
        </div>

        {/* Footer */}
        <div className="pointer-events-auto absolute bottom-3 left-1/2 -translate-x-1/2 text-[10px] text-white/25">
          © 2026 BRLab Maps —{' '}
          <a href="https://brlab.pt" target="_blank" rel="noopener noreferrer" className="text-[#c9a050]/70 hover:text-[#c9a050]">
            Bruno Ribeiro
          </a>
        </div>
      </div>

      {/* UI reveal button */}
      {!uiVisible && (
        <button
          onClick={() => setUiVisible(true)}
          title="Mostrar UI"
          className="absolute right-6 top-6 z-20 flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-black/70 text-white/60 shadow-lg backdrop-blur-xl transition-all hover:bg-white/10 hover:text-white"
        >
          <EyeIcon open={false} />
        </button>
      )}
    </div>
  )
}
