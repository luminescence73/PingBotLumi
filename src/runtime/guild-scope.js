import { CHANNELS } from "../../guildConfig.js";

// Only the preconfigured, immutable Ashen entry channel may establish identity.
// Never fall back to the first guild on the bot's account or to a caller override.
export function trustedAshenGuild(client) {
  return client.channels.cache.get(CHANNELS.START_HERE)?.guild || null;
}

export function inAshenGuild(client, resource) {
  const target = trustedAshenGuild(client)?.id;
  const known = [resource?.guildId, resource?.guild?.id, resource?.channel?.guildId, resource?.channel?.guild?.id]
    .filter(id => typeof id === "string" && id.length > 0);
  return Boolean(target && known.length && known.every(id => id === target));
}
