import React from 'react'
import styles from './LoadingScreen.module.css'
import logo from '../../assets/Group.svg'

const LoadingScreen: React.FC<{ text?: string }> = ({ text = 'Загрузка...' }) => {
  return (
    <div className={styles.container} role="status">
      <img src={logo} alt="" />
      <div className={styles.spinner}></div>
      <p className={styles.text}>{text}</p>
    </div>
  )
}

export default LoadingScreen
