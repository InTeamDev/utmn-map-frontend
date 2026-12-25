import React from 'react'
import { Link } from 'react-router-dom'
import Header from '../../components/Header/Header'
import styles from '../BuildingsPage/BuildingsPage.module.css'

const NotFoundPage: React.FC = () => (
  <>
    <Header title="UTMN MAP" />
    <main className={styles.content}>
      <h2>Страница не найдена</h2>
      <p>Возможно, ссылка устарела или в адресе опечатка.</p>
      <Link to="/" className="btn primary">
        К списку зданий
      </Link>
    </main>
  </>
)

export default NotFoundPage
