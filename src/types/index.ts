import { Objects } from "vk-io";

export interface BotConfig {
  telegramToken: string;
  vkToken: string;
}

export interface SearchResult {
  tracks: Objects.AudioAudio[];
  query: string;
  total: number;
}
