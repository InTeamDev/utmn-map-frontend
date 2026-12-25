import React, { Component, ReactNode } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('Error caught by Error Boundary:', error, errorInfo)
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main style={{ padding: 32, textAlign: 'center' }} role="alert">
          <h1>Что-то пошло не так</h1>
          <button type="button" className="btn primary" onClick={() => window.location.reload()}>
            Обновить страницу
          </button>
        </main>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary
