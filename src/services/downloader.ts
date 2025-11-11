import axios from "axios";
import fs from "fs";
import path from "path";
import { logger } from "../utils/logger";

export class DownloaderService {
  private readonly downloadDir = path.join(process.cwd(), "downloads");

  constructor() {
    // Создаем папку для загрузок если её нет
    if (!fs.existsSync(this.downloadDir)) {
      fs.mkdirSync(this.downloadDir, { recursive: true });
    }
  }

  async downloadAudio(
    url: string,
    artistOrFilename: string,
    title?: string
  ): Promise<string> {
    try {
      let filename: string;

      if (title) {
        // Если передан title, значит artistOrFilename это artist
        const sanitizedArtist = this.sanitizeFilename(artistOrFilename);
        const sanitizedTitle = this.sanitizeFilename(title);
        filename = `${sanitizedArtist} - ${sanitizedTitle}.mp3`;
      } else {
        // Если title не передан, значит artistOrFilename это готовое имя файла
        filename = `${this.sanitizeFilename(artistOrFilename)}.mp3`;
      }

      const filepath = path.join(this.downloadDir, filename);

      logger.info(`Downloading audio: ${filename}`);

      const response = await axios({
        method: "GET",
        url: url,
        responseType: "stream",
        timeout: 30000, // 30 секунд таймаут
      });

      const writer = fs.createWriteStream(filepath);
      response.data.pipe(writer);

      return new Promise((resolve, reject) => {
        writer.on("finish", () => {
          logger.info(`Audio downloaded successfully: ${filename}`);
          resolve(filepath);
        });

        writer.on("error", (error) => {
          logger.error("Error writing file:", error);
          reject(new Error("Ошибка при сохранении файла"));
        });
      });
    } catch (error) {
      logger.error("Error downloading audio:", error);
      throw new Error("Не удалось скачать аудиофайл");
    }
  }

  async cleanupFile(filepath: string): Promise<void> {
    try {
      if (fs.existsSync(filepath)) {
        fs.unlinkSync(filepath);
        logger.info(`File cleaned up: ${filepath}`);
      }
    } catch (error) {
      logger.error("Error cleaning up file:", error);
    }
  }

  private sanitizeFilename(filename: string): string {
    // Проверяем, что filename не undefined или null
    if (!filename || typeof filename !== "string") {
      return "unknown";
    }

    // Удаляем или заменяем недопустимые символы
    return filename
      .replace(/[<>:"/\\|?*]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .substring(0, 100); // Ограничиваем длину
  }
}
