import Link from "next/link";
import type { User } from "@/lib/auth";
import { logout } from "./actions";

export function TopBar({ user }: { user: User }) {
  return (
    <nav className="no-print flex items-center gap-4 border-b border-stone-300 px-6 py-3 text-sm">
      <Link href="/" className="font-semibold">
        Karam Alarab labels
      </Link>
      {user.isAdmin && (
        <Link href="/users" className="text-stone-600 hover:text-stone-900">
          Users
        </Link>
      )}
      <span className="ml-auto text-stone-600">{user.username}</span>
      <form action={logout}>
        <button type="submit" className="font-medium text-stone-600 hover:text-stone-900">
          Sign out
        </button>
      </form>
    </nav>
  );
}
