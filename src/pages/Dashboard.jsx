import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarClock, Flame, Hotel, Inbox, MapPin, Package, Stamp } from 'lucide-react';
import { Badge, Card, PageHeader, StatCard } from '../lib/ui';
import { useDB, useFmt } from '../lib/store';
import Img from '../components/Img';
import { fmtDate, monthKey, monthLabel, timeAgo } from '../lib/utils';

export default function Dashboard() {
  const { db, user } = useDB();
  const nav = useNavigate();
  const fmt = useFmt();

  const stats = [
    { icon: MapPin, label: 'Destinations', value: db.destinations.length, to: '/destinations', tone: 'blue' },
    { icon: Package, label: 'Tour packages', value: db.packages.length, to: '/packages', tone: 'green' },
    { icon: Flame, label: 'Active hot deals', value: db.hotDeals.length, to: '/hot-deals', tone: 'red' },
    { icon: Stamp, label: 'Visa countries', value: db.visas.length, to: '/visa', tone: 'violet' },
    { icon: Hotel, label: 'Hotels listed', value: db.hotels.length, to: '/hotels', tone: 'teal' },
    { icon: Inbox, label: 'Total enquiries', value: db.enquiries.length, to: '/enquiries', tone: 'amber' },
  ];

  const byMonth = {};
  db.enquiries.forEach((e) => { const k = monthKey(e.createdAt); byMonth[k] = byMonth[k] || { bookings: 0, enquiries: 0 }; byMonth[k].enquiries++; });
  db.confirmed.forEach((c) => { const k = monthKey(c.confirmedAt); byMonth[k] = byMonth[k] || { bookings: 0, enquiries: 0 }; byMonth[k].bookings++; });
  const months = Object.keys(byMonth).sort().slice(-6);
  const trend = months.map((k) => ({ month: monthLabel(k), Bookings: byMonth[k].bookings, Enquiries: byMonth[k].enquiries }));

  const destCounts = {};
  db.enquiries.forEach((e) => { destCounts[e.destination] = (destCounts[e.destination] || 0) + 1; });
  const popular = Object.entries(destCounts).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, count]) => ({ name, count }));

  const recentPackages = [...db.packages].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, 5);
  const recentEnquiries = [...db.enquiries].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 6);

  return (
    <div className="page">
      <PageHeader title={`Welcome back, ${user.name.split(' ')[0]}`} subtitle="Here’s what’s happening across your website and operations." />

      <div className="stat-grid">
        {stats.map((s) => <StatCard key={s.label} {...s} />)}
      </div>

      <div className="grid-2 mt">
        <Card title="Bookings & enquiries" subtitle="Last 6 months">
          {trend.length ? (
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="month" stroke="var(--muted)" fontSize={12} />
                <YAxis stroke="var(--muted)" fontSize={12} allowDecimals={false} />
                <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10 }} />
                <Line type="monotone" dataKey="Enquiries" stroke="var(--blue)" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="Bookings" stroke="var(--green)" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : <p className="muted-text">Not enough data yet.</p>}
        </Card>
        <Card title="Popular destinations" subtitle="By number of enquiries">
          {popular.length ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={popular}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" stroke="var(--muted)" fontSize={12} />
                <YAxis stroke="var(--muted)" fontSize={12} allowDecimals={false} />
                <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10 }} />
                <Bar dataKey="count" fill="var(--blue)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="muted-text">Not enough data yet.</p>}
        </Card>
      </div>

      <div className="grid-2 mt">
        <Card title="Recent package updates" action={<button className="btn sm ghost" onClick={() => nav('/packages')}>View all</button>}>
          <ul className="mini-list">
            {recentPackages.map((p) => (
              <li key={p.id} onClick={() => nav('/packages')}>
                <Img className="mini-thumb" src={p.gallery?.[0]} />
                <span><strong>{p.name}</strong><small>{fmtDate(p.updatedAt)} · <Badge>{p.status}</Badge></small></span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Latest enquiries" action={<button className="btn sm ghost" onClick={() => nav('/enquiries')}>View all</button>}>
          <ul className="mini-list">
            {recentEnquiries.map((e) => (
              <li key={e.id} onClick={() => nav('/enquiries')}>
                <span className="mini-icon"><CalendarClock size={16} /></span>
                <span><strong>{e.name}</strong><small>{e.destination} · {timeAgo(e.createdAt)} · <Badge>{e.status}</Badge></small></span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
