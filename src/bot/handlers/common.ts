import { Context } from "telegraf";
import { logger } from "../../utils/logger";

export const startHandler = async (ctx: Context) => {
  const userId = ctx.from?.id;
  logger.info(`User started bot: ${userId}`);

  const welcomeMessage = `
🎵 Добро пожаловать в Music Bot!

Этот бот поможет вам найти и скачать музыку из ВКонтакте.

📝 Как пользоваться:
• Просто отправьте название песни или исполнителя
• Выберите нужный трек из результатов поиска
• Получите MP3 файл

💡 Примеры запросов:
• "Imagine Dragons Believer"
• "Билан"
• "Shape of You"

Отправьте /help для получения дополнительной информации.
  `.trim();

  await ctx.reply(welcomeMessage);
};

export const helpHandler = async (ctx: Context) => {
  const userId = ctx.from?.id;
  logger.info(`User requested help: ${userId}`);

  const helpMessage = `
🆘 Справка по использованию бота

📋 Доступные команды:
/start - Начать работу с ботом
/help - Показать эту справку

🔍 Поиск музыки:
• Отправьте название песни, исполнителя или альбома
• Бот найдет подходящие треки в ВКонтакте
• Выберите нужный трек из списка результатов
• Получите MP3 файл для скачивания

⚠️ Ограничения:
• Поиск работает только по открытым трекам ВК
• Размер файлов ограничен возможностями Telegram
• Бот не сохраняет ваши запросы

❓ Проблемы?
Если бот не отвечает или возникли ошибки, попробуйте:
• Переформулировать запрос
• Использовать английские названия
• Повторить запрос через некоторое время
  `.trim();

  await ctx.reply(helpMessage);
};
