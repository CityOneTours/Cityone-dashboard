import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { buildSeed } from './seed';
import { useToast } from './ui';
import { compressImage, readAsDataURL, uid } from './utils';
import { dispatchReminder, PENDING, runDue } from './reminders';
import { supabase, supabaseReady } from './supabase';
import { playChime, unlockSound } from './sound';

/*
 * HOW DATA IS SAVED
 * -----------------
 * The app keeps the whole database in memory (one `db` object), exactly as before.
 * Every change is compared with the last saved copy. Only the records that changed
 * are sent to Supabase, so two people editing different records never overwrite
 * each other. Changes made by other people arrive live through Supabase realtime
 * and appear on your screen without a reload.
 *
 *   arrays (enquiries, costings, operations, ...)  -> one row per record in app_records
 *   everything else (settings, permissions)        -> one row per key in app_kv
 */

const PAGE = 1000;
const CHUNK = 300;

// Collections that start empty on a new database (demo sales data is not kept).
const TRANSACTIONAL = ['enquiries', 'costings', 'confirmed', 'operations', 'invoices', 'supplierPayments', 'reminders', 'reminderLog', 'notifications', 'tasks', 'suppliers', 'users', 'vouchers'];

const seed = buildSeed();
const EMPTY = {};
Object.keys(seed).forEach((k) => {
  EMPTY[k] = Array.isArray(seed[k]) ? [] : seed[k];
});

const applyRecord = (d, coll, data) => {
  const list = d[coll] || [];
  const i = list.findIndex((x) => x.id === data.id);
  return { ...d, [coll]: i < 0 ? [data, ...list] : list.map((x, j) => (j === i ? data : x)) };
};
const removeRecord = (d, coll, id) => ({ ...d, [coll]: (d[coll] || []).filter((x) => x.id !== id) });

// Compare the new db with the last saved one. Returns what must be written.
function diffDb(prev, next, fromServer) {
  const upserts = [];
  const deletes = [];
  const kv = [];
  new Set([...Object.keys(prev), ...Object.keys(next)]).forEach((k) => {
    const a = prev[k];
    const b = next[k];
    if (a === b) return;
    if (Array.isArray(a) || Array.isArray(b)) {
      const A = new Map((a || []).map((x) => [x.id, x]));
      const B = new Map((b || []).map((x) => [x.id, x]));
      B.forEach((x, id) => {
        if (A.get(id) !== x && !fromServer.has(x)) upserts.push({ coll: k, id, data: x });
      });
      A.forEach((_, id) => {
        if (!B.has(id)) deletes.push({ coll: k, id });
      });
    } else if (!fromServer.has(b)) {
      kv.push({ key: k, value: b });
    }
  });
  return { upserts, deletes, kv };
}

async function fetchAll(table, cols, orderCols) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from(table).select(cols).range(from, from + PAGE - 1);
    orderCols.forEach((c) => { q = q.order(c); });
    const { data, error } = await q;
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  return rows;
}

async function pushWork(work) {
  const now = new Date().toISOString();
  for (let i = 0; i < work.upserts.length; i += CHUNK) {
    const rows = work.upserts.slice(i, i + CHUNK).map((u) => ({ coll: u.coll, id: u.id, data: u.data, updated_at: now }));
    const { error } = await supabase.from('app_records').upsert(rows, { onConflict: 'coll,id' });
    if (error) throw error;
  }
  for (const k of work.kv) {
    const { error } = await supabase.from('app_kv').upsert({ key: k.key, value: k.value, updated_at: now }, { onConflict: 'key' });
    if (error) throw error;
  }
  const byColl = {};
  work.deletes.forEach((d) => { (byColl[d.coll] ||= []).push(d.id); });
  for (const coll of Object.keys(byColl)) {
    const { error } = await supabase.from('app_records').delete().eq('coll', coll).in('id', byColl[coll]);
    if (error) throw error;
  }
}

const Ctx = createContext(null);
export const useDB = () => useContext(Ctx);

export function DBProvider({ children }) {
  const toast = useToast();
  const [db, setDb] = useState(EMPTY);
  const [session, setSession] = useState(undefined); // undefined = still checking
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const dbRef = useRef(db);
  dbRef.current = db;
  const sessionRef = useRef(null);
  sessionRef.current = session;
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const syncedRef = useRef(EMPTY); // the db as it is saved on the server
  const pendingRef = useRef(new Map()); // records we are saving right now (ignore echoes of old versions)
  const fromServerRef = useRef(new WeakSet()); // objects that came from the server (do not send them back)
  const queueRef = useRef(Promise.resolve());
  const revRef = useRef(0);
  const lastRevRef = useRef(new Map()); // newest version we sent per record; older live copies are ignored

  // ---------- sign-in state ----------
  useEffect(() => {
    if (!supabaseReady) return undefined;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  // ---------- load everything + live updates, once per signed-in user ----------
  const userKey = session?.user?.id || '';
  useEffect(() => {
    if (!supabaseReady) return undefined;
    if (!session) {
      setLoaded(false);
      setLoadError(false);
      syncedRef.current = EMPTY;
      setDb(EMPTY);
      return undefined;
    }
    let cancelled = false;
    let channel = null;

    const notifyRemote = (coll, eventType, prevItem, data) => {
      const me = sessionRef.current?.user?.id;
      const now = new Date().toISOString();
      if (coll === 'enquiries' && eventType === 'INSERT' && data.ownerId !== me) {
        const n = { id: `ntf_enq_${data.id}`, userId: '', title: 'New enquiry', body: `${data.name || 'Customer'} · ${data.destination || ''} · ${data.source || ''}`, link: '/enquiries', tone: 'info', readBy: [], at: now };
        setDb((d) => (d.notifications.some((x) => x.id === n.id) ? d : { ...d, notifications: [n, ...d.notifications].slice(0, 60) }));
      }
      if (coll === 'operations' && eventType === 'UPDATE' && me && data.opsStaffId === me && prevItem?.opsStaffId !== me) {
        const n = { id: `ntf_ops_${data.opNo}_${me}`, userId: me, title: `Assigned to you: ${data.opNo || 'booking'}`, body: `${data.clientName || ''} · ${data.date || ''} ${data.pickupTime || ''}`, link: '/operations', tone: 'info', readBy: [], at: now };
        setDb((d) => (d.notifications.some((x) => x.id === n.id) ? d : { ...d, notifications: [n, ...d.notifications].slice(0, 60) }));
      }
    };

    const onRecord = (payload) => {
      if (payload.eventType === 'DELETE') {
        const { coll, id } = payload.old;
        if (!coll || pendingRef.current.has(`${coll}:${id}`)) return;
        setDb((d) => removeRecord(d, coll, id));
        return;
      }
      const { coll, data } = payload.new;
      if (!coll || !data?.id || pendingRef.current.has(`${coll}:${data.id}`)) return;
      // A late copy of an older save must not overwrite a newer one.
      const newest = lastRevRef.current.get(`${coll}:${data.id}`);
      if (newest && data._rev && data._rev < newest) return;
      const prevItem = (dbRef.current[coll] || []).find((x) => x.id === data.id);
      fromServerRef.current.add(data);
      setDb((d) => applyRecord(d, coll, data));
      notifyRemote(coll, payload.eventType, prevItem, data);
    };

    const onKv = (payload) => {
      const row = payload.new;
      if (!row?.key || pendingRef.current.has(`kv:${row.key}`)) return;
      if (row.value && typeof row.value === "object") fromServerRef.current.add(row.value);
      setDb((d) => ({ ...d, [row.key]: row.value }));
    };

    (async () => {
      try {
        const [recs, kvs] = await Promise.all([
          fetchAll('app_records', 'coll,id,data', ['coll', 'id']),
          fetchAll('app_kv', 'key,value', ['key']),
        ]);
        if (cancelled) return;

        const built = { ...EMPTY };
        const lists = {};
        recs.forEach((r) => { (lists[r.coll] ||= []).push(r.data); });
        Object.keys(lists).forEach((c) => { built[c] = lists[c]; });
        kvs.forEach((r) => { built[r.key] = r.value; });

        // First ever sign-in: copy the website content and settings into the database.
        const needsBootstrap = !kvs.some((r) => r.key === 'settings');
        // An empty "saved copy" makes every value count as new, so the first run uploads everything.
        const synced = needsBootstrap ? {} : built;
        if (needsBootstrap) {
          Object.keys(seed).forEach((k) => {
            if (!TRANSACTIONAL.includes(k) && !lists[k] && Array.isArray(seed[k])) built[k] = seed[k];
          });
          built.settings = seed.settings;
          built.permissions = seed.permissions;
          built.counters = seed.counters;
        }

        syncedRef.current = synced;
        setDb(built);
        setLoaded(true);

        channel = supabase
          .channel('tourdesk-live')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'app_records' }, onRecord)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'app_kv' }, onKv)
          .subscribe();
      } catch (e) {
        console.error(e);
        setLoadError(true);
        toastRef.current.error('Could not load data from the database. Check the setup in README “Going live”.');
      }
    })();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [userKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- save changes ----------
  useEffect(() => {
    if (!loaded) return;
    const prev = syncedRef.current;
    if (prev === db) return;
    syncedRef.current = db;

    const { upserts, deletes, kv } = diffDb(prev, db, fromServerRef.current);
    if (!upserts.length && !deletes.length && !kv.length) return;

    revRef.current += 1;
    const rev = Date.now() * 1000 + (revRef.current % 1000); // increases across page reloads too
    const keys = [];
    const work = {
      upserts: upserts.map((u) => { keys.push([`${u.coll}:${u.id}`, rev]); lastRevRef.current.set(`${u.coll}:${u.id}`, rev); return { ...u, data: { ...u.data, _rev: rev } }; }),
      deletes: deletes.map((d) => { keys.push([`${d.coll}:${d.id}`, rev]); return d; }),
      kv: kv.map((k) => { keys.push([`kv:${k.key}`, rev]); return k; }),
    };
    keys.forEach(([k, r]) => pendingRef.current.set(k, r));

    const run = () =>
      pushWork(work)
        .then(() => keys.forEach(([k, r]) => { if (pendingRef.current.get(k) === r) pendingRef.current.delete(k); }))
        .catch((err) => {
          console.error(err);
          toastRef.current.error('Could not save to the database. Retrying… check your internet connection.');
          return new Promise((res) => setTimeout(res, 4000)).then(run);
        });
    queueRef.current = queueRef.current.then(run);
  }, [db, loaded]);

  const api = useMemo(() => {
    const stamp = () => new Date().toISOString();

    return {
      patch: (fn) => setDb(fn),

      add(coll, item, prefix) {
        const it = { id: uid(prefix || coll.slice(0, 3)), createdAt: stamp(), updatedAt: stamp(), ...item };
        setDb((d) => ({ ...d, [coll]: [it, ...(d[coll] || [])] }));
        return it;
      },

      addMany(coll, items) {
        const list = items.map((x) => ({ id: uid(coll.slice(0, 3)), createdAt: stamp(), updatedAt: stamp(), ...x }));
        setDb((d) => ({ ...d, [coll]: [...list, ...(d[coll] || [])] }));
        return list;
      },

      update(coll, id, patch) {
        setDb((d) => ({
          ...d,
          [coll]: (d[coll] || []).map((x) => (x.id === id ? { ...x, ...(typeof patch === 'function' ? patch(x) : patch), updatedAt: stamp() } : x)),
        }));
      },

      updateWhere(coll, pred, patch) {
        setDb((d) => ({ ...d, [coll]: (d[coll] || []).map((x) => (pred(x) ? { ...x, ...patch, updatedAt: stamp() } : x)) }));
      },

      remove(coll, id) {
        setDb((d) => ({ ...d, [coll]: (d[coll] || []).filter((x) => x.id !== id) }));
      },

      removeWhere(coll, pred) {
        setDb((d) => ({ ...d, [coll]: (d[coll] || []).filter((x) => !pred(x)) }));
      },

      setKey(key, value) {
        setDb((d) => ({ ...d, [key]: value }));
      },

      // Operation, invoice and bill numbers. Numbered on the server, so two people
      // can never receive the same number. Throws if the database is unreachable.
      async nextNumber(kind) {
        const { data, error } = await supabase.rpc('next_number', { kind_in: kind, start_at: 1000 });
        if (error) {
          toastRef.current.error('Could not get the next number. Check your internet connection and try again.');
          throw error;
        }
        return Number(data);
      },

      // Reminders.
      upsertReminders(list) {
        setDb((d) => {
          const rs = [...d.reminders];
          list.forEach((n) => {
            const i = rs.findIndex((r) => r.key && r.key === n.key);
            if (i < 0) rs.unshift(n);
            else if (!['Sent', 'Completed'].includes(rs[i].status)) rs[i] = { ...n, id: rs[i].id, createdAt: rs[i].createdAt };
          });
          return { ...d, reminders: rs };
        });
      },

      cancelReminders(pred) {
        setDb((d) => ({ ...d, reminders: d.reminders.map((r) => (PENDING.includes(r.status) && pred(r) ? { ...r, status: 'Cancelled' } : r)) }));
      },

      sendReminderNow(id) {
        setDb((d) => {
          const r = d.reminders.find((x) => x.id === id);
          return r ? dispatchReminder(d, r) : d;
        });
      },

      dispatchNew(reminder) {
        setDb((d) => dispatchReminder({ ...d, reminders: [reminder, ...d.reminders] }, reminder));
      },

      // Notification bell. Read state is per person (readBy holds user ids).
      markAllRead(uid_) {
        setDb((d) => ({ ...d, notifications: d.notifications.map((n) => (!(n.readBy || []).includes(uid_) ? { ...n, readBy: [...(n.readBy || []), uid_] } : n)) }));
      },

      markRead(id, uid_) {
        setDb((d) => ({ ...d, notifications: d.notifications.map((n) => (n.id === id && !(n.readBy || []).includes(uid_) ? { ...n, readBy: [...(n.readBy || []), uid_] } : n)) }));
      },

      clearNotifications(uid_) {
        setDb((d) => ({ ...d, notifications: d.notifications.filter((n) => n.userId && n.userId !== uid_) }));
      },

      // Media uploads.
      async uploadFiles(files, folder = 'General') {
        const ids = [];
        for (const f of Array.from(files)) {
          const isImg = f.type.startsWith('image/');
          const isVid = f.type.startsWith('video/');
          if (!isImg && !isVid) {
            toastRef.current.error(`${f.name}: only images and videos are supported.`);
            continue;
          }
          if (isVid && f.size > 1.5 * 1024 * 1024) {
            toastRef.current.error(`${f.name}: videos above 1.5 MB need a backend. Paste a YouTube/Vimeo link instead.`);
            continue;
          }
          try {
            const url = isImg ? await compressImage(f) : await readAsDataURL(f);
            const item = { id: uid('m'), name: f.name, type: isImg ? 'image' : 'video', folder, url, size: Math.round(url.length * 0.75), createdAt: stamp() };
            setDb((d) => ({ ...d, media: [item, ...(d.media || [])] }));
            ids.push(item.id);
          } catch (e) {
            toastRef.current.error(`${f.name}: could not be read.`);
          }
        }
        if (ids.length) toastRef.current.success(`${ids.length} file${ids.length > 1 ? 's' : ''} uploaded to ${folder}.`);
        return ids;
      },

      // Sign-in with email and password (Supabase Auth).
      async login(email, password) {
        if (!supabaseReady) return { ok: false, error: 'The database is not connected yet. See README “Going live”.' };
        const { error } = await supabase.auth.signInWithPassword({ email: String(email).trim(), password });
        if (error) return { ok: false, error: 'Email or password is incorrect.' };
        return { ok: true };
      },

      async logout() {
        await supabase.auth.signOut();
      },
    };
  }, []);

  const profile = session && loaded ? (db.users || []).find((u) => u.id === session.user.id) || null : null;
  const user = profile && profile.active ? profile : null;

  const authStatus = !supabaseReady
    ? 'notConfigured'
    : session && loadError
      ? 'loadError'
      : session === undefined || (session && !loaded)
      ? 'loading'
      : !session
        ? 'signedOut'
        : !user
          ? 'noProfile'
          : 'ready';

  const value = useMemo(() => ({ db, user, authStatus, ...api }), [db, user, authStatus, api]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// Runs due reminders while a dashboard is open. Only one browser tab per computer
// runs them (Web Locks), so the same reminder is not sent twice.
export function useReminderEngine() {
  const { patch } = useDB();

  useEffect(() => {
    let release = null;
    let timer = null;
    const tick = () => patch((d) => runDue(d));
    const start = () => {
      tick();
      timer = setInterval(tick, 20000);
    };

    if (navigator.locks) {
      navigator.locks.request('tourdesk-reminder-engine', () => new Promise((res) => { release = res; start(); }));
    } else {
      start();
    }
    return () => {
      clearInterval(timer);
      if (release) release();
    };
  }, [patch]);
}

// Unlock sound on the first click or key press (browser rule).
export function useSoundUnlock() {
  useEffect(() => {
    const go = () => unlockSound();
    window.addEventListener('pointerdown', go);
    window.addEventListener('keydown', go);
    return () => {
      window.removeEventListener('pointerdown', go);
      window.removeEventListener('keydown', go);
    };
  }, []);
}

// Plays the chime when a new unread notification for this person arrives.
export function useNotificationChime() {
  const { db, user } = useDB();
  const seen = useRef(null);
  useEffect(() => {
    if (!user) return;
    const ids = new Set(db.notifications.map((n) => n.id));
    if (seen.current) {
      const fresh = db.notifications.some((n) => !seen.current.has(n.id) && (!n.userId || n.userId === user.id) && !(n.readBy || []).includes(user.id));
      if (fresh) playChime();
    }
    seen.current = ids;
  }, [db.notifications, user]);
}

export function useFmt() {
  const { db } = useDB();
  const c = db.settings.currency || {};
  return useMemo(
    () => (n) => {
      const v = Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
      return c.position === 'after' ? `${v} ${c.symbol}` : `${c.symbol} ${v}`;
    },
    [c.symbol, c.position]
  );
}

export const plainMoney = (settings, n) =>
  `${settings.currency?.code || ''} ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`.trim();
