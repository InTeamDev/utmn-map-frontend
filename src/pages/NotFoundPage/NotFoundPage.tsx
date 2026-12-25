import React from 'react'
import { Link } from 'react-router-dom'
import TopBar from '../../components/TopBar/TopBar'
import styles from '../BuildingsPage/PublicPage.module.css'

const NotFoundPage: React.FC = () => (
  <div className={`public ${styles.page}`}>
    <TopBar />
    <main className={styles.content}>
      <h1>Страница не найдена</h1>
      <p>Возможно, ссылка устарела или в адресе опечатка.</p>
      <Link to="/" className="btn primary">
        К списку зданий
      </Link>
    </main>
  </div>
)

export default NotFoundPage
