/* node tools/build-preview.js out.html : packs the game into one HTML file for playing in a browser. */
const fs = require('fs'), path = require('path'), web = path.join(__dirname, '../web'), rd = f => fs.readFileSync(path.join(web, f));
let css = rd('css/style.css').toString().replace(/url\(\.\.\/(fonts\/[^)]+)\)/g, (_, f) => 'url(data:font/woff2;base64,' + rd(f).toString('base64') + ')');
const html = rd('index.html').toString().replace(/<link rel="stylesheet"[^>]+>/, () => '<style>\n' + css + '</style>')
  .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => '<script>\n' + rd(f) + '</script>');
fs.writeFileSync(process.argv[2], html.replace('<script>', '<script>window.PREVIEW = true;</script>\n<script>'));
