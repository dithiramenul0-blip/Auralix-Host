import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  type Message,
  type ButtonInteraction,
  ComponentType,
} from "discord.js";
import { SEPARATOR, FOOTER_TEXT, COLORS } from "./embed.js";

export interface PaginationOptions {
  items: string[];
  title: string;
  perPage?: number;
  timeout?: number;
}

export async function paginate(message: Message, opts: PaginationOptions): Promise<void> {
  const perPage = opts.perPage ?? 10;
  const timeout = opts.timeout ?? 60_000;
  const pages: string[][] = [];

  for (let i = 0; i < opts.items.length; i += perPage) {
    pages.push(opts.items.slice(i, i + perPage));
  }

  if (pages.length === 0) {
    await message.reply({ embeds: [new EmbedBuilder().setTitle("No results").setColor(COLORS.DEFAULT).setDescription("No items to display.").setFooter({ text: FOOTER_TEXT })] });
    return;
  }

  let page = 0;

  const buildEmbed = (p: number) =>
    new EmbedBuilder()
      .setTitle(`${SEPARATOR}\n${opts.title}\n${SEPARATOR}`)
      .setColor(COLORS.DEFAULT)
      .setDescription(pages[p].join("\n"))
      .setFooter({ text: `${FOOTER_TEXT} • Page ${p + 1}/${pages.length}` })
      .setTimestamp();

  const buildRow = (p: number) =>
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId("first").setLabel("⏮").setStyle(ButtonStyle.Secondary).setDisabled(p === 0),
      new ButtonBuilder().setCustomId("prev").setLabel("◀").setStyle(ButtonStyle.Primary).setDisabled(p === 0),
      new ButtonBuilder().setCustomId("next").setLabel("▶").setStyle(ButtonStyle.Primary).setDisabled(p === pages.length - 1),
      new ButtonBuilder().setCustomId("last").setLabel("⏭").setStyle(ButtonStyle.Secondary).setDisabled(p === pages.length - 1),
    );

  const reply = await message.reply({ embeds: [buildEmbed(page)], components: [buildRow(page)] });

  const collector = reply.createMessageComponentCollector<ComponentType.Button>({
    time: timeout,
    filter: (i) => i.user.id === message.author.id,
  });

  collector.on("collect", async (interaction: ButtonInteraction) => {
    if (interaction.customId === "first") page = 0;
    else if (interaction.customId === "prev") page = Math.max(0, page - 1);
    else if (interaction.customId === "next") page = Math.min(pages.length - 1, page + 1);
    else if (interaction.customId === "last") page = pages.length - 1;
    await interaction.update({ embeds: [buildEmbed(page)], components: [buildRow(page)] });
  });

  collector.on("end", async () => {
    await reply.edit({ components: [] }).catch(() => null);
  });
}

export async function confirmAction(
  message: Message,
  prompt: string,
  timeout = 30_000,
): Promise<boolean> {
  const embed = new EmbedBuilder()
    .setTitle(`${SEPARATOR}\nConfirmation Required\n${SEPARATOR}`)
    .setColor(COLORS.WARNING)
    .setDescription(`> ${prompt}`)
    .setFooter({ text: `${FOOTER_TEXT} • This will expire in ${timeout / 1000}s` })
    .setTimestamp();

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("confirm").setLabel("Confirm").setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId("cancel").setLabel("Cancel").setStyle(ButtonStyle.Secondary),
  );

  const reply = await message.reply({ embeds: [embed], components: [row] });

  try {
    const interaction = await reply.awaitMessageComponent<ComponentType.Button>({
      filter: (i) => i.user.id === message.author.id,
      time: timeout,
    });
    await reply.edit({ components: [] });
    return interaction.customId === "confirm";
  } catch {
    await reply.edit({ components: [] });
    return false;
  }
}

export function buildSelectMenu(
  customId: string,
  placeholder: string,
  options: { label: string; value: string; description?: string }[],
) {
  const { StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require("discord.js");
  const select = new StringSelectMenuBuilder()
    .setCustomId(customId)
    .setPlaceholder(placeholder)
    .addOptions(options.map((o) => new StringSelectMenuOptionBuilder().setLabel(o.label).setValue(o.value).setDescription(o.description ?? "")));
  return new ActionRowBuilder().addComponents(select);
}
