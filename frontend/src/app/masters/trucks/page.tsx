'use client';

import React, { useEffect, useState, useRef } from 'react';
import { Header } from '../../../components/layout/Header';
import { DataTable, Column } from '../../../components/ui/DataTable';
import { Badge } from '../../../components/ui/Badge';
import { apiFetch, formatDate, getApiBase } from '../../../lib/api';
import { Truck, Transporter } from '../../../types';
import { PlusCircle, FileSpreadsheet, Upload, Pencil, Trash2 } from 'lucide-react';
import { ConfirmDeleteModal } from '../../../components/ui/ConfirmDeleteModal';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function TrucksPage() {
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [transporters, setTransporters] = useState<Transporter[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [editingTruck, setEditingTruck] = useState<any>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Truck | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const loadTrucks = async () => {
    try {
      const [res, trRes] = await Promise.all([
        apiFetch<Truck[]>('/masters/trucks'),
        apiFetch<Transporter[]>('/masters/transporters'),
      ]);
      setTrucks(res || []);
      setTransporters(trRes || []);
    } catch (err) {
      console.warn('Notice while loading trucks:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTrucks();
  }, []);

  const handleQuickUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('rs_token') : null;
      const res = await fetch(`${getApiBase()}/masters/trucks/reconcile/upload`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      if (!res.ok) throw new Error('Failed to parse uploaded Excel');
      router.push('/masters/trucks/reconcile');
    } catch (err: any) {
      alert(`Upload error: ${err.message || 'Could not parse Excel workbook'}`);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const columns: Column<Truck>[] = [
    {
      key: 'truckNo',
      header: 'Registration No',
      render: (row) => (
        <span className="font-bold text-slate-900 tracking-wide">
          {row.truckNo || (row as any).truck_no}
        </span>
      ),
    },
    {
      key: 'ownerName',
      header: 'Truck Owner (Malik)',
      render: (row) => row.ownerName || (row as any).owner_name || 'N/A',
    },
    {
      key: 'mobileNo',
      header: 'Mobile No',
      render: (row) => row.mobileNo || (row as any).mobile_no || '-',
    },
    {
      key: 'transporter',
      header: 'Transporter',
      render: (row) => row.transporter?.name || (row as any).transporter_name || 'Independent',
    },
    {
      key: 'capacity',
      header: 'Capacity (MT)',
      render: (row) => (row.capacity || (row as any).capacity ? `${row.capacity || (row as any).capacity} MT` : '-'),
    },
    {
      key: 'createdAt',
      header: 'Registered On',
      render: (row) => formatDate(row.createdAt || (row as any).created_at),
    },
    {
      key: 'isActive',
      header: 'Status',
      render: (row) => (
        <Badge variant={row.isActive !== false ? 'success' : 'neutral'}>
          {row.isActive !== false ? 'ACTIVE' : 'INACTIVE'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      render: (row) => (
        <div className="flex items-center gap-2">
          <Link
            href={`/masters/trucks/${row.id}`}
            className="text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline"
          >
            Ledger →
          </Link>
          <button
            type="button"
            title="Edit Truck"
            onClick={() => setEditingTruck({
              id: row.id,
              truckNo: row.truckNo || (row as any).truck_no || '',
              ownerName: row.ownerName || (row as any).owner_name || '',
              mobileNo: row.mobileNo || (row as any).mobile_no || '',
              transporterId: row.transporterId || (row as any).transporter_id || '',
              capacity: row.capacity || (row as any).capacity || '',
            })}
            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
          >
            <Pencil size={14} />
          </button>
          <button
            type="button"
            title="Delete Truck"
            onClick={() => setDeleteTarget(row)}
            className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
          >
            <Trash2 size={14} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="pb-12">
      <Header
        title="Truck Master Directory"
        subtitle="Permanent Vehicle Master, Ownership & Transporter Affiliations"
        actions={
          <div className="flex items-center gap-2">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleQuickUpload}
              accept=".xlsx,.xls"
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors shadow-xs disabled:opacity-50"
            >
              <Upload size={14} className="text-blue-600" />
              {uploading ? 'Analyzing...' : 'Upload Excel'}
            </button>
            <Link
              href="/masters/trucks/reconcile"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors shadow-xs"
            >
              <FileSpreadsheet size={14} className="text-emerald-600" /> Match Excel Data
            </Link>
            <Link
              href="/masters/trucks/new"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors shadow-xs"
            >
              <PlusCircle size={14} /> Register New Truck
            </Link>
          </div>
        }
      />

      <div className="p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 w-full">
        <DataTable
          columns={columns}
          data={trucks}
          searchKeys={['truck_no', 'owner_name', 'mobile_no', 'transporter_name', 'capacity_mt']}
          searchPlaceholder="Search truck no, owner, mobile, transporter, capacity..."
          emptyMessage="No trucks registered yet"
        />
      </div>

      {editingTruck && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="font-bold text-slate-900 text-lg">Edit Truck</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Registration No *</label>
                <input
                  type="text"
                  value={editingTruck.truckNo}
                  onChange={(e) => setEditingTruck({ ...editingTruck, truckNo: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Owner Name</label>
                <input
                  type="text"
                  value={editingTruck.ownerName}
                  onChange={(e) => setEditingTruck({ ...editingTruck, ownerName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Mobile No</label>
                <input
                  type="text"
                  value={editingTruck.mobileNo}
                  onChange={(e) => setEditingTruck({ ...editingTruck, mobileNo: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Transporter</label>
                <select
                  value={editingTruck.transporterId}
                  onChange={(e) => setEditingTruck({ ...editingTruck, transporterId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="">Independent</option>
                  {transporters.map((tr) => (
                    <option key={tr.id} value={tr.id}>{tr.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Capacity (MT)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editingTruck.capacity}
                  onChange={(e) => setEditingTruck({ ...editingTruck, capacity: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingTruck(null)} className="px-4 py-2 text-sm text-slate-600">Cancel</button>
              <button
                type="button"
                disabled={savingEdit}
                onClick={async () => {
                  setSavingEdit(true);
                  try {
                    await apiFetch(`/masters/trucks/${editingTruck.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify(editingTruck),
                    });
                    setEditingTruck(null);
                    await loadTrucks();
                  } catch (err: any) {
                    alert(err.message || 'Failed to update truck');
                  } finally {
                    setSavingEdit(false);
                  }
                }}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleteLoading(true);
          try {
            await apiFetch(`/masters/trucks/${deleteTarget.id}`, { method: 'DELETE' });
            setDeleteTarget(null);
            await loadTrucks();
          } catch (err: any) {
            alert(err.message || 'Failed to delete truck');
          } finally {
            setDeleteLoading(false);
          }
        }}
        loading={deleteLoading}
        title="Delete Truck"
        message="Are you sure you want to delete this truck? Trucks with linked dispatches, trips, or fuel records cannot be deleted."
        itemName={deleteTarget ? (deleteTarget.truckNo || (deleteTarget as any).truck_no) : undefined}
      />
    </div>
  );
}
