import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Property } from '../types';
import { formatPKR } from '../lib/api';

interface PropertyMapProps {
  properties?: Property[];
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
  interactivePick?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (lat: number, lng: number) => void;
}

const DEFAULT_PAKISTAN_CENTER: [number, number] = [30.3753, 69.3451];

export const PropertyMap: React.FC<PropertyMapProps> = ({
  properties = [],
  center,
  zoom = 12,
  heightClass = 'h-80',
  interactivePick = false,
  pickedCoords = null,
  onPickCoords,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter =
      center ||
      (pickedCoords ? [pickedCoords.lat, pickedCoords.lng] : null) ||
      (properties[0]?.latitude && properties[0]?.longitude
        ? [properties[0].latitude, properties[0].longitude]
        : DEFAULT_PAKISTAN_CENTER);

    const map = L.map(containerRef.current).setView(initialCenter as [number, number], zoom);

    const mapboxToken = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN as string | undefined;
    if (mapboxToken) {
      L.tileLayer(
        `https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/{z}/{x}/{y}?access_token=${mapboxToken}`,
        {
          tileSize: 512,
          zoomOffset: -1,
          attribution: '© Mapbox © OpenStreetMap',
        }
      ).addTo(map);
    } else {
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
      }).addTo(map);
    }

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    if (interactivePick && onPickCoords) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onPickCoords(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (pickedCoords) {
      const marker = L.circleMarker([pickedCoords.lat, pickedCoords.lng], {
        radius: 9,
        color: '#047857',
        fillColor: '#10b981',
        fillOpacity: 0.9,
        weight: 3,
      }).bindPopup(`Selected Pin (${pickedCoords.lat.toFixed(4)}, ${pickedCoords.lng.toFixed(4)})`);
      marker.addTo(group);
      map.setView([pickedCoords.lat, pickedCoords.lng], Math.max(map.getZoom(), 13));
    }

    const validProps = properties.filter((p) => p.latitude && p.longitude);
    validProps.forEach((p) => {
      const price = p.listing_type === 'buy' ? p.asking_price : p.monthly_rent;
      const color = p.is_exact_location ? '#047857' : '#d97706';
      const marker = L.circleMarker([p.latitude!, p.longitude!], {
        radius: 9,
        color,
        fillColor: color,
        fillOpacity: 0.85,
        weight: 2,
      });
      marker.bindPopup(
        `<div style="min-width:180px">
          <strong style="font-size:12px">${p.title}</strong><br/>
          <span style="color:#047857;font-weight:700">${formatPKR(price)}</span><br/>
          <span style="font-size:11px;color:#64748b">${p.area}, ${p.city}</span><br/>
          <span style="font-size:10px;color:${p.is_exact_location ? '#047857' : '#b45309'}">
            ${p.is_exact_location ? '● Verified Exact Coordinates' : '○ Approximate Area Location'}
          </span><br/>
          <a href="/properties/${p.id}" style="font-size:11px;font-weight:600;color:#047857">Open Listing →</a>
        </div>`
      );
      marker.addTo(group);
    });

    if (!pickedCoords && validProps.length === 1) {
      map.setView([validProps[0].latitude!, validProps[0].longitude!], 14);
    } else if (!pickedCoords && validProps.length > 1) {
      const bounds = L.latLngBounds(validProps.map((p) => [p.latitude!, p.longitude!] as [number, number]));
      map.fitBounds(bounds, { padding: [30, 30], maxZoom: 13 });
    }
  }, [properties, pickedCoords]);

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 ${heightClass}`}>
      <div ref={containerRef} className="h-full w-full" />
      {interactivePick && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] rounded-lg bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow">
          Click anywhere on the map to set property coordinates
        </div>
      )}
    </div>
  );
};
