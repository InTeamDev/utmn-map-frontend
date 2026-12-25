import React from 'react'
import { Link } from 'react-router-dom'
import logo from '../../assets/Group.svg'
import styles from './Header.module.css'

interface HeaderProps {
  title: string
  showLogOut?: boolean
  onLogout?: () => void
  back?: { to: string; label: string }
}

const Header: React.FC<HeaderProps> = ({ title, showLogOut, onLogout, back }) => (
  <header className={styles.header}>
    <Link to="/" className={styles.home} aria-label="UTMN MAP, на главную">
      <img src={logo} alt="" className={styles.logo} />
    </Link>
    <h1 className={styles.title} title={title}>
      {title}
    </h1>
    {back && (
      <Link to={back.to} className={styles.action}>
        {back.label}
      </Link>
    )}
    {showLogOut && (
      <button type="button" onClick={onLogout} className={styles.action}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M17 16L21 12M21 12L17 8M21 12H9M9 21H7C5.93913 21 4.92172 20.5786 4.17157 19.8284C3.42143 19.0783 3 18.0609 3 17V7C3 5.93913 3.42143 4.92172 4.17157 4.17157C4.92172 3.42143 5.93913 3 7 3H9"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        Выйти
      </button>
    )}
  </header>
)

export default Header
