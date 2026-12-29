"use client";
import { useState } from "react";
import { Modal } from "@/components/Modal";
import type { User } from "@/lib/board";
import { api, useStore } from "@/lib/store";

export function PasswordDialog({
  user,
  close,
}: {
  user: User;
  close: () => void;
}) {
  const [error, warn] = useState(""),
    [busy, wait] = useState(false);
  return (
    <Modal title="Change password" close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          wait(true);
          warn("");
          try {
            await api("me/password", "POST", {
              current: data.get("current"),
              password: data.get("password"),
            });
            useStore.getState().toast("Password changed");
            close();
          } catch (err) {
            warn((err as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        {/* Tells a password manager which saved password to update. */}
        <input
          type="email"
          name="email"
          autoComplete="username"
          defaultValue={user.email}
          hidden
          readOnly
        />
        <label>
          Current password
          <input
            className="field"
            type="password"
            name="current"
            autoComplete="current-password"
            maxLength={128}
            required
          />
        </label>
        <label>
          New password
          <input
            className="field"
            type="password"
            name="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            minLength={8}
            maxLength={128}
            required
          />
          <small>Other devices will be signed out.</small>
        </label>
        {error && <span role="alert">{error}</span>}
        <button className="btn orange" disabled={busy}>
          Change password
        </button>
      </form>
    </Modal>
  );
}
