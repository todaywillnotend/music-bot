export interface AudioTrack {
  id: string;
  artist: string;
  title: string;
  duration: number;
  url?: string;
  owner_id: number;
  access_key?: string;
}

export interface VKAudioResponse {
  response: {
    count: number;
    items: AudioTrack[];
  };
}

export interface BotConfig {
  telegramToken: string;
  vkToken: string;
  vkLogin?: string;
  vkPassword?: string;
}

export interface SearchResult {
  tracks: AudioTrack[];
  query: string;
  total: number;
}
