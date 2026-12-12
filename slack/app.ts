// Connects the bot to Slack through Bolt and Socket Mode. The bot dials out,
// so nothing is hosted and nothing on this machine is exposed.
import { App, LogLevel, type BlockButtonAction, type BlockStaticSelectAction, type types } from "@slack/bolt";
import { DraftBot, type SlackApi } from "./bot";
import { CHOOSE, HELP, parseChosen, parsePickBlockId, type Message } from "./blocks";
import type { Store } from "./store";

type KnownBlock = types.KnownBlock;

export interface SlackConfig { botToken: string; appToken: string; slackApiUrl?: string }

const FAILED = "Something went wrong on my side. Check the board before you try again.";

export function createSlackApp(store: Store, { botToken, appToken, slackApiUrl }: SlackConfig) {
  const app = new App({
    token: botToken, appToken, socketMode: true, logLevel: LogLevel.WARN,
    // Give up after a few seconds rather than hold up the next player's click.
    clientOptions: { retryConfig: { retries: 2, maxTimeout: 2000 }, ...(slackApiUrl && { slackApiUrl }) },
  });

  const api: SlackApi = {
    async post(channel, { text, blocks }) {
      const r = await app.client.chat.postMessage({ channel, text, blocks, unfurl_links: false });
      return { channel: r.channel!, ts: r.ts! };
    },
    async update(channel, ts, { text, blocks }) { await app.client.chat.update({ channel, ts, text, blocks }); },
    async openDm(users) { return (await app.client.conversations.open({ users })).channel!.id!; },
  };
  const bot = new DraftBot(store, api);

  /** Run a handler; whatever it returns goes back as a private reply that
   * leaves the original message alone. */
  async function reply(respond: (m: { response_type: "ephemeral"; replace_original: boolean; text: string; blocks?: KnownBlock[] }) => Promise<unknown>,
    work: () => Promise<string | Message | null | void>, replace = false) {
    let out: string | Message | null | void;
    try { out = await work(); } catch (e) { console.error(e); out = FAILED; }
    if (!out) return;
    const body = typeof out === "string" ? { text: out } : out;
    await respond({ response_type: "ephemeral", replace_original: replace, ...body });
  }

  app.command("/draft", async ({ ack, command, respond }) => {
    await ack();
    const user = command.user_id;
    await reply(respond, async () => {
      switch (command.text.trim().toLowerCase()) {
        case "": return bot.showBoard(command.channel_id);
        case "start": return bot.start(user, command.channel_id);
        case "join": return bot.joinPrompt(user);
        case "leave": return bot.leave(user);
        default: return HELP;
      }
    });
  });

  app.action<BlockButtonAction>({ type: "block_actions", action_id: /^join:/ }, async ({ ack, body, action, respond }) => {
    await ack();
    await reply(respond, () => bot.join(body.user.id, action.value!), true);
  });

  app.action<BlockButtonAction>({ type: "block_actions", action_id: /^announce:/ }, async ({ ack, body, action, respond }) => {
    await ack();
    await reply(respond, () => bot.announce(body.user.id, action.block_id.replace(/^announce:/, ""), action.value!));
  });

  app.action<BlockStaticSelectAction>({ type: "block_actions", action_id: /^choose_driver/ }, async ({ ack, body, action }) => {
    await ack();
    const at = parsePickBlockId(action.block_id);
    if (at) await bot.choose(body.user.id, at.raceId, at.pickNo, CHOOSE.indexOf(action.action_id), action.selected_option?.value ?? null).catch(e => console.error(e));
  });

  app.action<BlockButtonAction>({ type: "block_actions", action_id: "lock_in" }, async ({ ack, body, action, respond }) => {
    await ack();
    const at = parsePickBlockId(action.block_id);
    if (!at) return;
    // What the lists show right now wins. The button also carries the last
    // choices, in case Slack leaves the lists' state out of the click.
    const shown = body.state?.values?.[action.block_id];
    const carried = parseChosen(action.value);
    const chosen = CHOOSE.map((id, i) => shown?.[id]?.selected_option?.value ?? carried[i] ?? null);
    await reply(respond, () => bot.pick(body.user.id, at.raceId, at.pickNo, chosen));
  });

  app.action<BlockButtonAction>({ type: "block_actions", action_id: "view_board" }, async ({ ack, body, action, client, respond }) => {
    await ack();
    await reply(respond, async () => {
      const view = await bot.boardModal(action.value!);
      if (view) await client.views.open({ trigger_id: body.trigger_id, view });
    });
  });

  return { app, bot };
}
