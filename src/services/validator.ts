export class ValidatorService {
  static validateSearchQuery(query: string): boolean {
    if (!query || typeof query !== "string") {
      return false;
    }

    const trimmedQuery = query.trim();

    // Проверяем минимальную длину
    if (trimmedQuery.length < 2) {
      return false;
    }

    // Проверяем максимальную длину
    if (trimmedQuery.length > 200) {
      return false;
    }

    // Проверяем, что запрос не состоит только из специальных символов
    if (!/[a-zA-Zа-яА-Я0-9]/.test(trimmedQuery)) {
      return false;
    }

    return true;
  }

  static sanitizeSearchQuery(query: string): string {
    return query
      .trim()
      .replace(/\s+/g, " ") // Заменяем множественные пробелы на одинарные
      .substring(0, 200); // Ограничиваем длину
  }

  static validateAudioId(audioId: string): boolean {
    if (!audioId || typeof audioId !== "string") {
      return false;
    }

    // Проверяем формат owner_id_audio_id
    const parts = audioId.split("_");
    if (parts.length < 2) {
      return false;
    }

    // Проверяем, что owner_id и audio_id являются числами
    const ownerId = parseInt(parts[0]);
    const trackId = parseInt(parts[1]);

    return !isNaN(ownerId) && !isNaN(trackId);
  }
}
