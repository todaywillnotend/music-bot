import { MusicBot } from "./bot/bot";
import { validateConfig } from "./utils/config";
import { logger } from "./utils/logger";

async function main() {
  try {
    // Проверяем конфигурацию
    validateConfig();

    logger.info("Starting Music Bot application...");

    // Создаем и запускаем бота
    const bot = new MusicBot();

    // Получаем информацию о боте
    const botInfo = await bot.getBotInfo();
    logger.info(`Bot info: @${botInfo.username} (${botInfo.first_name})`);

    // Запускаем бота
    await bot.start();
  } catch (error) {
    logger.error("Failed to start application:", error);
    process.exit(1);
  }
}

// Обработка необработанных ошибок
process.on("unhandledRejection", (reason, promise) => {
  logger.error("Unhandled Rejection at:", promise, "reason:", reason);
});

process.on("uncaughtException", (error) => {
  logger.error("Uncaught Exception:", error);
  process.exit(1);
});

// Запускаем приложение
main();
