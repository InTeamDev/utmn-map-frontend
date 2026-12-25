import { ObjectType } from '../../services/interfaces/object'

export const OBJECT_TYPE_LABELS: Record<ObjectType, string> = {
  cabinet: 'Аудитория',
  department: 'Кафедра',
  'man-toilet': 'Мужской туалет',
  'woman-toilet': 'Женский туалет',
  stair: 'Лестница',
  wardrobe: 'Гардероб',
  gym: 'Спортзал',
  cafe: 'Кафетерий',
  canteen: 'Столовая',
  'chill-zone': 'Зона отдыха',
}
