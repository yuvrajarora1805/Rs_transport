'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useParams } from 'next/navigation';
import { Header } from '../../../../components/layout/Header';
import { DataTable, Column } from '../../../../components/ui/DataTable';
import { StatCard } from '../../../../components/ui/StatCard';
import { apiFetch, formatCurrency, formatDate } from '../../../../lib/api';
import { CheckCircle2 } from 'lucide-react';

function PumpContent() {
  const params = useParams();
  const pumpId = params.id as string;
  const [pump, setPump] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [settleForm, setSettleForm] = useState({
    amount: '',
    date: new Date().toISOString().split('T')[0],
    description: 'Pump Payment Settlement',
  });
  const [settling, setSettling] = useState(false);

  const loadPumpDetails = async () => {
    try {
      const res = await apiFetch<any>(`/masters/pumps/${pumpId}`);
      setPump(res);
    } catch (err) {
      console.warn('Notice while loading pump details:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (pumpId) loadPumpDetails();
  }, [pumpId]);

  if (!pump) {
    return <div className="p-8 text-xs text-slate-500">Loading pump account statement...</div>;
  }

  const ledgerColumns: Column<any>[] = [
    { key: 'date', header: 'Date', render: (row) => formatDate(row.date) },
    { key: 'description', header: 'Particulars / Description' },
    {
      key: 'debit',
      header: 'Fuel Debit (₹)',
      render: (row) => (Number(row.debit) > 0 ? (
        <span className="text-amber-700 font-medium">+{formatCurrency(Number(row.debit))}</span>
      ) : '-'),
    },
    {
      key: 'credit',
      header: 'Payment Credit (₹)',
      render: (row) => (Number(row.credit) > 0 ? (
        <span className="text-emerald-700 font-medium">-{formatCurrency(Number(row.credit))}</span>
      ) : '-'),
    },
    {
      key: 'balance',
      header: 'Cumulative Balance',
      render: (row) => (
        <span className="font-bold text-slate-900">{formatCurrency(Number(row.balance))}</span>
      ),
    },
  ];

  const currentBalance = pump.ledgerEntries?.length > 0 ? Number(pump.ledgerEntries[0].balance || 0) : Number(pump.opening_balance || 0);

  return (
    <div className="pb-12">
      <Header
        title={`${pump.name} – Account Statement`}
        subtitle="Double-entry fuel ledger and disbursements reconciliation"
        actions={
          <button
            type="button"
            onClick={() => {
              setSettleForm({
                amount: currentBalance > 0 ? String(currentBalance) : '',
                date: new Date().toISOString().split('T')[0],
                description: 'Pump Payment Settlement',
              });
              setShowSettleModal(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-xs"
          >
            <CheckCircle2 size={14} /> Settle / Pay Pump
          </button>
        }
      />

      <div className="p-8 space-y-6 w-full">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard
            title="Opening Balance"
            value={formatCurrency(Number(pump.opening_balance))}
            subtitle="Initial ledger balance"
            color="slate"
          />
          <StatCard
            title="Recent Fuel Slips"
            value={pump.fuelRecords?.length || 0}
            subtitle="Recent truck fuel transactions"
            color="amber"
          />
          <StatCard
            title="Payment Slips"
            value={pump.pumpPayments?.length || 0}
            subtitle="Disbursements issued"
            color="green"
          />
        </div>

        <div>
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide mb-3">
            Transaction Ledger Entries
          </h3>
          <DataTable
            columns={ledgerColumns}
            data={pump.ledgerEntries || []}
            searchKey="description"
            searchPlaceholder="Search entry..."
            emptyMessage="No ledger entries for this pump"
          />
        </div>
      </div>

      {showSettleModal && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-lg">Settle Pump Payment</h3>
              <span className="text-xs font-semibold text-slate-500">
                Balance: <b className="text-slate-900">{formatCurrency(currentBalance)}</b>
              </span>
            </div>
            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-600">Payment Amount (₹) *</label>
                  {currentBalance > 0 && (
                    <button
                      type="button"
                      onClick={() => setSettleForm({ ...settleForm, amount: String(currentBalance) })}
                      className="text-[11px] font-semibold text-emerald-600 hover:underline"
                    >
                      Pay Full Balance (Mark Complete)
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  step="0.01"
                  value={settleForm.amount}
                  onChange={(e) => setSettleForm({ ...settleForm, amount: e.target.value })}
                  placeholder="Enter amount..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Date</label>
                <input
                  type="date"
                  value={settleForm.date}
                  onChange={(e) => setSettleForm({ ...settleForm, date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Description / Ref</label>
                <input
                  type="text"
                  value={settleForm.description}
                  onChange={(e) => setSettleForm({ ...settleForm, description: e.target.value })}
                  placeholder="e.g. NEFT / Cash / UTR..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowSettleModal(false)} className="px-4 py-2 text-sm text-slate-600">Cancel</button>
              <button
                type="button"
                disabled={settling || !settleForm.amount || Number(settleForm.amount) <= 0}
                onClick={async () => {
                  setSettling(true);
                  try {
                    await apiFetch(`/masters/pumps/${pumpId}/settle`, {
                      method: 'POST',
                      body: JSON.stringify({
                        amount: Number(settleForm.amount),
                        date: settleForm.date,
                        description: settleForm.description,
                      }),
                    });
                    setShowSettleModal(false);
                    await loadPumpDetails();
                  } catch (err: any) {
                    alert(err.message || 'Failed to settle pump payment');
                  } finally {
                    setSettling(false);
                  }
                }}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50"
              >
                {settling ? 'Recording...' : 'Record Settlement'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PumpStatementPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-slate-500">Loading statement...</div>}>
      <PumpContent />
    </Suspense>
  );
}
