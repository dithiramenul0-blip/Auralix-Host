import { type Message, type Client, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder } from "discord.js";
import type { Command, CommandMap } from "../types.js";
import { infoEmbed, SEPARATOR, COLORS, FOOTER_TEXT } from "../utils/embed.js";
import { paginate } from "../utils/pagination.js";

export function makeHelpCommand(commandMap: CommandMap): Command {
  return {
    name: "help",
    description: "Show help information for all commands",
    usage: "!help [command|category]",
    aliases: ["h", "commands", "cmds", "?"],
    category: "General",
    execute: async (message: Message, args: string[], _client: Client) => {
      if (args.length > 0) {
        const query = args.join(" ").toLowerCase();
        const cmd = commandMap.get(query) ?? [...commandMap.values()].find(c => c.aliases?.includes(query));
        if (cmd) {
          await message.reply({ embeds: [infoEmbed(`Command — !${cmd.name}`, cmd.description, [
            { name: "Usage", value: `\`${cmd.usage}\``, inline: false },
            { name: "Category", value: cmd.category, inline: true },
            { name: "Aliases", value: cmd.aliases?.map(a => `\`!${a}\``).join(", ") || "None", inline: true },
            { name: "Admin Only", value: cmd.adminOnly ? "Yes" : "No", inline: true },
            { name: "Staff Only", value: cmd.staffOnly ? "Yes" : "No", inline: true },
            { name: "Cooldown", value: `${cmd.cooldown ?? 3}s`, inline: true },
          ])] });
          return;
        }
        // Category search
        const allCmds = [...commandMap.values()];
        const catCmds = allCmds.filter(c => c.category.toLowerCase().includes(query));
        if (catCmds.length > 0) {
          const items = catCmds.map(c => `\`!${c.name}\` — ${c.description}`);
          await paginate(message, { items, title: `Commands in "${query}"` });
          return;
        }
        await message.reply({ embeds: [infoEmbed("Not Found", `No command or category found for: **${query}**`)] });
        return;
      }

      const allCmds = [...commandMap.values()];
      const categories = [...new Set(allCmds.map(c => c.category))].sort();

      const embed = new EmbedBuilder()
        .setTitle(`${SEPARATOR}\nAuraliX Enterprise Hosting — Command Reference\n${SEPARATOR}`)
        .setColor(COLORS.PRIMARY)
        .setDescription(`> All available commands for the AuraliX hosting platform.\n\nUse \`!help <command>\` for detailed info on any command.\nUse \`!help <category>\` to list commands by category.`)
        .setFooter({ text: `${FOOTER_TEXT} • ${allCmds.length} commands across ${categories.length} categories` })
        .setTimestamp();

      for (const cat of categories.slice(0, 25)) {
        const cmds = allCmds.filter(c => c.category === cat);
        const cmdList = cmds.slice(0, 10).map(c => `\`!${c.name}\``).join(", ");
        const extra = cmds.length > 10 ? ` +${cmds.length - 10} more` : "";
        embed.addFields({ name: `${cat} (${cmds.length})`, value: cmdList + extra, inline: false });
      }

      await message.reply({ embeds: [embed] });
    },
  };
}

export const pingCommand: Command = {
  name: "ping",
  description: "Check bot latency",
  usage: "!ping",
  aliases: ["pong", "latency"],
  category: "General",
  execute: async (message: Message, _args, client: Client) => {
    const sent = await message.reply({ embeds: [infoEmbed("Pinging...", "Measuring latency...")] });
    const latency = sent.createdTimestamp - message.createdTimestamp;
    const wsLatency = client.ws.ping;
    await sent.edit({ embeds: [infoEmbed("Pong!", `Bot is online and responding.`, [
      { name: "Message Latency", value: `${latency}ms`, inline: true },
      { name: "API Latency", value: `${wsLatency}ms`, inline: true },
    ])] });
  },
};

export const infoCommand: Command = {
  name: "info",
  description: "Show bot information",
  usage: "!info",
  aliases: ["about", "botinfo"],
  category: "General",
  execute: async (message: Message, _args, client: Client) => {
    await message.reply({ embeds: [infoEmbed("AuraliX Enterprise Hosting", "Enterprise Discord hosting platform powered by Pterodactyl, LXC, and Docker.", [
      { name: "Prefix", value: "`!`", inline: true },
      { name: "Uptime", value: formatUptime(Math.floor(process.uptime())), inline: true },
      { name: "Servers", value: String(client.guilds.cache.size), inline: true },
      { name: "Node.js", value: process.version, inline: true },
      { name: "Discord.js", value: "v14", inline: true },
      { name: "Platform", value: "AuraliX v1.0", inline: true },
    ])] });
  },
};

function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${d}d ${h}h ${m}m`;
}

export const generalCommands: Command[] = [pingCommand, infoCommand];
