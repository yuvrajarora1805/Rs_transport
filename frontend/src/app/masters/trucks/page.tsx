'use client';

import React, { useEffect, useState, useRef } from 'react';
import { Header } from '../../../components/layout/Header';
import { DataTable, Column } from '../../../components/ui/DataTable';
import { Badge } from '../../../components/ui/Badge';
import { apiFetch, formatDate, getApiBase } from '../../../lib/api';
import { Truck } from '../../../types';
import { PlusCircle, FileSpreadsheet, Upload } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function TrucksPage() {
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    async function loadTrucks() {
      try {
        const res = await apiFetch<Truck[]>('/masters/trucks');
        setTrucks(res || []);
      } catch (err) {
        console.warn('Notice while loading trucks:', err);
      } finally {
        setLoading(false);
      }
    }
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
      header: 'Profile',
      render: (row) => (
        <Link
          href={`/masters/trucks/${row.id}`}
          className="text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline"
        >
          View Ledger →
        </Link>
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
    </div>
  );
}
