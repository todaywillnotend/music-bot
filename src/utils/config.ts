import dotenv from "dotenv";
import { BotConfig } from "../types";

dotenv.config();

export const config: BotConfig = {
  telegramToken: process.env.TELEGRAM_BOT_TOKEN || "",
  vkToken: process.env.VK_TOKEN || "",
};

export const validateConfig = (): void => {
  if (!config.telegramToken) {
    throw new Error("TELEGRAM_BOT_TOKEN is required");
  }

  if (!config.vkToken) {
    throw new Error("VK_TOKEN is required");
  }
};
