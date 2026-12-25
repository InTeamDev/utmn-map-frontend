// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom'
import { configure } from '@testing-library/dom'
import { getConfig } from '@testing-library/react'
import { TextDecoder, TextEncoder } from 'util'

// user-event и react тянут разные копии @testing-library/dom. Без общей обёртки
// события user-event выполняются вне act, и состояние React не успевает обновиться.
configure({ eventWrapper: getConfig().eventWrapper })

// react-router 7 использует их при загрузке, а в jsdom их нет
Object.assign(global, { TextDecoder, TextEncoder })

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  // jsdom не умеет рисовать на canvas
  HTMLCanvasElement.prototype.getContext = () => null
})
