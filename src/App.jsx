import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus, Settings as SettingsIcon, FileText, Send, Check, X, Trash2,
  AlertCircle, RefreshCw, Copy, Truck, Package, Users, Gauge,
  ChevronRight, Database, Loader2, UserCheck
} from 'lucide-react';

// ---------- storage ----------
const KEYS = {
  settings: 'scaleTicket.settings',
  customers: 'scaleTicket.customers',
  products: 'scaleTicket.products',
  operators: 'scaleTicket.operators',
  tickets: 'scaleTicket.tickets',
};

function loadJSON(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
}
function saveJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}

const DEFAULT_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbyj1Req6QBGdg1185dwByU9AaoQ2qgVBUIxx1ZALTj0gqdvGqPZ-a2N3GxAfezVvcLmZw/exec';

const DEFAULT_SETTINGS = {
  webhookUrl: DEFAULT_WEBHOOK_URL,
  currency: '$',
  nextTicketNumber: 1001,
  yardName: '',
};

async function sendToSheet(url, payload) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
    redirect: 'follow',
  });
  const text = await res.text();
  try { return JSON.parse(text); }
  catch { throw new Error('Bad response from sheet: ' + text.slice(0, 100)); }
}

const cls = (...a) => a.filter(Boolean).join(' ');

function Field({ label, children, hint, span = 1 }) {
  const spanCls = span === 2 ? 'sm:col-span-2' : span === 3 ? 'sm:col-span-3' : '';
  const hintColor =
    typeof hint === 'string' && hint.startsWith('⚠') ? 'text-red-400' :
    typeof hint === 'string' && hint.startsWith('✓') ? 'text-emerald-500' :
    'text-stone-500';
  return (
    <label className={cls('flex flex-col gap-1.5', spanCls)}>
      <span className="text-[10px] uppercase tracking-[0.12em] text-stone-400 font-medium">{label}</span>
      {children}
      {hint && <span className={cls('text-[11px]', hintColor)}>{hint}</span>}
    </label>
  );
}

function Input({ className = '', mono = false, ...p }) {
  return <input {...p} className={cls(
    'bg-stone-900 border border-stone-700 rounded px-3 py-2.5 text-stone-100',
    'focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30',
    'placeholder:text-stone-600 transition-colors',
    mono && 'font-mono tabular-nums', className
  )} />;
}

function Select({ className = '', ...p }) {
  return <select {...p} className={cls(
    'bg-stone-900 border border-stone-700 rounded px-3 py-2.5 text-stone-100',
    'focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30', className
  )} />;
}

function Btn({ variant = 'primary', className = '', children, ...p }) {
  const styles = {
    primary: 'bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold',
    ghost: 'bg-stone-800 hover:bg-stone-700 text-stone-100 border border-stone-700',
    danger: 'bg-stone-800 hover:bg-red-950 text-red-300 border border-stone-700 hover:border-red-900',
  };
  return <button {...p} className={cls(
    'px-4 py-2.5 rounded text-sm transition-colors flex items-center justify-center gap-2',
    'disabled:opacity-40 disabled:cursor-not-allowed', styles[variant], className
  )}>{children}</button>;
}

function Badge({ tone = 'neutral', children }) {
  const tones = {
    neutral: 'bg-stone-800 text-stone-300 border-stone-700',
    ok: 'bg-emerald-950/60 text-emerald-300 border-emerald-900',
    warn: 'bg-amber-950/60 text-amber-300 border-amber-900',
    err: 'bg-red-950/60 text-red-300 border-red-900',
  };
  return <span className={cls('px-2 py-0.5 rounded text-[10px] uppercase tracking-wider border font-mono', tones[tone])}>{children}</span>;
}

// ============================================================
//                          MAIN APP
// ============================================================
export default function App() {
  const [view, setView] = useState('entry');
  const [loading, setLoading] = useState(true);

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [operators, setOperators] = useState([]);
  const [tickets, setTickets] = useState([]);

  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const showToast = (msg, tone = 'neutral') => {
    setToast({ msg, tone });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    const saved = loadJSON(KEYS.settings, DEFAULT_SETTINGS);
    const loadedSettings = { ...DEFAULT_SETTINGS, ...saved, webhookUrl: DEFAULT_WEBHOOK_URL };
    setSettings(loadedSettings);
    saveJSON(KEYS.settings, loadedSettings);
    setCustomers(loadJSON(KEYS.customers, []));
    setProducts(loadJSON(KEYS.products, []));
    setOperators(loadJSON(KEYS.operators, []));
    setTickets(loadJSON(KEYS.tickets, []));
    setLoading(false);

    if (loadedSettings.webhookUrl) {
      sendToSheet(loadedSettings.webhookUrl, { action: 'nextNumber' })
        .then(r => {
          if (r && typeof r.next === 'number' && r.next > loadedSettings.nextTicketNumber) {
            const updated = { ...loadedSettings, nextTicketNumber: r.next };
            setSettings(updated);
            saveJSON(KEYS.settings, updated);
          }
        }).catch(() => {});

      sendToSheet(loadedSettings.webhookUrl, { action: 'getLists' })
        .then(r => {
          if (r && r.success) {
            setCustomers(r.customers || []);
            saveJSON(KEYS.customers, r.customers || []);
            setProducts(r.products || []);
            saveJSON(KEYS.products, r.products || []);
            setOperators(r.operators || []);
            saveJSON(KEYS.operators, r.operators || []);
          }
        }).catch(() => {});
    }
  }, []);

  const persistSettings = (s) => { setSettings(s); saveJSON(KEYS.settings, s); };
  const persistCustomers = (c) => {
    setCustomers(c); saveJSON(KEYS.customers, c);
    if (settings.webhookUrl) {
      sendToSheet(settings.webhookUrl, { action: 'saveCustomers', customers: c })
        .catch(() => showToast('Customers saved locally — sheet unreachable', 'warn'));
    }
  };
  const persistProducts = (p) => {
    setProducts(p); saveJSON(KEYS.products, p);
    if (settings.webhookUrl) {
      sendToSheet(settings.webhookUrl, { action: 'saveProducts', products: p })
        .catch(() => showToast('Products saved locally — sheet unreachable', 'warn'));
    }
  };
  const persistOperators = (o) => {
    setOperators(o); saveJSON(KEYS.operators, o);
    if (settings.webhookUrl) {
      sendToSheet(settings.webhookUrl, { action: 'saveOperators', operators: o })
        .catch(() => showToast('Operators saved locally — sheet unreachable', 'warn'));
    }
  };
  const persistTickets = (t) => { setTickets(t); saveJSON(KEYS.tickets, t); };

  const saveTicket = async (ticket) => {
    const finalTicket = {
      ...ticket,
      id: `t_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      savedAt: new Date().toISOString(),
      synced: false, syncError: null,
    };
    const updated = [finalTicket, ...tickets];
    persistTickets(updated);

    if (settings.webhookUrl) {
      try {
        const result = await sendToSheet(settings.webhookUrl, { ...finalTicket, yardName: settings.yardName });
        if (result && result.success === false) {
          const msg = result.message || result.error || 'Rejected';
          persistTickets(updated.map(t => t.id === finalTicket.id ? { ...t, syncError: msg } : t));
          showToast(msg, 'err');
          return;
        }
        persistTickets(updated.map(t => t.id === finalTicket.id ? { ...t, synced: true } : t));
        persistSettings({ ...settings, nextTicketNumber: Number(ticket.ticketNumber) + 1 });
        showToast(`Ticket #${finalTicket.ticketNumber} saved and sent`, 'ok');
      } catch (err) {
        persistTickets(updated.map(t => t.id === finalTicket.id ? { ...t, syncError: String(err.message || err) } : t));
        persistSettings({ ...settings, nextTicketNumber: Number(ticket.ticketNumber) + 1 });
        showToast(`Ticket #${finalTicket.ticketNumber} saved locally — sync failed`, 'warn');
      }
    }
  };

  const retrySync = async (id) => {
    const t = tickets.find(x => x.id === id);
    if (!t || !settings.webhookUrl) return;
    try {
      const r = await sendToSheet(settings.webhookUrl, { ...t, yardName: settings.yardName });
      if (r && r.success === false) {
        persistTickets(tickets.map(x => x.id === id ? { ...x, syncError: r.message || r.error } : x));
        showToast(r.message || r.error, 'err');
        return;
      }
      persistTickets(tickets.map(x => x.id === id ? { ...x, synced: true, syncError: null } : x));
      showToast(`Ticket #${t.ticketNumber} synced`, 'ok');
    } catch { showToast(`Still can't reach sheet`, 'err'); }
  };

  const retryAll = async () => {
    for (const t of tickets.filter(t => !t.synced)) await retrySync(t.id);
  };

  const deleteTicket = (id) => persistTickets(tickets.filter(t => t.id !== id));
  const pendingCount = tickets.filter(t => !t.synced).length;

  if (loading) {
    return <div className="min-h-screen bg-stone-950 text-stone-400 flex items-center justify-center font-mono text-sm">
      <Loader2 className="animate-spin mr-2" size={16} /> loading…
    </div>;
  }

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100" style={{ fontFamily: "'IBM Plex Sans', system-ui, sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap');
        .font-mono { font-family: 'IBM Plex Mono', ui-monospace, monospace; }
      `}</style>

      <header className="border-b border-stone-800 bg-stone-950/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-amber-500 flex items-center justify-center">
              <Gauge className="text-stone-950" size={20} strokeWidth={2.5} />
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-stone-500">Weighbridge</div>
              <div className="text-lg font-semibold leading-tight">{settings.yardName || 'Scale Tickets'}</div>
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <NavTab active={view === 'entry'} onClick={() => setView('entry')} icon={<Plus size={16} />}>New</NavTab>
            <NavTab active={view === 'history'} onClick={() => setView('history')} icon={<FileText size={16} />} badge={pendingCount}>History</NavTab>
            <NavTab active={view === 'settings'} onClick={() => setView('settings')} icon={<SettingsIcon size={16} />}>Setup</NavTab>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24">
        {view === 'entry' && (
          <EntryView settings={settings}
            customers={customers} setCustomers={persistCustomers}
            products={products} setProducts={persistProducts}
            operators={operators} setOperators={persistOperators}
            onSave={saveTicket} />
        )}
        {view === 'history' && (
          <HistoryView tickets={tickets} settings={settings}
            onRetry={retrySync} onRetryAll={retryAll} onDelete={deleteTicket} />
        )}
        {view === 'settings' && (
          <SettingsView settings={settings} setSettings={persistSettings}
            customers={customers} setCustomers={persistCustomers}
            products={products} setProducts={persistProducts}
            operators={operators} setOperators={persistOperators}
            onTestSync={async () => {
              try {
                const r = await sendToSheet(settings.webhookUrl, {
                  ticketNumber: 'TEST', date: new Date().toISOString(),
                  customer: 'TEST', truckUnit: 'TEST', operator: 'TEST', product: 'TEST',
                  weight: 0, rate: 0, total: 0, hauling: false, haulRate: 0,
                  notes: 'Test', yardName: settings.yardName,
                });
                if (r && r.success === false) showToast('Test failed: ' + (r.message || r.error), 'err');
                else showToast('Test sent', 'ok');
              } catch (e) { showToast('Test failed: ' + e.message, 'err'); }
            }}
            onRefreshLists={async () => {
              try {
                const r = await sendToSheet(settings.webhookUrl, { action: 'getLists' });
                if (r && r.success) {
                  setCustomers(r.customers || []); saveJSON(KEYS.customers, r.customers || []);
                  setProducts(r.products || []); saveJSON(KEYS.products, r.products || []);
                  setOperators(r.operators || []); saveJSON(KEYS.operators, r.operators || []);
                  showToast(`Refreshed: ${r.customers.length} customers, ${r.products.length} products, ${r.operators.length} operators`, 'ok');
                } else showToast('Refresh failed', 'err');
              } catch (e) { showToast('Refresh failed: ' + e.message, 'err'); }
            }} />
        )}
      </main>

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30">
          <div className={cls(
            'px-4 py-2.5 rounded shadow-lg border text-sm font-medium flex items-center gap-2',
            toast.tone === 'ok' && 'bg-emerald-950 border-emerald-800 text-emerald-200',
            toast.tone === 'warn' && 'bg-amber-950 border-amber-800 text-amber-200',
            toast.tone === 'err' && 'bg-red-950 border-red-800 text-red-200',
            toast.tone === 'neutral' && 'bg-stone-800 border-stone-700 text-stone-200',
          )}>
            {toast.tone === 'ok' && <Check size={16} />}
            {toast.tone === 'warn' && <AlertCircle size={16} />}
            {toast.tone === 'err' && <X size={16} />}
            {toast.msg}
          </div>
        </div>
      )}
    </div>
  );
}

function NavTab({ active, onClick, icon, children, badge }) {
  return <button onClick={onClick} className={cls(
    'relative px-3 sm:px-4 py-2 rounded text-sm flex items-center gap-2 transition-colors',
    active ? 'bg-stone-800 text-amber-400' : 'text-stone-400 hover:text-stone-100 hover:bg-stone-900'
  )}>
    {icon}<span className="hidden sm:inline">{children}</span>
    {badge > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-amber-500 text-stone-950 text-[10px] font-bold flex items-center justify-center px-1">{badge}</span>}
  </button>;
}

// ============================================================
//                        ENTRY VIEW
// ============================================================
function EntryView({ settings, customers, setCustomers, products, setProducts, operators, setOperators, onSave }) {
  const [form, setForm] = useState(() => ({
    ticketNumber: String(settings.nextTicketNumber),
    date: nowLocal(),
    customer: '', truckUnit: '', operator: '', product: '',
    weight: '', rate: '', notes: '',
    hauling: false, haulRate: '',
  }));
  const [dupeCheck, setDupeCheck] = useState({ status: 'idle', message: '' });

  useEffect(() => {
    setForm(f => ({ ...f, ticketNumber: String(settings.nextTicketNumber) }));
  }, [settings.nextTicketNumber]);

  // Auto-fill product rate
  useEffect(() => {
    if (!form.product) return;
    const prod = products.find(p => p.name === form.product);
    if (prod && !form.rate) setForm(f => ({ ...f, rate: String(prod.defaultRate) }));
    // eslint-disable-next-line
  }, [form.product]);

  // Auto-fill customer haul rate when customer changes (don't overwrite manual edits)
  useEffect(() => {
    if (!form.customer) return;
    const cust = customers.find(c => c.name === form.customer);
    if (cust && !form.haulRate) {
      setForm(f => ({ ...f, haulRate: String(cust.haulRate || 0) }));
    }
    // eslint-disable-next-line
  }, [form.customer]);

  // Live duplicate check
  useEffect(() => {
    if (!settings.webhookUrl || !form.ticketNumber) {
      setDupeCheck({ status: 'idle', message: '' });
      return;
    }
    setDupeCheck({ status: 'checking', message: '' });
    const handle = setTimeout(async () => {
      try {
        const r = await sendToSheet(settings.webhookUrl, { action: 'check', ticketNumber: form.ticketNumber });
        if (r && r.exists) setDupeCheck({ status: 'duplicate', message: `Ticket #${form.ticketNumber} already in sheet` });
        else setDupeCheck({ status: 'ok', message: '' });
      } catch { setDupeCheck({ status: 'idle', message: '' }); }
    }, 500);
    return () => clearTimeout(handle);
  }, [form.ticketNumber, settings.webhookUrl]);

  const weight = Number(form.weight) || 0;
  const rate = Number(form.rate) || 0;
  const haulRate = Number(form.haulRate) || 0;
  const tonnes = weight / 1000;
  const productTotal = tonnes * rate;
  const haulTotal = form.hauling ? tonnes * haulRate : 0;
  const total = productTotal + haulTotal;
  const canSave = form.ticketNumber && form.customer && form.operator && form.product && weight > 0 && dupeCheck.status !== 'duplicate';

  const submit = async (e) => {
    e.preventDefault();
    if (!canSave) return;
    await onSave({ ...form, weight, rate, haulRate, total });
    setForm({
      ticketNumber: String(Number(form.ticketNumber) + 1),
      date: nowLocal(),
      customer: '', truckUnit: '', operator: form.operator, product: '',
      weight: '', rate: '', notes: '',
      hauling: false, haulRate: '',
    });
  };

  const addCustomer = () => {
    const name = prompt('New customer name:');
    if (!name) return;
    setCustomers([...customers, { id: Date.now(), name: name.trim(), haulRate: 0 }]);
    setForm(f => ({ ...f, customer: name.trim() }));
  };
  const addProduct = () => {
    const name = prompt('New product name:');
    if (!name) return;
    const rateStr = prompt(`Rate for "${name}" (${settings.currency} per tonne):`);
    setProducts([...products, { id: Date.now(), name: name.trim(), defaultRate: Number(rateStr) || 0 }]);
    setForm(f => ({ ...f, product: name.trim() }));
  };
  const addOperator = () => {
    const name = prompt('New operator name:');
    if (!name) return;
    setOperators([...operators, { id: Date.now(), name: name.trim() }]);
    setForm(f => ({ ...f, operator: name.trim() }));
  };

  return (
    <form onSubmit={submit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <section className="lg:col-span-2 space-y-6">
        <Card title="Ticket" icon={<FileText size={14} />}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Ticket #" hint={
              dupeCheck.status === 'duplicate' ? '⚠ ' + dupeCheck.message :
              dupeCheck.status === 'checking' ? 'checking…' :
              dupeCheck.status === 'ok' ? '✓ available' : null
            }>
              <Input mono value={form.ticketNumber}
                onChange={e => setForm({ ...form, ticketNumber: e.target.value })}
                placeholder="1001"
                className={dupeCheck.status === 'duplicate' ? 'border-red-700 focus:border-red-500 focus:ring-red-500/30' : ''} />
            </Field>
            <Field label="Date / Time" span={2}>
              <Input type="datetime-local" value={form.date}
                onChange={e => setForm({ ...form, date: e.target.value })} />
            </Field>
          </div>
        </Card>

        <Card title="Parties" icon={<Users size={14} />}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Customer">
              <Select value={form.customer} onChange={e => {
                if (e.target.value === '__new__') { addCustomer(); return; }
                setForm({ ...form, customer: e.target.value, haulRate: '' });
              }}>
                <option value="">— select —</option>
                {customers.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                <option value="__new__">+ add new customer…</option>
              </Select>
            </Field>
            <Field label="Truck Unit #">
              <Input mono value={form.truckUnit}
                onChange={e => setForm({ ...form, truckUnit: e.target.value.toUpperCase() })}
                placeholder="e.g. 412" />
            </Field>
            <Field label="Operator">
              <Select value={form.operator} onChange={e => {
                if (e.target.value === '__new__') { addOperator(); return; }
                setForm({ ...form, operator: e.target.value });
              }}>
                <option value="">— select —</option>
                {operators.map(o => <option key={o.id} value={o.name}>{o.name}</option>)}
                <option value="__new__">+ add new operator…</option>
              </Select>
            </Field>
            <Field label="Product">
              <Select value={form.product} onChange={e => {
                if (e.target.value === '__new__') { addProduct(); return; }
                const p = products.find(x => x.name === e.target.value);
                setForm({ ...form, product: e.target.value, rate: p ? String(p.defaultRate) : form.rate });
              }}>
                <option value="">— select —</option>
                {products.map(p => (
                  <option key={p.id} value={p.name}>{p.name} — {settings.currency}{p.defaultRate}/tonne</option>
                ))}
                <option value="__new__">+ add new product…</option>
              </Select>
            </Field>
          </div>
        </Card>

        <Card title="Load weight" icon={<Truck size={14} />}>
          <Field label="Weight from loader scale (kg)">
            <Input mono type="number" step="0.01" inputMode="decimal"
              value={form.weight} onChange={e => setForm({ ...form, weight: e.target.value })}
              placeholder="0" className="text-2xl py-3" />
          </Field>
        </Card>

        <Card title="Notes" icon={<FileText size={14} />}>
          <Input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}
            placeholder="Optional — PO #, comments, etc." />
        </Card>
      </section>

      <aside className="lg:col-span-1">
        <div className="lg:sticky lg:top-24 space-y-4">
          <Card title="Billing" icon={<Database size={14} />}>
            <div className="space-y-3">
              <Field label={`Product rate (${settings.currency} / tonne)`}>
                <Input mono type="number" step="0.01" inputMode="decimal"
                  value={form.rate} onChange={e => setForm({ ...form, rate: e.target.value })}
                  placeholder="0.00" />
              </Field>

              {/* Hauling toggle */}
              <label className="flex items-center gap-3 py-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.hauling}
                  onChange={e => setForm({ ...form, hauling: e.target.checked })}
                  className="w-4 h-4 accent-amber-500"
                />
                <span className="text-sm text-stone-200 font-medium">Add hauling charge</span>
              </label>

              {form.hauling && (
                <Field label={`Haul rate (${settings.currency} / tonne)`}>
                  <Input mono type="number" step="0.01" inputMode="decimal"
                    value={form.haulRate}
                    onChange={e => setForm({ ...form, haulRate: e.target.value })}
                    placeholder="0.00" />
                </Field>
              )}

              <div className="pt-3 border-t border-stone-800 space-y-1.5">
                {weight > 0 && rate > 0 && (
                  <div className="flex justify-between text-xs text-stone-400 font-mono">
                    <span>Product</span>
                    <span>{settings.currency}{productTotal.toFixed(2)}</span>
                  </div>
                )}
                {form.hauling && weight > 0 && haulRate > 0 && (
                  <div className="flex justify-between text-xs text-stone-400 font-mono">
                    <span>Hauling</span>
                    <span>{settings.currency}{haulTotal.toFixed(2)}</span>
                  </div>
                )}
                <div className="text-[10px] uppercase tracking-[0.12em] text-stone-400 mt-2">Total</div>
                <div className="font-mono tabular-nums text-3xl text-amber-400">
                  {settings.currency}{total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                {weight > 0 && (
                  <div className="text-[11px] text-stone-500 font-mono mt-1">
                    {tonnes.toFixed(3)} t
                  </div>
                )}
              </div>
            </div>
          </Card>

          <Btn type="submit" disabled={!canSave} className="w-full py-3 text-base">
            <Send size={16} /> Save & send to sheet
          </Btn>

          <div className="text-[11px] text-stone-500 px-1 leading-relaxed">
            Tickets save locally first. If the sheet is unreachable they queue in History.
          </div>
        </div>
      </aside>
    </form>
  );
}

function Card({ title, icon, children }) {
  return (
    <section className="bg-stone-900/40 border border-stone-800 rounded-lg">
      <div className="px-5 pt-4 pb-3 flex items-center gap-2 text-stone-400">
        {icon}
        <h2 className="text-[11px] uppercase tracking-[0.18em] font-semibold">{title}</h2>
      </div>
      <div className="px-5 pb-5">{children}</div>
    </section>
  );
}

// ============================================================
//                       HISTORY VIEW
// ============================================================
function HistoryView({ tickets, settings, onRetry, onRetryAll, onDelete }) {
  const pending = tickets.filter(t => !t.synced);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-semibold">History</h2>
          <div className="text-sm text-stone-500 mt-0.5">
            {tickets.length} ticket{tickets.length !== 1 ? 's' : ''}
            {pending.length > 0 && <> — <span className="text-amber-400">{pending.length} unsynced</span></>}
          </div>
        </div>
        {pending.length > 0 && settings.webhookUrl && (
          <Btn variant="ghost" onClick={onRetryAll}><RefreshCw size={14} /> Retry all</Btn>
        )}
      </div>

      {tickets.length === 0 ? (
        <div className="text-center py-20 text-stone-500">
          <FileText size={32} className="mx-auto mb-3 opacity-40" />No tickets yet.
        </div>
      ) : (
        <div className="border border-stone-800 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-stone-900 text-stone-400 text-[10px] uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 text-left">Ticket</th>
                  <th className="px-4 py-3 text-left">Customer</th>
                  <th className="px-4 py-3 text-left hidden md:table-cell">Operator</th>
                  <th className="px-4 py-3 text-left hidden md:table-cell">Product</th>
                  <th className="px-4 py-3 text-right">Weight</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800">
                {tickets.map(t => (
                  <tr key={t.id} className="hover:bg-stone-900/60 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-mono text-amber-400 font-semibold">#{t.ticketNumber}</div>
                      <div className="text-[11px] text-stone-500 font-mono">{formatShortDate(t.date)}</div>
                    </td>
                    <td className="px-4 py-3">{t.customer}</td>
                    <td className="px-4 py-3 text-stone-300 hidden md:table-cell">{t.operator || '—'}</td>
                    <td className="px-4 py-3 text-stone-300 hidden md:table-cell">
                      {t.product}{t.hauling && <span className="text-amber-400 ml-1">+haul</span>}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-right text-stone-300">
                      {Number(t.weight ?? 0).toLocaleString()} <span className="text-stone-500 text-xs">kg</span>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-right text-stone-100 font-semibold">
                      {settings.currency}{Number(t.total).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {t.synced ? <Badge tone="ok">synced</Badge>
                        : t.syncError ? <Badge tone="err">failed</Badge>
                          : <Badge tone="warn">pending</Badge>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {!t.synced && settings.webhookUrl && (
                          <button onClick={() => onRetry(t.id)}
                            className="p-1.5 rounded hover:bg-stone-800 text-stone-400 hover:text-amber-400" title="Retry">
                            <RefreshCw size={14} />
                          </button>
                        )}
                        <button onClick={() => { if (confirm(`Delete ticket #${t.ticketNumber}?`)) onDelete(t.id); }}
                          className="p-1.5 rounded hover:bg-stone-800 text-stone-500 hover:text-red-400" title="Delete">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
//                       SETTINGS VIEW
// ============================================================
function SettingsView({ settings, setSettings, customers, setCustomers, products, setProducts, operators, setOperators, onTestSync, onRefreshLists }) {
  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-semibold">Setup</h2>
        <div className="text-sm text-stone-500 mt-1">Manage lists and connection.</div>
      </div>

      <Card title="Connection" icon={<Database size={14} />}>
        <div className="space-y-3">
          <Field label="Apps Script Web App URL">
            <Input value={settings.webhookUrl} disabled className="font-mono text-xs opacity-60" />
          </Field>
          <div className="flex flex-wrap gap-2">
            {settings.webhookUrl && <Btn variant="ghost" onClick={onTestSync}><Send size={14} /> Send a test row</Btn>}
            {settings.webhookUrl && <Btn variant="ghost" onClick={onRefreshLists}><RefreshCw size={14} /> Refresh lists from sheet</Btn>}
          </div>
        </div>
      </Card>

      <Card title="General" icon={<SettingsIcon size={14} />}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label="Yard / Site name" span={2}>
            <Input value={settings.yardName} onChange={e => setSettings({ ...settings, yardName: e.target.value })} placeholder="e.g. North Yard" />
          </Field>
          <Field label="Currency">
            <Input value={settings.currency} onChange={e => setSettings({ ...settings, currency: e.target.value })} mono />
          </Field>
          <Field label="Next ticket #">
            <Input mono type="number" value={settings.nextTicketNumber}
              onChange={e => setSettings({ ...settings, nextTicketNumber: Number(e.target.value) || 1001 })} />
          </Field>
        </div>
      </Card>

      <ListEditor title="Customers" icon={<Users size={14} />}
        items={customers} onChange={setCustomers}
        schema={[
          { key: 'name', label: 'Name', type: 'text', placeholder: 'Acme Contracting' },
          { key: 'haulRate', label: `Haul rate (${settings.currency}/t)`, type: 'number', placeholder: '0' },
        ]}
        newItem={() => ({ id: Date.now(), name: '', haulRate: 0 })}
      />

      <ListEditor title="Products & rates" icon={<Package size={14} />}
        items={products} onChange={setProducts}
        schema={[
          { key: 'name', label: 'Name', type: 'text', placeholder: 'Crushed stone' },
          { key: 'defaultRate', label: `Rate (${settings.currency}/tonne)`, type: 'number', placeholder: '22.00' },
        ]}
        newItem={() => ({ id: Date.now(), name: '', defaultRate: 0 })}
      />

      <ListEditor title="Operators" icon={<UserCheck size={14} />}
        items={operators} onChange={setOperators}
        schema={[{ key: 'name', label: 'Name', type: 'text', placeholder: 'John Doe' }]}
        newItem={() => ({ id: Date.now(), name: '' })}
      />

      <div className="text-[11px] text-stone-500 px-1 leading-relaxed">
        Customer addresses, emails, and last invoice numbers are managed directly in the Google Sheet's Customers tab.
        After editing them in the sheet, hit "Refresh lists from sheet" to pull updates.
      </div>
    </div>
  );
}

function ListEditor({ title, icon, items, onChange, schema, newItem }) {
  const update = (i, key, val) => {
    const next = items.slice();
    const isNum = key === 'defaultRate' || key === 'haulRate';
    next[i] = { ...next[i], [key]: isNum ? Number(val) || 0 : val };
    onChange(next);
  };
  const remove = (i) => onChange(items.filter((_, idx) => idx !== i));
  const add = () => onChange([...items, newItem()]);

  return (
    <Card title={title} icon={icon}>
      <div className="space-y-2">
        {items.length === 0 && (
          <div className="text-sm text-stone-500 py-4 text-center border border-dashed border-stone-800 rounded">
            None yet. Add your first.
          </div>
        )}
        {items.map((item, i) => (
          <div key={item.id} className="grid gap-2 items-end" style={{ gridTemplateColumns: `repeat(${schema.length}, minmax(0, 1fr)) auto` }}>
            {schema.map(field => (
              <div key={field.key} className="flex flex-col gap-1">
                {i === 0 && <span className="text-[10px] uppercase tracking-[0.12em] text-stone-500">{field.label}</span>}
                <Input type={field.type} value={item[field.key] ?? ''}
                  onChange={e => update(i, field.key, e.target.value)}
                  placeholder={field.placeholder} mono={field.type === 'number'} />
              </div>
            ))}
            <button onClick={() => remove(i)}
              className="p-2.5 rounded border border-stone-800 text-stone-500 hover:text-red-400 hover:border-red-900" title="Remove">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
        <button onClick={add}
          className="mt-2 w-full py-2 rounded border border-dashed border-stone-700 text-stone-400 hover:text-amber-400 hover:border-amber-700 text-sm flex items-center justify-center gap-2">
          <Plus size={14} /> Add
        </button>
      </div>
    </Card>
  );
}

function nowLocal() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}
function formatShortDate(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  } catch { return iso; }
}
