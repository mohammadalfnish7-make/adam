"use client";

import { useActionState } from "react";
import { login } from "./actions";

const input =
  "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-stone-900";

/** Shown instead of any page content to people who are not signed in. Says nothing about the record. */
export function SignIn() {
  const [state, action, pending] = useActionState(login, {});
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-5 p-6">
      <h1 className="text-2xl font-semibold tracking-tight">Staff sign in</h1>
      <form action={action} className="space-y-4">
        <div>
          <label htmlFor="username" className="mb-1 block text-sm font-medium">
            Username
          </label>
          <input id="username" name="username" autoComplete="username" required className={input} />
        </div>
        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-medium">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className={input}
          />
        </div>
        {state.error && <p className="text-sm text-red-700">{state.error}</p>}
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-lg bg-stone-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-stone-700 disabled:opacity-40"
        >
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}

export function SetupNeeded() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-3 p-6">
      <h1 className="text-2xl font-semibold tracking-tight">Setup needed</h1>
      <p className="text-sm text-stone-700">
        No account exists yet. Set <code>ADMIN_PASSWORD</code> (and optionally <code>ADMIN_USERNAME</code>) in the
        server settings and restart the app.
      </p>
    </main>
  );
}
