import { Context } from "telegraf";
import { logger } from "../../utils/logger";

export const loggingMiddleware = async (
  ctx: Context,
  next: () => Promise<void>
) => {
  const start = Date.now();

  // Логируем входящее сообщение
  const userId = ctx.from?.id;
  const username = ctx.from?.username;
  const messageText =
    ctx.message && "text" in ctx.message
      ? ctx.message.text
      : "non-text message";

  logger.info("Incoming message", {
    userId,
    username,
    messageText: messageText?.substring(0, 100), // Ограничиваем длину для логов
    chatId: ctx.chat?.id,
    messageType: ctx.message
      ? Object.keys(ctx.message).filter(
          (key) =>
            key !== "message_id" &&
            key !== "date" &&
            key !== "chat" &&
            key !== "from"
        )[0]
      : "unknown",
  });

  try {
    await next();

    // Логируем успешную обработку
    const duration = Date.now() - start;
    logger.info("Message processed successfully", {
      userId,
      duration: `${duration}ms`,
    });
  } catch (error) {
    // Логируем ошибку
    const duration = Date.now() - start;
    logger.error("Error processing message", {
      userId,
      duration: `${duration}ms`,
      error: error instanceof Error ? error.message : "Unknown error",
    });

    // Отправляем пользователю сообщение об ошибке
    try {
      await ctx.reply(
        "Произошла ошибка при обработке вашего запроса. Попробуйте позже."
      );
    } catch (replyError) {
      logger.error("Failed to send error message to user", {
        userId,
        error: replyError,
      });
    }
  }
};
