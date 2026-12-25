import React from 'react'
import { ObjectType } from '../services/interfaces/object'

export type IconName =
  | Exclude<ObjectType, 'cabinet'>
  | 'back'
  | 'close'
  | 'swap'
  | 'plus'
  | 'minus'
  | 'fit'
  | 'building'

const SOLID = 'fill="currentColor" stroke="none"'

// Один набор: сетка 24×24, линия 2, скруглённые концы. Так же иконки рисуются и на плане
const SHAPES: Record<IconName, string> = {
  stair: '<path d="M3 20h5v-5h5v-5h5V5h3"/>',
  'man-toilet': `<circle cx="12" cy="4.2" r="2.7" ${SOLID}/><path d="M8.5 9.5h7v6h-1.3V21H9.8v-5.5H8.5z" fill="currentColor"/>`,
  'woman-toilet': `<circle cx="12" cy="4.2" r="2.7" ${SOLID}/><path d="M10.4 9.5h3.2l2.9 7.5h-2.7v4h-3.6v-4H7.5z" fill="currentColor"/>`,
  wardrobe: '<path d="M9.8 6.2A2.2 2.2 0 1 1 12 8.4v1.4l8.3 5.8c1.1.8.6 2.4-.8 2.4h-15c-1.4 0-1.9-1.6-.8-2.4L12 9.8"/>',
  gym: '<path d="M7 6.5v11M3.5 9.5v5M17 6.5v11M20.5 9.5v5M7 12h10"/>',
  cafe: '<path d="M4 9h12v5.5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5V6M12 3.5V6"/>',
  canteen: '<path d="M7.5 3v18M4 3v4.5a3.5 3.5 0 0 0 7 0V3M18 21v-7h-3.5V8.5C14.5 5.5 16 3 18 3z"/>',
  department:
    '<path d="M12 6.5C10 5 7 4.5 3.5 4.5v14c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-14C17 4.5 14 5 12 6.5zM12 6.5v14"/>',
  'chill-zone':
    '<path d="M5.5 10.5V8a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v2.5M3 12.5a2 2 0 0 1 4 0V15h10v-2.5a2 2 0 0 1 4 0V18H3zM6 18v2M18 18v2"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  swap: '<path d="M7.5 20V4.5M4 8l3.5-3.5L11 8M16.5 4v15.5M13 16l3.5 3.5L20 16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  building: '<path d="M5 21V4h14v17M3 21h18M9 8h2M13 8h2M9 12h2M13 12h2M10.5 21v-4.5h3V21"/>',
}

const ATTRIBUTES = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'

/** Иконка картинкой нужного цвета, для рисования на canvas. */
export const iconUri = (name: IconName, color: string): string => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" ${ATTRIBUTES}>${SHAPES[name]}</svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg.replace(/currentColor/g, color))}`
}

export const Icon: React.FC<{ name: IconName; size?: number }> = ({ name, size = 20 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    dangerouslySetInnerHTML={{ __html: SHAPES[name] }}
  />
)
