import React from 'react'
import styles from './Error.module.css'
import { motion } from 'framer-motion'

interface ErrorProps {
  message: string
  onRetry?: () => void
}

const Error: React.FC<ErrorProps> = ({ message, onRetry }) => (
  <motion.div initial={{ y: -20 }} animate={{ y: 0 }} transition={{ duration: 0.3 }}>
    <div className={styles.error} role="alert">
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          Повторить
        </button>
      )}
    </div>
  </motion.div>
)

export default Error
