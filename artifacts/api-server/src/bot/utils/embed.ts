import { EmbedBuilder, type ColorResolvable } from "discord.js";

export const COLORS = {
  DEFAULT: 0x4A0000 as ColorResolvable,
  SUCCESS: 0x1A6B1A as ColorResolvable,
  ERROR: 0x8B0000 as ColorResolvable,
  WARNING: 0x6B4500 as ColorResolvable,
  INFO: 0x003A6B as ColorResolvable,
  PRIMARY: 0x5C0000 as ColorResolvable,
  DANGER: 0x6B0000 as ColorResolvable,
};

export const SEPARATOR = "━━━━━━━━━━━━━━━━━━";
export const FOOTER_TEXT = "AuraliX Enterprise Hosting";
export const BOT_NAME = "AuraliX";

export function createEmbed(title: string, color: ColorResolvable = COLORS.DEFAULT): EmbedBuilder {
  return new EmbedBuilder()
    .setTitle(`${SEPARATOR}\n${title}\n${SEPARATOR}`)
    .setColor(color)
    .setFooter({ text: FOOTER_TEXT })
    .setTimestamp();
}

export function successEmbed(title: string, description: string, fields?: { name: string; value: string; inline?: boolean }[]): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`${SEPARATOR}\n${title}\n${SEPARATOR}`)
    .setColor(COLORS.SUCCESS)
    .setDescription(`> ${description}`)
    .setFooter({ text: FOOTER_TEXT })
    .setTimestamp();
  if (fields) embed.addFields(fields);
  return embed;
}

export function errorEmbed(title: string, description: string, reason?: string): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`${SEPARATOR}\n${title}\n${SEPARATOR}`)
    .setColor(COLORS.ERROR)
    .setDescription(`> ${description}`)
    .setFooter({ text: FOOTER_TEXT })
    .setTimestamp();
  if (reason) {
    embed.addFields({ name: `${SEPARATOR}\nError Details\n${SEPARATOR}`, value: reason });
  }
  return embed;
}

export function warningEmbed(title: string, description: string, info?: string): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`${SEPARATOR}\n${title}\n${SEPARATOR}`)
    .setColor(COLORS.WARNING)
    .setDescription(`> ${description}`)
    .setFooter({ text: FOOTER_TEXT })
    .setTimestamp();
  if (info) {
    embed.addFields({ name: `${SEPARATOR}\nAdditional Information\n${SEPARATOR}`, value: info });
  }
  return embed;
}

export function infoEmbed(title: string, description: string, fields?: { name: string; value: string; inline?: boolean }[], footer?: string): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`${SEPARATOR}\n${title}\n${SEPARATOR}`)
    .setColor(COLORS.INFO)
    .setDescription(`> ${description}`)
    .setFooter({ text: footer ? `${FOOTER_TEXT} • ${footer}` : FOOTER_TEXT })
    .setTimestamp();
  if (fields) embed.addFields(fields);
  return embed;
}

export function vpsEmbed(vps: {
  name: string;
  type: string;
  status: string;
  ramMb: number;
  cpuCores: number;
  diskMb: number;
  ipAddress?: string | null;
  nodeId?: number | null;
  id?: number;
}): EmbedBuilder {
  const statusEmoji = vps.status === "running" ? "🟢" : vps.status === "stopped" ? "🔴" : "🟡";
  return new EmbedBuilder()
    .setTitle(`${SEPARATOR}\nVPS Information\n${SEPARATOR}`)
    .setColor(COLORS.PRIMARY)
    .setDescription(`> VPS details loaded successfully.`)
    .addFields(
      { name: "Name", value: vps.name, inline: true },
      { name: "Type", value: vps.type.toUpperCase(), inline: true },
      { name: "Status", value: `${statusEmoji} ${vps.status.toUpperCase()}`, inline: true },
      { name: "RAM", value: `${vps.ramMb} MB`, inline: true },
      { name: "CPU", value: `${vps.cpuCores} Core(s)`, inline: true },
      { name: "Disk", value: `${Math.round(vps.diskMb / 1024)} GB`, inline: true },
      { name: "IP Address", value: vps.ipAddress ?? "Not assigned", inline: true },
      { name: "Node", value: vps.nodeId ? `Node #${vps.nodeId}` : "Not assigned", inline: true },
    )
    .setFooter({ text: FOOTER_TEXT })
    .setTimestamp();
}

export function serverEmbed(server: {
  name: string;
  status: string;
  ramMb: number;
  cpuPercent: number;
  diskMb: number;
  ipAddress?: string | null;
  port?: number | null;
  nodeId?: number | null;
  id?: number;
}): EmbedBuilder {
  const statusEmoji = server.status === "running" ? "🟢" : server.status === "stopped" ? "🔴" : server.status === "installing" ? "🟡" : "🟠";
  return new EmbedBuilder()
    .setTitle(`${SEPARATOR}\nServer Information\n${SEPARATOR}`)
    .setColor(COLORS.PRIMARY)
    .setDescription(`> Server details loaded successfully.`)
    .addFields(
      { name: "Name", value: server.name, inline: true },
      { name: "Status", value: `${statusEmoji} ${server.status.toUpperCase()}`, inline: true },
      { name: "RAM", value: `${server.ramMb} MB`, inline: true },
      { name: "CPU", value: `${server.cpuPercent}%`, inline: true },
      { name: "Disk", value: `${Math.round(server.diskMb / 1024)} GB`, inline: true },
      { name: "Connection", value: server.ipAddress && server.port ? `${server.ipAddress}:${server.port}` : "Not assigned", inline: true },
      { name: "Node", value: server.nodeId ? `Node #${server.nodeId}` : "Not assigned", inline: true },
    )
    .setFooter({ text: FOOTER_TEXT })
    .setTimestamp();
}

export function resourceBar(used: number, total: number, label: string): string {
  const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
  const filled = Math.round(pct / 10);
  const bar = "█".repeat(filled) + "░".repeat(10 - filled);
  return `${label}: [${bar}] ${pct}%`;
}

export function formatBytes(mb: number): string {
  if (mb >= 1024 * 1024) return `${(mb / 1024 / 1024).toFixed(2)} TB`;
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${mb} MB`;
}

export function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return [d > 0 ? `${d}d` : "", h > 0 ? `${h}h` : "", m > 0 ? `${m}m` : "", `${s}s`].filter(Boolean).join(" ");
}
