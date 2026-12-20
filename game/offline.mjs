import {
  readFileSync as read,
  writeFileSync,
  mkdirSync,
  copyFileSync,
} from 'node:fs'
const html = read('dist/index.html', 'utf8')
const jsFile = html.match(/src="(\/assets\/.*?\.js)"/)[1]
const cssFile = html.match(/href="(\/assets\/.*?\.css)"/)[1]
const js = read('dist' + jsFile, 'utf8').replace(/<\/script/gi, '<\\/script')
const css = read('dist' + cssFile, 'utf8').replace(
  /url\((\/assets\/[^)]+\.(woff2?))\)/g,
  (_, filename, format) =>
    'url(data:font/' +
    format +
    ';base64,' +
    read('dist' + filename).toString('base64') +
    ')',
)
const licenses = [
  '@dimforge/rapier3d-compat',
  'three',
  '@fontsource/fraunces',
  '@fontsource/dm-sans',
]
  .map((name) => read('node_modules/' + name + '/LICENSE', 'utf8'))
  .join('\n')
writeFileSync(
  'Grand-Terrace.html',
  html
    .replace(/<script type="module"[^>]*src="[^"]+"[^>]*><\/script>/, '')
    .replace(/<link rel="stylesheet".*?>/, () => '<style>' + css + '</style>')
    .replace(
      '</body>',
      () =>
        '<script type="module">' +
        js +
        '</script><template id="licenses">' +
        licenses.replaceAll('<', '&lt;') +
        '</template></body>',
    ),
)
mkdirSync('pages', { recursive: true })
copyFileSync('Grand-Terrace.html', 'pages/index.html')
writeFileSync('pages/.nojekyll', '')
