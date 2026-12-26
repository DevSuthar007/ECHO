
"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowRight,
  Eye,
  EyeOff,
  BrainCircuit,
  LockKeyhole,
} from "lucide-react";

export default function AuthScreen() {
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [supabase] = useState(() => createClient());

  const isLogin = mode === "login";
  async function handleForgotPassword() {
  setError("");
  setMessage("");

  if (!email.trim()) {
    setError("Please enter your email address first.");
    return;
  }

  setLoading(true);

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      {
       redirectTo: "https://echo-memory-l1k0fs2yq-devsuthar110607-8194s-projects.vercel.app/reset-password",
      }
    );

    if (error) throw error;

    setMessage("Password reset link sent! Check your email.");
  } catch (err) {
    setError(
      err instanceof Error ? err.message : "Unable to send reset link."
    );
  } finally {
    setLoading(false);
  }
}

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  setError("");
  setMessage("");

  if (!email.trim() || !password) {
    setError("Please enter your email and password.");
    return;
  }

  if (password.length < 6) {
    setError("Password must be at least 6 characters.");
    return;
  }

  setLoading(true);

  try {
    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });

      if (error) throw error;

      if (!data.session) {
        throw new Error(
          "Signup succeeded, but no session was returned. Check Supabase email confirmation settings."
        );
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) throw error;
    }

    router.replace("/");
    router.refresh();
  } catch (err) {
    setError(
      err instanceof Error ? err.message : "Something went wrong."
    );
  } finally {
    setLoading(false);
  }
}

  async function handleGoogleAuth() {
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin,
        },
      });

      if (error) throw error;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Google authentication failed."
      );
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      {/* Animated background */}
      <div className="ambient-background" aria-hidden="true">
        <div className="ambient-grid" />
        <div className="ambient-glow glow-one" />
        <div className="ambient-glow glow-two" />
        <div className="ambient-glow glow-three" />
        <div className="ambient-orb orb-one" />
        <div className="ambient-orb orb-two" />
        <div className="ambient-orb orb-three" />

        <div className="particle-field">
          {Array.from({ length: 24 }).map((_, i) => (
            <span
              key={i}
              className={`particle particle-${i + 1}`}
            />
          ))}
        </div>

        <div className="ambient-scanline" />
      </div>

      <div className="auth-shell">
        <header className="brand">
          <div className="brand-icon">
            <BrainCircuit size={39} strokeWidth={1.35} />
          </div>
          <span className="brand-name">ECHO</span>
          <span className="brand-divider" />
          <span className="brand-caption">PERSONAL MEMORY SYSTEM</span>
        </header>

        <div className="auth-layout">
          <section className="hero">
            <div className="eyebrow">
              <span className="live-dot" />
              YOUR SECOND BRAIN
            </div>

            <h1>
              Think less about
              <br />
              finding.
              <br />
              <span>Remember more.</span>
            </h1>

            <p className="hero-description">
              Your ideas, documents and knowledge deserve more than scattered
              folders. Give everything a place. Find it when it matters.
            </p>

            <div className="knowledge-visual">
              <div className="visual-heading">
                <span className="visual-line" />
                CONNECTED KNOWLEDGE
              </div>

              <div className="network">
                <svg
                  viewBox="0 0 600 210"
                  role="img"
                  aria-label="Connected knowledge network"
                >
                  <g className="network-lines">
                    <path d="M90 105 L175 45 L290 105 L405 38 L510 90" />
                    <path d="M90 105 L100 165 L195 190 L290 105" />
                    <path d="M290 105 L405 190 L510 150 L510 90" />
                    <path d="M175 45 L195 190" />
                    <path d="M405 38 L405 190" />
                    <path d="M175 45 L405 38" />
                  </g>
                  <g className="network-nodes">
                    <circle cx="90" cy="105" r="5" />
                    <circle cx="100" cy="165" r="5" />
                    <circle cx="175" cy="45" r="8" />
                    <circle cx="195" cy="190" r="7" />
                    <circle cx="290" cy="105" r="9" />
                    <circle cx="405" cy="38" r="7" />
                    <circle cx="405" cy="190" r="8" />
                    <circle cx="510" cy="90" r="5" />
                    <circle cx="510" cy="150" r="5" />
                  </g>
                  <circle className="network-ring" cx="290" cy="105" r="27" />
                  <circle
                    className="network-ring outer"
                    cx="290"
                    cy="105"
                    r="43"
                  />
                </svg>
              </div>

              <div className="visual-footer">
                BUILT FOR THE WAY YOU THINK.
              </div>
            </div>
          </section>

          <section className="form-section">
            <div className="form-topline">
              <span>WELCOME TO ECHO</span>
              <span className="space-status">
                <span className="live-dot" />
                YOUR SPACE AWAITS
              </span>
            </div>

            <div className="auth-card">
              <div className="card-accent" />

              <div className="card-eyebrow">YOUR MEMORY SPACE</div>

              <h2>
                {isLogin ? (
                  <>
                    Welcome <span>back.</span>
                  </>
                ) : (
                  <>
                    Create your <span>space.</span>
                  </>
                )}
              </h2>

              <p className="card-description">
                {isLogin
                  ? "Sign in to reconnect with everything you've saved."
                  : "Start building your personal memory universe."}
              </p>

              <form onSubmit={handleSubmit}>
                <label className="field-label" htmlFor="email">
                  EMAIL ADDRESS
                </label>

                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="auth-input"
                />

                <div className="password-label-row">
                  <label className="field-label" htmlFor="password">
                    PASSWORD
                  </label>
                  <span className="password-hint">MIN. 6 CHARACTERS</span>
                </div>

                <div className="password-wrap">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete={
                      isLogin ? "current-password" : "new-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="auth-input"
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? (
                      <EyeOff size={19} />
                    ) : (
                      <Eye size={19} />
                    )}
                  </button>
                </div>

                {error && <p className="auth-error">{error}</p>}
                {message && <p className="auth-message">{message}</p>}

                <button
                  type="submit"
                  disabled={loading}
                  className="submit-button"
                >
                  <span>
                    {loading
                      ? "Please wait..."
                      : isLogin
                        ? "Enter your memory space"
                        : "Create your account"}
                  </span>
                  {!loading && <ArrowRight size={21} />}
                </button>
              </form>

              <div className="google-divider">
                <span />
                CONTINUE WITH
                <span />
              </div>

              <button
                type="button"
                className="google-button"
                onClick={handleGoogleAuth}
                disabled={loading}
              >
                <span className="google-mark">G</span>
                <span>Google</span>
                <ArrowRight size={18} />
              </button>
              {isLogin && (
  <div className="forgot-password">
    <button
      type="button"
      onClick={handleForgotPassword}
    >
      Forgot password?
    </button>
  </div>
)}
               
              <p className="switch-mode">
                {isLogin ? "New to ECHO?" : "Already have an account?"}
                <button
                  type="button"
                  onClick={() => {
                    setMode(isLogin ? "signup" : "login");
                    setError("");
                    setMessage("");
                  }}
                >
                  {isLogin ? "Create account" : "Sign in"}
                </button>
              </p>

              <div className="card-footer">
                <span>YOUR KNOWLEDGE, IN ONE PLACE.</span>
                <LockKeyhole size={17} />
              </div>
            </div>
          </section>
        </div>
      </div>

      <style jsx>{`
        .auth-page {
          min-height: 100vh;
          position: relative;
          isolation: isolate;
          overflow: hidden;
          background: #0c100e;
          color: #e9e9df;
          padding: 48px 5.5%;
          box-sizing: border-box;
        }

        /* BACKGROUND ATMOSPHERE */

        .ambient-background {
          position: fixed;
          inset: 0;
          z-index: -1;
          overflow: hidden;
          pointer-events: none;
          background:
            radial-gradient(
              ellipse at 18% 40%,
              rgba(104, 143, 57, 0.11),
              transparent 42%
            ),
            radial-gradient(
              ellipse at 88% 80%,
              rgba(93, 125, 49, 0.08),
              transparent 35%
            ),
            #0c100e;
        }

        .ambient-grid {
          position: absolute;
          inset: 0;
          opacity: 0.18;
          background-image:
            linear-gradient(rgba(197, 243, 106, 0.055) 1px, transparent 1px),
            linear-gradient(
              90deg,
              rgba(197, 243, 106, 0.055) 1px,
              transparent 1px
            );
          background-size: 65px 65px;
          mask-image: radial-gradient(
            ellipse at center,
            black 10%,
            transparent 78%
          );
          animation: grid-drift 35s linear infinite;
        }

        .ambient-glow {
          position: absolute;
          border-radius: 50%;
          filter: blur(100px);
          pointer-events: none;
        }

        .glow-one {
          width: 480px;
          height: 480px;
          top: -180px;
          left: 5%;
          background: rgba(143, 190, 75, 0.12);
          animation: glow-float-one 17s ease-in-out infinite alternate;
        }

        .glow-two {
          width: 520px;
          height: 520px;
          right: -180px;
          bottom: -220px;
          background: rgba(112, 151, 58, 0.12);
          animation: glow-float-two 20s ease-in-out infinite alternate;
        }

        .glow-three {
          width: 300px;
          height: 300px;
          left: 42%;
          top: 35%;
          background: rgba(197, 243, 106, 0.055);
          animation: glow-pulse 9s ease-in-out infinite;
        }

        .ambient-orb {
          position: absolute;
          border-radius: 50%;
          border: 1px solid rgba(197, 243, 106, 0.17);
          background: radial-gradient(
            circle at 35% 30%,
            rgba(197, 243, 106, 0.12),
            rgba(197, 243, 106, 0.015) 55%,
            transparent 75%
          );
          box-shadow:
            inset 0 0 35px rgba(197, 243, 106, 0.035),
            0 0 60px rgba(197, 243, 106, 0.025);
          backdrop-filter: blur(2px);
        }

        .orb-one {
          width: 190px;
          height: 190px;
          top: 13%;
          right: 13%;
          animation: orb-float-one 19s ease-in-out infinite;
        }

        .orb-two {
          width: 95px;
          height: 95px;
          bottom: 14%;
          left: 39%;
          animation: orb-float-two 15s ease-in-out infinite;
        }

        .orb-three {
          width: 55px;
          height: 55px;
          top: 65%;
          right: 38%;
          animation: orb-float-three 13s ease-in-out infinite;
        }

        .particle-field {
          position: absolute;
          inset: 0;
        }

        .particle {
          position: absolute;
          width: 3px;
          height: 3px;
          border-radius: 50%;
          background: #c5f36a;
          opacity: 0;
          box-shadow: 0 0 10px rgba(197, 243, 106, 0.8);
          animation: particle-rise 12s linear infinite;
        }

        ${Array.from({ length: 24 })
          .map(
            (_, i) => `
          .particle-${i + 1} {
            left: ${(i * 41 + 7) % 100}%;
            top: ${(i * 29 + 13) % 100}%;
            animation-delay: -${(i * 1.7) % 12}s;
            animation-duration: ${10 + (i % 6) * 2}s;
            transform: scale(${0.6 + (i % 4) * 0.25});
          }
        `
          )
          .join("")}

        .ambient-scanline {
          position: absolute;
          inset: 0;
          opacity: 0.13;
          background: repeating-linear-gradient(
            to bottom,
            transparent 0px,
            transparent 3px,
            rgba(210, 235, 175, 0.035) 4px
          );
        }

        /* MAIN LAYOUT */

        .auth-shell {
          max-width: 1500px;
          margin: 0 auto;
          position: relative;
          z-index: 1;
        }

        .brand {
          display: flex;
          align-items: center;
          gap: 17px;
          margin-bottom: 60px;
        }

        .brand-icon {
          color: #d8e9a4;
          display: flex;
          filter: drop-shadow(0 0 12px rgba(197, 243, 106, 0.3));
        }

        .brand-name {
          font-size: 25px;
          font-weight: 650;
          letter-spacing: 7px;
        }

        .brand-divider {
          height: 28px;
          width: 1px;
          background: rgba(230, 232, 213, 0.25);
          margin: 0 4px;
        }

        .brand-caption {
          font-size: 11px;
          letter-spacing: 3px;
          color: #a3a99b;
        }

        .auth-layout {
          display: grid;
          grid-template-columns: 1.15fr 0.85fr;
          gap: 9%;
          align-items: center;
        }

        .hero {
          padding: 15px 0 0;
        }

        .eyebrow,
        .form-topline,
        .visual-heading,
        .visual-footer,
        .card-eyebrow,
        .field-label,
        .password-hint,
        .card-footer {
          font-family: monospace;
          letter-spacing: 2px;
        }

        .eyebrow {
          display: flex;
          align-items: center;
          gap: 12px;
          font-size: 13px;
          color: #b6c2a8;
          margin-bottom: 34px;
        }

        .live-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #c5f36a;
          box-shadow: 0 0 13px rgba(197, 243, 106, 0.5);
          display: inline-block;
          flex-shrink: 0;
          animation: dot-pulse 2.5s ease-in-out infinite;
        }

        .hero h1 {
          font-size: clamp(54px, 5.2vw, 82px);
          line-height: 1.08;
          letter-spacing: -4.5px;
          font-weight: 450;
          margin: 0;
        }

        .hero h1 span {
          color: #c5f36a;
          text-shadow: 0 0 35px rgba(197, 243, 106, 0.15);
        }

        .hero-description {
          color: #a6ada3;
          font-size: 17px;
          line-height: 1.9;
          max-width: 480px;
          margin-top: 36px;
        }

        .knowledge-visual {
          border-top: 1px solid rgba(224, 230, 205, 0.15);
          margin-top: 38px;
          padding-top: 22px;
          max-width: 700px;
        }

        .visual-heading {
          color: #87947e;
          font-size: 11px;
          display: flex;
          align-items: center;
          gap: 13px;
        }

        .visual-line {
          width: 20px;
          height: 1px;
          background: #c5f36a;
        }

        .network {
          height: 190px;
          margin-top: 8px;
        }

        .network svg {
          width: 100%;
          height: 100%;
          overflow: visible;
        }

        .network-lines path {
          fill: none;
          stroke: rgba(183, 211, 113, 0.38);
          stroke-width: 1.1;
          stroke-dasharray: 7 8;
          animation: network-flow 12s linear infinite;
        }

        .network-nodes circle {
          fill: #c5f36a;
          stroke: #0c100e;
          stroke-width: 2;
          animation: node-glow 3.5s ease-in-out infinite alternate;
        }

        .network-nodes circle:nth-child(3),
        .network-nodes circle:nth-child(4),
        .network-nodes circle:nth-child(6),
        .network-nodes circle:nth-child(7) {
          fill: #0c100e;
          stroke: #c5f36a;
          stroke-width: 2;
        }

        .network-ring {
          fill: none;
          stroke: rgba(197, 243, 106, 0.45);
          stroke-width: 1;
          transform-origin: 290px 105px;
          animation: ring-pulse 4s ease-out infinite;
        }

        .network-ring.outer {
          stroke: rgba(197, 243, 106, 0.18);
          animation-delay: 1.3s;
        }

        .visual-footer {
          color: #b6c2a8;
          font-size: 13px;
          margin-top: 2px;
        }

        /* FORM CARD */

        .form-section {
          width: 100%;
          max-width: 570px;
          justify-self: end;
        }

        .form-topline {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          color: #a4ad9c;
          font-size: 12px;
          margin-bottom: 23px;
        }

        .space-status {
          display: flex;
          align-items: center;
          gap: 10px;
          white-space: nowrap;
        }

        .auth-card {
          position: relative;
          overflow: hidden;
          padding: 52px 50px 35px;
          border: 1px solid rgba(207, 221, 184, 0.18);
          border-radius: 9px;
          background: linear-gradient(
            145deg,
            rgba(25, 35, 28, 0.94),
            rgba(14, 20, 16, 0.96)
          );
          box-shadow:
            0 30px 100px rgba(0, 0, 0, 0.3),
            0 0 55px rgba(146, 190, 79, 0.035);
          backdrop-filter: blur(18px);
          transition:
            border-color 300ms ease,
            box-shadow 300ms ease;
        }

        .auth-card:hover {
          border-color: rgba(197, 243, 106, 0.28);
          box-shadow:
            0 30px 100px rgba(0, 0, 0, 0.3),
            0 0 65px rgba(146, 190, 79, 0.07);
        }

        .card-accent {
          position: absolute;
          top: 0;
          left: 10%;
          width: 80px;
          height: 1px;
          background: #c5f36a;
          box-shadow: 0 0 15px #c5f36a;
          animation: accent-shimmer 4s ease-in-out infinite;
        }

        .card-eyebrow {
          font-size: 12px;
          font-weight: 700;
          color: #c5f36a;
          margin-bottom: 24px;
        }

        .auth-card h2 {
          font-size: clamp(34px, 3vw, 43px);
          line-height: 1.15;
          letter-spacing: -1.8px;
          font-weight: 500;
          margin: 0;
        }

        .auth-card h2 span {
          color: #c5f36a;
        }

        .card-description {
          color: #9ba59a;
          font-size: 15px;
          line-height: 1.7;
          margin: 17px 0 42px;
        }

        .field-label {
          display: block;
          font-size: 12px;
          font-weight: 600;
          color: #c2cbb9;
          margin-bottom: 12px;
        }

        .auth-input {
          width: 100%;
          box-sizing: border-box;
          height: 59px;
          padding: 0 17px;
          border: 1px solid rgba(199, 213, 183, 0.18);
          border-radius: 3px;
          background: rgba(5, 10, 7, 0.48);
          color: #eef0e7;
          font-size: 15px;
          outline: none;
          transition: border-color 180ms, box-shadow 180ms;
        }

        .auth-input:focus {
          border-color: rgba(197, 243, 106, 0.7);
          box-shadow: 0 0 0 3px rgba(197, 243, 106, 0.07);
        }

        .auth-input::placeholder {
          color: #69736b;
        }

        .password-label-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-top: 28px;
        }

        .password-hint {
          color: #87927f;
          font-size: 11px;
          font-weight: 600;
          margin-bottom: 12px;
          white-space: nowrap;
        }

        .password-wrap {
          position: relative;
        }

        .password-wrap .auth-input {
          padding-right: 52px;
        }

        .password-toggle {
          position: absolute;
          top: 50%;
          right: 17px;
          transform: translateY(-50%);
          border: none;
          background: none;
          color: #9da99a;
          cursor: pointer;
          display: flex;
        }

        .submit-button {
          width: 100%;
          height: 61px;
          margin-top: 27px;
          padding: 0 22px;
          border: none;
          border-radius: 3px;
          background: #c5f36a;
          color: #11180c;
          font-size: 15px;
          font-weight: 700;
          display: flex;
          justify-content: space-between;
          align-items: center;
          cursor: pointer;
          transition: background 180ms, transform 180ms, box-shadow 180ms;
        }

        .submit-button:hover:not(:disabled) {
          background: #d3ff7d;
          transform: translateY(-2px);
          box-shadow: 0 8px 30px rgba(197, 243, 106, 0.16);
        }

        .submit-button:disabled {
          opacity: 0.65;
          cursor: wait;
        }

        .auth-error,
        .auth-message {
          font-size: 13px;
          line-height: 1.6;
          margin: 14px 0 0;
        }

        .auth-error {
          color: #ff9e91;
        }

        .auth-message {
          color: #c5f36a;
        }

        .google-divider {
          display: flex;
          align-items: center;
          gap: 15px;
          margin: 28px 0 17px;
          color: #a4ad9c;
          font-family: monospace;
          font-size: 12px;
          letter-spacing: 2px;
          white-space: nowrap;
        }

        .google-divider span {
          flex: 1;
          height: 1px;
          background: rgba(210, 220, 195, 0.2);
        }

        .google-button {
          width: 100%;
          height: 58px;
          padding: 0 20px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          position: relative;
          background: rgba(255, 255, 255, 0.025);
          border: 1px solid rgba(210, 220, 195, 0.2);
          border-radius: 3px;
          color: #e9e9df;
          font-size: 15px;
          font-weight: 650;
          cursor: pointer;
          transition: all 180ms ease;
        }

        .google-button:hover:not(:disabled) {
          border-color: #c5f36a;
          background: rgba(197, 243, 106, 0.06);
        }

        .google-button:disabled {
          opacity: 0.6;
          cursor: wait;
        }

        .google-mark {
          font-family: Arial, sans-serif;
          font-size: 20px;
          font-weight: 800;
          color: #4285f4;
        }

        .switch-mode {
          text-align: center;
          color: #9ca69b;
          font-size: 14px;
          margin: 35px 0 39px;
        }
          .forgot-password {
  display: flex !important;
  justify-content: flex-end;
  margin: 12px 0 18px;
  position: relative;
  z-index: 10;
}

.forgot-password button {
  background: transparent;
  border: none;
  color: #b8d68a;
  font-size: 13px;
  cursor: pointer;
  font-family: inherit;
}

        .switch-mode button {
          border: none;
          background: none;
          color: #c5f36a;
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
          margin-left: 8px;
        }

        .switch-mode button:hover {
          text-decoration: underline;
        }

        .card-footer {
          border-top: 1px solid rgba(210, 220, 195, 0.13);
          padding-top: 25px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          color: #899487;
          font-size: 11px;
          font-weight: 600;
        }

        .card-footer svg {
          color: #c5f36a;
        }

        /* ANIMATIONS */

        @keyframes grid-drift {
          from {
            transform: translateY(0);
          }
          to {
            transform: translateY(65px);
          }
        }

        @keyframes glow-float-one {
          from {
            transform: translate(0, 0) scale(1);
          }
          to {
            transform: translate(100px, 90px) scale(1.25);
          }
        }

        @keyframes glow-float-two {
          from {
            transform: translate(0, 0) scale(1);
          }
          to {
            transform: translate(-100px, -80px) scale(1.2);
          }
        }

        @keyframes glow-pulse {
          0%, 100% {
            opacity: 0.5;
            transform: scale(0.9);
          }
          50% {
            opacity: 1;
            transform: scale(1.25);
          }
        }

        @keyframes orb-float-one {
          0%, 100% {
            transform: translate(0, 0);
          }
          50% {
            transform: translate(-65px, 55px);
          }
        }

        @keyframes orb-float-two {
          0%, 100% {
            transform: translate(0, 0);
          }
          50% {
            transform: translate(45px, -60px);
          }
        }

        @keyframes orb-float-three {
          0%, 100% {
            transform: translate(0, 0);
          }
          50% {
            transform: translate(-35px, -45px);
          }
        }

        @keyframes particle-rise {
          0% {
            opacity: 0;
            translate: 0 25px;
          }
          20% {
            opacity: 0.65;
          }
          80% {
            opacity: 0.45;
          }
          100% {
            opacity: 0;
            translate: 25px -110px;
          }
        }

        @keyframes dot-pulse {
          0%, 100% {
            box-shadow: 0 0 8px rgba(197, 243, 106, 0.35);
          }
          50% {
            box-shadow: 0 0 19px rgba(197, 243, 106, 0.85);
          }
        }

        @keyframes network-flow {
          to {
            stroke-dashoffset: -120;
          }
        }

        @keyframes node-glow {
          from {
            filter: drop-shadow(0 0 1px rgba(197, 243, 106, 0.1));
          }
          to {
            filter: drop-shadow(0 0 7px rgba(197, 243, 106, 0.7));
          }
        }

        @keyframes ring-pulse {
          0% {
            opacity: 0.7;
            transform: scale(0.8);
          }
          100% {
            opacity: 0;
            transform: scale(1.65);
          }
        }

        @keyframes accent-shimmer {
          0%, 100% {
            opacity: 0.55;
            width: 80px;
          }
          50% {
            opacity: 1;
            width: 145px;
          }
        }

        /* RESPONSIVE */

        @media (max-width: 1050px) {
          .auth-layout {
            grid-template-columns: 1fr 0.95fr;
            gap: 5%;
          }

          .auth-card {
            padding: 42px 34px 30px;
          }

          .hero h1 {
            font-size: clamp(48px, 5.5vw, 68px);
          }
        }

        @media (max-width: 760px) {
          .auth-page {
            padding: 28px 20px 45px;
          }

          .brand {
            margin-bottom: 42px;
          }

          .brand-caption {
            font-size: 9px;
            letter-spacing: 1.5px;
          }

          .auth-layout {
            grid-template-columns: 1fr;
            gap: 45px;
          }

          .hero h1 {
            font-size: clamp(48px, 11vw, 68px);
            letter-spacing: -3px;
          }

          .hero-description {
            font-size: 15px;
            margin-top: 22px;
          }

          .knowledge-visual {
            margin-top: 28px;
          }

          .network {
            height: 145px;
          }

          .form-section {
            max-width: none;
          }

          .auth-card {
            padding: 38px 25px 28px;
          }

          .form-topline {
            font-size: 10px;
          }

          .card-description {
            margin-bottom: 32px;
          }

          .orb-one {
            right: -70px;
            top: 28%;
          }

          .orb-two {
            left: 5%;
          }
        }

        @media (max-width: 390px) {
          .brand {
            gap: 10px;
          }

          .brand-name {
            font-size: 21px;
            letter-spacing: 5px;
          }

          .brand-caption {
            font-size: 8px;
          }

          .auth-card {
            padding: 32px 19px 25px;
          }

          .password-hint {
            font-size: 9px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .ambient-background *,
          .network *,
          .live-dot,
          .card-accent {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>
    </main>
  );
}
