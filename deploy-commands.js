import { REST, Routes } from "discord.js";
import * as startCommand     from "./commands/start.js";
import * as statusCommand    from "./commands/status.js";
import * as exploreCommand   from "./commands/explore.js";
import * as shopCommand      from "./commands/shop.js";
import * as inventoryCommand from "./commands/inventory.js";
import * as lootCommand      from "./commands/loot.js";
import * as craftCommand     from "./commands/craft.js";
import * as questsCommand    from "./commands/quests.js";
import * as rankCommand      from "./commands/rank.js";
import * as guildCommand     from "./commands/guild.js";
import * as marketCommand    from "./commands/market.js";
import * as skillsCommand    from "./commands/skills.js";
import * as duelCommand      from "./commands/duel.js";

const commands = [
  startCommand.data.toJSON(),
  statusCommand.data.toJSON(),
  exploreCommand.data.toJSON(),
  shopCommand.data.toJSON(),
  inventoryCommand.data.toJSON(),
  lootCommand.data.toJSON(),
  craftCommand.data.toJSON(),
  questsCommand.data.toJSON(),
  rankCommand.data.toJSON(),
  guildCommand.data.toJSON(),
  marketCommand.data.toJSON(),
  skillsCommand.data.toJSON(),
  duelCommand.data.toJSON(),
];

const token    = process.env.DISCORD_BOT_TOKEN;
const clientId = process.env.DISCORD_CLIENT_ID;
// Commands are registered globally by default (available in every server the
// bot is in). Pass a guild ID as a CLI arg only if you explicitly want a
// one-off instant-availability deploy scoped to a single guild:
//   node src/deploy-commands.js 123456789012345678
const guildId       = process.argv[2];
const oldGuildId    = process.env.DISCORD_GUILD_ID; // previously used for guild-scoped deploys; cleared below to avoid duplicates

if (!token || !clientId) {
  console.error(
    "[Deploy] Missing DISCORD_BOT_TOKEN or DISCORD_CLIENT_ID environment secrets. Aborting."
  );
  process.exit(1);
}

const rest = new REST({ version: "10" }).setToken(token);

try {
  if (guildId) {
    console.log(`[Deploy] Registering ${commands.length} guild commands for guild ${guildId}...`);
    await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: commands });
    console.log("[Deploy] Guild commands registered (instant availability).");
  } else {
    // Clear any leftover guild-scoped commands so they don't shadow/duplicate the global ones.
    if (oldGuildId) {
      try {
        await rest.put(Routes.applicationGuildCommands(clientId, oldGuildId), { body: [] });
        console.log(`[Deploy] Cleared old guild-scoped commands for guild ${oldGuildId}.`);
      } catch (clearErr) {
        console.warn("[Deploy] Could not clear old guild commands (non-fatal):", clearErr.message);
      }
    }
    console.log(`[Deploy] Registering ${commands.length} global commands...`);
    await rest.put(Routes.applicationCommands(clientId), { body: commands });
    console.log("[Deploy] Global commands registered (may take up to 1 hour to propagate to all servers).");
  }
} catch (err) {
  console.error("[Deploy] Failed to register commands:", err);
  process.exit(1);
}
