import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { clsx } from './utils';

/* ------------------------------ toasts ------------------------------ */
const ToastCtx = createContext(null);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, type) => {
    const id = Math.random();
    setItems((i) => [...i, { id, message, type }]);
    setTimeout(() => setItems((i) => i.filter((x) => x.id !== id)), 4000);
  }, []);
  const api = useMemo(
    () => ({ success: (m) => push(m, 'success'), error: (m) => push(m, 'error'), info: (m) => push(m, 'info') }),
    [push]
  );
  const Icon = { success: CheckCircle2, error: AlertCircle, info: Info };
  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => {
          const I = Icon[t.type];
          return (
            <div key={t.id} className={`toast ${t.type}`}>
              <I size={18} />
              <span>{t.message}</span>
              <button onClick={() => setItems((i) => i.filter((x) => x.id !== t.id))} aria-label="Dismiss"><X size={14} /></button>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

/* ------------------------------ modal ------------------------------ */
let openModals = 0;
export function Modal({ title, subtitle, onClose, children, footer, size = 'md', top = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    openModals++;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      openModals--;
      if (openModals <= 0) document.body.style.overflow = '';
    };
  }, [onClose]);
  return (
    <div className={clsx('modal-overlay', top && 'top')} onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal modal-${size}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div>
            <h3>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/* --------------------------- confirm dialog --------------------------- */
const ConfirmCtx = createContext(null);
export const useConfirm = () => useContext(ConfirmCtx);

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const confirm = useCallback((opts) => new Promise((res) => setState({ ...opts, res })), []);
  const close = (v) => {
    state.res(v);
    setState(null);
  };
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      {state && (
        <Modal
          top
          size="sm"
          title={state.title || 'Are you sure?'}
          onClose={() => close(false)}
          footer={
            <>
              <button className="btn ghost" onClick={() => close(false)}>Cancel</button>
              <button className={clsx('btn', state.danger === false ? 'primary' : 'danger')} onClick={() => close(true)} autoFocus>
                {state.confirmText || 'Delete'}
              </button>
            </>
          }
        >
          <p className="muted-text">{state.message}</p>
        </Modal>
      )}
    </ConfirmCtx.Provider>
  );
}

/* ---------------------------- small pieces ---------------------------- */
export const Toggle = ({ checked, onChange, disabled, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={!!checked}
    aria-label={label}
    disabled={disabled}
    className={clsx('toggle', checked && 'on')}
    onClick={() => onChange(!checked)}
  >
    <span />
  </button>
);

export const Tip = ({ text }) => (
  <span className="tip" data-tip={text} tabIndex={0} aria-label={text}>
    <Info size={14} />
  </span>
);

const TONES = {
  Paid: 'green', Published: 'green', Completed: 'green', Sent: 'green', Closed: 'green', Confirmed: 'green', Active: 'green', Delivered: 'green', Enabled: 'green',
  Pending: 'amber', Draft: 'amber', Scheduled: 'blue', Upcoming: 'blue', New: 'blue', Rescheduled: 'violet', 'Partially Paid': 'violet', 'Payment Pending': 'amber',
  'In Progress': 'teal', Contacted: 'teal', Invoiced: 'teal', Overdue: 'red', Failed: 'red', Cancelled: 'gray', Disabled: 'gray', Inactive: 'gray', Expired: 'red',
  'Hot Deal': 'red', Normal: 'gray', 'Limited Offer': 'red', 'Best Deal': 'green',
  Admin: 'violet', Manager: 'blue', Operator: 'teal', Accountant: 'amber', Staff: 'gray',
};
export const toneOf = (s) => TONES[s] || 'gray';
export const Badge = ({ children, tone }) => <span className={`badge ${tone || toneOf(children)}`}>{children}</span>;

export const Card = ({ title, action, children, className, pad = true }) => (
  <section className={clsx('card', className)}>
    {(title || action) && (
      <header className="card-head">
        <h3>{title}</h3>
        {action}
      </header>
    )}
    <div className={pad ? 'card-body' : ''}>{children}</div>
  </section>
);

export const PageHeader = ({ icon: Icon, title, subtitle, actions }) => (
  <div className="page-head">
    <div className="page-title">
      {Icon && <span className="page-icon"><Icon size={22} /></span>}
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
    </div>
    <div className="page-actions">{actions}</div>
  </div>
);

export const StatCard = ({ icon: Icon, label, value, hint, tone = 'blue', to }) => {
  const body = (
    <>
      <span className={`stat-icon ${tone}`}><Icon size={20} /></span>
      <div>
        <div className="stat-value">{value}</div>
        <div className="stat-label">{label}</div>
        {hint && <div className="stat-hint">{hint}</div>}
      </div>
    </>
  );
  return to ? <a href={`#${to}`} className="stat-card">{body}</a> : <div className="stat-card">{body}</div>;
};

export const Empty = ({ icon: Icon, title, text, action }) => (
  <div className="empty">
    {Icon && <span><Icon size={26} /></span>}
    <h4>{title}</h4>
    {text && <p>{text}</p>}
    {action}
  </div>
);

export const Tabs = ({ tabs, value, onChange }) => (
  <div className="tabs" role="tablist">
    {tabs.map((t) => (
      <button key={t.value ?? t} role="tab" aria-selected={value === (t.value ?? t)} className={clsx('tab', value === (t.value ?? t) && 'active')} onClick={() => onChange(t.value ?? t)}>
        {t.label ?? t}
        {t.count != null && <em>{t.count}</em>}
      </button>
    ))}
  </div>
);
