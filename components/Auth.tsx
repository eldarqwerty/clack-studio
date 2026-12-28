"use client";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { User } from "@/lib/board";
import { api, useStore } from "@/lib/store";

export function AuthForm({
  register,
  toggle,
}: {
  register: boolean;
  toggle: (register: boolean) => void;
}) {
  const [error, warn] = useState(""),
    [busy, wait] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const body = Object.fromEntries(new FormData(e.currentTarget));
        wait(true);
        warn("");
        try {
          const user = await api<User>(
            register ? "register" : "login",
            "POST",
            body,
          );
          useStore.setState({ user, id: "", live: false });
        } catch (err) {
          warn((err as Error).message);
        } finally {
          wait(false);
        }
      }}
    >
      {register && (
        <label>
          Name
          <input
            className="field"
            autoComplete="name"
            name="name"
            required
            maxLength={48}
          />
        </label>
      )}
      <label>
        Email
        <input
          className="field"
          type="email"
          name="email"
          autoComplete="email"
          required
        />
      </label>
      <label>
        Password
        <input
          className="field"
          type="password"
          name="password"
          autoComplete={register ? "new-password" : "current-password"}
          placeholder="At least 8 characters"
          minLength={8}
          maxLength={128}
          required
        />
      </label>
      {error && <span role="alert">{error}</span>}
      <div className="flex gap-4 items-center flex-wrap">
        <button className="btn orange" disabled={busy}>
          {register ? "Register" : "Sign in"} <ArrowRight size={17} />
        </button>
        <button
          type="button"
          className="textLink"
          onClick={() => {
            toggle(!register);
            warn("");
          }}
        >
          {register ? "Sign in instead" : "Create account"}
        </button>
      </div>
    </form>
  );
}
