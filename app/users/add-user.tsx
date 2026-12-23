"use client";

import { useActionState } from "react";
import { addUser } from "../actions";

const input =
  "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-stone-900";

export function AddUser() {
  const [state, action, pending] = useActionState(addUser, {});
  return (
    <form action={action} className="space-y-4 rounded-lg border border-stone-300 bg-white p-5">
      <h2 className="font-semibold">Add a user</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="new-username" className="mb-1 block text-sm font-medium">
            Username
          </label>
          <input id="new-username" name="username" autoComplete="off" required className={input} />
        </div>
        <div>
          <label htmlFor="new-password" className="mb-1 block text-sm font-medium">
            Password (8 characters or more)
          </label>
          <input
            id="new-password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            className={input}
          />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="admin" /> Admin (can add and remove users)
      </label>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      {state.ok && <p className="text-sm text-green-700">{state.ok}</p>}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-stone-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-stone-700 disabled:opacity-40"
      >
        {pending ? "Adding…" : "Add user"}
      </button>
    </form>
  );
}
