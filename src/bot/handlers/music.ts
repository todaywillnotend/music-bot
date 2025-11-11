import { Context } from "telegraf";
import { InlineKeyboardMarkup } from "telegraf/typings/core/types/typegram";
import { VKService } from "../../services/vk";
import { DownloaderService } from "../../services/downloader";
import { ValidatorService } from "../../services/validator";
import { AudioTrack } from "../../types";
import { logger } from "../../utils/logger";

const vkService = new VKService();
const downloaderService = new DownloaderService();

// Хранилище для результатов поиска (в продакшене лучше использовать Redis)
const searchResults = new Map<string, AudioTrack[]>();

export const searchMusicHandler = async (ctx: Context) => {
  if (!ctx.message || !("text" in ctx.message)) {
    return;
  }

  const query = ctx.message.text;
  const userId = ctx.from?.id;

  // Валидация запроса
  if (!ValidatorService.validateSearchQuery(query)) {
    await ctx.reply(
      "❌ Некорректный запрос. Введите название песни или исполнителя (минимум 2 символа)."
    );
    return;
  }

  const sanitizedQuery = ValidatorService.sanitizeSearchQuery(query);

  try {
    // Отправляем сообщение о поиске
    const searchingMessage = await ctx.reply("🔍 Ищу музыку...");

    // Выполняем поиск
    const searchResult = await vkService.searchMusic(sanitizedQuery, 10);

    if (searchResult.tracks.length === 0) {
      await ctx.telegram.editMessageText(
        ctx.chat!.id,
        searchingMessage.message_id,
        undefined,
        "❌ Ничего не найдено. Попробуйте изменить запрос."
      );
      return;
    }

    // Сохраняем результаты поиска
    const searchKey = `${userId}_${Date.now()}`;
    searchResults.set(searchKey, searchResult.tracks);

    // Создаем клавиатуру с результатами
    const keyboard: InlineKeyboardMarkup = {
      inline_keyboard: searchResult.tracks.slice(0, 5).map((track, index) => [
        {
          text: `${track.artist} - ${track.title} (${formatDuration(
            track.duration
          )})`,
          callback_data: `download_${searchKey}_${index}`,
        },
      ]),
    };

    // Обновляем сообщение с результатами
    await ctx.telegram.editMessageText(
      ctx.chat!.id,
      searchingMessage.message_id,
      undefined,
      `🎵 Найдено ${searchResult.tracks.length} треков по запросу "${sanitizedQuery}":\n\nВыберите трек для скачивания:`,
      { reply_markup: keyboard }
    );

    // Очищаем старые результаты поиска (через 10 минут)
    setTimeout(() => {
      searchResults.delete(searchKey);
    }, 10 * 60 * 1000);
  } catch (error) {
    logger.error("Error searching music:", error);
    await ctx.reply("❌ Произошла ошибка при поиске музыки. Попробуйте позже.");
  }
};

export const downloadMusicHandler = async (ctx: Context) => {
  if (!ctx.callbackQuery || !("data" in ctx.callbackQuery)) {
    return;
  }

  const callbackData = ctx.callbackQuery.data;
  const userId = ctx.from?.id;

  if (!callbackData.startsWith("download_")) {
    return;
  }

  try {
    // Парсим callback data: download_userId_timestamp_index
    const parts = callbackData.split("_");
    if (parts.length !== 4) {
      logger.error(
        `Invalid callback data format: ${callbackData}, parts: ${parts.length}`
      );
      await ctx.answerCbQuery("❌ Некорректные данные");
      return;
    }

    // Восстанавливаем searchKey из userId и timestamp
    const searchKey = `${parts[1]}_${parts[2]}`;
    const trackIndex = parseInt(parts[3]);

    logger.info(
      `Processing download request: searchKey=${searchKey}, trackIndex=${trackIndex}`
    );

    // Получаем результаты поиска
    const tracks = searchResults.get(searchKey);
    if (!tracks || trackIndex >= tracks.length) {
      logger.warn(
        `Search results not found or invalid index: searchKey=${searchKey}, trackIndex=${trackIndex}, tracksLength=${
          tracks?.length || 0
        }`
      );
      await ctx.answerCbQuery(
        "❌ Результаты поиска устарели. Выполните поиск заново."
      );
      return;
    }

    const selectedTrack = tracks[trackIndex];

    // Отвечаем на callback query
    await ctx.answerCbQuery("⬇️ Начинаю скачивание...");

    // Отправляем сообщение о скачивании
    const downloadingMessage = await ctx.reply(
      `⬇️ Скачиваю: ${selectedTrack.artist} - ${selectedTrack.title}`
    );

    // Получаем URL для скачивания
    let audioUrl = selectedTrack.url;
    if (!audioUrl) {
      audioUrl = await vkService.getAudioUrl(
        selectedTrack.owner_id,
        selectedTrack.id.split("_")[1],
        selectedTrack.access_key
      );
    }

    // Скачиваем файл
    const filePath = await downloaderService.downloadAudio(
      audioUrl,
      selectedTrack.artist,
      selectedTrack.title
    );

    // Отправляем файл пользователю
    await ctx.replyWithAudio(
      { source: filePath },
      {
        title: selectedTrack.title,
        performer: selectedTrack.artist,
        duration: selectedTrack.duration,
      }
    );

    // Удаляем сообщение о скачивании
    await ctx.telegram.deleteMessage(
      ctx.chat!.id,
      downloadingMessage.message_id
    );

    // Очищаем временный файл
    await downloaderService.cleanupFile(filePath);

    logger.info(
      `Music downloaded successfully for user ${userId}: ${selectedTrack.artist} - ${selectedTrack.title}`
    );
  } catch (error) {
    logger.error("Error downloading music:", error);
    await ctx.reply(
      "❌ Произошла ошибка при скачивании. Попробуйте другой трек."
    );
  }
};

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
}
