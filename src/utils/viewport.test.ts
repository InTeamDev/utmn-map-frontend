import { fitBounds, hitTest, isAnyVisible, toWorld, zoomAt } from './viewport'

describe('viewport', () => {
  it('показывает план целиком по центру', () => {
    const view = fitBounds({ minX: 100, minY: 100, maxX: 300, maxY: 200 }, { width: 440, height: 440 }, 20)
    expect(view.scale).toBe(2)
    expect(toWorld(view, { x: 220, y: 220 })).toEqual({ x: 200, y: 150 })
  })

  it('при масштабировании точка под курсором остаётся на месте', () => {
    const view = { x: 30, y: -10, scale: 0.5 }
    const cursor = { x: 200, y: 100 }
    expect(toWorld(zoomAt(view, cursor, 2), cursor)).toEqual(toWorld(view, cursor))
  })

  it('находит верхнее помещение под точкой', () => {
    const rooms = [
      { id: 'hall', x: 0, y: 0, width: 100, height: 100 },
      { id: 'room', x: 10, y: 10, width: 20, height: 20 },
    ]
    expect(hitTest(rooms, { x: 15, y: 15 })?.id).toBe('room')
    expect(hitTest(rooms, { x: 50, y: 50 })?.id).toBe('hall')
    expect(hitTest(rooms, { x: 150, y: 50 })).toBeUndefined()
  })

  it('понимает, что план ушёл за край экрана', () => {
    const rooms = [{ x: 0, y: 0, width: 100, height: 100 }]
    const size = { width: 200, height: 200 }
    expect(isAnyVisible(rooms, { x: 150, y: 0, scale: 1 }, size)).toBe(true)
    expect(isAnyVisible(rooms, { x: 250, y: 0, scale: 1 }, size)).toBe(false)
    expect(isAnyVisible(rooms, { x: -250, y: 0, scale: 2 }, size)).toBe(false)
  })
})
