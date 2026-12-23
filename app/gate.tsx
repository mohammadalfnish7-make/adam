import { needsSetup } from "@/lib/db";
import { SetupNeeded, SignIn } from "./sign-in";

/** What anyone who is not signed in gets, on every page: a sign-in form and nothing else. */
export function SignedOut() {
  return needsSetup() ? <SetupNeeded /> : <SignIn />;
}
