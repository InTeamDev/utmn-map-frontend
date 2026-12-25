/** HTTP-код из ошибки api; undefined — ответа не было. */
export const errorStatus = (error: unknown): number | undefined => (error as { status?: number } | null)?.status

/** Причина ошибки сохранения словами, понятными редактору. */
export function saveErrorMessage(error: unknown): string {
  const status = errorStatus(error)
  if (status) {
    if (status === 401) return 'Сессия закончилась. Войдите снова.'
    if (status === 400) return 'Сервер не принял данные. Проверьте поля.'
    return 'Не удалось сохранить: ошибка на сервере.'
  }
  return 'Не удалось сохранить: нет связи с сервером.'
}
