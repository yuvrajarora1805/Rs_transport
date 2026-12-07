'use client';

import React, { useEffect, useState } from 'react';
import { Header } from '../../components/layout/Header';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDeleteModal } from '../../components/ui/ConfirmDeleteModal';
import { apiFetch, formatCurrency, formatDate } from '../../lib/api';
import { PlusCircle, Trash2, Image as ImageIcon } from 'lucide-react';
import Link from 'next/link';

export default function FuelPage() {
  const [fuelRecords, setFuelRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [linkTarget, setLinkTarget] = useState<any | null>(null);
  const [trips, setTrips] = useState<any[]>([]);
  const [selectedTripId, setSelectedTripId] = useState('');
  const [tripSearch, setTripSearch] = useState('');
  const [linking, setLinking] = useState(false);

  const openLinkModal = async (row: any) => {
    setLinkTarget(row);
    setSelectedTripId('');
    setTripSearch('');
    try {
      const res = await apiFetch<any[]>('/trips');
      setTrips(res || []);
    } catch {
      setTrips([]);
    }
  };

  const loadFuel = async () => {
    try {
      const res = await apiFetch<any[]>('/fuel');
      setFuelRecords(res || []);
    } catch (err) {
      console.warn('Notice while loading fuel records:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFuel();
  }, []);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await apiFetch(`/fuel/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      await loadFuel();
    } catch (err: any) {
      alert(err.message || 'Failed to delete fuel record');
    } finally {
      setDeleteLoading(false);
    }
  };

  const columns: Column<any>[] = [
    { key: 'date', header: 'Date', render: (row) => formatDate(row.date) },
    {
      key: 'truckNo',
      header: 'Truck No',
      render: (row) => (
        <span className="font-semibold text-slate-900">{row.truck_no || row.truck?.truckNo}</span>
      ),
    },
    { key: 'pumpName', header: 'Petrol Pump', render: (row) => row.pump_name || row.pump?.name },
    {
      key: 'tripNo',
      header: 'Trip Ref',
      render: (row) => {
        const ref = row.trip_no || row.trip?.tripNo;
        if (ref) return <span className="font-semibold text-blue-600">{ref}</span>;
        return (
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Unallocated</span>
            <button
              type="button"
              onClick={() => openLinkModal(row)}
              className="text-[11px] font-semibold text-blue-600 hover:underline"
            >
              + Link Trip
            </button>
          </div>
        );
      },
    },
    { key: 'litres', header: 'Litres', render: (row) => (row.litres ? `${Number(row.litres).toFixed(2)} L` : '-') },
    { key: 'rate', header: 'Rate (₹/L)', render: (row) => (row.rate ? `₹${Number(row.rate).toFixed(2)}` : '-') },
    {
      key: 'amount',
      header: 'Total Fuel Amount',
      render: (row) => (
        <span className="font-bold text-amber-700">{formatCurrency(Number(row.amount))}</span>
      ),
    },
    {
      key: 'receipt',
      header: 'Receipt',
      render: (row) => (
        row.slip_image ? (
          <button
            type="button"
            onClick={() => setPreviewImage(row.slip_image)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors"
          >
            <ImageIcon size={13} /> View Slip
          </button>
        ) : (
          <span className="text-xs text-slate-400">No Slip</span>
        )
      ),
    },
    {
      key: 'isAdjusted',
      header: 'Settlement Status',
      render: (row) => (
        <Badge variant={row.is_adjusted ? 'success' : 'warning'}>
          {row.is_adjusted ? 'DEDUCTED' : 'PENDING'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      render: (row) => (
        <button
          type="button"
          onClick={() => setDeleteTarget(row)}
          className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
          title="Delete Fuel Entry"
        >
          <Trash2 size={16} />
        </button>
      ),
    },
  ];

  return (
    <div className="pb-12">
      <Header
        title="Fuel & Diesel Transactions"
        subtitle="Truck-wise Diesel Slips, Pump Accounting & Ledger Debits"
        actions={
          <Link
            href="/fuel/new"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors shadow-xs"
          >
            <PlusCircle size={14} /> Add Diesel Entry
          </Link>
        }
      />

      <div className="p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 w-full">
        <DataTable
          columns={columns}
          data={fuelRecords}
          searchKey="truck_no"
          searchPlaceholder="Search truck number..."
          rowClassName={(row) => {
            if (row.company_code === 'RANBIR_LOGISTICS') return 'bg-emerald-50/50 hover:bg-emerald-100/70 border-l-4 border-l-emerald-500';
            if (row.company_code === 'RS_TRANSPORT') return 'bg-blue-50/40 hover:bg-blue-100/60 border-l-4 border-l-blue-500';
            return 'hover:bg-slate-50/90';
          }}
          emptyMessage="No fuel transactions recorded yet"
        />
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleteLoading}
        title="Delete Fuel Entry"
        message="Are you sure you want to delete this diesel slip record? This action will remove the debit from the pump statement."
        itemName={deleteTarget ? `${deleteTarget.truck_no || 'Truck'} • ${formatCurrency(Number(deleteTarget.amount))} (${deleteTarget.pump_name || 'Pump'})` : undefined}
      />

      {/* Link Trip Modal */}
      {linkTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h4 className="font-bold text-slate-900 text-base">Link Fuel Slip to Trip</h4>
            <p className="text-xs text-slate-500">
              Truck: <b>{linkTarget.truck_no}</b> • Amount: <b>{formatCurrency(Number(linkTarget.amount))}</b>
            </p>
            <input
              type="text"
              placeholder="Search trip number, truck, or party..."
              value={tripSearch}
              onChange={(e) => setTripSearch(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <select
              value={selectedTripId}
              onChange={(e) => setSelectedTripId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option value="">-- Choose Trip --</option>
              {trips
                .filter((t) => {
                  if (!tripSearch.trim()) return true;
                  const q = tripSearch.toLowerCase();
                  return (
                    String(t.trip_no || '').toLowerCase().includes(q) ||
                    String(t.truck_no || '').toLowerCase().includes(q) ||
                    String(t.party_name || '').toLowerCase().includes(q)
                  );
                })
                .sort((a, b) => (a.truck_no === linkTarget.truck_no ? -1 : b.truck_no === linkTarget.truck_no ? 1 : 0))
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    #{t.trip_no} • {t.truck_no} ({t.party_name || t.destination_name || 'Trip'})
                  </option>
                ))}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setLinkTarget(null)} className="px-4 py-2 text-sm text-slate-600">Cancel</button>
              <button
                type="button"
                disabled={!selectedTripId || linking}
                onClick={async () => {
                  setLinking(true);
                  try {
                    await apiFetch(`/fuel/${linkTarget.id}/link-trip`, {
                      method: 'PATCH',
                      body: JSON.stringify({ tripId: selectedTripId }),
                    });
                    setLinkTarget(null);
                    await loadFuel();
                  } finally {
                    setLinking(false);
                  }
                }}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50"
              >
                {linking ? 'Linking...' : 'Link to Trip'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Image Preview Modal */}
      {previewImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-4 shadow-2xl relative">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <ImageIcon size={16} className="text-blue-600" /> Fuel Slip Receipt Preview
              </h4>
              <button
                onClick={() => setPreviewImage(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                ✕
              </button>
            </div>
            <div className="p-4 flex items-center justify-center">
              <img
                src={previewImage}
                alt="Fuel Slip"
                className="max-h-[70vh] rounded-xl object-contain border border-slate-200"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

