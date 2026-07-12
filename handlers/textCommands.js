// -----------------------------------------------------------------------
// Text-command bridge — lets a designated channel accept plain messages
// like "explore" or "guild" (no leading slash) and routes them through
// the exact same command.execute(interaction) handlers used by the real
// slash commands. Only the top-level command entry point is faked; any
// buttons/select menus/modals a command produces afterwards are real
// Discord component interactions and work unmodified.
// -----------------------------------------------------------------------

/**
 * Minimal Interaction-shaped wrapper around a Message. Implements only the
 * subset of the ChatInputCommandInteraction API our commands actually call:
 * user/member/guild/channel/client, options.getX(), reply/editReply/
 * deferReply/followUp, and a showModal() stub (modals require a real
 * interaction, so text-triggered registration falls back to a hint).
 */
class FauxInteraction {
  constructor(message, { subcommand = null, opts = {} } = {}) {
    this.message   = message;
    this.user       = message.author;
    this.member     = message.member;
    this.guild      = message.guild;
    this.guildId    = message.guildId;
    this.channel    = message.channel;
    this.channelId  = message.channelId;
    this.client     = message.client;
    this.deferred   = false;
    this.replied    = false;
    this._sent      = null;

    this.options = {
      getSubcommand: () => subcommand,
      getUser: (name) => opts[name]?.user ?? null,
      getString: (name) => (opts[name] !== undefined ? String(opts[name]) : null),
      getInteger: (name) => (opts[name] !== undefined ? Number(opts[name]) : null),
      getFocused: () => "",
    };
  }

  /** Interaction reply payloads carry fields (ephemeral, etc.) plain messages don't accept. */
  static _clean(payload) {
    if (typeof payload === "string") return { content: payload };
    const { ephemeral, ...rest } = payload;
    return rest;
  }

  async reply(payload) {
    if (this.deferred || this.replied) return this.editReply(payload);
    this._sent = await this.channel.send(FauxInteraction._clean(payload));
    this.replied = true;
    return this._sent;
  }

  async deferReply() {
    this.deferred = true;
  }

  async editReply(payload) {
    if (this._sent) {
      return this._sent.edit(FauxInteraction._clean(payload));
    }
    this._sent = await this.channel.send(FauxInteraction._clean(payload));
    this.replied = true;
    return this._sent;
  }

  async followUp(payload) {
    return this.channel.send(FauxInteraction._clean(payload));
  }

  async showModal() {
    await this.channel.send(
      "⚠️ This needs the real slash command since it opens a form — please use `/start` instead."
    );
  }
}

/** Parses the plain-text line into a command name + args. Returns null if unrecognized. */
function parseTextCommand(content) {
  const parts = content.trim().split(/\s+/);
  if (!parts.length) return null;
  const name = parts[0].toLowerCase();
  const rest = parts.slice(1);
  return { name, rest };
}

/**
 * Attempts to handle `message` as a text command. Returns true if it matched
 * and was dispatched (whether or not it ultimately succeeded), false if the
 * message didn't look like one of our commands.
 */
export async function handleTextCommand(message, client) {
  const parsed = parseTextCommand(message.content);
  if (!parsed) return false;

  const command = client.commands.get(parsed.name);
  if (!command) return false;

  let subcommand = null;
  const opts = {};

  if (parsed.name === "duel") {
    const target = message.mentions.users.first();
    if (!target) {
      await message.reply("⚠️ استخدم: `duel @اللاعب`");
      return true;
    }
    opts.opponent = { user: target };
  }

  if (parsed.name === "market") {
    subcommand = (parsed.rest[0] || "").toLowerCase();
    if (subcommand === "list") {
      const [itemId, quantity, price] = parsed.rest.slice(1);
      if (!itemId || !quantity || !price) {
        await message.reply("⚠️ استخدم: `market list <item_id> <quantity> <price>`");
        return true;
      }
      opts.item_id = itemId;
      opts.quantity = quantity;
      opts.price = price;
    } else if (subcommand !== "view") {
      await message.reply("⚠️ استخدم: `market view` أو `market list <item_id> <quantity> <price>`");
      return true;
    }
  }

  const interaction = new FauxInteraction(message, { subcommand, opts });

  try {
    await command.execute(interaction);
  } catch (err) {
    console.error(`[TextCommand] Error running "${parsed.name}":`, err);
    await message.reply("⚠️ The System encountered an error processing that command.").catch(() => {});
  }
  return true;
}
