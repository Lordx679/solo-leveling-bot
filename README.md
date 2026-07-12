# Solo Leveling Discord Bot

## Requirements
- Node.js 20+
- npm

## Setup

1. Install dependencies:
```bash
npm install
```

2. Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```

3. Deploy slash commands (run once):
```bash
node src/deploy-commands.js
```

4. Start the bot:
```bash
node src/index.js
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DISCORD_BOT_TOKEN` | Your Discord bot token |
| `DISCORD_CLIENT_ID` | Your Discord application client ID |
| `DISCORD_GUILD_ID` | Your Discord server (guild) ID |
| `TEXT_COMMAND_CHANNEL_ID` | Channel ID for text commands |
| `SESSION_SECRET` | Any random secret string |

## Notes
- The database file will be created automatically at `data/game.db` on first run.
- Make sure the `data/` directory exists and is writable.
