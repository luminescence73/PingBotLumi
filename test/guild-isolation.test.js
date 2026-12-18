import assert from "node:assert/strict";
import test from "node:test";
import { CHANNELS } from "../guildConfig.js";
import { trustedAshenGuild, inAshenGuild } from "../src/runtime/guild-scope.js";

test("only the configured Ashen channel establishes trusted guild identity", () => {
  const foreign = { id: "lumivibe" }, ashen = { id: "ashen" };
  const client = { channels: { cache: new Map() }, guilds: { cache: new Map([["lumivibe", foreign]]) } };
  assert.equal(trustedAshenGuild(client), null);
  assert.equal(inAshenGuild(client, { guild: foreign }), false);
  client.channels.cache.set(CHANNELS.START_HERE, { guild: ashen });
  assert.equal(inAshenGuild(client, { guildId: "ashen" }), true);
  assert.equal(inAshenGuild(client, { channel: { guild: ashen } }), true);
  assert.equal(inAshenGuild(client, { guild: foreign }), false);
  assert.equal(inAshenGuild(client, {}), false);
  assert.equal(inAshenGuild(client, { guildId: "ashen", channel: { guild: foreign } }), false);
});

test("foreign reaction, message, member and interaction events are discarded before hydration or processing", async t => {
  const { client } = await import("../src/runtime/client.js");
  const { pool } = await import("../src/runtime/database.js");
  const { Events } = await import("discord.js");
  await import("../src/runtime/messages.js");
  await import("../src/runtime/interactions.js");
  const guild = { id: "ashen" };
  client.channels.cache.set(CHANNELS.START_HERE, { guild });
  t.after(() => client.channels.cache.delete(CHANNELS.START_HERE));
  const attempted = [];
  const forbidden = () => { attempted.push("processing"); throw Error("foreign event was processed"); };
  t.mock.method(pool, "query", forbidden);
  t.mock.method(client.channels, "fetch", forbidden);
  const foreign = { id: "foreign", guildId: "lumivibe", partial: true, fetch: forbidden };
  const reaction = { message: foreign, partial: true, fetch: forbidden };
  for (const event of [Events.MessageReactionAdd, Events.MessageReactionRemove])
    for (const listener of client.listeners(event)) await listener(reaction, { bot: false });
  for (const event of [Events.MessageCreate, Events.MessageDelete])
    for (const listener of client.listeners(event)) await listener(foreign);
  for (const listener of client.listeners(Events.MessageUpdate)) await listener(foreign, foreign);
  for (const listener of client.listeners(Events.InteractionCreate)) await listener({ ...foreign, isButton: forbidden });
  for (const listener of client.listeners(Events.GuildMemberAdd)) await listener({ ...foreign, user: { bot: false }, roles: { add: forbidden } });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(attempted, []);
});
