import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const files = [
  '/',
  '/ball.webp',
  '/wicket.webp',
  '/highlights.webp',
  '/stadium.webp',
  '/mark.svg',
  '/192.png',
  '/512.png',
  '/manifest.webmanifest',
  ...readdirSync('dist/assets')
    .filter((n) => !/^(scene|three\.module|ground)-/.test(n) && !n.endsWith('.woff'))
    .map((n) => '/assets/' + n),
]
const hash = createHash('sha256')
for (const path of files) hash.update(readFileSync('dist' + (path === '/' ? '/index.html' : path)))
writeFileSync(
  'dist/sw.js',
  'const files=' +
    JSON.stringify(files) +
    ',name="krikbuzz-' +
    hash.digest('hex').slice(0, 16) +
    '";\n' +
    readFileSync('scripts/sw.js', 'utf8'),
)
