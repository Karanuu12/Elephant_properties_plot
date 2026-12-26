'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { LogOut, RotateCcw, Save, Check } from 'lucide-react';
import { PLOTS, STATUS_LABEL, areaLabel } from '@/config/project';
import { applyChanges } from '@/lib/applyOverrides';
import { PrimaryButton, SecondaryButton, TextButton, labelCls } from '@/components/ui/ui';

type Role = 'admin' | 'executive' | null;
const inputCls = 'field-line';
const FACINGS = ['', 'East', 'West', 'North', 'South', 'North-East', 'North-West', 'South-East', 'South-West'];

export default function AdminPage() {
  const [role, setRole] = useState<Role>(null);
  const [checked, setChecked] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [version, setVersion] = useState(0);
  const [msg, setMsg] = useState('');
  // bulk form (empty = keep existing)
  const [fStatus, setFStatus] = useState('');
  const [fArea, setFArea] = useState('');
  const [fDims, setFDims] = useState('');
  const [fFacing, setFFacing] = useState('');
  const [fRoad, setFRoad] = useState('');
  const [fCorner, setFCorner] = useState('');
  const [fRec, setFRec] = useState('');
  const [fSurname, setFSurname] = useState('');

  useEffect(() => {
    fetch('/api/auth/me').then(r => r.json()).then(j => setRole(j.role)).catch(() => {}).finally(() => setChecked(true));
    fetch('/api/plots', { cache: 'no-store' }).then(r => r.json()).then(j => { if (j.changes) { applyChanges(j.changes); setVersion(v => v + 1); } }).catch(() => {});
  }, []);

  const [busy, setBusy] = useState(false);
  const login = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy) return; setBusy(true); setLoginError('');
    try {
      const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setLoginError(j.error || 'Login failed'); return; }
      setRole(j.role); setPassword('');
    } catch { setLoginError('Could not reach the server. Please retry.'); }
    finally { setBusy(false); }
  };
  const logout = async () => { await fetch('/api/auth/login', { method: 'DELETE' }); setRole(null); };

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return PLOTS.filter(p => !t || String(p.plotNumber).includes(t) || STATUS_LABEL[p.status].toLowerCase().includes(t) || (p.primaryFacing || '').toLowerCase().includes(t));
  }, [q, version]);

  const toggle = (id: string) => setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const save = async () => {
    if (busy) return;
    if (!selected.size) { setMsg('Select at least one plot first.'); return; }
    const base: Record<string, unknown> = {};
    if (fStatus) base.status = fStatus;
    if (fArea) base.areaSqFt = Number(fArea);
    if (fDims) base.dimensions = fDims;
    if (fFacing) base.facing = fFacing;
    if (fRoad) base.roadWidthFt = Number(fRoad);
    if (fCorner !== '') base.cornerPlot = fCorner === 'true';
    if (fRec !== '') base.recommended = fRec === 'true';
    if (fSurname) base.ownerSurname = fSurname;
    if (!Object.keys(base).length) { setMsg('Fill at least one field to change.'); return; }
    const updates = [...selected].map(id => ({ id, ...base }));
    setBusy(true);
    try {
      const res = await fetch('/api/admin/plots', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ updates }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg(j.error || 'Save failed'); return; }
      if (j.changes) applyChanges(j.changes);
      setVersion(v => v + 1);
      setMsg(`Saved ${updates.length} plot${updates.length > 1 ? 's' : ''}. The live site follows within a minute.`);
    } catch { setMsg('Could not reach the server. Please retry.'); }
    finally { setBusy(false); }
  };

  const reset = async () => {
    if (!confirm('Undo ALL staff changes and go back to the plot list built into the site?')) return;
    const res = await fetch('/api/admin/reset', { method: 'POST' });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { setMsg(j.error || 'Reset failed'); return; }
    applyChanges([]);
    setVersion(v => v + 1); setMsg('All staff changes undone.');
  };

  if (!checked) return <main className="min-h-[100dvh]" aria-busy="true" aria-label="Checking login" />;
  if (!role) return (
    <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center px-5 py-10">
      <p className={labelCls}>Elephant Properties</p>
      <h1 className="mt-3 wide text-[34px]">Panel login</h1>
      <p className="mt-3 text-sm text-muted">Admin and Executive panels use the same editor. Admin additionally can reset data.</p>
      <form onSubmit={login} className="mt-6 grid gap-4">
        <div><label className={labelCls} htmlFor="adm-user">Username</label><input id="adm-user" value={username} onChange={e => setUsername(e.target.value)} autoComplete="username" className={inputCls} placeholder="admin / executive" /></div>
        <div><label className={labelCls} htmlFor="adm-pass">Password</label><input id="adm-pass" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" className={inputCls} /></div>
        {loginError && <p role="alert" className="text-[14px] text-danger">{loginError}</p>}
        <PrimaryButton disabled={busy || !username || !password}>{busy ? 'Logging in…' : 'Login'}</PrimaryButton>
      </form>
      <Link href="/" className="mt-6 text-[14px] underline underline-offset-4">Back to the map</Link>
    </main>
  );

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className={labelCls}>{role === 'admin' ? 'Admin panel' : 'Executive panel'}</p>
          <h1 className="mt-2 wide text-[34px]">Plot control</h1>
          <p className="text-sm text-muted">Select plots (tick boxes, or search then “Select shown”), fill in what should change, then Save.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/" className="flex min-h-11 items-center rounded-control bg-mist px-4 text-[14px] font-semibold">View live site</Link>
          <button onClick={logout} className="flex min-h-11 items-center gap-1.5 rounded-control bg-mist px-4 text-[14px] font-semibold"><LogOut size={15} strokeWidth={1.5} /> Logout</button>
        </div>
      </div>
      {msg && <p role="status" className="mt-4 border-y border-hairline py-3 text-[14px]">{msg}</p>}

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section aria-label="Plots">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search plot number, status, facing…" aria-label="Search plots" className={inputCls} />
          <div className="mt-2 flex flex-wrap gap-2">
            <TextButton onClick={() => setSelected(new Set(list.map(p => p.id)))}>Select shown ({list.length})</TextButton>
            <TextButton onClick={() => setSelected(new Set())}>Clear ({selected.size} selected)</TextButton>
            {role === 'admin' && <TextButton onClick={reset}><RotateCcw size={14} className="mr-1 inline" /> Reset all data</TextButton>}
          </div>
          <ul className="mt-2 divide-y divide-hairline">
            {list.map(p => (
              <li key={p.id}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 py-1">
                  <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} className="h-5 w-5 shrink-0" aria-label={`Select plot ${p.plotNumber}`} />
                  <span className="min-w-0 flex-1">
                    <span className="wide-sm text-[17px]">Plot {p.plotNumber}</span>
                    <span className="block truncate text-[13px] text-muted">{areaLabel(p)}{p.primaryFacing ? ` · ${p.primaryFacing}` : ''} · {STATUS_LABEL[p.status]}{(p as any).ownerSurname ? ` · ${(p as any).ownerSurname}` : ''}</span>
                  </span>
                  {p.recommended && <span className="rounded-[7px] bg-amber-soft px-2 py-1 text-[12px] font-semibold">Recommended</span>}
                </label>
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="Edit selected plots" className="h-fit rounded-sheet bg-surface p-5 shadow-float lg:sticky lg:top-4">
          <h2 className="wide-sm text-[22px]">Edit selected <span className="chip-num">({selected.size})</span></h2>
          <div className="mt-3 grid gap-3">
            <div><label className={labelCls} htmlFor="e-status">Status</label><select id="e-status" value={fStatus} onChange={e => setFStatus(e.target.value)} className={inputCls}><option value="">Keep as is</option><option value="available">Available</option><option value="reserved">Booked</option><option value="sold">Sold</option><option value="unknown">Unknown</option></select></div>
            <div><label className={labelCls} htmlFor="e-area">Area (sq ft)</label><input id="e-area" inputMode="numeric" value={fArea} onChange={e => setFArea(e.target.value)} placeholder="Keep as is" className={inputCls} /></div>
            <div><label className={labelCls} htmlFor="e-dims">Dimensions (e.g. 30 × 40 ft)</label><input id="e-dims" value={fDims} onChange={e => setFDims(e.target.value)} placeholder="Keep as is" className={inputCls} /></div>
            <div><label className={labelCls} htmlFor="e-facing">Facing</label><select id="e-facing" value={fFacing} onChange={e => setFFacing(e.target.value)} className={inputCls}>{FACINGS.map(f => <option key={f || 'keep'} value={f}>{f || 'Keep as is'}</option>)}</select></div>
            <div><label className={labelCls} htmlFor="e-road">Road width (ft)</label><input id="e-road" inputMode="numeric" value={fRoad} onChange={e => setFRoad(e.target.value)} placeholder="Keep as is" className={inputCls} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className={labelCls} htmlFor="e-corner">Corner plot</label><select id="e-corner" value={fCorner} onChange={e => setFCorner(e.target.value)} className={inputCls}><option value="">Keep as is</option><option value="true">Yes</option><option value="false">No</option></select></div>
              <div><label className={labelCls} htmlFor="e-rec">Recommended</label><select id="e-rec" value={fRec} onChange={e => setFRec(e.target.value)} className={inputCls}><option value="">Keep as is</option><option value="true">Yes</option><option value="false">No</option></select></div>
            </div>
            <div><label className={labelCls} htmlFor="e-surname">Booked owner surname (staff only)</label><input id="e-surname" value={fSurname} onChange={e => setFSurname(e.target.value)} placeholder="Keep as is" className={inputCls} /></div>
          </div>
          <PrimaryButton onClick={save} disabled={busy || !selected.size} className="mt-6">{busy ? 'Saving…' : `Save${selected.size ? ` to ${selected.size} plot${selected.size > 1 ? 's' : ''}` : ''}`}</PrimaryButton>
          <p className="mt-3 flex items-start gap-1.5 text-[12px] leading-relaxed text-muted"><Check size={13} className="mt-0.5 shrink-0" /> Changes are saved for everyone and show on the live site within a minute.</p>
        </section>
      </div>
    </main>
  );
}
