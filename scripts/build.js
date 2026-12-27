import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
const leer = (ruta) => readFileSync(ruta, 'utf8')
const fuente = (ruta) => [
  'font/woff2',
  readFileSync('node_modules/@fontsource' + ruta).toString('base64'),
]
const cliente = await build({
  entryPoints: ['web/main.jsx'],
  bundle: true,
  jsx: 'automatic',
  format: 'esm',
  minify: true,
  write: false,
  target: 'es2021',
})
const recursos = {
  '/': ['text/html; charset=utf-8', leer('web/index.html')],
  '/app.js': ['text/javascript; charset=utf-8', cliente.outputFiles[0].text],
  '/app.css': ['text/css; charset=utf-8', leer('web/app.css')],
  '/marca.svg': ['image/svg+xml', leer('web/marca.svg')],
  '/caja.svg': ['image/svg+xml', leer('web/caja.svg')],
  '/public.woff2': fuente('-variable/public-sans/files/public-sans-latin-wght-normal.woff2'),
  '/archivo.woff2': fuente('/archivo-narrow/files/archivo-narrow-latin-700-normal.woff2'),
}
await build({
  entryPoints: ['api/worker.js'],
  format: 'esm',
  bundle: true,
  platform: 'browser',
  target: 'es2022',
  outfile: 'dist/server/index.js',
  plugins: [
    {
      name: 'recursos',
      setup(b) {
        b.onResolve({ filter: /^recursos:locales$/ }, () => ({
          path: 'archivos',
          namespace: 'recursos',
        }))
        b.onLoad({ filter: /.*/, namespace: 'recursos' }, () => ({
          contents: 'export default ' + JSON.stringify(recursos),
        }))
      },
    },
  ],
})

const entrada = leer('scripts/local.js').replace("import './build.js'", '')
await build({
  stdin: { contents: entrada, resolveDir: 'scripts', sourcefile: 'local.js' },
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  minify: true,
  outfile: 'FerreStock-local.mjs',
})
