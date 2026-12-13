// Makes sign-in accounts for the three players on the LOCAL stack, with
// made-up addresses (steve@example.test and so on).   npm run logins:local
// Sign-in emails never leave this machine: read them at http://localhost:54324
import { must, serviceClient } from "./local-db";

const db = serviceClient();
const players = must(await db.from("players").select("id, name").order("seat"), "players") ?? [];
for (const p of players) {
  const email = `${p.name.toLowerCase()}@example.test`;
  const { error } = await db.auth.admin.createUser({ email, email_confirm: true });
  if (error && error.code !== "email_exists") throw error;
  must(await db.from("player_logins").upsert({ player_id: p.id, email }), `login for ${p.name}`);
  console.log(`${p.name}: ${email}`);
}
