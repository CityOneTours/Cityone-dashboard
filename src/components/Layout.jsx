import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Compass, LogOut, Menu, Search, Volume2, VolumeX, X } from 'lucide-react';
import { GROUPS, NAV } from '../lib/nav';
import { navAllowed } from '../lib/permissions';
import { useDB, useNotificationChime, useReminderEngine } from '../lib/store';
import { setSoundMuted, soundMuted } from '../lib/sound';
import { useNow } from '../lib/tasks';
import TaskAlerts from './TaskAlerts';
import { Badge, useConfirm } from '../lib/ui';
import { clsx, timeAgo } from '../lib/utils';
import { resolveMedia } from './Img';

function GlobalSearch() {
  const { db } = useDB();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef();
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const results = useMemo(() => {
    const n = q.trim().toLowerCase();
    if (n.length < 2) return [];
    const has = (...v) => v.some((x) => String(x || '').toLowerCase().includes(n));
    const out = [];
    db.costings.forEach((c) => has(c.opNo, c.token, c.customer) && out.push({ type: 'Costing', title: `${c.opNo} · ${c.customer}`, sub: c.token, to: `/costing/${c.id}` }));
    db.invoices.forEach((i) => has(i.invoiceNo, i.billNo, i.opNo, i.token, i.customer) && out.push({ type: 'Invoice', title: `${i.invoiceNo} · ${i.customer}`, sub: `${i.opNo} · ${i.token}`, to: '/invoices', state: { open: i.id } }));
    db.confirmed.forEach((c) => has(c.opNo, c.token, c.customer) && out.push({ type: 'Confirmed', title: `${c.opNo} · ${c.customer}`, sub: c.token, to: '/confirmed' }));
    const seen = new Set();
    db.operations.forEach((o) => {
      if (has(o.opNo, o.token, o.clientName) && !seen.has(o.opNo)) {
        seen.add(o.opNo);
        out.push({ type: 'Operations', title: `${o.opNo} · ${o.clientName}`, sub: o.token, to: '/operations', state: { op: o.opNo } });
      }
    });
    db.enquiries.forEach((e) => has(e.name, e.phone, e.email) && out.push({ type: 'Enquiry', title: e.name, sub: e.phone, to: '/enquiries' }));
    return out.slice(0, 8);
  }, [q, db]);

  const go = (r) => {
    nav(r.to, { state: r.state });
    setOpen(false);
    setQ('');
  };
  return (
    <div className="gsearch" ref={ref}>
      <Search size={16} />
      <input
        placeholder="Find by token, operation no. or customer…"
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        aria-label="Global search"
      />
      {open && q.trim().length >= 2 && (
        <div className="dropdown gsearch-results">
          {results.length === 0 && <p className="muted-text pad">No matching records.</p>}
          {results.map((r, i) => (
            <button key={i} className="result" onClick={() => go(r)}>
              <Badge tone="blue">{r.type}</Badge>
              <span><strong>{r.title}</strong><small>{r.sub}</small></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SoundToggle() {
  const [muted, setMuted] = useState(soundMuted());
  const flip = () => { setSoundMuted(!muted); setMuted(!muted); };
  return (
    <button className="btn sm ghost" onClick={flip} title="Turn notification sound on or off">
      {muted ? <VolumeX size={14} /> : <Volume2 size={14} />} {muted ? 'Sound off' : 'Sound on'}
    </button>
  );
}

function Bell_() {
  const { db, user, markAllRead, markRead, clearNotifications } = useDB();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef();
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  // Each person sees team-wide notifications plus their own, and reads them separately.
  const mine = db.notifications.filter((n) => !n.userId || n.userId === user.id);
  const isUnread = (n) => !(n.readBy || []).includes(user.id);
  const unread = mine.filter(isUnread).length;
  return (
    <div className="bell" ref={ref}>
      <button className="icon-btn round" aria-label={`Notifications, ${unread} unread`} onClick={() => setOpen(!open)}>
        <Bell size={19} />
        {unread > 0 && <span className="bell-dot">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="dropdown bell-panel">
          <div className="dropdown-head">
            <strong>Notifications</strong>
            <span>
              <button className="btn sm ghost" onClick={() => markAllRead(user.id)}><CheckCheck size={14} /> Mark all read</button>
              {mine.length > 0 && <button className="btn sm ghost" onClick={() => clearNotifications(user.id)}>Clear</button>}
            </span>
          </div>
          <div className="dropdown-list">
            {mine.length === 0 && <p className="muted-text pad">You’re all caught up.</p>}
            {mine.slice(0, 20).map((n) => (
              <button key={n.id} className={clsx('ntf', isUnread(n) && 'unread')} onClick={() => { markRead(n.id, user.id); setOpen(false); nav(n.link || '/'); }}>
                <i className={`dot ${n.tone}`} />
                <span><strong>{n.title}</strong><small>{n.body}</small><em>{timeAgo(n.at)}</em></span>
              </button>
            ))}
          </div>
          <div className="dropdown-foot"><SoundToggle /></div>
        </div>
      )}
    </div>
  );
}

export default function Layout({ children }) {
  const { db, user, logout } = useDB();
  const confirm = useConfirm();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  useReminderEngine();
  useNotificationChime();
  useEffect(() => setOpen(false), [loc.pathname]);

  const now = useNow(15000);
  const dueTasks = (db.tasks || []).filter((t) => t.userId === user.id && t.status === 'Open' && t.dueAt <= now).length;

  const allowed = NAV.filter((n) => n.everyone || navAllowed(db, user, n.key));
  const current = NAV.filter((n) => (n.path === '/' ? loc.pathname === '/' : loc.pathname.startsWith(n.path))).pop();

  const doLogout = async () => {
    if (await confirm({ title: 'Log out?', message: 'You will need to sign in again to continue.', confirmText: 'Log out', danger: false })) logout();
  };

  return (
    <div className="shell">
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={clsx('sidebar', open && 'open')}>
        <div className="brand">
          {resolveMedia(db, db.settings.logo) ? (
            <img className="brand-logo-img light" src={resolveMedia(db, db.settings.logo)} alt={db.settings.siteName} />
          ) : (
            <>
              <span className="brand-mark"><Compass size={22} /></span>
              <div>
                <strong>{db.settings.siteName}</strong>
                <small>Admin dashboard</small>
              </div>
            </>
          )}
          <button className="icon-btn only-mobile" onClick={() => setOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <nav>
          {GROUPS.map((g) => {
            const items = g.keys.map((k) => allowed.find((n) => n.key === k)).filter(Boolean);
            if (!items.length) return null;
            return (
              <div key={g.title || 'main'} className="nav-group">
                {g.title && <p className="nav-title">{g.title}</p>}
                {items.map((n) => (
                  <NavLink key={n.key} to={n.path} end={n.path === '/' || n.path === '/costing'} className={({ isActive }) => clsx('nav-item', (isActive || (n.path === '/costing' && loc.pathname.startsWith('/costing'))) && 'active')}>
                    <n.icon size={18} />
                    <span>{n.label}</span>
                    {n.key === 'tasks' && dueTasks > 0 && <em className="nav-badge">{dueTasks}</em>}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>
        <button className="nav-item logout" onClick={doLogout}><LogOut size={18} /><span>Logout</span></button>
      </aside>

      <div className="main">
        {import.meta.env.DEV && <div className="test-banner" role="status">TEST MODE (localhost) · changes made here must not be treated as live data</div>}
        <header className="topbar">
          <button className="icon-btn only-mobile" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <h2 className="top-title">{current?.label || 'Dashboard'}</h2>
          <GlobalSearch />
          <Bell_ />
          <div className="me">
            <span className="avatar">{user.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
            <span className="me-text"><strong>{user.name}</strong><small>{user.role}</small></span>
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
      <TaskAlerts />
    </div>
  );
}
