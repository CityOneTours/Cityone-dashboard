import React, { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  CalendarDays,
  FileText,
  Users,
  MapPin,
} from 'lucide-react';
import { useDB } from '../lib/store';
import { resolveMedia } from '../components/Img';

export default function Login() {
  const { db, login } = useDB();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();

    const errors = {};

    if (!email.trim()) {
      errors.email = 'Enter your email address';
    } else if (!/^\S+@\S+\.\S+$/.test(email)) {
      errors.email = 'Enter a valid email address';
    }

    if (!password) {
      errors.password = 'Enter your password';
    }

    setErr(errors);

    if (Object.keys(errors).length) return;

    setBusy(true);
    const result = await login(email, password, remember);
    setBusy(false);

    if (!result.ok) {
      setErr({ form: result.error });
    }
  };


  const logoUrl =
    resolveMedia(db, db.settings.logo) || '/cityone-logo.jpg';

  const handleLogoError = (event) => {
    const image = event.currentTarget;

    if (!image.dataset.fallbackAttempted) {
      image.dataset.fallbackAttempted = 'true';
      image.src = '/cityone-logo.jpg';
    } else {
      image.style.display = 'none';
    }
  };

  return (
    <div className="cityone-login">
      <style>{`
        .cityone-login,
        .cityone-login * {
          box-sizing: border-box;
        }

        .cityone-login {
          --co-navy: #10243a;
          --co-muted: #718096;
          --co-red: #eb1f27;
          min-height: 100vh;
          min-height: 100dvh;
          display: grid;
          grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
          background: #f7f9fc;
          color: var(--co-navy);
          font-family: inherit;
        }

        .cityone-login button,
        .cityone-login input {
          font: inherit;
        }

        .co-story {
          position: relative;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 56px;
          padding: clamp(32px, 5vw, 76px);
          color: #ffffff;
          background:
            radial-gradient(
              ellipse at 100% 100%,
              rgba(24, 128, 145, .3),
              transparent 58%
            ),
            linear-gradient(145deg, #0b1729 0%, #153653 100%);
        }

        .co-story::before,
        .co-story::after {
          content: '';
          position: absolute;
          width: 440px;
          height: 440px;
          border: 1px solid rgba(255, 255, 255, .08);
          border-radius: 50%;
          pointer-events: none;
        }

        .co-story::before {
          top: -240px;
          right: -170px;
        }

        .co-story::after {
          bottom: -250px;
          left: -160px;
          width: 600px;
          height: 600px;
        }

        .co-story > * {
          position: relative;
          z-index: 1;
        }

        .co-brand {
          display: flex;
          align-items: center;
          gap: 16px;
        }

        .co-logo-box {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 152px;
          min-height: 66px;
          padding: 12px 16px;
          border-radius: 14px;
          background: #ffffff;
          flex-shrink: 0;
        }

        .co-logo-box img {
          display: block;
          max-width: 100%;
          height: 42px;
          object-fit: contain;
        }

        .co-brand-label {
          display: grid;
          gap: 4px;
        }

        .co-brand-label strong {
          color: #ffffff;
          font-size: 17px;
          font-weight: 700;
        }

        .co-brand-label span {
          color: #b6c8da;
          font-size: 12px;
          letter-spacing: .03em;
        }

        .co-story-copy {
          max-width: 520px;
        }

        .co-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 12px;
          border: 1px solid rgba(255, 255, 255, .14);
          border-radius: 999px;
          color: #c9d9e8;
          background: rgba(255, 255, 255, .05);
          font-size: 12px;
          font-weight: 500;
          margin-bottom: 24px;
        }

        .co-eyebrow-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #ff6066;
        }

        .co-story-copy h1 {
          margin: 0 0 22px;
          color: #ffffff;
          font-size: clamp(34px, 3.5vw, 56px);
          line-height: 1.12;
          letter-spacing: -.04em;
          font-weight: 750;
        }

        .co-story-copy h1 span {
          color: #8fd7de;
        }

        .co-story-copy > p {
          margin: 0;
          max-width: 440px;
          color: #c2d0df;
          font-size: 16px;
          line-height: 1.8;
        }

        .co-features {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
          margin-top: 36px;
        }

        .co-feature {
          display: flex;
          align-items: center;
          gap: 10px;
          color: #e4edf5;
          font-size: 13px;
        }

        .co-feature-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 34px;
          height: 34px;
          border: 1px solid rgba(255, 255, 255, .1);
          border-radius: 10px;
          color: #8fd7de;
          background: rgba(255, 255, 255, .06);
          flex-shrink: 0;
        }

        .co-story-footer {
          margin: 0;
          color: #9cb3c9;
          font-size: 12px;
          line-height: 1.6;
        }

        .co-signin-area {
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          gap: 22px;
          padding: 48px 28px;
        }

        .co-card {
          width: 100%;
          max-width: 460px;
          padding: 40px;
          background: #ffffff;
          border: 1px solid #e7edf4;
          border-radius: 24px;
          box-shadow: 0 16px 60px rgba(16, 36, 58, .06);
        }

        .co-card-heading {
          margin-bottom: 30px;
        }

        .co-card-kicker {
          display: block;
          margin-bottom: 10px;
          color: var(--co-red);
          font-size: 11px;
          font-weight: 700;
          letter-spacing: .13em;
          text-transform: uppercase;
        }

        .co-card-heading h2 {
          margin: 0 0 10px;
          color: var(--co-navy);
          font-size: 30px;
          font-weight: 700;
          line-height: 1.2;
          letter-spacing: -.035em;
        }

        .co-card-heading p {
          margin: 0;
          color: var(--co-muted);
          font-size: 14px;
          line-height: 1.7;
        }

        .co-field {
          margin-bottom: 21px;
        }

        .co-field > label {
          display: block;
          margin-bottom: 8px;
          color: #24384d;
          font-size: 13px;
          font-weight: 600;
        }

        .co-input {
          display: block;
          width: 100%;
          height: 50px;
          padding: 0 15px;
          color: var(--co-navy);
          background: #fbfcfe;
          border: 1px solid #dfe6ef;
          border-radius: 11px;
          outline: none;
          transition:
            border-color .18s ease,
            box-shadow .18s ease;
          font-size: 14px;
        }

        .co-input::placeholder {
          color: #99a5b5;
        }

        .co-input:focus {
          border-color: #6987a5;
          background: #ffffff;
          box-shadow: 0 0 0 3px rgba(70, 110, 150, .1);
        }

        .co-input[aria-invalid="true"] {
          border-color: #eb1f27;
        }

        .co-password {
          position: relative;
        }

        .co-password .co-input {
          padding-right: 50px;
        }

        .co-password-toggle {
          position: absolute;
          top: 5px;
          right: 5px;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 40px;
          height: 40px;
          padding: 0;
          color: #718096;
          background: transparent;
          border: 0;
          border-radius: 8px;
          cursor: pointer;
        }

        .co-password-toggle:hover {
          color: var(--co-navy);
          background: #edf2f7;
        }

        .co-error {
          display: block;
          margin-top: 7px;
          color: #c51620;
          font-size: 12px;
          line-height: 1.5;
        }

        .co-form-error {
          padding: 12px 14px;
          margin-bottom: 20px;
          color: #b91c1c;
          background: #fff1f2;
          border: 1px solid #fecdd3;
          border-radius: 10px;
          font-size: 13px;
          line-height: 1.6;
        }

        .co-remember {
          display: flex;
          align-items: center;
          gap: 10px;
          margin: 4px 0 25px;
          color: #63758a;
          font-size: 12px;
          line-height: 1.5;
          cursor: pointer;
        }

        .co-remember input {
          width: 16px;
          height: 16px;
          margin: 0;
          accent-color: var(--co-red);
          flex-shrink: 0;
        }

        .co-submit {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          width: 100%;
          min-height: 50px;
          padding: 12px 18px;
          color: #ffffff;
          background: var(--co-red);
          border: 0;
          border-radius: 11px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          box-shadow: 0 6px 16px rgba(235, 31, 39, .14);
          transition: background .18s ease;
        }

        .co-submit:hover {
          background: #d61922;
        }

        .co-demo {
          margin-top: 28px;
          padding-top: 22px;
          border-top: 1px solid #edf1f6;
        }

        .co-demo > p {
          margin: 0 0 12px;
          color: #8a97a8;
          font-size: 11px;
          font-weight: 600;
          letter-spacing: .06em;
          text-transform: uppercase;
        }

        .co-demo-options {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .co-demo-button {
          padding: 7px 12px;
          color: #64748b;
          background: #f8fafc;
          border: 1px solid #e5eaf1;
          border-radius: 8px;
          font-size: 12px;
          cursor: pointer;
          transition:
            border-color .18s ease,
            color .18s ease;
        }

        .co-demo-button:hover {
          color: var(--co-red);
          border-color: #f3b7bb;
        }

        .co-login-footer {
          margin: 0;
          color: #8a97a8;
          font-size: 12px;
          text-align: center;
        }

        .cityone-login button:focus-visible,
        .cityone-login input[type="checkbox"]:focus-visible {
          outline: 3px solid #91b7d8;
          outline-offset: 3px;
        }

        @media (max-width: 1050px) {
          .co-story {
            padding: 40px 32px;
          }

          .co-brand {
            align-items: flex-start;
            flex-direction: column;
          }

          .co-story-copy h1 {
            font-size: 40px;
          }

          .co-card {
            padding: 32px;
          }
        }

        @media (max-width: 760px) {
          .cityone-login {
            grid-template-columns: 1fr;
          }

          .co-story {
            gap: 24px;
            padding: 28px 24px 32px;
          }

          .co-brand {
            align-items: center;
            flex-direction: row;
            gap: 12px;
          }

          .co-logo-box {
            width: 126px;
            min-height: 56px;
            padding: 9px 12px;
            border-radius: 11px;
          }

          .co-logo-box img {
            height: 36px;
          }

          .co-brand-label strong {
            font-size: 15px;
          }

          .co-brand-label span {
            font-size: 11px;
          }

          .co-eyebrow {
            margin-bottom: 15px;
            font-size: 11px;
          }

          .co-story-copy h1 {
            margin-bottom: 12px;
            font-size: 32px;
          }

          .co-story-copy > p {
            font-size: 13px;
            line-height: 1.7;
          }

          .co-features,
          .co-story-footer {
            display: none;
          }

          .co-signin-area {
            padding: 28px 18px;
          }

          .co-card {
            max-width: 480px;
            padding: 28px;
            border-radius: 18px;
          }
        }

        @media (max-width: 380px) {
          .co-brand-label {
            display: none;
          }

          .co-story-copy h1 {
            font-size: 29px;
          }

          .co-card {
            padding: 24px 20px;
          }
        }
      `}</style>

      <section className="co-story">
        <div className="co-brand">
          <div className="co-logo-box">
            <img
              src={logoUrl}
              alt="Cityone Tours"
              onError={handleLogoError}
            />
          </div>

          <div className="co-brand-label">
            <strong>Cityone Tours</strong>
            <span>Travel operations dashboard</span>
          </div>
        </div>

        <div className="co-story-copy">
          <div className="co-eyebrow">
            <span className="co-eyebrow-dot" />
            Your team. Your trips. One workspace.
          </div>

          <h1>
            Great journeys.
            <br />
            <span>Organised here.</span>
          </h1>

          <p>
            Manage quotations, bookings and daily operations
            from one place. Keep every journey moving smoothly.
          </p>

          <div className="co-features">
            <div className="co-feature">
              <span className="co-feature-icon">
                <FileText size={17} />
              </span>
              Costing & invoices
            </div>

            <div className="co-feature">
              <span className="co-feature-icon">
                <CalendarDays size={17} />
              </span>
              Daily operations
            </div>

            <div className="co-feature">
              <span className="co-feature-icon">
                <Users size={17} />
              </span>
              Drivers & suppliers
            </div>

            <div className="co-feature">
              <span className="co-feature-icon">
                <MapPin size={17} />
              </span>
              Inbound & outbound
            </div>
          </div>
        </div>

        <p className="co-story-footer">
          Cityone Tours · Made for your travel team
        </p>
      </section>

      <section className="co-signin-area">
        <form className="co-card" onSubmit={submit} noValidate>
          <div className="co-card-heading">
            <span className="co-card-kicker">Team dashboard</span>
            <h2>Welcome back</h2>
            <p>Sign in to manage your bookings and operations.</p>
          </div>

          {err.form && (
            <div className="co-form-error" role="alert">
              {err.form}
            </div>
          )}

          <div className="co-field">
            <label htmlFor="cityone-email">Email address</label>

            <input
              id="cityone-email"
              className="co-input"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@company.com"
              aria-invalid={Boolean(err.email)}
              aria-describedby={err.email ? 'cityone-email-error' : undefined}
            />

            {err.email && (
              <small id="cityone-email-error" className="co-error">
                {err.email}
              </small>
            )}
          </div>

          <div className="co-field">
            <label htmlFor="cityone-password">Password</label>

            <div className="co-password">
              <input
                id="cityone-password"
                className="co-input"
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                aria-invalid={Boolean(err.password)}
                aria-describedby={
                  err.password ? 'cityone-password-error' : undefined
                }
              />

              <button
                type="button"
                className="co-password-toggle"
                onClick={() => setShow((current) => !current)}
                aria-label={show ? 'Hide password' : 'Show password'}
                aria-pressed={show}
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {err.password && (
              <small id="cityone-password-error" className="co-error">
                {err.password}
              </small>
            )}
          </div>

          <label className="co-remember">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
            />
            Keep me signed in on this device
          </label>

          <button className="co-submit" type="submit" disabled={busy}>
            Sign in
            <ArrowRight size={17} />
          </button>

        </form>

        <p className="co-login-footer">
          © {new Date().getFullYear()} Cityone Tours
        </p>
      </section>
    </div>
  );
}
