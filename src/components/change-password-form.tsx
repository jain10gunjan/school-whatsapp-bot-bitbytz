"use client";

import { useState } from "react";
import toast from "react-hot-toast";

export function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }
    setLoading(true);
    const res = await fetch("/api/admin/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
    });
    setLoading(false);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(data.error || "Could not update password");
      return;
    }
    toast.success("Password updated");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  }

  return (
    <form onSubmit={onSubmit} className="bf-card max-w-lg space-y-4 p-6">
      <div>
        <h2 className="text-lg font-semibold text-[var(--ink)]">Change password</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Update your admin password. You will stay signed in after changing it.
        </p>
      </div>

      <label className="block text-sm font-medium">
        Current password
        <input
          className="bf-input"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          required
        />
      </label>

      <label className="block text-sm font-medium">
        New password
        <input
          className="bf-input"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          minLength={8}
          required
        />
      </label>

      <label className="block text-sm font-medium">
        Confirm new password
        <input
          className="bf-input"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          minLength={8}
          required
        />
      </label>

      <button type="submit" disabled={loading} className="bf-btn-primary px-4 py-2.5 text-sm">
        {loading ? "Updating…" : "Update password"}
      </button>
    </form>
  );
}
