'use client';

import React, { useEffect, useState } from 'react';
import { Source, Destination } from '../../types';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { CommoditySelect } from './CommoditySelect';

interface DispatchHeaderFieldsProps {
  date: string;
  srNo: string;
  loadingPlace: string;
  sourceId: string;
  destination: string;
  material: string;
  sources: Source[];
  destinations: Destination[];
  onDateChange: (val: string) => void;
  onSrNoChange: (val: string) => void;
  onLoadingPlaceChange: (val: string) => void;
  onSourceChange: (val: string) => void;
  onDestChange: (val: string) => void;
  onMaterialChange: (val: string) => void;
  onOpenAddSource: () => void;
  onOpenAddDest: () => void;
}

export function DispatchHeaderFields({
  date,
  srNo,
  loadingPlace,
  sourceId,
  destination,
  material,
  sources,
  destinations,
  onDateChange,
  onSrNoChange,
  onLoadingPlaceChange,
  onSourceChange,
  onDestChange,
  onMaterialChange,
  onOpenAddSource,
  onOpenAddDest,
}: DispatchHeaderFieldsProps) {
  const [loadingPlaces, setLoadingPlaces] = useState<{ id: string; name: string }[]>([]);

  const fetchLoadingPlaces = () => {
    apiFetch<{ id: string; name: string }[]>('/dispatches/loading-places')
      .then((res) => setLoadingPlaces(Array.isArray(res) ? res : []))
      .catch(() => {});
  };

  useEffect(() => {
    fetchLoadingPlaces();
  }, []);

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-bold text-slate-800 mb-2">Dispatch Date *</label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => onDateChange(e.target.value)}
            className="w-full h-11 px-4 text-base border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white"
          />
        </div>
        <div>
          <label className="block text-sm font-bold text-slate-800 mb-2">SR / Reference Number</label>
          <input
            type="text"
            placeholder="e.g. 1001 (max 6)"
            maxLength={6}
            value={srNo}
            onChange={(e) => onSrNoChange(e.target.value)}
            className="w-full h-11 px-4 text-base border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-bold text-slate-800">Loading Place</label>
            <div className="flex items-center gap-2">
              {loadingPlace && (
                <>
                  <button
                    type="button"
                    title="Edit selected loading place"
                    onClick={async () => {
                      const curr = loadingPlaces.find((l) => l.name === loadingPlace);
                      if (!curr) return;
                      const next = window.prompt('Edit Loading Place name:', curr.name);
                      if (next && next.trim() && next.trim() !== curr.name) {
                        await apiFetch(`/dispatches/loading-places/${curr.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ name: next.trim() }),
                        });
                        onLoadingPlaceChange(next.trim());
                        fetchLoadingPlaces();
                      }
                    }}
                    className="p-1 text-slate-500 hover:text-blue-600 rounded"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    title="Delete selected loading place"
                    onClick={async () => {
                      const curr = loadingPlaces.find((l) => l.name === loadingPlace);
                      if (!curr || !window.confirm(`Delete loading place "${curr.name}"?`)) return;
                      await apiFetch(`/dispatches/loading-places/${curr.id}`, { method: 'DELETE' });
                      onLoadingPlaceChange('');
                      fetchLoadingPlaces();
                    }}
                    className="p-1 text-rose-500 hover:text-rose-700 rounded"
                  >
                    <Trash2 size={13} />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={async () => {
                  const name = window.prompt('Enter new Loading Place name:');
                  if (name && name.trim()) {
                    await apiFetch('/dispatches/loading-places', {
                      method: 'POST',
                      body: JSON.stringify({ name: name.trim() }),
                    });
                    onLoadingPlaceChange(name.trim());
                    fetchLoadingPlaces();
                  }
                }}
                className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-800"
              >
                <Plus size={14} /> Add
              </button>
            </div>
          </div>
          <select
            value={loadingPlace}
            onChange={(e) => onLoadingPlaceChange(e.target.value)}
            className="w-full h-11 px-4 text-base border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">-- Choose Loading Place --</option>
            {loadingPlaces.map((l) => (
              <option key={l.id} value={l.name}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-bold text-slate-800">Booking Source *</label>
            <div className="flex items-center gap-2">
              {sourceId && (
                <>
                  <button
                    type="button"
                    title="Edit selected source"
                    onClick={async () => {
                      const curr = sources.find((s) => s.id === sourceId);
                      const next = window.prompt('Edit Booking Source name:', curr?.name || '');
                      if (next && next.trim() && next.trim() !== curr?.name) {
                        try {
                          await apiFetch(`/masters/sources/${sourceId}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ name: next.trim() }),
                          });
                          window.location.reload();
                        } catch (err: any) {
                          alert(err.message || 'Failed to update source');
                        }
                      }
                    }}
                    className="p-1 text-slate-500 hover:text-blue-600 rounded"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    title="Delete selected source"
                    onClick={async () => {
                      const curr = sources.find((s) => s.id === sourceId);
                      if (!window.confirm(`Delete source "${curr?.name}"?`)) return;
                      try {
                        await apiFetch(`/masters/sources/${sourceId}`, { method: 'DELETE' });
                        onSourceChange('');
                        window.location.reload();
                      } catch (err: any) {
                        alert(err.message || 'Failed to delete source');
                      }
                    }}
                    className="p-1 text-rose-500 hover:text-rose-700 rounded"
                  >
                    <Trash2 size={13} />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onOpenAddSource}
                className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-800"
              >
                <Plus size={14} /> Add Source
              </button>
            </div>
          </div>
          <select
            required
            value={sourceId}
            onChange={(e) => onSourceChange(e.target.value)}
            className="w-full h-11 px-4 text-base border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">-- Choose Source --</option>
            {sources.map((s, idx) => (
              <option key={s.id || idx} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-bold text-slate-800">Destination Place</label>
            <div className="flex items-center gap-2">
              {destination && (
                <>
                  <button
                    type="button"
                    title="Edit selected destination"
                    onClick={async () => {
                      const curr = destinations.find((d) => d.name === destination);
                      if (!curr) return;
                      const next = window.prompt('Edit Destination name:', curr.name);
                      if (next && next.trim() && next.trim() !== curr.name) {
                        try {
                          await apiFetch(`/masters/destinations/${curr.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ name: next.trim() }),
                          });
                          onDestChange(next.trim());
                          window.location.reload();
                        } catch (err: any) {
                          alert(err.message || 'Failed to update destination');
                        }
                      }
                    }}
                    className="p-1 text-slate-500 hover:text-blue-600 rounded"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    title="Delete selected destination"
                    onClick={async () => {
                      const curr = destinations.find((d) => d.name === destination);
                      if (!curr || !window.confirm(`Delete destination "${curr.name}"?`)) return;
                      try {
                        await apiFetch(`/masters/destinations/${curr.id}`, { method: 'DELETE' });
                        onDestChange('');
                        window.location.reload();
                      } catch (err: any) {
                        alert(err.message || 'Failed to delete destination');
                      }
                    }}
                    className="p-1 text-rose-500 hover:text-rose-700 rounded"
                  >
                    <Trash2 size={13} />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onOpenAddDest}
                className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-800"
              >
                <Plus size={14} /> Add Destination
              </button>
            </div>
          </div>
          <select
            required
            value={destination}
            onChange={(e) => onDestChange(e.target.value)}
            className="w-full h-11 px-4 text-base border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">-- Choose Destination --</option>
            {destinations.map((d, idx) => (
              <option key={d.id || idx} value={d.name}>
                {d.name} {d.state ? `(${d.state})` : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <CommoditySelect material={material} onMaterialChange={onMaterialChange} />
      </div>
    </>
  );
}

