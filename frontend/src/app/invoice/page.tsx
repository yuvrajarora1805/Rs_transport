'use client';

import React, { useState, useEffect } from 'react';
import { Header } from '../../components/layout/Header';
import { useCompany } from '../../context/CompanyContext';
import { apiFetch } from '../../lib/api';
import { Plus, Trash2, Printer } from 'lucide-react';

interface InvoiceRow {
  id: string;
  shiftingFrom: string;
  dateFrom: string;
  dateTo: string;
  rate: string;
  weight: string;
}

const fmtDisplayDate = (iso: string) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return d && m && y ? `${d}/${m}/${y}` : iso;
};

export default function InvoiceGeneratorPage() {
  const { activeCompany } = useCompany();
  const isRanbir = activeCompany.code === 'RANBIR_LOGISTICS';
  const todayIso = new Date().toISOString().split('T')[0];

  const [refNo, setRefNo] = useState('013');
  const [invoiceDate, setInvoiceDate] = useState(todayIso);
  const [partyName, setPartyName] = useState('SINDH RENEWABLE PRIVATE LTD');
  const [parties, setParties] = useState<{ id: string; name: string }[]>([]);
  const [sources, setSources] = useState<{ id: string; name: string }[]>([]);
  const [bankName, setBankName] = useState('CANARA BANK OF INDIA');
  const [accountName, setAccountName] = useState(isRanbir ? 'RANBIR LOGISTICS' : 'RS TRANSPORT COMPANY');
  const [accountNo, setAccountNo] = useState(isRanbir ? '120032428339' : '12002669206');
  const [ifscCode, setIfscCode] = useState('CNRB0002104');
  const [branchName, setBranchName] = useState('Kotkapura, Punjab – 151204');

  const [rows, setRows] = useState<InvoiceRow[]>([
    { id: 'r-1', shiftingFrom: '', dateFrom: todayIso, dateTo: todayIso, rate: '1300', weight: '' },
  ]);

  useEffect(() => {
    setAccountName(isRanbir ? 'RANBIR LOGISTICS' : 'RS TRANSPORT COMPANY');
    setAccountNo(isRanbir ? '120032428339' : '12002669206');
  }, [isRanbir]);

  useEffect(() => {
    Promise.all([
      apiFetch<any[]>('/masters/parties').catch(() => []),
      apiFetch<any[]>('/masters/sources').catch(() => []),
    ]).then(([p, s]) => {
      setParties(Array.isArray(p) ? p : []);
      setSources(Array.isArray(s) ? s : []);
    });
  }, []);

  const updateRow = (id: string, field: keyof InvoiceRow, val: string) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: val } : r)));
  };

  const totalWeight = rows.reduce((s, r) => s + (Number(r.weight) || 0), 0);
  const totalAmount = rows.reduce((s, r) => s + Math.round((Number(r.rate) || 0) * (Number(r.weight) || 0)), 0);

  return (
    <div className="pb-12 print:pb-0">
      <div className="print:hidden">
        <Header
          title="Invoice Generator"
          subtitle="Create & print formatted freight / shifting bills"
          actions={
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs"
            >
              <Printer size={14} /> Print / Save PDF
            </button>
          }
        />
      </div>

      <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-6xl mx-auto print:p-0 print:max-w-none print:space-y-0">
        {/* Editor Form (hidden when printing) */}
        <div className="print:hidden bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Ref No.</label>
              <input
                type="text"
                value={refNo}
                onChange={(e) => setRefNo(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Party / Bill To</label>
              <input
                type="text"
                list="invoice-parties-list"
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder="Enter or pick party..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm uppercase"
              />
              <datalist id="invoice-parties-list">
                {parties.map((p) => (
                  <option key={p.id} value={p.name} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 uppercase">Bill Line Items</span>
              <button
                type="button"
                onClick={() =>
                  setRows((p) => [
                    ...p,
                    { id: `r-${Date.now()}`, shiftingFrom: '', dateFrom: todayIso, dateTo: todayIso, rate: '1300', weight: '' },
                  ])
                }
                className="inline-flex items-center gap-1 px-3 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-xs font-semibold"
              >
                <Plus size={14} /> Add Row
              </button>
            </div>
            <datalist id="invoice-sources-list">
              {sources.map((s) => (
                <option key={s.id} value={s.name} />
              ))}
            </datalist>
            {rows.map((r, i) => (
              <div key={r.id} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                <span className="md:col-span-1 text-xs font-bold text-slate-500 text-center">#{i + 1}</span>
                <input
                  type="text"
                  list="invoice-sources-list"
                  placeholder="LSB Shifting From..."
                  value={r.shiftingFrom}
                  onChange={(e) => updateRow(r.id, 'shiftingFrom', e.target.value)}
                  className="md:col-span-4 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs uppercase"
                />
                <input
                  type="date"
                  value={r.dateFrom}
                  onChange={(e) => updateRow(r.id, 'dateFrom', e.target.value)}
                  className="md:col-span-2 px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                />
                <input
                  type="date"
                  value={r.dateTo}
                  onChange={(e) => updateRow(r.id, 'dateTo', e.target.value)}
                  className="md:col-span-2 px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                />
                <input
                  type="number"
                  placeholder="Rate"
                  value={r.rate}
                  onChange={(e) => updateRow(r.id, 'rate', e.target.value)}
                  className="md:col-span-1 px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                />
                <input
                  type="number"
                  step="0.01"
                  placeholder="Weight"
                  value={r.weight}
                  onChange={(e) => updateRow(r.id, 'weight', e.target.value)}
                  className="md:col-span-1 px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                />
                <button
                  type="button"
                  onClick={() => rows.length > 1 && setRows((p) => p.filter((x) => x.id !== r.id))}
                  className="md:col-span-1 p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg flex justify-center"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 pt-2 border-t border-slate-200">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Bank Name</label>
              <input type="text" value={bankName} onChange={(e) => setBankName(e.target.value)} className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs uppercase" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Account Name</label>
              <input type="text" value={accountName} onChange={(e) => setAccountName(e.target.value)} className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs uppercase" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">A/C No.</label>
              <input type="text" value={accountNo} onChange={(e) => setAccountNo(e.target.value)} className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">IFSC</label>
              <input type="text" value={ifscCode} onChange={(e) => setIfscCode(e.target.value)} className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs uppercase" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Branch</label>
              <input type="text" value={branchName} onChange={(e) => setBranchName(e.target.value)} className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs" />
            </div>
          </div>
        </div>

        {/* Printable Invoice Preview (Official Letterhead Background) */}
        <style>{`@media print { @page { size: A4; margin: 0; } body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }`}</style>
        <div
          className="relative bg-white border border-slate-300 shadow-sm print:border-0 print:shadow-none text-slate-900 overflow-hidden"
          style={{ minHeight: '1050px' }}
        >
          <img
            src={isRanbir ? '/letterhead-ranbir.png' : '/letterhead-rs.png'}
            alt="Letterhead"
            className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
          />
          <div className="relative z-10 px-10 sm:px-14 pt-48 pb-24 min-h-[1050px] print:min-h-0 print:h-[296mm] print:overflow-hidden flex flex-col justify-between">
            <div>

          {/* Ref & Date */}
          <div className="flex justify-between items-center text-xs font-bold mb-6">
            <span>REF NO. {refNo}</span>
            <span>DATE: {fmtDisplayDate(invoiceDate)}</span>
          </div>

          {/* Party Name */}
          <h2 className="text-base font-black uppercase underline underline-offset-4 mb-6">
            {partyName || 'PARTY NAME'}
          </h2>

          {/* Table */}
          <table className="w-full border-collapse border border-slate-900 text-xs mb-12">
            <thead>
              <tr className="bg-slate-50">
                <th className="border border-slate-900 p-2 text-left underline">SR.NO.</th>
                <th className="border border-slate-900 p-2 text-left underline">LSB SHIFTING FROM</th>
                <th className="border border-slate-900 p-2 text-left underline">DATE FROM</th>
                <th className="border border-slate-900 p-2 text-left underline">DATE TO</th>
                <th className="border border-slate-900 p-2 text-left underline">RATE</th>
                <th className="border border-slate-900 p-2 text-left underline">WEIGHT</th>
                <th className="border border-slate-900 p-2 text-left underline">AMOUNT</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => {
                const amt = Math.round((Number(r.rate) || 0) * (Number(r.weight) || 0));
                return (
                  <tr key={r.id}>
                    <td className="border border-slate-900 p-2 font-semibold">{idx + 1}</td>
                    <td className="border border-slate-900 p-2 font-bold uppercase underline">{r.shiftingFrom || '-'}</td>
                    <td className="border border-slate-900 p-2 font-semibold underline">{fmtDisplayDate(r.dateFrom)}</td>
                    <td className="border border-slate-900 p-2 font-semibold underline">{fmtDisplayDate(r.dateTo)}</td>
                    <td className="border border-slate-900 p-2 font-semibold underline">{r.rate || 0}</td>
                    <td className="border border-slate-900 p-2 font-semibold underline">{r.weight || 0}</td>
                    <td className="border border-slate-900 p-2 font-bold">{amt}</td>
                  </tr>
                );
              })}
              <tr>
                <td colSpan={5} className="border border-slate-900 p-2 text-center font-black underline">
                  TOTAL
                </td>
                <td className="border border-slate-900 p-2 font-black underline">{totalWeight.toFixed(2)}</td>
                <td className="border border-slate-900 p-2 font-black underline">{totalAmount}</td>
              </tr>
            </tbody>
          </table>

          {/* Footer: Bank Details & Signature */}
          </div>
          <div className="flex justify-between items-end pt-6">
            <div className="border border-slate-900 p-3 text-xs font-bold space-y-1 min-w-[260px]">
              <p className="uppercase">{bankName}</p>
              <p className="uppercase">{accountName}</p>
              <p>A/C No: {accountNo}</p>
              <p>IFSC: {ifscCode}</p>
              <p>BRANCH: {branchName}</p>
            </div>
            <div className="text-right text-xs font-bold text-blue-900 space-y-6">
              <p>For {isRanbir ? 'Ranbir Logistics' : 'RS Transport Company'}</p>
              <p>Prop.</p>
            </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}

