import { building } from '../__fixtures__/ulk05'
import { buildPlaces, placeTitle } from './places'

describe('places', () => {
  it.each([
    ['115', 1, '115'],
    ['Dining', 1, 'Столовая'],
    ['Kitchen-2', 1, 'Кухня 2'],
    ['Туалет (ШКН)', 4, 'Туалет (ШКН), женский'],
    ['ToiletM', 1, 'Туалет, мужской'],
    ['IDK12', 1, ''],
    ['???', 1, ''],
  ])('%s (тип %s) показывает как «%s»', (name, object_type_id, title) => {
    expect(placeTitle({ name, object_type_id })).toBe(title)
  })

  it('в поиске нет безымянных мест, лестниц и повторов', () => {
    const places = buildPlaces(building)
    expect(places.length).toBeGreaterThan(100)
    expect(places.filter((p) => /IDK|\?\?\?|Лестница/.test(p.label))).toEqual([])
    expect(new Set(places.map((p) => p.id)).size).toBe(places.length)
  })
})
