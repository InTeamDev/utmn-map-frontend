import React from 'react'
import { Link } from 'react-router-dom'
import logo from '../../assets/Group.svg'
import styles from './TopBar.module.css'

/** Шапка страниц для посетителей; на странице плана её заменяет панель поиска. */
const TopBar: React.FC = () => (
  <header className={styles.bar}>
    <Link to="/" className={styles.home} aria-label="UTMN MAP, на главную">
      <img src={logo} alt="" width={45} height={44} />
      <span>UTMN MAP</span>
    </Link>
  </header>
)

export default TopBar
