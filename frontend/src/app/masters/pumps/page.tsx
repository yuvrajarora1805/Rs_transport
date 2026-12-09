'use client';

import React, { useEffect, useState } from 'react';
import { Header } from '../../../components/layout/Header';
import { DataTable, Column } from '../../../components/ui/DataTable';
import { apiFetch, formatCurrency } from '../../../lib/api';
import { Pump } from '../../../types';
import { PlusCircle } from 'lucide-react';
import Link from 'next/link';

export default function PumpsMasterPage() {
  const [pumps, setPumps] = useState<Pump[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editingPump, setEditingPump] = useState<Pump | null>(null);
  const [newName, setNewName] = useState('');
  const [newContact, setNewContact] = useState('');
  const [newOpening, setNewOpening] = useState('0');
  const [saving, setSaving] = useState(false);

  const loadPumps = async () => {
    try {
      const res = await apiFetch<Pump[]>('/masters/pumps');
      setPumps(res || []);
    } catch (err) {
      console.warn('Notice while loading pumps:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPumps();
  }, []);

  const columns: Column<Pump>[] = [
    {
      key: 'name',
      header: 'Petrol Pump Name',
      render: (row) => <span className="font-bold text-slate-900">{row.name}</span>,
    },
    { key: 'contactNo', header: 'Contact No', render: (row) => row.contactNo || (row as any).contact_no || '-' },
    {
      key: 'openingBalance',
      header: 'Opening Balance',
      render: (row) => formatCurrency(Number(row.openingBalance || (row as any).opening_balance)),
    },
    {
      key: 'totalFuel',
      header: 'Total Fuel Supplied',
      render: (row) => (
        <span className="text-amber-700 font-medium">
          {formatCurrency(Number((row as any).total_fuel || 0))}
        </span>
      ),
    },
    {
      key: 'totalPaid',
      header: 'Payments to Pump',
      render: (row) => (
        <span className="text-emerald-600 font-medium">
          {formatCurrency(Number((row as any).total_paid || 0))}
        </span>
      ),
    },
    {
      key: 'currentBalance',
      header: 'Closing Outstanding',
      render: (row) => {
        const bal = Number((row as any).current_balance || 0);
        return (
          <span className={`font-bold ${bal > 0 ? 'text-rose-600' : 'text-slate-600'}`}>
            {formatCurrency(bal)}
          </span>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setEditingPump(row);
              setNewName(row.name || '');
              setNewContact(row.contactNo || (row as any).contact_no || '');
              setNewOpening(String(row.openingBalance ?? (row as any).opening_balance ?? 0));
            }}
            className="text-xs font-semibold text-slate-600 hover:text-slate-900 hover:underline"
          >
            Edit
          </button>
          <Link
            href={`/masters/pumps/${row.id}`}
            className="text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline"
          >
            View Statement →
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="pb-12">
      <Header
        title="Petrol Pump Accounts"
        subtitle="Pump Ledgers, Fuel Debits & Disbursed Payments"
        actions={
          <button
            type="button"
            onClick={() => { setNewName(''); setNewOpening('0'); setShowAdd(true); }}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors shadow-xs"
          >
            <PlusCircle size={14} /> Add Pump
          </button>
        }
      />

      <div className="p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 w-full">
        <DataTable
          columns={columns}
          data={pumps}
          searchKey="name"
          searchPlaceholder="Search pump name..."
          emptyMessage="No petrol pumps registered"
        />
      </div>

      {(showAdd || editingPump) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h3 className="font-bold text-slate-900 text-base">
              {editingPump ? 'Edit Petrol Pump' : 'Add Petrol Pump'}
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Pump Name *</label>
                <input
                  type="text"
                  placeholder="e.g. AMIYA HP KKP"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Contact No</label>
                <input
                  type="text"
                  placeholder="Optional"
                  value={newContact}
                  onChange={(e) => setNewContact(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Opening Balance (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={newOpening}
                  onChange={(e) => setNewOpening(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => { setShowAdd(false); setEditingPump(null); }}
                className="px-4 py-2 text-sm text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!newName.trim() || saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    if (editingPump) {
                      await apiFetch(`/masters/pumps/${editingPump.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({
                          name: newName.trim(),
                          contactNo: newContact.trim() || null,
                          openingBalance: Number(newOpening || 0),
                        }),
                      });
                      setEditingPump(null);
                    } else {
                      await apiFetch('/masters/pumps', {
                        method: 'POST',
                        body: JSON.stringify({
                          name: newName.trim(),
                          contactNo: newContact.trim() || null,
                          openingBalance: Number(newOpening || 0),
                        }),
                      });
                      setShowAdd(false);
                    }
                    await loadPumps();
                  } catch (err: any) {
                    alert(err.message || 'Failed to save pump');
                  } finally {
                    setSaving(false);
                  }
                }}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50"
              >
                {saving ? 'Saving...' : editingPump ? 'Save Changes' : 'Add Pump'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

