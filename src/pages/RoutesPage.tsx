import { useEffect, useMemo, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import './PageShared.css';
import './RoutesPage.css';

/**
 * Graph edge styling — edit colors and thresholds here.
 * Map uses `properties.weight` from `/api/graph` (= `safety_factor` in DB).
 *
 * Rules:
 * - 0 <= safety_factor < 1.0  → green
 * - 1.0 <= safety_factor < 1.5 → orange
 * - safety_factor >= 1.5 → red
 */
const GRAPH_EDGE_STYLE = {
  /** Thresholds used by Mapbox style and UI classification. */
  greenMax: 1,
  orangeMax: 1.5,
  colors: {
    green: '#16A34A',
    orange: '#F97316',
    red: '#DC2626',
  },
  lineWidth: {
    neutral: 1.5,
    override: 3,
  },
  lineOpacity: {
    neutral: 0.35,
    override: 0.9,
  },
} as const;

/** Same classification as Mapbox line-color buckets. */
function classifyEdgeWeight(weight: unknown): 'green' | 'orange' | 'red' | 'default' {
  const w = Number(weight);
  if (!Number.isFinite(w)) {
    return 'default';
  }
  if (w >= 0 && w < GRAPH_EDGE_STYLE.greenMax) {
    return 'green';
  }
  if (w >= GRAPH_EDGE_STYLE.greenMax && w < GRAPH_EDGE_STYLE.orangeMax) {
    return 'orange';
  }
  if (w >= GRAPH_EDGE_STYLE.orangeMax) {
    return 'red';
  }
  return 'default';
}

type LngLatTuple = [number, number];

type CoordinatePoint = {
  lat: number;
  lng: number;
};

type SearchSuggestion = {
  id: string;
  place_name: string;
  center: LngLatTuple;
};

type PickMode = 'start' | 'end' | 'none';

type RouteResponse = {
  type: 'FeatureCollection';
  features: GeoJSON.Feature[];
  properties?: {
    summary?: {
      distance_km?: number;
      duration?: number;
    };
  };
};

type GeocodingResponse = {
  features?: SearchSuggestion[];
};

type V1CalculateResponse = {
  routes?: Array<{
    geometry?: string;
    distance_m?: number;
    duration_s?: number;
  }>;
};

const DUBLIN_BBOX: [number, number, number, number] = [-6.45, 53.2, -6.05, 53.45];
const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN || '';
const ROUTING_API_BASE = (
  import.meta.env.VITE_ROUTING_API_BASE_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://127.0.0.1:20002'
).replace(/\/$/, '');
const ROUTING_DEBUG_API_BASE = (
  import.meta.env.VITE_ROUTING_DEBUG_API_BASE_URL || ROUTING_API_BASE
).replace(/\/$/, '');

const GRAPH_ENDPOINTS = [`${ROUTING_DEBUG_API_BASE}/api/graph`, `${ROUTING_API_BASE}/v1/routing-debug/graph`];
/** POST/DELETE only — no GET; viewport weights come from `/api/graph`. */
const WEIGHT_UPDATE_ENDPOINTS = [
  `${ROUTING_DEBUG_API_BASE}/api/danger_zones`,
  `${ROUTING_API_BASE}/v1/routing-debug/danger-zones`,
];
const ROUTE_ENDPOINTS = [
  `${ROUTING_DEBUG_API_BASE}/api/route?algorithm=dijkstra`,
  `${ROUTING_API_BASE}/v1/routing-debug/route?algorithm=dijkstra`,
];

async function fetchWithFallback(urls: string[], init?: RequestInit) {
  let lastError: string | null = null;
  for (const url of urls) {
    try {
      const response = await fetch(url, init);
      if (response.ok) {
        return response;
      }
      lastError = `${response.status} ${response.statusText} (${url})`;
    } catch (err) {
      lastError = `${err instanceof Error ? err.message : 'Network error'} (${url})`;
    }
  }
  throw new Error(lastError || 'Request failed');
}

function normalizeFeatureCollection(data: unknown): GeoJSON.FeatureCollection {
  if (
    data &&
    typeof data === 'object' &&
    (data as { type?: string }).type === 'FeatureCollection' &&
    Array.isArray((data as { features?: unknown[] }).features)
  ) {
    return data as GeoJSON.FeatureCollection;
  }
  return { type: 'FeatureCollection', features: [] };
}

function parseGeoJsonString(data: unknown): GeoJSON.FeatureCollection | null {
  if (typeof data !== 'string') {
    return null;
  }
  try {
    const parsed = JSON.parse(data);
    const normalized = normalizeFeatureCollection(parsed);
    if (normalized.features.length > 0) {
      return normalized;
    }
  } catch {
    return null;
  }
  return null;
}

export default function RoutesPage() {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const startMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const endMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const modeRef = useRef<PickMode>('none');
  const graphVisibleRef = useRef(false);

  const [mode, setMode] = useState<PickMode>('none');
  const [graphVisible, setGraphVisible] = useState(false);
  const [startPoint, setStartPoint] = useState<CoordinatePoint | null>(null);
  const [endPoint, setEndPoint] = useState<CoordinatePoint | null>(null);
  const [startQuery, setStartQuery] = useState('');
  const [endQuery, setEndQuery] = useState('');
  const [startSuggestions, setStartSuggestions] = useState<SearchSuggestion[]>([]);
  const [endSuggestions, setEndSuggestions] = useState<SearchSuggestion[]>([]);
  const [dangerRouteCount, setDangerRouteCount] = useState(0);
  const [safeRouteCount, setSafeRouteCount] = useState(0);
  const [defaultRouteCount, setDefaultRouteCount] = useState(0);
  const [graphEdgeCount, setGraphEdgeCount] = useState(0);
  const [isCalculating, setIsCalculating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [routeSummary, setRouteSummary] = useState<{ distanceKm: number; durationMin: number } | null>(
    null
  );

  const canRoute = Boolean(startPoint && endPoint && !isCalculating);

  const mapboxReady = useMemo(() => Boolean(MAPBOX_TOKEN), []);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    graphVisibleRef.current = graphVisible;
  }, [graphVisible]);

  const loadGraphForViewport = async () => {
    const map = mapRef.current;
    if (!map || !graphVisibleRef.current) {
      return;
    }
    const bounds = map.getBounds();
    if (!bounds) {
      return;
    }

    const graphQuery =
      `min_lng=${bounds.getWest()}&min_lat=${bounds.getSouth()}&max_lng=${bounds.getEast()}&max_lat=${bounds.getNorth()}`;
    try {
      const response = await fetchWithFallback(
        GRAPH_ENDPOINTS.map((endpoint) => `${endpoint}?${graphQuery}`)
      );
      const rawData = await response.json();
      const data = normalizeFeatureCollection(rawData);
      const graphSource = map.getSource('graph-debug') as mapboxgl.GeoJSONSource | undefined;
      graphSource?.setData(data);
      const total = data.features.length;
      setGraphEdgeCount(total);
      let danger = 0;
      let safe = 0;
      let def = 0;
      for (const f of data.features) {
        const bucket = classifyEdgeWeight(f.properties?.weight);
        if (bucket === 'red') {
          danger += 1;
        } else if (bucket === 'green') {
          safe += 1;
        } else if (bucket === 'orange') {
          def += 1;
        } else {
          def += 0;
        }
      }
      setDangerRouteCount(danger);
      setSafeRouteCount(safe);
      setDefaultRouteCount(def);
      setError(null);
    } catch (err) {
      console.error('Failed to load graph', err);
      setGraphEdgeCount(0);
      setDangerRouteCount(0);
      setSafeRouteCount(0);
      setDefaultRouteCount(0);
      setError(
        'Graph API is unavailable. Set VITE_ROUTING_DEBUG_API_BASE_URL to a routing_service instance that exposes /api/graph.'
      );
    }
  };

  useEffect(() => {
    if (!mapboxReady || !mapContainerRef.current || mapRef.current) {
      return;
    }

    mapboxgl.accessToken = MAPBOX_TOKEN;

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      center: [-6.2603, 53.3498],
      zoom: 13,
    });
    mapRef.current = map;

    map.on('load', async () => {
      map.addSource('route', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: [],
        },
      });
      map.addLayer({
        id: 'route-line',
        type: 'line',
        source: 'route',
        filter: ['!=', ['get', 'type'], 'connector'],
        paint: {
          'line-color': '#16A34A',
          'line-width': 5,
          'line-opacity': 0.85,
        },
      });
      map.addLayer({
        id: 'route-connectors',
        type: 'line',
        source: 'route',
        filter: ['==', ['get', 'type'], 'connector'],
        paint: {
          'line-color': '#16A34A',
          'line-width': 4,
          'line-opacity': 0.75,
          'line-dasharray': [2, 2],
        },
      });

      map.addSource('graph-debug', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: [],
        },
      });
      map.addLayer({
        id: 'graph-edges',
        type: 'line',
        source: 'graph-debug',
        filter: ['==', ['get', 'type'], 'edge'],
        layout: { visibility: 'none' },
        paint: {
          'line-color': [
            'case',
            ['<', ['get', 'weight'], GRAPH_EDGE_STYLE.greenMax],
            GRAPH_EDGE_STYLE.colors.green,
            ['<', ['get', 'weight'], GRAPH_EDGE_STYLE.orangeMax],
            GRAPH_EDGE_STYLE.colors.orange,
            GRAPH_EDGE_STYLE.colors.red,
          ],
          'line-width': [
            'case',
            ['<', ['get', 'weight'], GRAPH_EDGE_STYLE.greenMax],
            GRAPH_EDGE_STYLE.lineWidth.override,
            ['<', ['get', 'weight'], GRAPH_EDGE_STYLE.orangeMax],
            GRAPH_EDGE_STYLE.lineWidth.override,
            ['>', ['get', 'weight'], GRAPH_EDGE_STYLE.orangeMax],
            GRAPH_EDGE_STYLE.lineWidth.override,
            GRAPH_EDGE_STYLE.lineWidth.neutral,
          ],
          'line-opacity': [
            'case',
            ['<', ['get', 'weight'], GRAPH_EDGE_STYLE.greenMax],
            GRAPH_EDGE_STYLE.lineOpacity.override,
            ['<', ['get', 'weight'], GRAPH_EDGE_STYLE.orangeMax],
            GRAPH_EDGE_STYLE.lineOpacity.override,
            ['>', ['get', 'weight'], GRAPH_EDGE_STYLE.orangeMax],
            GRAPH_EDGE_STYLE.lineOpacity.override,
            GRAPH_EDGE_STYLE.lineOpacity.neutral,
          ],
        },
      });
      map.addLayer({
        id: 'graph-edges-highlight',
        type: 'line',
        source: 'graph-debug',
        filter: ['==', ['get', 'id'], -1],
        layout: { visibility: 'none' },
        paint: {
          'line-color': '#06B6D4',
          'line-width': 6,
          'line-opacity': 1,
        },
      });
      map.addLayer({
        id: 'graph-edges-hit',
        type: 'line',
        source: 'graph-debug',
        filter: ['==', ['get', 'type'], 'edge'],
        layout: { visibility: 'none' },
        paint: {
          'line-color': '#000000',
          'line-width': 18,
          'line-opacity': 0.01,
        },
      });

      // Keep the computed route visible above graph and override layers.
      map.moveLayer('route-line');
      map.moveLayer('route-connectors');

      const setHoveredEdge = (e: mapboxgl.MapLayerMouseEvent) => {
        if (!graphVisibleRef.current) {
          return;
        }
        map.getCanvas().style.cursor = 'pointer';
        const edgeId = Number(e.features?.[0]?.properties?.id);
        if (Number.isFinite(edgeId)) {
          map.setFilter('graph-edges-highlight', ['==', ['get', 'id'], edgeId]);
        }
      };

      const clearHoveredEdge = () => {
        map.getCanvas().style.cursor = '';
        map.setFilter('graph-edges-highlight', ['==', ['get', 'id'], -1]);
      };

      map.on('mousemove', 'graph-edges-hit', setHoveredEdge);
      map.on('mouseleave', 'graph-edges-hit', clearHoveredEdge);

      map.on('click', async (e) => {
        if (graphVisibleRef.current) {
          const features = map.queryRenderedFeatures(e.point, { layers: ['graph-edges-hit'] });
          if (features.length > 0) {
            const selected = features[0];
            const edgeId = Number(selected.properties?.id);
            const currentWeight = Number(selected.properties?.weight);
            if (Number.isFinite(edgeId)) {
              map.setFilter('graph-edges-highlight', ['==', ['get', 'id'], edgeId]);
              const input = window.prompt(
                `Edge #${edgeId} — current safety_factor: ${currentWeight}\n\n` +
                  `0 <= x < ${GRAPH_EDGE_STYLE.greenMax} = green  |  ${GRAPH_EDGE_STYLE.greenMax} <= x < ${GRAPH_EDGE_STYLE.orangeMax} = orange  |  x >= ${GRAPH_EDGE_STYLE.orangeMax} = red\n\n` +
                  'New value:',
                String(currentWeight)
              );
              map.setFilter('graph-edges-highlight', ['==', ['get', 'id'], -1]);
              if (input !== null) {
                const weight = Number(input);
                if (!Number.isNaN(weight) && weight > 0) {
                  try {
                    await fetchWithFallback(WEIGHT_UPDATE_ENDPOINTS, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ edge_id: edgeId, safety_factor: weight }),
                    });
                    await loadGraphForViewport();
                  } catch (err) {
                    console.error('Failed to update danger zone', err);
                  }
                }
              }
            }
            return;
          }
        }

        const point: CoordinatePoint = { lat: e.lngLat.lat, lng: e.lngLat.lng };
        if (modeRef.current === 'none') {
          return;
        }
        if (modeRef.current === 'start') {
          setStartPoint(point);
          placeMarker('start', point);
          setMode('none');
        } else {
          setEndPoint(point);
          placeMarker('end', point);
          setMode('none');
        }
      });

      map.on('moveend', () => {
        void loadGraphForViewport();
      });
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.getCanvas().style.cursor = '';
      }
      startMarkerRef.current?.remove();
      endMarkerRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
  }, [mapboxReady]);

  useEffect(() => {
    if (!mapRef.current) {
      return;
    }
    const visibility = graphVisible ? 'visible' : 'none';
    if (mapRef.current.getLayer('graph-edges')) {
      mapRef.current.setLayoutProperty('graph-edges', 'visibility', visibility);
    }
    if (mapRef.current.getLayer('graph-edges-hit')) {
      mapRef.current.setLayoutProperty('graph-edges-hit', 'visibility', visibility);
    }
    if (mapRef.current.getLayer('graph-edges-highlight')) {
      mapRef.current.setLayoutProperty('graph-edges-highlight', 'visibility', visibility);
      if (!graphVisible) {
        mapRef.current.setFilter('graph-edges-highlight', ['==', ['get', 'id'], -1]);
        mapRef.current.getCanvas().style.cursor = '';
      }
    }
    if (graphVisible) {
      void loadGraphForViewport();
    }
  }, [graphVisible]);

  useEffect(() => {
    const handler = window.setTimeout(() => {
      void autocompleteSearch(startQuery, setStartSuggestions);
    }, 250);
    return () => window.clearTimeout(handler);
  }, [startQuery]);

  useEffect(() => {
    const handler = window.setTimeout(() => {
      void autocompleteSearch(endQuery, setEndSuggestions);
    }, 250);
    return () => window.clearTimeout(handler);
  }, [endQuery]);

  const placeMarker = (type: 'start' | 'end', point: CoordinatePoint) => {
    if (!mapRef.current) {
      return;
    }
    const marker = new mapboxgl.Marker({ color: type === 'start' ? '#2563EB' : '#DC2626', draggable: true })
      .setLngLat([point.lng, point.lat])
      .addTo(mapRef.current);

    marker.on('dragend', () => {
      const pos = marker.getLngLat();
      const dragged = { lat: pos.lat, lng: pos.lng };
      if (type === 'start') {
        setStartPoint(dragged);
      } else {
        setEndPoint(dragged);
      }
    });

    if (type === 'start') {
      startMarkerRef.current?.remove();
      startMarkerRef.current = marker;
    } else {
      endMarkerRef.current?.remove();
      endMarkerRef.current = marker;
    }
  };

  const selectSuggestion = (feature: SearchSuggestion, type: 'start' | 'end') => {
    const point = { lat: feature.center[1], lng: feature.center[0] };
    if (type === 'start') {
      setStartPoint(point);
      setStartQuery(feature.place_name);
      setStartSuggestions([]);
    } else {
      setEndPoint(point);
      setEndQuery(feature.place_name);
      setEndSuggestions([]);
    }
    placeMarker(type, point);
    mapRef.current?.flyTo({ center: feature.center, zoom: 15, essential: true });
  };

  const autocompleteSearch = async (
    query: string,
    setSuggestions: (items: SearchSuggestion[]) => void
  ) => {
    if (!query.trim() || query.trim().length < 3 || !MAPBOX_TOKEN) {
      setSuggestions([]);
      return;
    }
    try {
      const url =
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json` +
        `?access_token=${MAPBOX_TOKEN}&autocomplete=true&limit=5&country=ie&bbox=${DUBLIN_BBOX.join(',')}`;
      const res = await fetch(url);
      if (!res.ok) {
        setSuggestions([]);
        return;
      }
      const data: GeocodingResponse = await res.json();
      const items: SearchSuggestion[] = (data.features || []).map((feature) => ({
        id: feature.id,
        place_name: feature.place_name,
        center: feature.center,
      }));
      setSuggestions(items);
    } catch (err) {
      console.error('Autocomplete failed', err);
      setSuggestions([]);
    }
  };

  const requestRoute = async () => {
    if (!startPoint || !endPoint) {
      return;
    }
    setError(null);
    setIsCalculating(true);
    try {
      let mappedRoute: GeoJSON.FeatureCollection | null = null;
      let distanceMeters: number | null = null;
      let durationSeconds: number | null = null;

      try {
        const response = await fetchWithFallback(ROUTE_ENDPOINTS, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ start: startPoint, end: endPoint }),
        });
        const data: RouteResponse = await response.json();
        mappedRoute = normalizeFeatureCollection(data);
        distanceMeters = Number(data.properties?.summary?.distance_km || 0) * 1000;
        durationSeconds = Number(data.properties?.summary?.duration || 0);
      } catch {
        const v1Response = await fetch(`${ROUTING_API_BASE}/v1/routes/calculate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            origin: { lat: startPoint.lat, lon: startPoint.lng },
            destination: { lat: endPoint.lat, lon: endPoint.lng },
            user_id: 'admin-debug',
            preferences: {
              optimize_for: 'balanced',
              transport_mode: 'walking',
            },
          }),
        });
        if (!v1Response.ok) {
          const errBody = await v1Response.json().catch(() => ({}));
          throw new Error(errBody?.detail || `HTTP ${v1Response.status}`);
        }
        const v1Data: V1CalculateResponse = await v1Response.json();
        const route = v1Data.routes?.[0];
        mappedRoute = parseGeoJsonString(route?.geometry);
        distanceMeters = Number(route?.distance_m || 0);
        durationSeconds = Number(route?.duration_s || 0);
      }

      if (mappedRoute) {
        const source = mapRef.current?.getSource('route') as mapboxgl.GeoJSONSource | undefined;
        source?.setData(mappedRoute);
      } else {
        throw new Error('Route geometry is missing from API response');
      }

      if (distanceMeters !== null || durationSeconds !== null) {
        setRouteSummary({
          distanceKm: Number(((distanceMeters || 0) / 1000).toFixed(2)),
          durationMin: Math.max(1, Math.round((durationSeconds || 0) / 60)),
        });
      } else {
        setRouteSummary(null);
      }
    } catch (err) {
      console.error('Route request failed', err);
      setError(err instanceof Error ? err.message : 'Failed to calculate route');
    } finally {
      setIsCalculating(false);
    }
  };

  return (
    <div className="page routes-page">
      <h1 className="page-title">Routes</h1>
      <p className="page-description">
        Manage weighted roads and test safe routing with routing_service endpoints.
      </p>

      {!mapboxReady && (
        <div className="page-placeholder">
          Missing <code>VITE_MAPBOX_ACCESS_TOKEN</code>. Add it to admin env to load the map.
        </div>
      )}

      {mapboxReady && (
        <div className="routes-shell">
          <div className="routes-panel">
            <div className="routes-row">
              <label className="routes-label" htmlFor="route-start">
                Start
              </label>
              <input
                id="route-start"
                className="routes-input"
                value={startQuery}
                onChange={(e) => setStartQuery(e.target.value)}
                placeholder="Search start location"
              />
              {startSuggestions.length > 0 && (
                <ul className="routes-suggestions">
                  {startSuggestions.map((item) => (
                    <li key={item.id} onClick={() => selectSuggestion(item, 'start')}>
                      {item.place_name}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="routes-row">
              <label className="routes-label" htmlFor="route-end">
                End
              </label>
              <input
                id="route-end"
                className="routes-input"
                value={endQuery}
                onChange={(e) => setEndQuery(e.target.value)}
                placeholder="Search destination"
              />
              {endSuggestions.length > 0 && (
                <ul className="routes-suggestions">
                  {endSuggestions.map((item) => (
                    <li key={item.id} onClick={() => selectSuggestion(item, 'end')}>
                      {item.place_name}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="routes-toolbar">
              <button
                className={`routes-mode-btn ${mode === 'start' ? 'active' : ''}`}
                onClick={() => setMode('start')}
                type="button"
              >
                Pick Start
              </button>
              <button
                className={`routes-mode-btn ${mode === 'end' ? 'active' : ''}`}
                onClick={() => setMode('end')}
                type="button"
              >
                Pick End
              </button>
              <button
                className={`routes-mode-btn ${mode === 'none' ? 'active' : ''}`}
                onClick={() => setMode('none')}
                type="button"
              >
                Browse Map
              </button>
            </div>

            <div className="routes-toolbar">
              <button className="routes-primary-btn" disabled={!canRoute} onClick={requestRoute} type="button">
                {isCalculating ? 'Calculating...' : 'Find Safe Route'}
              </button>
              <button
                className="routes-secondary-btn"
                onClick={() => setGraphVisible((v) => !v)}
                type="button"
              >
                {graphVisible ? 'Hide Graph' : 'Show Graph'}
              </button>
            </div>

            <div className="routes-info">
              <p>
                <strong>Start:</strong>{' '}
                {startPoint ? `${startPoint.lat.toFixed(4)}, ${startPoint.lng.toFixed(4)}` : 'Not set'}
              </p>
              <p>
                <strong>End:</strong>{' '}
                {endPoint ? `${endPoint.lat.toFixed(4)}, ${endPoint.lng.toFixed(4)}` : 'Not set'}
              </p>
              <p>
                <strong>Red edges:</strong> {dangerRouteCount}
              </p>
              <p>
                <strong>Green edges:</strong> {safeRouteCount}
              </p>
              <p>
                <strong>Orange edges:</strong> {defaultRouteCount}
              </p>
              <p>
                <strong>Total route numbers:</strong> {graphEdgeCount}
              </p>
              <p>
                <strong>Map Click Mode:</strong>{' '}
                {mode === 'none' ? 'Browsing' : mode === 'start' ? 'Pick Start' : 'Pick End'}
              </p>
              {routeSummary && (
                <>
                  <p>
                    <strong>Distance:</strong> {routeSummary.distanceKm} km
                  </p>
                  <p>
                    <strong>Walking Time:</strong> ~{routeSummary.durationMin} min
                  </p>
                </>
              )}
              {error && <p className="routes-error">{error}</p>}
            </div>

            <p className="routes-help">
              Tip: Open <strong>Show Graph</strong> to load edges from <code>/api/graph</code>. Colors and thresholds
              are defined by <code>GRAPH_EDGE_STYLE</code> at the top of this file. Click a segment to edit.
            </p>
          </div>

          <div className="routes-map" ref={mapContainerRef} />
        </div>
      )}
    </div>
  );
}
