
"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { Sparkles, ArrowRight, Eye, EyeOff } from "lucide-react";

export default function AuthScreen() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [supabase] = useState(() => createClient());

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
          setMessage("Account created! Check your email for the confirmation link, then log in.");
        } else {
          setMessage("Account created successfully!");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) throw error;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "24px",
        background: "#211e18",
        color: "#eee5d5",
      }}
    >
      <section
        style={{
          width: "100%",
          maxWidth: "430px",
          padding: "42px",
          border: "1px solid rgba(216,199,168,0.2)",
          borderRadius: "24px",
          background: "rgba(65,57,43,0.55)",
          backdropFilter: "blur(24px)",
          boxShadow: "0 25px 80px rgba(0,0,0,0.3)",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: "34px" }}>
          <div style={{ color: "#d8c7a8", marginBottom: "14px" }}>
            <Sparkles size={30} style={{ margin: "auto" }} />
          </div>

          <h1
            style={{
              fontSize: "30px",
              letterSpacing: "5px",
              fontWeight: 600,
            }}
          >
            ECHO
          </h1>

          <p style={{ color: "#b8aa91", fontSize: "13px", marginTop: "8px" }}>
            Your Second Brain
          </p>

          <h2 style={{ fontSize: "21px", marginTop: "34px" }}>
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h2>

          <p style={{ color: "#b8aa91", fontSize: "13px", marginTop: "8px" }}>
            {mode === "login"
              ? "Sign in to enter your memory universe."
              : "Start building your personal memory space."}
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <label style={labelStyle}>Email address</label>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            style={inputStyle}
          />

          <label style={{ ...labelStyle, marginTop: "20px" }}>Password</label>

          <div style={{ position: "relative" }}>
            <input
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              style={{ ...inputStyle, paddingRight: "48px" }}
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label="Toggle password visibility"
              style={{
                position: "absolute",
                right: "14px",
                top: "13px",
                color: "#b8aa91",
                background: "none",
                border: "none",
                cursor: "pointer",
              }}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {error && (
            <p style={{ color: "#f0a69a", fontSize: "13px", marginTop: "16px" }}>
              {error}
            </p>
          )}

          {message && (
            <p style={{ color: "#d8c7a8", fontSize: "13px", marginTop: "16px" }}>
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%",
              marginTop: "26px",
              padding: "14px",
              borderRadius: "12px",
              border: "none",
              background: "#d8c7a8",
              color: "#211e18",
              fontWeight: 600,
              cursor: loading ? "wait" : "pointer",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              gap: "10px",
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading
              ? "Please wait..."
              : mode === "login"
                ? "Sign in"
                : "Create account"}
            {!loading && <ArrowRight size={17} />}
          </button>
        </form>

        <p style={{ textAlign: "center", marginTop: "26px", fontSize: "13px", color: "#b8aa91" }}>
          {mode === "login" ? "New to ECHO?" : "Already have an account?"}{" "}
          <button
            type="button"
            onClick={() => {
              setMode(mode === "login" ? "signup" : "login");
              setError("");
              setMessage("");
            }}
            style={{
              color: "#e5d2ad",
              background: "none",
              border: "none",
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            {mode === "login" ? "Create account" : "Sign in"}
          </button>
        </p>
      </section>
    </main>
  );
}

const labelStyle = {
  display: "block",
  fontSize: "13px",
  color: "#d8c7a8",
  marginBottom: "9px",
};

const inputStyle = {
  width: "100%",
  boxSizing: "border-box" as const,
  padding: "14px",
  borderRadius: "10px",
  border: "1px solid rgba(216,199,168,0.22)",
  background: "rgba(25,22,17,0.5)",
  color: "#eee5d5",
  outline: "none",
  fontSize: "14px",
};
