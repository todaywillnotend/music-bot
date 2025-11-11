import { VK, Objects } from "vk-io";
import { Agent } from "https";
import { SearchResult } from "../types";
import { config } from "../utils/config";
import { logger } from "../utils/logger";

export class VKService {
  private vk: VK;

  constructor() {
    // Создаем кастомный агент с нужным User-Agent
    const agent = new Agent({
      keepAlive: true,
    });

    this.vk = new VK({
      token: config.vkToken,
      apiVersion: "5.131", // Более новая версия API
      agent: agent,
      apiHeaders: {
        "User-Agent":
          "KateMobileAndroid/56 lite-460 (Android 4.4.2; SDK 19; x86; unknown Android SDK built for x86; en)",
      },
    });
  }

  async initialize(): Promise<void> {
    try {
      if (!config.vkToken) {
        throw new Error("VK token not provided");
      }

      // Проверяем токен
      await this.vk.api.users.get({});
      logger.info("VK service initialized successfully");
    } catch (error) {
      logger.error("Error initializing VK service:", error);
      throw new Error("Не удалось подключиться к VK API");
    }
  }

  async searchMusic(query: string, count: number = 10): Promise<SearchResult> {
    try {
      if (!this.vk) {
        await this.initialize();
      }

      logger.info(`Searching for music: ${query}`);

      let tracks: Objects.AudioAudio[] = [];
      let totalCount = 0;

      // Метод 1: Используем audio.search с правильными параметрами из документации
      try {
        logger.info("Trying audio.search with proper parameters");
        const response = await this.vk.api.call("audio.search", {
          q: query,
          count: count,
          offset: 0,
          performer_only: 0, // Поиск по исполнителю и названию
          auto_complete: 1, // Автодополнение запроса
        });

        logger.info("audio.search response:", {
          hasItems: !!response.items,
          itemsLength: response.items?.length || 0,
          count: response.count,
        });

        if (response.items && response.items.length > 0) {
          // Фильтруем заглушки и недоступные треки
          const validTracks = response.items.filter((item: any) => {
            const isPlaceholder =
              item.artist === "и в официальных приложениях ВКонтакте" ||
              item.title === "Аудио доступно на vk.com";
            const hasValidUrl =
              item.url &&
              item.url.length > 0 &&
              !item.url.includes("stub") &&
              !item.url.includes("placeholder");

            return !isPlaceholder && hasValidUrl;
          });

          tracks = validTracks.map((item: any) => ({
            id: item.id,
            artist: item.artist,
            title: item.title,
            duration: item.duration,
            owner_id: item.owner_id,
            access_key: item.access_key,
            url: item.url,
            date: item.date || 0,
            album_id: item.album_id || 0,
          }));

          totalCount = response.count;
        }
      } catch (searchError) {
        logger.info(
          "audio.search failed:",
          searchError instanceof Error ? searchError.message : "Unknown error"
        );
      }

      // Метод 2: Если основной поиск не дал результатов, пробуем поиск только по исполнителю
      if (tracks.length === 0 && query.includes(" ")) {
        try {
          const [artist] = query.split(" ");
          logger.info(`Trying performer-only search for: ${artist}`);

          const performerResponse = await this.vk.api.call("audio.search", {
            q: artist,
            count: count,
            offset: 0,
            performer_only: 1, // Только по исполнителю
            auto_complete: 1,
          });

          if (performerResponse.items && performerResponse.items.length > 0) {
            const validTracks = performerResponse.items.filter((item: any) => {
              const isPlaceholder =
                item.artist === "и в официальных приложениях ВКонтакте" ||
                item.title === "Аудио доступно на vk.com";
              const hasValidUrl =
                item.url &&
                item.url.length > 0 &&
                !item.url.includes("stub") &&
                !item.url.includes("placeholder");

              return !isPlaceholder && hasValidUrl;
            });

            tracks = validTracks.map((item: any) => ({
              id: item.id,
              artist: item.artist,
              title: item.title,
              duration: item.duration,
              owner_id: item.owner_id,
              access_key: item.access_key,
              url: item.url,
              date: item.date || 0,
              album_id: item.album_id || 0,
            }));

            totalCount = performerResponse.count;
          }
        } catch (performerError) {
          logger.info(
            "Performer search failed:",
            performerError instanceof Error
              ? performerError.message
              : "Unknown error"
          );
        }
      }

      // Метод 3: Пробуем поиск через плейлисты (как в vk-to-tgm проекте)
      if (tracks.length === 0) {
        try {
          logger.info("Trying to search through playlists");
          const playlistsResponse = await this.vk.api.call(
            "audio.getPlaylists",
            {
              count: 10,
              offset: 0,
            }
          );

          if (playlistsResponse.items && playlistsResponse.items.length > 0) {
            for (const playlist of playlistsResponse.items) {
              try {
                const playlistAudios = await this.vk.api.call(
                  "audio.getPlaylistById",
                  {
                    owner_id: playlist.owner_id,
                    playlist_id: playlist.id,
                    access_key: playlist.access_key,
                  }
                );

                if (playlistAudios.audios && playlistAudios.audios.length > 0) {
                  const queryWords = query.toLowerCase().split(" ");
                  const relevantTracks = playlistAudios.audios.filter(
                    (item: any) => {
                      if (!item.url || item.url.length === 0) return false;

                      const artistLower = item.artist.toLowerCase();
                      const titleLower = item.title.toLowerCase();

                      return queryWords.some(
                        (word) =>
                          artistLower.includes(word) ||
                          titleLower.includes(word)
                      );
                    }
                  );

                  if (relevantTracks.length > 0) {
                    tracks = relevantTracks
                      .slice(0, count)
                      .map((item: any) => ({
                        id: item.id,
                        artist: item.artist,
                        title: item.title,
                        duration: item.duration,
                        owner_id: item.owner_id,
                        access_key: item.access_key,
                        url: item.url,
                        date: item.date || 0,
                        album_id: item.album_id || 0,
                      }));

                    totalCount = tracks.length;
                    break; // Нашли треки, выходим из цикла
                  }
                }
              } catch (playlistError) {
                logger.info(
                  `Failed to get playlist ${playlist.id}:`,
                  playlistError
                );
                continue;
              }
            }
          }
        } catch (playlistsError) {
          logger.info(
            "Playlists search failed:",
            playlistsError instanceof Error
              ? playlistsError.message
              : "Unknown error"
          );
        }
      }

      // Метод 4: Пробуем получить аудио из рекомендаций как fallback
      if (tracks.length === 0) {
        try {
          logger.info("Trying audio.getRecommendations as fallback");
          const recsResponse = await this.vk.api.call(
            "audio.getRecommendations",
            {
              target_audio: query,
              count: count,
            }
          );

          if (recsResponse.items && recsResponse.items.length > 0) {
            // Фильтруем по релевантности к запросу
            const queryWords = query.toLowerCase().split(" ");
            const relevantTracks = recsResponse.items.filter((item: any) => {
              if (!item.url || item.url.length === 0) return false;

              const artistLower = item.artist.toLowerCase();
              const titleLower = item.title.toLowerCase();

              return queryWords.some(
                (word) =>
                  artistLower.includes(word) || titleLower.includes(word)
              );
            });

            tracks = relevantTracks.map((item: any) => ({
              id: item.id,
              artist: item.artist,
              title: item.title,
              duration: item.duration,
              owner_id: item.owner_id,
              access_key: item.access_key,
              url: item.url,
              date: item.date || 0,
              album_id: item.album_id || 0,
            }));

            totalCount = tracks.length;
          }
        } catch (recsError) {
          logger.info(
            "Recommendations search failed:",
            recsError instanceof Error ? recsError.message : "Unknown error"
          );
        }
      }

      // Метод 5: Пробуем использовать audio.getAudiosByArtist если можем извлечь ID исполнителя
      if (tracks.length === 0) {
        try {
          logger.info("Trying to search artists first");
          const artistsResponse = await this.vk.api.call(
            "audio.searchArtists",
            {
              q: query.split(" ")[0], // Берем первое слово как имя исполнителя
              count: 5,
            }
          );

          if (artistsResponse.items && artistsResponse.items.length > 0) {
            const artistId = artistsResponse.items[0].id;
            logger.info(`Found artist ID: ${artistId}, getting audios`);

            const audiosResponse = await this.vk.api.call(
              "audio.getAudiosByArtist",
              {
                artist_id: artistId,
                count: count,
              }
            );

            if (audiosResponse.items && audiosResponse.items.length > 0) {
              tracks = audiosResponse.items
                .filter((item: any) => item.url && item.url.length > 0)
                .map((item: any) => ({
                  id: item.id,
                  artist: item.artist,
                  title: item.title,
                  duration: item.duration,
                  owner_id: item.owner_id,
                  access_key: item.access_key,
                  url: item.url,
                  date: item.date || 0,
                  album_id: item.album_id || 0,
                }));

              totalCount = tracks.length;
            }
          }
        } catch (artistError) {
          logger.info(
            "Artist-based search failed:",
            artistError instanceof Error ? artistError.message : "Unknown error"
          );
        }
      }

      if (tracks.length === 0) {
        logger.info(`No valid tracks found for query: ${query}`);
        return {
          tracks: [],
          query,
          total: 0,
        };
      }

      logger.info(`Found ${tracks.length} valid tracks for query: ${query}`);

      return {
        tracks,
        query,
        total: totalCount,
      };
    } catch (error) {
      logger.error("Error searching music:", {
        error: error instanceof Error ? error.message : "Unknown error",
        stack: error instanceof Error ? error.stack : undefined,
        query,
      });

      if (error instanceof Error) {
        if (
          error.message.includes("access_token") ||
          error.message.includes("Access token")
        ) {
          throw new Error("Неверный VK токен. Проверьте токен в файле .env");
        }
        if (error.message.includes("Too many requests")) {
          throw new Error("Слишком много запросов к VK API. Попробуйте позже.");
        }
      }

      throw new Error(
        "Не удалось найти музыку. Проверьте настройки VK или попробуйте позже."
      );
    }
  }

  async getAudioUrl(
    ownerId: number,
    audioId: string,
    accessKey?: string
  ): Promise<string> {
    try {
      if (!this.vk) {
        await this.initialize();
      }

      const audioParam = accessKey
        ? `${ownerId}_${audioId}_${accessKey}`
        : `${ownerId}_${audioId}`;

      // Используем метод audio.getById
      const response = await this.vk.api.call("audio.getById", {
        audios: audioParam,
      });

      const audio = response[0];
      if (!audio || !audio.url) {
        throw new Error("Аудиофайл недоступен для скачивания");
      }

      return audio.url;
    } catch (error) {
      logger.error("Error getting audio URL:", error);
      throw new Error("Не удалось получить ссылку на аудиофайл");
    }
  }
}
