import { type Guild } from "discord.js";
import { db } from "@workspace/db";
import { guildsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "../../lib/logger.js";

export async function onGuildCreate(guild: Guild): Promise<void> {
  logger.info(`Joined guild: ${guild.name} (${guild.id}) with ${guild.memberCount} members`);

  try {
    const [existing] = await db.select().from(guildsTable).where(eq(guildsTable.discordId, guild.id));
    if (!existing) {
      await db.insert(guildsTable).values({
        discordId: guild.id,
        name: guild.name,
        iconUrl: guild.iconURL(),
        prefix: "!",
      });
      logger.info(`Registered new guild: ${guild.name}`);
    }

    const ownerChannel = guild.systemChannel;
    if (ownerChannel) {
      const { EmbedBuilder } = await import("discord.js");
      const embed = new EmbedBuilder()
        .setTitle("━━━━━━━━━━━━━━━━━━\nAuraliX Enterprise Hosting\n━━━━━━━━━━━━━━━━━━")
        .setColor(0x4A0000)
        .setDescription("> Thank you for adding AuraliX Enterprise Hosting to your server!")
        .addFields(
          { name: "Prefix", value: "`!`", inline: true },
          { name: "Help", value: "`!help`", inline: true },
          { name: "Setup", value: "`!setup`", inline: true },
          { name: "━━━━━━━━━━━━━━━━━━\nGetting Started\n━━━━━━━━━━━━━━━━━━", value: "1. Run `!setup` to register your server\n2. Set admin role with `!setadmin @role`\n3. Set staff role with `!setstaff @role`\n4. Configure panel with `!setpanel <url>`\n5. Run `!help` for all commands" },
        )
        .setFooter({ text: "AuraliX Enterprise Hosting" })
        .setTimestamp();
      await ownerChannel.send({ embeds: [embed] });
    }
  } catch (err) {
    logger.error({ err }, "Failed to handle guild join");
  }
}
