
"use client";

import { useState, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { LockKeyhole, ArrowRight } from "lucide-react";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
  async function verifyResetSession() {
    const code = new URLSearchParams(window.location.search).get("code");

    if (!code) return;

    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      setError("Reset link is invalid or expired. Request a new one.");
    }
  }

  verifyResetSession();
}, [supabase]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({ password });

      if (error) throw error;

      setMessage("Password updated successfully!");

      setTimeout(() => {
        router.replace("/");
        router.refresh();
      }, 1500);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update password."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#0c100e] text-[#e9e9df] flex items-center justify-center p-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-8 space-y-5"
      >
        <div className="flex items-center gap-3">
          <LockKeyhole size={25} />
          <h1 className="text-2xl font-semibold">Reset Password</h1>
        </div>

        <p className="text-sm text-white/60">
          Create a new password for your ECHO account.
        </p>

        <input
          type="password"
          placeholder="New password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={6}
          className="w-full rounded-xl border border-white/10 bg-black/30 p-4 outline-none"
        />

        <input
          type="password"
          placeholder="Confirm new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          minLength={6}
          className="w-full rounded-xl border border-white/10 bg-black/30 p-4 outline-none"
        />

        {error && <p className="text-sm text-red-400">{error}</p>}
        {message && <p className="text-sm text-green-400">{message}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-[#b8d68a] p-4 font-semibold text-black disabled:opacity-50"
        >
          {loading ? "Updating..." : "Update Password"}
          {!loading && <ArrowRight className="inline ml-2" size={17} />}
        </button>
      </form>
    </main>
  );
}
