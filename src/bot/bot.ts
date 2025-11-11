import { Telegraf } from "telegraf";
import { config } from "../utils/config";
import { logger } from "../utils/logger";
import { loggingMiddleware } from "./middleware/logger";
import { startHandler, helpHandler } from "./handlers/common";
import { searchMusicHandler, downloadMusicHandler } from "./handlers/music";

export class MusicBot {
  private bot: Telegraf;

  constructor() {
    this.bot = new Telegraf(config.telegramToken);
    this.setupMiddleware();
    this.setupHandlers();
  }

  private setupMiddleware(): void {
    // Добавляем middleware для логирования
    this.bot.use(loggingMiddleware);
  }

  private setupHandlers(): void {
    // Команды
    this.bot.command("start", startHandler);
    this.bot.command("help", helpHandler);

    // Обработка callback queries (нажатия на inline кнопки)
    this.bot.on("callback_query", downloadMusicHandler);

    // Обработка текстовых сообщений (поиск музыки)
    this.bot.on("text", async (ctx, next) => {
      const text = ctx.message.text;

      // Игнорируем команды
      if (text.startsWith("/")) {
        return next();
      }

      // Обрабатываем как поиск музыки
      await searchMusicHandler(ctx);
    });

    // Обработка неподдерживаемых типов сообщений
    this.bot.on("message", async (ctx) => {
      await ctx.reply(
        "❌ Поддерживаются только текстовые сообщения. Отправьте название песни для поиска."
      );
    });
  }

  async start(): Promise<void> {
    try {
      logger.info("Starting Telegram bot...");

      // Запускаем бота
      await this.bot.launch();

      logger.info("Telegram bot started successfully");

      // Graceful stop
      process.once("SIGINT", () => this.stop("SIGINT"));
      process.once("SIGTERM", () => this.stop("SIGTERM"));
    } catch (error) {
      logger.error("Error starting bot:", error);
      throw error;
    }
  }

  private async stop(signal: string): Promise<void> {
    logger.info(`Received ${signal}, stopping bot...`);
    this.bot.stop(signal);
    logger.info("Bot stopped");
    process.exit(0);
  }

  // Метод для получения информации о боте
  async getBotInfo(): Promise<any> {
    try {
      return await this.bot.telegram.getMe();
    } catch (error) {
      logger.error("Error getting bot info:", error);
      throw error;
    }
  }
}
