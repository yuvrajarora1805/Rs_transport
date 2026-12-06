'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { getApiBase } from '../../lib/api';
import { ShieldCheck, Clock, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';

function ApproveUnlockContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const [info, setInfo] = useState<any>(null);
  const [unlockUntil, setUnlockUntil] = useState('19:00');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<'APPROVED' | 'REJECTED' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError('Missing approval token.');
      setLoading(false);
      return;
    }
    fetch(`${getApiBase()}/auth/unlock-link/${encodeURIComponent(token)}`)
      .then(async (r) => {
        if (!r.ok) {
          const d = await r.json().catch(() => ({}));
          throw new Error(d.message || 'Approval link is invalid or expired');
        }
        return r.json();
      })
      .then((data) => {
        setInfo(data);
        setUnlockUntil((data.access_end || '19:00').slice(0, 5));
        if (data.status === 'APPROVED') setResult('APPROVED');
        if (data.status === 'REJECTED') setResult('REJECTED');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token]);

  const handleAction = async (action: 'APPROVE' | 'REJECT') => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`${getApiBase()}/auth/unlock-link/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, unlockUntilTime: unlockUntil }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message || 'Action failed');
      }
      setResult(action === 'APPROVE' ? 'APPROVED' : 'REJECTED');
    } catch (err: any) {
      setError(err.message || 'Failed to process request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-lg max-w-md w-full p-6 space-y-5">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <ShieldCheck size={22} />
          </div>
          <div>
            <h1 className="font-bold text-slate-900 text-lg">Manager Access Approval</h1>
            <p className="text-xs text-slate-500">RS Transport ERP • Temporary Session Unlock</p>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-slate-500 text-center py-6">Verifying approval link...</p>
        ) : error ? (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-rose-700 text-sm">
            <AlertCircle size={18} className="shrink-0" />
            <span>{error}</span>
          </div>
        ) : result ? (
          <div className={`p-5 rounded-xl border text-center space-y-2 ${result === 'APPROVED' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
            {result === 'APPROVED' ? <CheckCircle2 className="mx-auto text-emerald-600" size={32} /> : <XCircle className="mx-auto text-rose-600" size={32} />}
            <p className="font-bold text-base">
              {result === 'APPROVED' ? `Access Unlocked for @${info?.username}` : `Request Rejected for @${info?.username}`}
            </p>
            {result === 'APPROVED' && (
              <p className="text-xs">Session active until <b>{unlockUntil}</b> IST</p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-slate-50 rounded-xl p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Manager</span>
                <span className="font-bold text-slate-900">@{info.username}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Reason</span>
                <span className="font-medium text-slate-800">{info.reason}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Default Window</span>
                <span className="font-semibold text-slate-700">{info.access_start} – {info.access_end}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Clock size={14} className="text-blue-600" /> Session Unlock Until (IST)
              </label>
              <input
                type="time"
                value={unlockUntil}
                onChange={(e) => setUnlockUntil(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleAction('REJECT')}
                className="py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <XCircle size={16} /> Reject
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleAction('APPROVE')}
                className="py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <CheckCircle2 size={16} /> Approve & Unlock
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ApproveUnlockPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading...</div>}>
      <ApproveUnlockContent />
    </Suspense>
  );
}

