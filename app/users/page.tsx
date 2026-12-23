import { Suspense } from "react";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { removeUser } from "../actions";
import { SignedOut } from "../gate";
import { TopBar } from "../top-bar";
import { AddUser } from "./add-user";

export default function UsersPage() {
  return (
    <Suspense fallback={null}>
      <Users />
    </Suspense>
  );
}

async function Users() {
  const me = await currentUser();
  if (!me) return <SignedOut />;

  const users = me.isAdmin
    ? (getDb().prepare("SELECT id, username, is_admin, created_at FROM users ORDER BY username").all() as {
        id: number;
        username: string;
        is_admin: number;
        created_at: string;
      }[])
    : [];

  return (
    <>
      <TopBar user={me} />
      <main className="mx-auto w-full max-w-2xl space-y-6 p-6">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">Users</h1>
          <p className="text-sm text-stone-600">Only the people listed here can create labels and open scanned records.</p>
        </header>

        {!me.isAdmin ? (
          <p className="text-sm text-stone-700">Only an admin can manage users.</p>
        ) : (
          <>
            <ul className="divide-y divide-stone-200 rounded-lg border border-stone-300 bg-white">
              {users.map((u) => (
                <li key={u.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                  <span className="font-semibold">{u.username}</span>
                  {u.is_admin === 1 && <span className="rounded bg-stone-200 px-2 py-0.5 text-xs">admin</span>}
                  <span className="ml-auto text-stone-500">added {u.created_at.slice(0, 10)}</span>
                  {u.id !== me.id && (
                    <form action={removeUser}>
                      <input type="hidden" name="id" value={u.id} />
                      <button type="submit" className="font-medium text-red-700 hover:underline">
                        Remove
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
            <AddUser />
          </>
        )}
      </main>
    </>
  );
}
