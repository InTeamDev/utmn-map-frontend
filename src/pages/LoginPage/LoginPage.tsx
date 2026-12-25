import React, { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import logo from '../../assets/Group.svg'
import { useAuth } from '../../services/auth/AuthContext'
import { errorStatus } from '../../utils/apiError'
import './LoginPage.css'

const errorMessage = (error: unknown, isCodeSent: boolean): string => {
  switch (errorStatus(error)) {
    case undefined:
      return 'Нет связи с сервером. Попробуйте ещё раз.'
    case 404:
      return 'Такой пользователь не найден. Сначала напишите боту в Telegram.'
    case 429:
      return isCodeSent
        ? 'Слишком много попыток. Запросите новый код.'
        : 'Код уже отправлен. Новый можно запросить через минуту.'
    case 400:
    case 401:
      return isCodeSent ? 'Код неверный или устарел.' : 'Проверьте имя пользователя.'
    default:
      return 'Ошибка на сервере. Попробуйте позже.'
  }
}

const LoginPage: React.FC = () => {
  const { sendCode, verify, isAuthenticated } = useAuth()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [code, setCode] = useState('')
  const [isCodeSent, setIsCodeSent] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (isAuthenticated) {
    const from = (location.state as { from?: string } | null)?.from
    return <Navigate to={from ?? '/admin'} replace />
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    // Бот регистрирует пользователей с @ в начале имени
    const login = `@${username.trim().replace(/^@/, '')}`
    if (login === '@') return setError('Введите имя пользователя.')
    if (isCodeSent && !/^\d{6}$/.test(code.trim())) return setError('Код состоит из 6 цифр.')

    setIsLoading(true)
    setError(null)
    try {
      if (isCodeSent) {
        await verify(login, code.trim())
      } else {
        await sendCode(login)
        setIsCodeSent(true)
      }
    } catch (err) {
      setError(errorMessage(err, isCodeSent))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="public login-page">
      <div className="login-card">
        <img src={logo} alt="" width={57} height={56} />
        <h1>Вход для редакторов</h1>
        <p>{isCodeSent ? 'Код отправлен вам в Telegram.' : 'Пришлём код подтверждения в Telegram.'}</p>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="username">Telegram username</label>
            <input
              type="text"
              id="username"
              autoComplete="username"
              autoCapitalize="none"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="@username"
              disabled={isCodeSent}
            />
          </div>
          {isCodeSent && (
            <div className="field">
              <label htmlFor="code">Код подтверждения</label>
              <input
                type="text"
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Введите код из Telegram"
              />
            </div>
          )}
          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn primary login-button" disabled={isLoading}>
            {isLoading ? 'Загрузка...' : isCodeSent ? 'Подтвердить' : 'Получить код'}
          </button>
          {isCodeSent && (
            <button
              type="button"
              className="btn login-button"
              onClick={() => {
                setIsCodeSent(false)
                setCode('')
                setError(null)
              }}
            >
              Назад
            </button>
          )}
        </form>
      </div>
      <Link to="/">Вернуться к карте</Link>
    </main>
  )
}

export default LoginPage
