import { type Message, type Client } from "discord.js";

export interface Command {
  name: string;
  description: string;
  usage: string;
  aliases?: string[];
  category: string;
  adminOnly?: boolean;
  staffOnly?: boolean;
  ownerOnly?: boolean;
  cooldown?: number;
  execute: (message: Message, args: string[], client: Client) => Promise<void>;
}

export type CommandMap = Map<string, Command>;
