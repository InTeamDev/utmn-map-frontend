import React, { createContext, useContext, useEffect, useMemo, useState, ReactNode } from 'react'
import { authApi } from '../auth.api'
import { session } from './session'

type AuthContextType = {
  isAuthenticated: boolean
  sendCode: (tgUsername: string) => Promise<void>
  verify: (tgUsername: string, code: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | null>(null)

const sendCode = async (tg_username: string) => {
  await authApi.sendCode({ tg_username })
}

const verify = async (tg_username: string, code: string) => session.open(await authApi.verify({ tg_username, code }))

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Читаем сразу, иначе при обновлении страницы админки пользователя выбросит на вход
  const [isAuthenticated, setIsAuthenticated] = useState(session.isActive)

  useEffect(() => session.subscribe(() => setIsAuthenticated(session.isActive())), [])

  const value = useMemo(() => ({ isAuthenticated, sendCode, verify, logout: session.close }), [isAuthenticated])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
