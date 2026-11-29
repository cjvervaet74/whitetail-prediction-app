// src/components/HuntMapCanvas.tsx
'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { SitForecast } from '@/lib/huntEngine';
import type { MapScoredPin, MapViewportBounds } from '@/lib/mapForecastService';

export type HuntMapLayerStyle = 'dark' | 'topo' | 'satellite';

export interface HuntMapCanvasProps {
  initialCenter: [number, number];
  initialZoom?: number;
  pins: MapScoredPin[];
  selectedPinId: string | null;
  tileStyle: HuntMapLayerStyle;
  showRadar: boolean;
  radarTileUrl: string | null;
  radarAttribution?: string;
  radarMaxNativeZoom?: number;
  recenterTarget: { lat: number; lon: number; zoom: number; nonce: number } | null;
  isPlacingPin: boolean;
  droppedPin: { lat: number; lon: number } | null;
  onBoundsChange: (bounds: MapViewportBounds) => void;
  onSelectPin: (pin: MapScoredPin) => void;
  onMapClickForPin: (lat: number, lon: number) => void;
}

function addTileLayersForStyle(group: L.LayerGroup, style: HuntMapLayerStyle): void {
  group.clearLayers();

  if (style === 'dark') {
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
      className: 'map-tiles-dark',
    }).addTo(group);
    return;
  }

  if (style === 'topo') {
    L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
      attribution:
        'Map data: &copy; OpenStreetMap contributors, SRTM | Map style: &copy; OpenTopoMap (CC-BY-SA)',
      maxZoom: 17,
    }).addTo(group);
    return;
  }

  // Satellite View: Esri World Imagery + crisp road/place reference labels overlay
  L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    {
      attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
      maxZoom: 18,
    }
  ).addTo(group);

  L.tileLayer(
    'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    {
      maxZoom: 18,
      opacity: 0.85,
    }
  ).addTo(group);
}

function getPinColor(rating: SitForecast['rating']): string {
  switch (rating) {
    case 'Prime':
      return '#059669'; // emerald-600
    case 'Good':
      return '#65a30d'; // lime-600
    case 'Fair':
      return '#d97706'; // amber-600
    case 'Poor':
      return '#e11d48'; // rose-600
    default:
      return '#57534e'; // stone-600
  }
}

function createScoreDivIcon(pin: MapScoredPin, isSelected: boolean): L.DivIcon {
  const bgColor = getPinColor(pin.activeSit.rating);
  const label = pin.activeSit.rating === 'Closed' ? 'Closed' : String(pin.activeSit.score);
  const borderStyle = pin.isSavedStand
    ? '2.5px solid #fef08a' // warm amber-200 ring for saved user stands
    : '2px solid rgba(255,255,255,0.9)';
  const shadowStyle = isSelected
    ? '0 0 0 4px rgba(16, 185, 129, 0.55), 0 6px 14px rgba(0, 0, 0, 0.55)'
    : '0 3px 10px rgba(0, 0, 0, 0.5)';
  const scaleTransform = isSelected ? 'scale(1.18)' : 'scale(1)';

  const starBadge = pin.isSavedStand
    ? `<span style="position:absolute;top:-7px;right:-7px;width:16px;height:16px;border-radius:9999px;background:#f59e0b;color:#0c0a09;font-size:10px;line-height:16px;text-align:center;font-weight:900;border:1.5px solid #0c0a09;box-shadow:0 1px 3px rgba(0,0,0,0.45);">★</span>`
    : '';

  const html = `
    <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:${scaleTransform};transition:transform 150ms ease;cursor:pointer;">
      <div style="position:relative;min-width:36px;height:30px;padding:0 8px;border-radius:9999px;background:${bgColor};color:#ffffff;font-weight:800;font-size:12px;line-height:26px;text-align:center;border:${borderStyle};box-shadow:${shadowStyle};white-space:nowrap;letter-spacing:-0.01em;">
        ${label}
        ${starBadge}
      </div>
      <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:7px solid ${bgColor};margin-top:-1px;filter:drop-shadow(0 2px 2px rgba(0,0,0,0.45));"></div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'whitetail-score-pin',
    iconSize: [44, 38],
    iconAnchor: [22, 37],
  });
}

function createDroppedPinDivIcon(): L.DivIcon {
  const html = `
    <div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;cursor:grab;">
      <span class="whitetail-dropped-pulse" style="position:absolute;inset:2px;border-radius:9999px;border:3px solid #22d3ee;background:rgba(34,211,238,0.22);"></span>
      <span style="position:relative;width:24px;height:24px;border-radius:9999px;background:#f59e0b;border:3px solid #ecfeff;box-shadow:0 4px 14px rgba(0,0,0,0.65);display:flex;align-items:center;justify-content:center;">
        <span style="width:6px;height:6px;border-radius:9999px;background:#0c0a09;"></span>
      </span>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'whitetail-dropped-pin',
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });
}

function extractBounds(map: L.Map): MapViewportBounds {
  const b = map.getBounds();
  const c = map.getCenter();
  return {
    north: b.getNorth(),
    south: b.getSouth(),
    east: b.getEast(),
    west: b.getWest(),
    centerLat: c.lat,
    centerLon: c.lng,
  };
}

export default function HuntMapCanvas({
  initialCenter,
  initialZoom = 11,
  pins,
  selectedPinId,
  tileStyle,
  showRadar,
  radarTileUrl,
  radarAttribution = 'Radar &copy; RainViewer',
  radarMaxNativeZoom = 7,
  recenterTarget,
  isPlacingPin,
  droppedPin,
  onBoundsChange,
  onSelectPin,
  onMapClickForPin,
}: HuntMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileGroupRef = useRef<L.LayerGroup | null>(null);
  const radarLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const droppedMarkerRef = useRef<L.Marker | null>(null);

  const initialCenterRef = useRef<[number, number]>(initialCenter);
  const initialZoomRef = useRef<number>(initialZoom);
  const activeTileStyleRef = useRef<HuntMapLayerStyle>(tileStyle);
  const radarAttributionRef = useRef<string>(radarAttribution);
  const radarMaxNativeZoomRef = useRef<number>(radarMaxNativeZoom);

  const onBoundsChangeRef = useRef(onBoundsChange);
  const onSelectPinRef = useRef(onSelectPin);
  const onMapClickForPinRef = useRef(onMapClickForPin);
  const isPlacingPinRef = useRef<boolean>(isPlacingPin);

  useEffect(() => {
    radarAttributionRef.current = radarAttribution;
  }, [radarAttribution]);

  useEffect(() => {
    radarMaxNativeZoomRef.current = radarMaxNativeZoom;
  }, [radarMaxNativeZoom]);

  useEffect(() => {
    onBoundsChangeRef.current = onBoundsChange;
  }, [onBoundsChange]);

  useEffect(() => {
    onSelectPinRef.current = onSelectPin;
  }, [onSelectPin]);

  useEffect(() => {
    onMapClickForPinRef.current = onMapClickForPin;
  }, [onMapClickForPin]);

  useEffect(() => {
    isPlacingPinRef.current = isPlacingPin;
  }, [isPlacingPin]);

  // Initialize Leaflet map strictly once on mount
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: initialCenterRef.current,
      zoom: initialZoomRef.current,
      minZoom: 6,
      maxZoom: 17,
      zoomControl: true,
    });

    const tileGroup = L.layerGroup().addTo(map);
    addTileLayersForStyle(tileGroup, activeTileStyleRef.current);

    const markersLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    tileGroupRef.current = tileGroup;
    markersLayerRef.current = markersLayer;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleBoundsEmit = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (mapRef.current) {
          onBoundsChangeRef.current(extractBounds(mapRef.current));
        }
      }, 350);
    };

    const handleMapClick = (e: L.LeafletMouseEvent) => {
      if (!isPlacingPinRef.current) return;
      const { lat, lng } = e.latlng;
      map.flyTo([lat, lng], Math.max(map.getZoom(), 13), { duration: 0.45 });
      onMapClickForPinRef.current(lat, lng);
    };

    map.on('moveend', scheduleBoundsEmit);
    map.on('zoomend', scheduleBoundsEmit);
    map.on('click', handleMapClick);

    // Keep Leaflet viewport synced whenever container dimensions shift
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        mapRef.current?.invalidateSize({ animate: false });
      });
      resizeObserver.observe(el);
    }

    // Emit initial viewport bounds right away so pins populate immediately
    onBoundsChangeRef.current(extractBounds(map));

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      resizeObserver?.disconnect();
      map.off('moveend', scheduleBoundsEmit);
      map.off('zoomend', scheduleBoundsEmit);
      map.off('click', handleMapClick);
      droppedMarkerRef.current?.remove();
      droppedMarkerRef.current = null;
      radarLayerRef.current?.remove();
      radarLayerRef.current = null;
      map.remove();
      mapRef.current = null;
      tileGroupRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Switch Dark Map / Topo / Satellite tile layers ONLY when tileStyle actually changes
  useEffect(() => {
    const tileGroup = tileGroupRef.current;
    if (!tileGroup || activeTileStyleRef.current === tileStyle) return;
    activeTileStyleRef.current = tileStyle;
    addTileLayersForStyle(tileGroup, tileStyle);
  }, [tileStyle]);

  // Isolated Live Precipitation Radar Overlay (never re-creates base map or basemap tiles)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (radarLayerRef.current) {
      map.removeLayer(radarLayerRef.current);
      radarLayerRef.current = null;
    }

    if (showRadar && radarTileUrl) {
      const layer = L.tileLayer(radarTileUrl, {
        opacity: 0.55,
        zIndex: 400,
        maxNativeZoom: radarMaxNativeZoomRef.current,
        maxZoom: 19,
        attribution: radarAttributionRef.current,
      });
      layer.addTo(map);
      radarLayerRef.current = layer;
    }
  }, [showRadar, radarTileUrl]);

  // Refresh Leaflet layout whenever Drop Pin mode or drawers shift viewport layout
  const hasDroppedPin = droppedPin !== null;
  const hasSelectedPin = selectedPinId !== null;
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const rafId = requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
    });
    const timerId = setTimeout(() => {
      map.invalidateSize({ animate: false });
    }, 60);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
    };
  }, [isPlacingPin, hasDroppedPin, hasSelectedPin]);

  // Smoothly fly to recenter target when requested
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !recenterTarget) return;
    map.flyTo([recenterTarget.lat, recenterTarget.lon], recenterTarget.zoom, {
      duration: 0.7,
    });
  }, [recenterTarget]);

  // Render or update draggable Dropped Custom Pin Marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!droppedPin) {
      if (droppedMarkerRef.current) {
        droppedMarkerRef.current.remove();
        droppedMarkerRef.current = null;
      }
      return;
    }

    if (droppedMarkerRef.current) {
      droppedMarkerRef.current.setLatLng([droppedPin.lat, droppedPin.lon]);
      return;
    }

    const marker = L.marker([droppedPin.lat, droppedPin.lon], {
      icon: createDroppedPinDivIcon(),
      draggable: true,
      zIndexOffset: 2000,
      title: 'Drag to fine-tune stand location',
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onMapClickForPinRef.current(pos.lat, pos.lng);
    });

    droppedMarkerRef.current = marker;
  }, [droppedPin]);

  // Re-render color-coded score markers whenever pins or selection change
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    for (const pin of pins) {
      const isSelected = pin.id === selectedPinId;
      const marker = L.marker([pin.lat, pin.lon], {
        icon: createScoreDivIcon(pin, isSelected),
        zIndexOffset: isSelected ? 1000 : pin.isSavedStand ? 500 : 100,
        title: `${pin.name} (${pin.activeSit.rating === 'Closed' ? 'Closed' : `${pin.activeSit.score}/100`})`,
      });

      marker.on('click', (e) => {
        if (isPlacingPinRef.current) {
          // Let click drop a pin right at this coordinate instead of opening old detail sheet
          L.DomEvent.stopPropagation(e);
          map.flyTo([pin.lat, pin.lon], Math.max(map.getZoom(), 13), { duration: 0.45 });
          onMapClickForPinRef.current(pin.lat, pin.lon);
          return;
        }
        map.flyTo([pin.lat, pin.lon], Math.max(map.getZoom(), 11), {
          duration: 0.6,
        });
        onSelectPinRef.current(pin);
      });

      marker.addTo(layer);
    }
  }, [pins, selectedPinId]);

  // IMPORTANT: Keep `containerRef` className static so React never overwrites
  // Leaflet's imperative `.leaflet-container` classes when `isPlacingPin` toggles.
  return (
    <div
      className={`w-full h-full bg-stone-900 relative z-0 ${
        isPlacingPin ? 'leaflet-crosshair-mode' : ''
      }`}
    >
      <div
        ref={containerRef}
        className="w-full h-full"
        aria-label="Interactive Michigan Whitetail Hunting Forecast Map"
      />
    </div>
  );
}
