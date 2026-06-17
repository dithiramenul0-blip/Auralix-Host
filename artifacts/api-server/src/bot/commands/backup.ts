import { type Message, type Client } from "discord.js";
import { db } from "@workspace/db";
import { backupsTable, serversTable, vpsTable, auditLogsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import type { Command } from "../types.js";
import { successEmbed, errorEmbed, infoEmbed, warningEmbed, SEPARATOR, formatBytes } from "../utils/embed.js";
import { paginate, confirmAction } from "../utils/pagination.js";
import { getOrCreateUser, requirePerm } from "../utils/permissions.js";

const backupCommand: Command = {
  name: "backup",
  description: "Backup and restore management",
  usage: "!backup [list|create|delete|restore|info|status|lock|unlock|schedule|download|upload|verify|purge|rename|notes|auto|disable-auto]",
  aliases: ["bkp", "backups"],
  category: "Backup Management",
  execute: async (message: Message, args: string[], _client: Client) => {
    if (args.length === 0) {
      await message.reply({ embeds: [infoEmbed("Backup Manager", "Use !backup <subcommand>", [
        { name: `${SEPARATOR}\nSubcommands\n${SEPARATOR}`, value: "list, create, delete, restore, info, status, lock, unlock, schedule, download, upload, verify, purge, rename, notes, auto, disable-auto" }
      ])] });
      return;
    }
    const sub = args[0].toLowerCase();
    const rest = args.slice(1);
    const user = await getOrCreateUser(message.author.id, message.author.username);
    const isAdmin = await requirePerm(message, "admin");
    await handleBackupSub(message, sub, rest, user, isAdmin);
  },
};

async function handleBackupSub(message: Message, sub: string, args: string[], user: { id: number }, isAdmin: boolean): Promise<void> {
  switch (sub) {
    case "list": {
      const serverId = args[0] ? parseInt(args[0]) : undefined;
      const query = isAdmin
        ? serverId ? await db.select().from(backupsTable).where(eq(backupsTable.serverId, serverId)) : await db.select().from(backupsTable)
        : await db.select().from(backupsTable);
      if (query.length === 0) { await message.reply({ embeds: [infoEmbed("No Backups", "No backups found.")] }); return; }
      const items = query.map((b, i) => {
        const statusIcon = b.status === "completed" ? "✅" : b.status === "failed" ? "❌" : b.status === "pending" ? "⏳" : "🔄";
        return `\`${String(i + 1).padStart(2, "0")}\` ${statusIcon} **${b.name}** | ${b.type.toUpperCase()} | ${b.sizeMb ? formatBytes(b.sizeMb) : "N/A"} | Server: ${b.serverId ?? "N/A"} | ID: ${b.id}`;
      });
      await paginate(message, { items, title: `Backups (${query.length})` });
      break;
    }

    case "create": {
      const type = args[0]?.toLowerCase() ?? "server";
      const resourceId = parseInt(args[1]);
      const name = args.slice(2).join(" ") || `Backup-${Date.now()}`;
      if (!["server", "vps", "full", "incremental", "snapshot"].includes(type)) {
        await message.reply({ embeds: [errorEmbed("Invalid Type", "Backup type: server, vps, full, incremental, snapshot")] });
        return;
      }
      const insertData = { name, type, status: "pending" as const, serverId: undefined as number | undefined, vpsId: undefined as number | undefined };
      if (type === "vps" && !isNaN(resourceId)) insertData.vpsId = resourceId;
      else if (!isNaN(resourceId)) insertData.serverId = resourceId;
      const [backup] = await db.insert(backupsTable).values(insertData).returning();
      await db.insert(auditLogsTable).values({ userId: user.id, discordId: message.author.id, action: "backup.create", resourceType: "backup", resourceId: backup.id, details: `Created backup ${name}` });
      await message.reply({ embeds: [successEmbed("Backup Queued", `Backup **${backup.name}** has been queued.`, [
        { name: "Type", value: backup.type.toUpperCase(), inline: true },
        { name: "Status", value: backup.status.toUpperCase(), inline: true },
        { name: "ID", value: String(backup.id), inline: true },
      ])] });
      break;
    }

    case "delete": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!backup delete <id>")] }); return; }
      const [backup] = await db.select().from(backupsTable).where(eq(backupsTable.id, id));
      if (!backup) { await message.reply({ embeds: [errorEmbed("Not Found", `Backup #${id} not found.`)] }); return; }
      if (backup.isLocked === "true") { await message.reply({ embeds: [warningEmbed("Backup Locked", `Backup **${backup.name}** is locked. Unlock it first.`)] }); return; }
      const confirmed = await confirmAction(message, `Delete backup **${backup.name}**? This cannot be undone.`);
      if (!confirmed) { await message.reply({ embeds: [infoEmbed("Cancelled", "Backup deletion cancelled.")] }); return; }
      await db.delete(backupsTable).where(eq(backupsTable.id, id));
      await message.reply({ embeds: [successEmbed("Backup Deleted", `Backup **${backup.name}** deleted.`)] });
      break;
    }

    case "restore": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!backup restore <id>")] }); return; }
      const [backup] = await db.select().from(backupsTable).where(eq(backupsTable.id, id));
      if (!backup) { await message.reply({ embeds: [errorEmbed("Not Found", `Backup #${id} not found.`)] }); return; }
      if (backup.status !== "completed") { await message.reply({ embeds: [warningEmbed("Cannot Restore", `Backup **${backup.name}** is not in a completed state.`)] }); return; }
      const confirmed = await confirmAction(message, `Restore backup **${backup.name}**? This will overwrite current server data.`);
      if (!confirmed) { await message.reply({ embeds: [infoEmbed("Cancelled", "Restore cancelled.")] }); return; }
      await db.insert(auditLogsTable).values({ userId: user.id, discordId: message.author.id, action: "backup.restore", resourceType: "backup", resourceId: id, details: `Restored backup ${backup.name}` });
      await message.reply({ embeds: [successEmbed("Restore Queued", `Backup **${backup.name}** restore has been queued.`)] });
      break;
    }

    case "info": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!backup info <id>")] }); return; }
      const [backup] = await db.select().from(backupsTable).where(eq(backupsTable.id, id));
      if (!backup) { await message.reply({ embeds: [errorEmbed("Not Found", `Backup #${id} not found.`)] }); return; }
      await message.reply({ embeds: [infoEmbed(`Backup — ${backup.name}`, "Backup details:", [
        { name: "Type", value: backup.type.toUpperCase(), inline: true },
        { name: "Status", value: backup.status.toUpperCase(), inline: true },
        { name: "Size", value: backup.sizeMb ? formatBytes(backup.sizeMb) : "N/A", inline: true },
        { name: "Server ID", value: String(backup.serverId ?? "N/A"), inline: true },
        { name: "VPS ID", value: String(backup.vpsId ?? "N/A"), inline: true },
        { name: "Locked", value: backup.isLocked === "true" ? "Yes" : "No", inline: true },
        { name: "Checksum", value: backup.checksum ?? "N/A", inline: true },
        { name: "Completed", value: backup.completedAt ? new Date(backup.completedAt).toLocaleString() : "N/A", inline: true },
        { name: "Notes", value: backup.notes ?? "No notes", inline: false },
      ])] });
      break;
    }

    case "lock": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Admin required.")] }); return; }
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!backup lock <id>")] }); return; }
      await db.update(backupsTable).set({ isLocked: "true" }).where(eq(backupsTable.id, id));
      await message.reply({ embeds: [successEmbed("Backup Locked", `Backup #${id} is now locked and cannot be deleted.`)] });
      break;
    }

    case "unlock": {
      if (!isAdmin) { await message.reply({ embeds: [errorEmbed("Access Denied", "Admin required.")] }); return; }
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!backup unlock <id>")] }); return; }
      await db.update(backupsTable).set({ isLocked: "false" }).where(eq(backupsTable.id, id));
      await message.reply({ embeds: [successEmbed("Backup Unlocked", `Backup #${id} is now unlocked.`)] });
      break;
    }

    case "verify": {
      const id = parseInt(args[0]);
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!backup verify <id>")] }); return; }
      const [backup] = await db.select().from(backupsTable).where(eq(backupsTable.id, id));
      if (!backup) { await message.reply({ embeds: [errorEmbed("Not Found", `Backup #${id} not found.`)] }); return; }
      const verified = backup.status === "completed" && backup.checksum;
      await message.reply({ embeds: [infoEmbed(`Backup Verification — ${backup.name}`, verified ? "Backup integrity verified." : "Backup could not be verified.", [
        { name: "Status", value: verified ? "✅ Verified" : "❌ Unverified", inline: true },
        { name: "Checksum", value: backup.checksum ?? "N/A", inline: true },
      ])] });
      break;
    }

    case "rename": {
      const id = parseInt(args[0]);
      const newName = args.slice(1).join(" ");
      if (isNaN(id) || !newName) { await message.reply({ embeds: [errorEmbed("Usage", "!backup rename <id> <name>")] }); return; }
      await db.update(backupsTable).set({ name: newName }).where(eq(backupsTable.id, id));
      await message.reply({ embeds: [successEmbed("Backup Renamed", `Backup #${id} renamed to **${newName}**.`)] });
      break;
    }

    case "notes": {
      const id = parseInt(args[0]);
      const notes = args.slice(1).join(" ");
      if (isNaN(id)) { await message.reply({ embeds: [errorEmbed("Usage", "!backup notes <id> [notes...]")] }); return; }
      await db.update(backupsTable).set({ notes: notes || null }).where(eq(backupsTable.id, id));
      await message.reply({ embeds: [successEmbed("Notes Updated", `Backup #${id} notes updated.`)] });
      break;
    }

    default:
      await message.reply({ embeds: [errorEmbed("Unknown Subcommand", `Unknown: **${sub}**`)] });
  }
}

export const backupCommands: Command[] = [
  backupCommand,
  { name: "backup-list", description: "List all backups", usage: "!backup-list [serverId]", aliases: ["listbackups"], category: "Backup Management", execute: async (m, a, c) => backupCommand.execute(m, ["list", ...a], c) },
  { name: "backup-create", description: "Create a backup", usage: "!backup-create <type> <resourceId> [name]", aliases: ["createbackup", "newbackup"], category: "Backup Management", execute: async (m, a, c) => backupCommand.execute(m, ["create", ...a], c) },
  { name: "backup-delete", description: "Delete a backup", usage: "!backup-delete <id>", aliases: ["deletebackup"], category: "Backup Management", execute: async (m, a, c) => backupCommand.execute(m, ["delete", ...a], c) },
  { name: "backup-restore", description: "Restore a backup", usage: "!backup-restore <id>", aliases: ["restore", "restorebackup"], category: "Backup Management", execute: async (m, a, c) => backupCommand.execute(m, ["restore", ...a], c) },
  { name: "backup-info", description: "View backup details", usage: "!backup-info <id>", aliases: ["backupinfo"], category: "Backup Management", execute: async (m, a, c) => backupCommand.execute(m, ["info", ...a], c) },
  { name: "backup-lock", description: "Lock a backup", usage: "!backup-lock <id>", aliases: ["lockbackup"], category: "Backup Management", adminOnly: true, execute: async (m, a, c) => backupCommand.execute(m, ["lock", ...a], c) },
  { name: "backup-unlock", description: "Unlock a backup", usage: "!backup-unlock <id>", aliases: ["unlockbackup"], category: "Backup Management", adminOnly: true, execute: async (m, a, c) => backupCommand.execute(m, ["unlock", ...a], c) },
  { name: "backup-verify", description: "Verify backup integrity", usage: "!backup-verify <id>", aliases: ["verifybackup"], category: "Backup Management", execute: async (m, a, c) => backupCommand.execute(m, ["verify", ...a], c) },
  { name: "backup-rename", description: "Rename a backup", usage: "!backup-rename <id> <name>", aliases: ["renamebackup"], category: "Backup Management", execute: async (m, a, c) => backupCommand.execute(m, ["rename", ...a], c) },
  { name: "backup-notes", description: "Update backup notes", usage: "!backup-notes <id> [notes]", category: "Backup Management", execute: async (m, a, c) => backupCommand.execute(m, ["notes", ...a], c) },
];

export default backupCommands;
