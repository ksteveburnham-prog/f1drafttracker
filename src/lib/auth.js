// Who is signed in. Anyone can look at the league; changing it needs one of
// the three players' accounts, and the database enforces that.
import { useEffect, useState } from "react";
import { supabase } from "./supabase";

let playerId = null;

/** For actions.js. The database silently skips updates it doesn't allow, so
 * say why before sending one. */
export function requirePlayer() {
  if (!playerId) throw new Error("Sign in first. Only Steve, Trevor and Christine can make changes.");
}

/** { email, playerId, checking }: email without a playerId means an account
 * that isn't one of the players. */
export function useSignIn() {
  const [session, setSession] = useState(undefined); // undefined = not known yet
  const [who, setWho] = useState({ userId: null, playerId: null, error: null });
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;
  useEffect(() => {
    playerId = null;
    if (!userId) { setWho({ userId: null, playerId: null, error: null }); return; }
    let current = true;
    supabase.rpc("my_player_id").then(({ data, error }) => {
      if (!current) return;
      playerId = data ?? null;
      setWho({ userId, playerId, error: error?.message ?? null });
    });
    return () => { current = false; };
  }, [userId]);

  const known = who.userId === userId;
  return {
    email: session?.user.email ?? null,
    playerId: known ? who.playerId : null,
    error: known ? who.error : null,
    checking: session === undefined || !known,
  };
}

/** Emails a sign-in link. Accounts are made ahead of time, so an address
 * that isn't a player's gets nothing. */
export async function sendLink(email) {
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: { shouldCreateUser: false, emailRedirectTo: window.location.origin },
  });
  if (!error) return;
  if (error.code === "otp_disabled" || error.code === "user_not_found") throw new Error("That address isn't set up for this league. Check it, or ask Steve.");
  if (error.status === 429) throw new Error("A link was sent a moment ago. Check your email, or try again in a minute.");
  throw new Error(error.message);
}

export async function signOut() {
  await supabase.auth.signOut({ scope: "local" });
}

/** Set when an emailed link was expired or already used. Read before the
 * Supabase client tidies the address bar. */
export const linkError = (() => {
  const p = new URLSearchParams(window.location.hash.slice(1) || window.location.search);
  if (!p.get("error_description")) return null;
  window.history.replaceState(null, "", window.location.pathname);
  return "That sign-in link has expired or was already used. Send yourself a new one.";
})();
