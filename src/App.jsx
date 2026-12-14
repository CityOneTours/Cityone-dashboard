import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Lock } from 'lucide-react';
import Layout from './components/Layout';
import { PrintHost } from './components/InvoiceDoc';
import { navAllowed, seesWebsite } from './lib/permissions';
import { useDB, useSoundUnlock } from './lib/store';
import { Empty } from './lib/ui';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import MyWork from './pages/MyWork';
import { Destinations, Drivers, HotDeals, Hotels, Packages, Themes, VisaPage } from './pages/contentPages';
import Enquiries from './pages/Enquiries';
import { CostingEditor, CostingList } from './pages/Costing';
import Confirmed from './pages/Confirmed';
import DailyOps from './pages/DailyOps';
import Invoices from './pages/Invoices';
import AcceptedQuotes from './pages/AcceptedQuotes';
import Suppliers from './pages/Suppliers';
import PaymentHistory from './pages/PaymentHistory';
import Reminders from './pages/Reminders';
import MediaLibrary from './pages/MediaLibrary';
import Settings from './pages/Settings';
import Seo from './pages/Seo';
import Users from './pages/Users';
import MyTasks from './pages/MyTasks';
import Vouchers from './pages/Vouchers';

const Guard = ({ k, children }) => {
  const { db, user } = useDB();
  if (navAllowed(db, user, k)) return children;
  return (
    <div className="page">
      <div className="card"><Empty icon={Lock} title="You don’t have access to this page" text="Ask an admin to update your role in Users & Roles." /></div>
    </div>
  );
};

function Splash({ text, action }) {
  return (
    <div className="splash">
      <p>{text}</p>
      {action}
    </div>
  );
}

export default function App() {
  const { db, user, authStatus, logout } = useDB();
  useSoundUnlock();

  if (authStatus === 'notConfigured') {
    return <Splash text="The database is not connected yet. Add your Supabase details to .env.local — see README “Going live”." />;
  }
  if (authStatus === 'loading') return <Splash text="Connecting to the database…" />;
  if (authStatus === 'loadError') {
    return <Splash text="Could not load the data. Check your internet connection, then reload this page." action={<button className="btn primary" onClick={() => window.location.reload()}>Reload</button>} />;
  }
  if (authStatus === 'signedOut') return <Login />;
  if (authStatus === 'noProfile') {
    return <Splash text="Your login works, but your team profile is not set up yet. Ask the admin to add you in Users & Roles." action={<button className="btn" onClick={logout}>Log out</button>} />;
  }

  const g = (k, el) => <Guard k={k}>{el}</Guard>;
  return (
    <>
      <Layout>
        <Routes>
          <Route path="/" element={g('dashboard', seesWebsite(db, user) ? <Dashboard /> : <MyWork scope={user.role === 'Admin' || user.role === 'Manager' ? 'all' : 'mine'} />)} />
          <Route path="/tasks" element={<MyTasks />} />
          <Route path="/destinations" element={g('destinations', <Destinations />)} />
          <Route path="/packages" element={g('packages', <Packages />)} />
          <Route path="/hot-deals" element={g('hotdeals', <HotDeals />)} />
          <Route path="/themes" element={g('themes', <Themes />)} />
          <Route path="/visa" element={g('visa', <VisaPage />)} />
          <Route path="/hotels" element={g('hotels', <Hotels />)} />
          <Route path="/enquiries" element={g('enquiries', <Enquiries />)} />
          <Route path="/costing" element={g('costing', <CostingList />)} />
          <Route path="/costing/:id" element={g('costing', <CostingEditor />)} />
          <Route path="/accepted" element={g('accepted', <AcceptedQuotes />)} />
          <Route path="/confirmed" element={g('confirmed', <Confirmed />)} />
          <Route path="/operations" element={g('operations', <DailyOps />)} />
          <Route path="/drivers" element={g('drivers', <Drivers />)} />
          <Route path="/vouchers" element={g('vouchers', <Vouchers />)} />
          <Route path="/invoices" element={g('invoices', <Invoices />)} />
          <Route path="/suppliers" element={g('suppliers', <Suppliers />)} />
          <Route path="/payments" element={g('payments', <PaymentHistory />)} />
          <Route path="/reminders" element={g('reminders', <Reminders />)} />
          <Route path="/media" element={g('media', <MediaLibrary />)} />
          <Route path="/settings" element={g('settings', <Settings />)} />
          <Route path="/seo" element={g('seo', <Seo />)} />
          <Route path="/users" element={g('users', <Users />)} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
      <PrintHost />
    </>
  );
}
