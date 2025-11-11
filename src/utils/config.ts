import dotenv from "dotenv";
import { BotConfig } from "../types";

dotenv.config();

export const config: BotConfig = {
  telegramToken: process.env.TELEGRAM_BOT_TOKEN || "",
  vkToken: process.env.VK_TOKEN || "",
  vkLogin: process.env.VK_LOGIN,
  vkPassword: process.env.VK_PASSWORD,
};

export const validateConfig = (): void => {
  if (!config.telegramToken) {
    throw new Error("TELEGRAM_BOT_TOKEN is required");
  }

  if (!config.vkToken && (!config.vkLogin || !config.vkPassword)) {
    throw new Error("Either VK_TOKEN or VK_LOGIN and VK_PASSWORD are required");
  }
};
