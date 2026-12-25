/**
 * Выпускает токен администратора для локальной разработки: npm run dev:token
 *
 * Подписывает его секретом из локального конфига adminapi и кладёт в .env.development.local.
 * Этот файл не попадает в git и читается только при npm start, но не при сборке.
 *
 * Другой конфиг: npm run dev:token -- /путь/к/adminapi.yaml
 */
const crypto = require('crypto')
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')
const ENV_FILE = path.join(ROOT, '.env.development.local')
const DEFAULT_CONFIG = path.join(ROOT, '../utmn-map-go-backend/config/adminapi.yaml')
const VARIABLE = 'REACT_APP_DEV_ADMIN_TOKEN'
const DAYS = 90
// Столько же требует сам adminapi
const MIN_SECRET_LENGTH = 32

const fail = (message) => {
  console.error(message)
  process.exit(1)
}

const configPath = path.resolve(process.argv[2] || DEFAULT_CONFIG)
if (!fs.existsSync(configPath)) {
  fail(`Нет конфига ${configPath}\nУкажите путь: npm run dev:token -- /путь/к/adminapi.yaml`)
}

const secret = (fs.readFileSync(configPath, 'utf8').match(/^jwt_secret:[ \t]*["']?([^"'\s#]+)/m) || [])[1] || ''
if (secret.length < MIN_SECRET_LENGTH) {
  fail(
    `В ${configPath} нужен jwt_secret не короче ${MIN_SECRET_LENGTH} символов, иначе adminapi не запустится.\n` +
      'Создать секрет: openssl rand -hex 32',
  )
}

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
const now = Math.floor(Date.now() / 1000)
const input = [
  encode({ alg: 'HS256', typ: 'JWT' }),
  encode({
    sub: 'local-dev',
    roles: ['user', 'admin'],
    iat: now,
    exp: now + DAYS * 24 * 60 * 60,
    jti: crypto.randomUUID(),
  }),
].join('.')
const token = `${input}.${crypto.createHmac('sha256', secret).update(input).digest('base64url')}`

// Остальные настройки в файле сохраняем
const others = fs.existsSync(ENV_FILE)
  ? fs
      .readFileSync(ENV_FILE, 'utf8')
      .split('\n')
      .filter((line) => line && !line.startsWith(`${VARIABLE}=`))
  : []
fs.writeFileSync(ENV_FILE, `${[...others, `${VARIABLE}=${token}`].join('\n')}\n`, { mode: 0o600 })

console.log(`Токен на ${DAYS} дней записан в .env.development.local. Перезапустите npm start и откройте /admin.`)
