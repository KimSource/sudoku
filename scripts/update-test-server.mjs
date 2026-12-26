import { spawnSync } from 'node:child_process'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'

const root = resolve('.pwa-test')
for (const build of ['a', 'b']) {
  const result = spawnSync(
    'npm',
    [
      'exec',
      '--',
      'vite',
      'build',
      '--outDir',
      resolve(root, build),
      '--emptyOutDir',
    ],
    { env: { ...process.env, VITE_BUILD_LABEL: build }, stdio: 'inherit' },
  )
  if (result.status !== 0) process.exit(result.status ?? 1)
}

let current = 'a'
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  if (req.method === 'POST' && url.pathname === '/__test_switch') {
    current = 'b'
    res.writeHead(204).end()
    return
  }
  if (req.method === 'POST' && url.pathname === '/__test_reset') {
    current = 'a'
    res.writeHead(204).end()
    return
  }
  if (
    !['GET', 'HEAD'].includes(req.method ?? '') ||
    !url.pathname.startsWith('/sudoku/')
  ) {
    res.writeHead(404).end()
    return
  }
  const base = resolve(root, current)
  const file = resolve(
    base,
    decodeURIComponent(url.pathname.slice('/sudoku/'.length)) || 'index.html',
  )
  if (!file.startsWith(base + sep)) {
    res.writeHead(404).end()
    return
  }
  try {
    const body = await readFile(file)
    res.writeHead(200, {
      'Content-Type': types[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    })
    res.end(req.method === 'HEAD' ? undefined : body)
  } catch {
    res.writeHead(404).end()
  }
}).listen(4175, '127.0.0.1')
