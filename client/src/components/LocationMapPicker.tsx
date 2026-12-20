import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Loader2, MapPin, Search } from 'lucide-react';
import { CommonBadge, CommonButton, CommonTextInput } from './common';
import { THEME_COLORS } from '../theme/colors';

export interface PickedLocation {
  lat: number;
  lng: number;
  city?: string;
  state?: string;
  country?: string;
}

interface LocationMapPickerProps {
  lat: number;
  lng: number;
  onChange: (location: PickedLocation) => void;
  height?: number;
}

interface NominatimAddress {
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  county?: string;
  state?: string;
  state_district?: string;
  country?: string;
}

interface NominatimResult {
  lat: string;
  lon: string;
  display_name?: string;
  address?: NominatimAddress;
}

function extractAddressParts(addr?: NominatimAddress): {
  city?: string;
  state?: string;
  country?: string;
} {
  if (!addr) return {};
  const city = addr.city || addr.town || addr.village || addr.municipality || addr.county;
  const state = addr.state || addr.state_district;
  const country = addr.country;
  return { city, state, country };
}

function createPinIcon() {
  return L.divIcon({
    className: 'routeops-map-pin',
    html: `<div style="
      width: 24px;
      height: 24px;
      border-radius: 6px;
      background: ${THEME_COLORS.brand.primary};
      border: 2px solid ${THEME_COLORS.neutral.surface};
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.35);
      display: flex;
      align-items: center;
      justify-content: center;
    ">
      <div style="width: 8px; height: 8px; border-radius: 2px; background: ${THEME_COLORS.neutral.surface};"></div>
    </div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

export const LocationMapPicker: React.FC<LocationMapPickerProps> = ({
  lat,
  lng,
  onChange,
  height = 250,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const reverseGeocode = async (nextLat: number, nextLng: number) => {
    const roundedLat = Math.round(nextLat * 10000) / 10000;
    const roundedLng = Math.round(nextLng * 10000) / 10000;

    // Immediately report exact picked coordinates
    onChangeRef.current({ lat: roundedLat, lng: roundedLng });

    setResolving(true);
    setStatusError(null);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
          roundedLat
        )}&lon=${encodeURIComponent(roundedLng)}&zoom=10&addressdetails=1`,
        { headers: { Accept: 'application/json' } }
      );
      if (!res.ok) return;
      const data = (await res.json()) as NominatimResult;
      const parts = extractAddressParts(data.address);
      onChangeRef.current({
        lat: roundedLat,
        lng: roundedLng,
        ...parts,
      });
    } catch {
      // Keep picked coordinates even if reverse lookup is unavailable
    } finally {
      setResolving(false);
    }
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialLat = Number.isFinite(lat) ? lat : 39.8283;
    const initialLng = Number.isFinite(lng) ? lng : -98.5795;

    const map = L.map(containerRef.current, {
      center: [initialLat, initialLng],
      zoom: 5,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const marker = L.marker([initialLat, initialLng], {
      draggable: true,
      icon: createPinIcon(),
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      void reverseGeocode(pos.lat, pos.lng);
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      marker.setLatLng(e.latlng);
      void reverseGeocode(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    // Ensure tiles render properly after modal animation/mount
    const timer = window.setTimeout(() => map.invalidateSize(), 120);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Keep pin synced when lat/lng change externally
  useEffect(() => {
    const marker = markerRef.current;
    const map = mapRef.current;
    if (!marker || !map || !Number.isFinite(lat) || !Number.isFinite(lng)) return;

    const current = marker.getLatLng();
    if (Math.abs(current.lat - lat) > 0.0002 || Math.abs(current.lng - lng) > 0.0002) {
      marker.setLatLng([lat, lng]);
    }
  }, [lat, lng]);

  const handleSearch = async () => {
    const query = searchQuery.trim();
    if (!query) return;

    setSearching(true);
    setStatusError(null);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&q=${encodeURIComponent(
          query
        )}`,
        { headers: { Accept: 'application/json' } }
      );
      if (!res.ok) {
        setStatusError('Unable to search location right now.');
        return;
      }

      const results = (await res.json()) as NominatimResult[];
      if (!results || results.length === 0) {
        setStatusError(`No location found for "${query}". Try another city name.`);
        return;
      }

      const top = results[0];
      const nextLat = Math.round(Number(top.lat) * 10000) / 10000;
      const nextLng = Math.round(Number(top.lon) * 10000) / 10000;
      const parts = extractAddressParts(top.address);

      if (mapRef.current && markerRef.current) {
        markerRef.current.setLatLng([nextLat, nextLng]);
        mapRef.current.setView([nextLat, nextLng], 10);
      }

      onChangeRef.current({
        lat: nextLat,
        lng: nextLng,
        ...parts,
      });
    } catch {
      setStatusError('Location search failed. You can still click directly on the map.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-text-secondary">
          Pick Location on Map
        </span>
        <CommonBadge variant="neutral" className="font-mono text-[10px] tabular-nums">
          {resolving ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin" />
              Finding city...
            </>
          ) : (
            <>
              <MapPin className="h-3 w-3 text-primary" />
              {Number.isFinite(lat) ? lat.toFixed(4) : '—'},{' '}
              {Number.isFinite(lng) ? lng.toFixed(4) : '—'}
            </>
          )}
        </CommonBadge>
      </div>

      <div className="flex items-center gap-2">
        <CommonTextInput
          inputSize="sm"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void handleSearch();
            }
          }}
          placeholder="Search city or address (e.g. Seattle, WA)..."
          leftIcon={<Search className="h-3.5 w-3.5" />}
          containerClassName="flex-1"
        />
        <CommonButton
          size="sm"
          variant="outline"
          loading={searching}
          onClick={() => void handleSearch()}
        >
          Find
        </CommonButton>
      </div>

      {statusError && <p className="text-xs text-danger">{statusError}</p>}

      <div className="relative overflow-hidden rounded-md border border-border-strong bg-canvas">
        <div
          ref={containerRef}
          style={{ height: `${height}px`, width: '100%' }}
          className="relative z-0"
        />
      </div>

      <p className="text-[11px] text-text-muted">
        Search a city or click/drag the pin on the map to automatically fill city, state, latitude, and longitude.
      </p>
    </div>
  );
};
