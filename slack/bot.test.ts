import { beforeEach, describe, expect, it } from "vitest";
import { snakeSeat } from "../src/rules";
import { boardModal, esc } from "./blocks";
import { DraftBot } from "./bot";
import { checkMessage, FakeSlack, LOCK, MemoryStore, read, slackError } from "./testing";
import { draftView, pickOptions } from "./view";

const CHANNEL = "C1";
const U = { steve: "U-steve", trevor: "U-trevor", christine: "U-christine" } as Record<string, string>;
const dm = (p: string) => `D-${U[p]}`;
const ORDER = ["christine", "steve", "trevor"]; // karting order for race 1
const onClock = (pickNo: number) => ORDER[snakeSeat(pickNo)];

let store: MemoryStore, slack: FakeSlack, bot: DraftBot, errors: string[];

beforeEach(() => {
  store = new MemoryStore(); slack = new FakeSlack(); errors = [];
  bot = new DraftBot(store, slack, () => store.now, m => errors.push(m));
});

const joinAll = async () => { for (const p of Object.keys(U)) await bot.join(U[p], p); };
const board = () => slack.last(CHANNEL);
async function openBoard() {
  await joinAll();
  await bot.start(U.steve, CHANNEL);
  expect(await bot.announce(U.steve, "r1", "haas")).toBeNull();
  expect(await bot.announce(U.trevor, "r1", "mclaren")).toBeNull();
  expect(await bot.announce(U.christine, "r1", "ferrari")).toBeNull();
}
async function pickNext(driverId?: string) {
  const view = draftView(await store.load(), "r1", store.now)!;
  const { pickNo, playerId } = view.next!;
  const { boosted, others } = pickOptions(view, playerId);
  const chosen = driverId ?? [...boosted, ...others][0].driver.id;
  expect(await bot.pick(U[playerId], "r1", pickNo, [chosen])).toBeNull();
  return { pickNo, playerId, chosen };
}

describe("a whole draft in Slack", () => {
  it("runs from announcements to pick 21, messaging only the player whose turn it is", async () => {
    await joinAll();
    expect(slack.log).toHaveLength(0); // nothing goes out until someone posts the board
    await bot.start(U.steve, CHANNEL);
    expect(read(board())).toContain("Waiting for <@U-steve>, <@U-trevor> and <@U-christine>");
    for (const p of ORDER) expect(read(slack.last(dm(p)))).toContain("Announce your active constructor");
    await bot.announce(U.steve, "r1", "haas");
    await bot.announce(U.trevor, "r1", "mclaren");
    expect(store.raw.draft_orders).toHaveLength(0);
    await bot.announce(U.christine, "r1", "ferrari");
    expect(store.raw.draft_orders[0]).toMatchObject({ first_player_id: "christine", second_player_id: "steve", third_player_id: "trevor" });
    expect(read(board())).toContain("Christine picks first: karting qualifier");

    for (let n = 1; n <= 21; n++) {
      expect(read(board())).toContain(`<@${U[onClock(n)]}>, you're on the clock`);
      const asking = ORDER.filter(p => slack.all(dm(p)).some(m => read(m).includes("lock_in")));
      expect(asking).toEqual([onClock(n)]);
      expect((await pickNext()).pickNo).toBe(n);
    }
    expect(store.raw.drafts).toHaveLength(21);
    expect(new Set(store.raw.drafts.map(d => d.driver_id)).size).toBe(21);
    expect(read(board())).toContain("All 21 picks are in.");
    expect(slack.all(CHANNEL)).toHaveLength(1); // one card, edited in place
    for (const p of ORDER) expect(slack.all(dm(p))).toHaveLength(8); // 1 announcement + 7 picks
    expect(errors).toEqual([]);
  });

  it("says who is next and which pick is yours", async () => {
    await openBoard();
    await pickNext("leclerc");
    expect(read(slack.last(dm("christine")))).toContain("Locked in for pick 1: *Leclerc* · _boosted_");
    expect(read(slack.last(dm("christine")))).toContain("Steve is next. Your next pick is 6");
    expect(read(board())).toContain("20 picks to go · next up: Trevor, Trevor, Steve");
    await pickNext();
    await pickNext();
    expect(read(slack.all(dm("trevor"))[1])).toContain("You pick again straight away: pick 4.");
  });
});

describe("starting a draft", () => {
  it("only starts for the commissioner, and nothing happens before that", async () => {
    await joinAll();
    expect(await bot.start(U.trevor, CHANNEL)).toBe("Only Steve can start the draft.");
    expect(await bot.start("U-stranger", CHANNEL)).toContain("Only Steve");
    expect(await bot.showBoard(CHANNEL)).toContain("hasn't started");
    expect(await bot.announce(U.trevor, "r1", "mclaren")).toContain("hasn't started yet");
    await bot.sync();
    expect(slack.log).toHaveLength(0);
    expect(store.raw.active_constructor_declarations).toHaveLength(0);
    expect(await bot.start(U.steve, CHANNEL)).toContain("Started the Bahrain draft");
    expect(store.race("r1").draft_started_at).toBeTruthy();
    expect(await bot.start(U.steve, CHANNEL)).toContain("already started");
    expect(slack.all(CHANNEL)).toHaveLength(1);
  });

  it("doesn't start when the board can't be posted, or after the lock", async () => {
    await joinAll();
    const post = slack.post.bind(slack);
    slack.post = async () => { throw slackError("not_in_channel"); };
    expect(await bot.start(U.steve, CHANNEL)).toContain("/invite");
    expect(store.race("r1").draft_started_at).toBeNull();
    slack.post = post;
    store.now = LOCK;
    expect(await bot.start(U.steve, CHANNEL)).toBe("The Bahrain draft is locked.");
  });

  it("posts the board in the last channel when the website starts the next race", async () => {
    await openBoard();
    store.race("r1").status = "complete";
    await bot.sync();
    expect(slack.all(CHANNEL)).toHaveLength(1);
    await store.startDraft("r2");
    await bot.sync();
    expect(slack.all(CHANNEL)).toHaveLength(2);
    expect(read(board())).toContain("Race 2, round 2");
    expect(read(slack.last(dm("trevor")))).toContain("Announce your active constructor for *Race 2");
  });
});

describe("the driver list", () => {
  it("puts boosted cars first, never boosts Stroll, and leaves out taken drivers", async () => {
    await openBoard();
    await pickNext("norris");
    let view = draftView(await store.load(), "r1", store.now)!;
    expect(pickOptions(view, "trevor").boosted.map(o => o.label)).toEqual(["Piastri — McLaren"]);
    expect(read(slack.last(dm("steve")))).not.toContain("Norris");
    store.raw.active_constructor_declarations[0].constructor_id = "aston-martin";
    view = draftView(await store.load(), "r1", store.now)!;
    expect(pickOptions(view, "steve").boosted.map(o => o.driver.id)).toEqual(["alonso"]);
    expect(pickOptions(view, "steve").others.map(o => o.label)).toContain("Stroll* — Aston Martin");
  });

  it("sorts each group by last name", async () => {
    store.raw.drivers.find(d => d.id === "bottas")!.name = "Valtteri Bottas";
    store.raw.drivers.find(d => d.id === "albon")!.name = "Zed Albon";
    await openBoard();
    const { boosted, others } = pickOptions(draftView(await store.load(), "r1", store.now)!, "christine");
    expect(boosted.map(o => o.driver.id)).toEqual(["hamilton", "leclerc"]);
    expect(others.map(o => o.driver.id).slice(0, 6)).toEqual(["albon", "alonso", "antonelli", "bearman", "bortoleto", "bottas"]);
  });

  it("drops the boosted heading when those cars are gone", async () => {
    await openBoard();
    await pickNext("bearman");
    store.raw.drafts.push({ id: "x", race_id: "r1", player_id: "trevor", driver_id: "camara", pick_no: 3 });
    await bot.sync();
    expect(read(slack.last(dm("steve")))).not.toContain("Boosted for you");
    expect(read(slack.last(dm("steve")))).toContain("no boosted cars left");
  });

  it("offers a substitute in the replaced driver's seat", async () => {
    store.raw.race_driver_overrides.push({ id: "o", race_id: "r1", driver_id: "tsunoda", constructor_id: null, active: true, replaces_driver_id: "stroll" });
    await openBoard();
    const prompt = read(slack.last(dm("christine")));
    expect(prompt).toContain("Tsunoda — Aston Martin (scores x2)");
    expect(prompt).not.toContain("Stroll*");
  });

  it("names the chosen driver in the question without saving anything", async () => {
    await openBoard();
    await bot.choose(U.christine, "r1", 1, 0, "piastri");
    expect(read(slack.last(dm("christine")))).toContain("Lock in Piastri for pick 1?");
    expect(store.raw.drafts).toHaveLength(0);
    await bot.choose(U.steve, "r1", 1, 0, "norris"); // not Steve's turn: ignored
    expect(read(slack.last(dm("christine")))).toContain("Lock in Piastri for pick 1?");
  });
});

describe("back-to-back picks", () => {
  const trevorsTurn = async () => { await openBoard(); await pickNext("leclerc"); await pickNext("bearman"); };

  it("takes both from one message, then moves to the next player", async () => {
    await trevorsTurn();
    expect(read(board())).toContain("you're on the clock for picks 3 and 4");
    expect(read(board())).toContain("next up: Steve, Christine, Christine");
    const before = slack.all(dm("trevor")).length;
    expect(read(slack.last(dm("trevor")))).toContain("picks 3 and 4 of 21");
    await bot.choose(U.trevor, "r1", 3, 0, "norris");
    await bot.choose(U.trevor, "r1", 3, 1, "piastri");
    expect(read(slack.last(dm("trevor")))).toContain("Lock in Norris for pick 3 and Piastri for pick 4?");
    expect(store.raw.drafts).toHaveLength(2);
    expect(await bot.pick(U.trevor, "r1", 3, ["norris", "piastri"])).toBeNull();
    expect(store.raw.drafts.slice(2).map(d => [d.pick_no, d.player_id, d.driver_id])).toEqual([[3, "trevor", "norris"], [4, "trevor", "piastri"]]);
    const done = read(slack.last(dm("trevor")));
    expect(done).toContain("pick 3: *Norris*");
    expect(done).toContain("pick 4: *Piastri*");
    expect(done).toContain("Steve is next. Your next pick is 9");
    expect(slack.all(dm("trevor"))).toHaveLength(before);
    expect(read(slack.last(dm("steve")))).toContain("pick 5 of 21");
    const sent = slack.log.length;
    await bot.sync();
    expect(slack.log).toHaveLength(sent);
  });

  it("still takes just the first, then asks for the second", async () => {
    await trevorsTurn();
    expect(await bot.pick(U.trevor, "r1", 3, ["norris", null])).toBeNull();
    expect(read(slack.last(dm("trevor")))).toContain("You're up: pick 4 of 21");
    expect(read(slack.last(dm("trevor")))).not.toContain("choose_driver_2");
  });

  it("saves neither when the two don't work together", async () => {
    await trevorsTurn();
    expect(await bot.pick(U.trevor, "r1", 3, ["norris", "norris"])).toContain("same driver twice");
    expect(await bot.pick(U.trevor, "r1", 3, [null, "norris"])).toContain("pick 3 as well");
    expect(await bot.pick(U.trevor, "r1", 3, ["norris", "leclerc"])).toContain("Leclerc isn't available");
    expect(store.raw.drafts).toHaveLength(2);
  });

  it("ignores a second driver when the next pick is someone else's", async () => {
    await openBoard();
    expect(await bot.pick(U.christine, "r1", 1, ["norris", "piastri"])).toBeNull();
    expect(store.raw.drafts).toHaveLength(1);
  });

  it("asks again for the second when only that one is undone", async () => {
    await trevorsTurn();
    await bot.pick(U.trevor, "r1", 3, ["norris", "piastri"]);
    store.undoLastPick();
    await bot.sync();
    expect(read(slack.last(dm("trevor")))).toContain("You're up: pick 4 of 21");
    expect(read(slack.last(dm("steve")))).toContain("on hold");
  });
});

describe("refusals", () => {
  it("refuses the wrong player, an old button, a taken driver, no driver, and strangers", async () => {
    await openBoard();
    expect(await bot.pick(U.steve, "r1", 2, ["norris"])).toBe("It's Christine's turn: pick 1.");
    expect(await bot.pick(U.christine, "r1", 1, [])).toBe("Choose a driver first, then press Lock in.");
    expect(await bot.pick("U-stranger", "r1", 1, ["norris"])).toContain("haven't joined");
    await pickNext("norris");
    expect(await bot.pick(U.christine, "r1", 1, ["piastri"])).toBe("Pick 1 is already in: Norris.");
    expect(await bot.pick(U.steve, "r1", 2, ["norris"])).toContain("Norris isn't available");
    expect(await bot.pick(U.steve, "r1", 2, ["tsunoda"])).toContain("isn't available"); // no seat
    expect(store.raw.drafts).toHaveLength(1);
  });

  it("saves one pick when Lock in is clicked twice at once", async () => {
    await openBoard();
    const replies = await Promise.all([bot.pick(U.christine, "r1", 1, ["norris"]), bot.pick(U.christine, "r1", 1, ["norris"])]);
    expect(replies).toEqual([null, "Pick 1 is already in: Norris."]);
    expect(store.raw.drafts).toHaveLength(1);
  });

  it("reports a pick that the website won by a moment", async () => {
    await openBoard();
    const real = store.addPicks.bind(store);
    store.addPicks = async (...a) => { store.addPicks = real; await real("r1", "christine", [{ driverId: "norris", pickNo: 1 }]); await real(...a); };
    expect(await bot.pick(U.christine, "r1", 1, ["piastri"])).toContain("Someone got there first");
    expect(read(board())).toContain("Norris");
  });

  it("only lets players announce constructors they own, once, within the cap", async () => {
    await joinAll();
    await bot.start(U.steve, CHANNEL);
    expect(await bot.announce(U.steve, "r1", "ferrari")).toBe("That isn't one of your constructors.");
    for (const r of ["r2", "r3"]) store.raw.active_constructor_declarations.push({ race_id: r, player_id: "steve", constructor_id: "haas" });
    await bot.sync();
    expect(read(slack.last(dm("steve")))).toContain("Haas · used up");
    expect(await bot.announce(U.steve, "r1", "haas")).toContain("Haas is used up");
    expect(await bot.announce(U.steve, "r1", "mercedes")).toBeNull();
    expect(await bot.announce(U.steve, "r1", "mercedes")).toContain("already announced Mercedes");
  });

  it("won't start before the season is set up, or after the last race", async () => {
    store.raw.karting_results = [];
    expect(await bot.start(U.steve, CHANNEL)).toContain("Season setup isn't finished");
    for (const r of store.raw.races) r.status = "complete";
    expect(await bot.start(U.steve, CHANNEL)).toContain("no races left");
    expect(slack.log).toHaveLength(0);
  });
});

describe("keeping up with the website and the clock", () => {
  it("follows picks and undos made on the website", async () => {
    await openBoard();
    await store.addPicks("r1", "christine", [{ driverId: "norris", pickNo: 1 }]);
    await bot.sync();
    expect(read(slack.last(dm("christine")))).toContain("Locked in for pick 1: *Norris*");
    expect(read(slack.last(dm("steve")))).toContain("pick 2 of 21");
    store.undoLastPick();
    await bot.sync();
    expect(read(slack.last(dm("steve")))).toContain("Pick 2 is on hold");
    expect(read(slack.all(dm("christine"))[1])).toContain("open again");
    expect(read(slack.last(dm("christine")))).toContain("lock_in"); // a new message, so Slack notifies
  });

  it("sends nothing when nothing changed", async () => {
    await openBoard();
    const before = slack.log.length;
    await bot.sync();
    await bot.sync();
    expect(slack.log).toHaveLength(before);
  });

  it("closes the open question at the lock, and reopens it when Settings unlocks the race", async () => {
    await openBoard();
    await pickNext();
    store.now = LOCK;
    expect(await bot.pick(U.steve, "r1", 2, ["norris"])).toBe("The Bahrain draft is locked.");
    expect(read(slack.last(dm("steve")))).toContain("locked before pick 2 went in, so it scores 0");
    expect(read(board())).toContain("20 picks missing");
    expect(store.raw.drafts).toHaveLength(1); // never picks for anyone
    store.race("r1").draft_unlocked = true;
    await bot.sync();
    expect(read(slack.last(dm("steve")))).toContain("lock_in");
  });

  it("closes announcements at the lock and when the race is cancelled", async () => {
    await joinAll();
    await bot.start(U.steve, CHANNEL);
    store.now = LOCK;
    await bot.sync();
    expect(read(slack.last(dm("steve")))).toContain("locked before you announced");
    store.race("r1").status = "cancelled";
    await bot.sync();
    expect(read(board())).toContain("cancelled");
    expect(store.raw.active_constructor_declarations).toHaveLength(0);
  });

  it("picks up where it left off after a restart", async () => {
    await openBoard();
    const restarted = new DraftBot(store, slack, () => store.now, m => errors.push(m));
    const before = slack.log.length;
    await restarted.sync();
    expect(slack.log).toHaveLength(before);
    expect(await restarted.pick(U.christine, "r1", 1, ["norris"])).toBeNull();
  });
});

describe("joining, leaving and moving the board", () => {
  it("messages a player who joins mid-draft, and hands over cleanly when someone leaves", async () => {
    await bot.join(U.steve, "steve");
    await bot.start(U.steve, CHANNEL);
    expect(read(board())).toContain("Trevor and Christine haven't joined in Slack");
    expect(await bot.join("U-other", "steve")).toContain("didn't work");
    expect(await bot.join(U.steve, "trevor")).toContain("didn't work");
    await bot.join("U-wrong", "christine");
    expect(read(slack.last("D-U-wrong"))).toContain("Announce your active constructor");
    await bot.leave("U-wrong");
    expect(read(slack.last("D-U-wrong"))).toContain("You've left the draft");
    expect(await bot.announce("U-wrong", "r1", "ferrari")).toContain("haven't joined");
    await bot.join(U.christine, "christine");
    expect(read(slack.last(dm("christine")))).toContain("Announce your active constructor");
  });

  it("offers only the free players, and can be a message or a sentence", async () => {
    await bot.join(U.steve, "steve");
    const prompt = await bot.joinPrompt("U-new");
    expect(JSON.stringify(prompt)).not.toContain("I'm Steve");
    checkMessage(prompt as never);
    expect(await bot.joinPrompt(U.steve)).toContain("already in as Steve");
  });

  it("moves the board instead of keeping two", async () => {
    await openBoard();
    await bot.showBoard("C2");
    expect(read(board())).toContain("moved to a newer message");
    await pickNext("norris");
    expect(read(slack.last("C2"))).toContain("Norris");
    expect(read(board())).not.toContain("Norris");
  });
});

describe("when Slack misbehaves", () => {
  it("keeps the pick and retries the message later", async () => {
    await openBoard();
    const post = slack.post.bind(slack);
    slack.post = async () => { throw slackError("ratelimited"); };
    expect(await bot.pick(U.christine, "r1", 1, ["norris"])).toBeNull();
    expect(store.raw.drafts).toHaveLength(1);
    expect(errors).toEqual(["Couldn't message Steve: ratelimited"]);
    slack.post = post;
    await bot.sync();
    expect(read(slack.last(dm("steve")))).toContain("pick 2 of 21");
  });

  it("sends an open question again if it was deleted, and explains a missing invite", async () => {
    await openBoard();
    slack.channels.get(dm("christine"))!.clear();
    store.raw.settings.push({ key: "boost_pct", value: 20 }); // changes the prompt
    await bot.sync();
    expect(read(slack.last(dm("christine")))).toContain("score +20%");
    slack.post = async () => { throw slackError("not_in_channel"); };
    expect(await bot.showBoard(CHANNEL)).toContain("/invite");
  });
});

it("builds a valid full-board window and escapes Slack markup", async () => {
  await openBoard();
  await pickNext("norris");
  const modal = boardModal(draftView(await store.load(), "r1", store.now)!);
  checkMessage({ blocks: modal.blocks });
  expect(modal.title.text.length).toBeLessThanOrEqual(24);
  expect(read(modal)).toContain("on the clock");
  expect(esc("<!channel> & co")).toBe("&lt;!channel&gt; &amp; co");
});
