import grapesjs from 'grapesjs';
import JSZip from 'jszip';
import 'grapesjs/dist/css/grapes.min.css';
import './style.css';
import iconSection from './images/section.png';
import iconText from './images/text.png';
import iconHeader from './images/header.png';
import iconImage from './images/image.png';
import iconUrl from './images/url.png';
import iconButton from "./images/button.png";
import icon2Col from './images/2column.png';
import iconList from './images/list.png';

const $ = (id) => document.getElementById(id);
let projectFiles = new Map();
let projectTitle = 'Новый проект';
let editor;
const assetUrlMap = new Map();

function setStatus(message) { $('status').textContent = message; }
function safePath(path) {
  return path.replace(/\\/g, '/').replace(/^\/+/, '').split('/').filter(p => p && p !== '..').join('/');
}
function mimeFor(path) {
  const ext = path.split('.').pop().toLowerCase();
  return ({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',svg:'image/svg+xml',webp:'image/webp',woff:'font/woff',woff2:'font/woff2',ttf:'font/ttf'}[ext] || 'application/octet-stream');
}
function dataUrl(blob, type) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(new Blob([blob], {type}));
  });
}
function getText(path) {
  const value = projectFiles.get(safePath(path));
  return value == null ? '' : typeof value === 'string' ? value : new TextDecoder().decode(value);
}
function findFile(name) {
  const wanted = name.toLowerCase();
  return [...projectFiles.keys()].find(p => p.toLowerCase() === wanted) ||
    [...projectFiles.keys()].find(p => p.toLowerCase().endsWith('/' + wanted));
}
function makeAssetUrl(path) {
  const key = safePath(path);
  const data = projectFiles.get(key);
  if (!data) return path;
  if (assetUrlMap.has(key)) return assetUrlMap.get(key);
  const blob = new Blob([data], {type:mimeFor(key)});
  const url = URL.createObjectURL(blob);
  assetUrlMap.set(key, url);
  return url;
}
function splitAssetRef(reference) {
  const clean = reference.trim().replace(/^['"]|['"]$/g, '');
  if (!clean || /^(data:|https?:|\/\/|#|blob:)/i.test(clean)) return null;
  const suffixIndex = clean.search(/[?#]/);
  const pathname = suffixIndex >= 0 ? clean.slice(0, suffixIndex) : clean;
  const suffix = suffixIndex >= 0 ? clean.slice(suffixIndex) : '';
  try { return { pathname: decodeURIComponent(pathname), suffix }; }
  catch { return { pathname, suffix }; }
}
function resolveProjectPath(reference, currentFile = '') {
  const parsed = splitAssetRef(reference);
  if (!parsed) return null;
  const base = currentFile.includes('/') ? currentFile.slice(0, currentFile.lastIndexOf('/') + 1) : '';
  const raw = safePath(base + parsed.pathname);
  const direct = findFile(raw) || findFile(safePath(parsed.pathname));
  return direct || null;
}
function resolveCssUrls(css, cssPath) {
  return css.replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (all, quote, reference) => {
    const match = resolveProjectPath(reference, cssPath);
    return match ? `url("${makeAssetUrl(match)}")` : all;
  });
}
function resolveSrcset(value, currentFile) {
  return value.split(',').map(part => {
    const bits = part.trim().split(/\s+/);
    const match = resolveProjectPath(bits[0], currentFile);
    if (match) bits[0] = makeAssetUrl(match);
    return bits.join(' ');
  }).join(', ');
}
function resolveHtmlAssets(doc, htmlPath) {
  doc.querySelectorAll('img[src], input[type="image"][src], video[poster], audio[src], video[src], source[src], track[src]').forEach(el => {
    for (const attr of ['src', 'poster']) {
      const value = el.getAttribute(attr);
      if (!value) continue;
      const match = resolveProjectPath(value, htmlPath);
      if (match) el.setAttribute(attr, makeAssetUrl(match));
    }
  });
  doc.querySelectorAll('[srcset]').forEach(el => {
    el.setAttribute('srcset', resolveSrcset(el.getAttribute('srcset'), htmlPath));
  });
  doc.querySelectorAll('[style]').forEach(el => {
    el.setAttribute('style', resolveCssUrls(el.getAttribute('style'), htmlPath));
  });
}
function toDataUrl(path) {
  const key = safePath(path);
  const value = projectFiles.get(key);
  if (!value) return null;
  const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value;
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return `data:${mimeFor(key)};base64,${btoa(binary)}`;
}
function makePreviewSafe(value) {
  let result = value;
  for (const [path, url] of assetUrlMap) {
    const data = toDataUrl(path);
    if (data) result = result.split(url).join(data);
  }
  return result;
}

function imageEntries() {
  return [...projectFiles.entries()].filter(([path]) => /\.(png|jpe?g|gif|svg|webp)$/i.test(path));
}
function openImageLibrary() {
  renderImageLibrary();
  $('imageModal').classList.remove('hidden');
}
function closeImageLibrary() { $('imageModal').classList.add('hidden'); }
function renderImageLibrary() {
  const grid = $('imageGrid');
  grid.innerHTML = '';
  const images = imageEntries();
  $('imageCount').textContent = `${images.length} изображений`;
  if (!images.length) {
    grid.innerHTML = '<div class="empty-library">Пока нет изображений. Нажмите «Загрузить изображение».</div>';
    return;
  }
  for (const [path] of images) {
    const tile = document.createElement('button');
    tile.className = 'image-tile';
    const img = document.createElement('img');
    img.src = makeAssetUrl(path);
    img.alt = path.split('/').pop();
    const label = document.createElement('span');
    label.textContent = path;
    tile.append(img, label);
    tile.addEventListener('click', () => {
      const selected = editor.getSelected();
      if (selected) {
        selected.addAttributes({src: makeAssetUrl(path)});
        selected.set('src', makeAssetUrl(path));
        setStatus(`Изображение установлено: ${path}`);
        closeImageLibrary();
      } else {
        setStatus('Выберите изображение на странице, затем откройте библиотеку.');
      }
    });
    grid.append(tile);
  }
}
function addUploadedImages(files) {
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue;
    const cleanName = file.name.replace(/[^a-zA-Z0-9._-а-яА-Я]/g, '_');
    let path = `images/${cleanName}`;
    let n = 2;
    while (projectFiles.has(path)) {
      const dot = cleanName.lastIndexOf('.');
      path = `images/${dot > 0 ? cleanName.slice(0,dot) : cleanName}_${n++}${dot > 0 ? cleanName.slice(dot) : ''}`;
    }
    projectFiles.set(path, new Uint8Array());
    file.arrayBuffer().then(buffer => {
      projectFiles.set(path, new Uint8Array(buffer));
      assetUrlMap.delete(path);
      makeAssetUrl(path);
      renderImageLibrary();
      setStatus(`Добавлено изображение: ${path}`);
    });
  }
}


let selectedComponent = null;
function textOf(component) {
  // Read the rendered element first: GrapesJS stores most element text
  // as child text components, not in the parent's "content" property.
  const el = component?.getEl?.();
  if (el) return (el.innerText || el.textContent || '');
  const content = component?.get('content');
  return typeof content === 'string' ? content : '';
}
function escapeTextForHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r?\n/g, '<br>');
}
function refreshTextPanel(component) {
  selectedComponent = component || null;
  const empty = $('textEmpty'), controls = $('textControls');
  if (!component || component.get('type') === 'image' || component.is?.('image')) {
    empty.textContent = component ? 'Выбрано изображение. Для замены откройте библиотеку изображений.' : 'Выберите текстовый элемент на странице, чтобы изменить его содержимое.';
    empty.classList.remove('hidden'); controls.classList.add('hidden'); return;
  }
  empty.classList.add('hidden'); controls.classList.remove('hidden');
  $('textValue').value = textOf(component);
  const s = component.getStyle?.() || {};
  $('textSize').value = s['font-size'] || '';
  $('textColor').value = s.color && /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : '#202633';
  $('textAlign').value = s['text-align'] || 'left';
  $('textBold').checked = s['font-weight'] === 'bold' || Number(s['font-weight']) >= 600;
}
function applyTextValue() {
  if (!selectedComponent) return;
  const value = $('textValue').value;
  // Update GrapesJS' child component collection. Changing only the
  // parent's "content" attribute does not reliably update elements such
  // as p, h1, div and can be overwritten by the next canvas render.
  selectedComponent.components(escapeTextForHtml(value));
  setStatus('Текст обновлён.');
}
function applyTextStyle() {
  if (!selectedComponent) return;
  selectedComponent.addStyle({'font-size':$('textSize').value.trim(),color:$('textColor').value,'text-align':$('textAlign').value,'font-weight':$('textBold').checked?'700':'400'});
}
function currentJs() {
  return [...projectFiles.entries()].filter(([p]) => /\.js$/i.test(p) && p !== 'editor-custom.js')
    .map(([p,v]) => `// ${p}\n${typeof v === 'string' ? v : new TextDecoder().decode(v)}`).join('\n\n');
}
function openCodePanel() {
  $('codeHtml').value = editor.getHtml(); $('codeCss').value = editor.getCss(); $('codeJs').value = currentJs(); showCodeTab('html');
}
function showCodeTab(mode) {
  document.querySelectorAll('[data-code-mode]').forEach(b => b.classList.toggle('active', b.dataset.codeMode === mode));
  ['html','css','js'].forEach(k => $('code'+k[0].toUpperCase()+k.slice(1)).classList.toggle('hidden', k !== mode));
}
function applyCodeChanges() {
  editor.setComponents($('codeHtml').value); editor.setStyle($('codeCss').value);
  projectFiles.set('editor-custom.js', $('codeJs').value);
  setStatus('HTML и CSS применены. JavaScript будет включён при экспорте.');
}

function initEditor() {
  editor = grapesjs.init({
    container: '#editor', height: '100%', width: 'auto', fromElement: false,
    storageManager: false, noticeOnUnload: false,
    selectorManager: { componentFirst: true },
    blockManager: { appendTo: '#blocks', blocks: [
      {id:'section', label:'Секция', category:'Основное', media:`<img class="block-ic" src="${iconSection}" alt="">`, content:'<section style="padding:40px 24px"><h2>Новый раздел</h2><p>Добавьте сюда текст.</p></section>'},
      {id:'text', label:'Текст', category:'Основное', media:`<img class="block-ic" src="${iconText}" alt="">`, content:'<p>Новый текст</p>'},
      {id:'heading', label:'Заголовок', category:'Основное', media:`<img class="block-ic" src="${iconHeader}" alt="">`, content:'<h2>Новый заголовок</h2>'},
      {id:'image', label:'Изображение', category:'Основное', media:`<img class="block-ic" src="${iconImage}" alt="">`, content:'<img src="https://placehold.co/600x350" alt="Изображение" style="max-width:100%">'},
      {id:'link', label:'Ссылка', category:'Основное', media:`<img class="block-ic" src="${iconUrl}" alt="">`, content:'<a href="#">Текст ссылки</a>'},
      {id:'button', label:'Кнопка', category:'Основное', media:`<img class="block-ic" src="${iconButton}" alt="">`, content:'<a href="#" style="display:inline-block;padding:12px 20px;background:#5367e8;color:white;border-radius:6px;text-decoration:none">Кнопка</a>'},
      {id:'columns', label:'2 колонки', category:'Макет', media:`<img class="block-ic" src="${icon2Col}" alt="">`, content:'<div style="display:flex;gap:20px;flex-wrap:wrap"><div style="flex:1;min-width:180px;padding:20px;background:#f1f3f8">Колонка 1</div><div style="flex:1;min-width:180px;padding:20px;background:#f1f3f8">Колонка 2</div></div>'},
      {id:'list', label:'Список', category:'Основное', media:`<img class="block-ic" src="${iconList}" alt="">`, content:'<ul><li>Первый пункт</li><li>Второй пункт</li><li>Третий пункт</li></ul>'}
    ]},
    layerManager: { appendTo:'#layers' },
    styleManager: { appendTo:'#styleManager', sectors:[
      {name:'Размеры',open:true,buildProps:['width','height','max-width','min-height','margin','padding']},
      {name:'Текст',open:false,buildProps:['font-family','font-size','font-weight','color','line-height','text-align','letter-spacing']},
      {name:'Фон',open:false,buildProps:['background-color','background','border','border-radius','box-shadow']},
      {name:'Расположение',open:false,buildProps:['display','position','top','right','bottom','left','flex-direction','justify-content','align-items','gap']}
    ]},
    traitManager:{appendTo:'#traitManager'},
    canvas:{styles:[],scripts:[]},
    panels:{defaults:[]}
  });
  editor.setComponents('<main style="max-width:1000px;margin:50px auto;padding:30px;font-family:Arial,sans-serif"><h1>Добро пожаловать!</h1><p>Откройте ZIP-архив сайта или начните собирать страницу из блоков слева.</p></main>');
  editor.on('component:selected', component => { $('traitManager').classList.remove('hidden'); refreshTextPanel(component); });
  editor.on('component:deselected', () => refreshTextPanel(null));
}
function updateName(name) { projectTitle = name || 'Мой сайт'; $('projectName').textContent = projectTitle; }
async function importZip(file) {
  setStatus('Читаю архив…');
  const zip = await JSZip.loadAsync(file);
  projectFiles.clear();
  assetUrlMap.clear();
  const entries = Object.values(zip.files).filter(f => !f.dir);
  for (const entry of entries) {
    const path = safePath(entry.name);
    if (!path) continue;
    const ext = path.split('.').pop().toLowerCase();
    projectFiles.set(path, ['html','htm','css','js','json','txt','svg'].includes(ext) ? await entry.async('string') : await entry.async('uint8array'));
  }
  const htmlPath = findFile('index.html') || [...projectFiles.keys()].find(p => /\.html?$/i.test(p));
  if (!htmlPath) throw new Error('В архиве не найден HTML-файл.');
  let html = getText(htmlPath);
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const cssPaths = [];
  doc.querySelectorAll('link[rel="stylesheet"][href]').forEach(link => {
    const href = link.getAttribute('href');
    const resolved = resolveProjectPath(href, htmlPath);
    if (resolved && !cssPaths.includes(resolved)) cssPaths.push(resolved);
  });
  const fallbackCss = findFile('style.css');
  if (fallbackCss && !cssPaths.includes(fallbackCss)) cssPaths.push(fallbackCss);
  const css = cssPaths.map(path => resolveCssUrls(getText(path), path)).join('\n\n');
  resolveHtmlAssets(doc, htmlPath);
  const inlineCss = [...doc.querySelectorAll('style')].map(el => resolveCssUrls(el.textContent, htmlPath)).join('\n');
  doc.querySelectorAll('link[rel="stylesheet"]').forEach(el => el.remove());
  doc.querySelectorAll('script').forEach(el => el.remove());
  doc.querySelectorAll('style').forEach(el => el.remove());
  const htmlContent = doc.body ? doc.body.innerHTML : html;
  editor.setComponents(htmlContent);
  editor.setStyle(css + '\\n' + inlineCss);
  // Replace relative image URLs with in-memory URLs for editing.
  editor.getWrapper().find('img[src]').forEach(component => {
    const src = component.get('src');
    if (src && !/^(https?:|data:|blob:|\/\/)/i.test(src)) {
      const base = htmlPath.includes('/') ? htmlPath.slice(0, htmlPath.lastIndexOf('/') + 1) : '';
      const match = findFile(safePath(base + src)) || findFile(src);
      if (match) component.addAttributes({src:makeAssetUrl(match)});
    }
  });
  updateName(file.name.replace(/\.zip$/i,''));
  setStatus(`Импортировано файлов: ${entries.length}. HTML: ${htmlPath}`);
}
function cleanExportHtml(html) {
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
}
async function exportZip() {
  const zip = new JSZip();
  const html = cleanExportHtml(editor.getHtml());
  const css = editor.getCss();
  const scripts = [...projectFiles.entries()].filter(([p]) => /\.js$/i.test(p));
  // Restore blob URLs to their original relative asset paths.
  let finalHtml = html;
  let finalCss = css;
  const assets = [...projectFiles.entries()].filter(([p]) => /\.(png|jpe?g|gif|svg|webp|woff2?|ttf)$/i.test(p));
  const blobMap = new Map();
  for (const [path, data] of assets) {
    const url = assetUrlMap.get(path);
    if (url) blobMap.set(url, path);
    zip.file(path, data);
  }
  for (const [url, path] of blobMap) {
    finalHtml = finalHtml.split(url).join(path);
    finalCss = finalCss.split(url).join(path);
  }
  zip.file('index.html', `<!doctype html>\n<html lang="ru">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0">\n<title>${projectTitle.replace(/[<>&"]/g,'')}</title>\n<link rel="stylesheet" href="style.css">\n</head>\n<body>\n${finalHtml}\n${[...scripts.map(([p]) => `<script src="${p}"></script>`), ...(projectFiles.has('editor-custom.js') ? ['<script src="editor-custom.js"></script>'] : [])].join('\n')}\n</body>\n</html>`);
  zip.file('style.css', finalCss);
  // Keep all original project files, including JS, fonts and other resources.
  for (const [path, data] of projectFiles) {
    if (!zip.file(path)) zip.file(path, data);
  }
  const blob = await zip.generateAsync({type:'blob'});
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url; a.download = `${projectTitle.replace(/[\\/:*?"<>|]/g,'_') || 'site'}.zip`;
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 1500);
  setStatus('ZIP-архив подготовлен.');
}
function showPreview() {
  const win = window.open('', '_blank');
  if (!win) { setStatus('Разрешите всплывающие окна для предпросмотра.'); return; }
  const html = makePreviewSafe(editor.getHtml()), css = makePreviewSafe(editor.getCss());
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body>${html}</body></html>`);
  win.document.close();
}
initEditor();
$('textValue').addEventListener('input', applyTextValue);
['textSize','textColor','textAlign','textBold'].forEach(id => $(id).addEventListener('input', applyTextStyle));
document.querySelectorAll('[data-code-mode]').forEach(b => b.addEventListener('click', () => showCodeTab(b.dataset.codeMode)));
$('applyCodeBtn').addEventListener('click', applyCodeChanges);
$('refreshCodeBtn').addEventListener('click', openCodePanel);
$('libraryBtn').addEventListener('click', openImageLibrary);
$('closeLibrary').addEventListener('click', closeImageLibrary);
$('imageModal').addEventListener('click', e => { if (e.target === $('imageModal')) closeImageLibrary(); });
$('imageInput').addEventListener('change', e => {
  addUploadedImages([...e.target.files]);
  e.target.value = '';
});
editor.on('component:dblclick', component => {
  if (component?.get('type') === 'image' || component?.is('image')) openImageLibrary();
});
$('zipInput').addEventListener('change', async e => {
  const file = e.target.files?.[0]; if (!file) return;
  try { await importZip(file); } catch (err) { setStatus(`Ошибка импорта: ${err.message}`); alert(`Не удалось открыть архив: ${err.message}`); }
  e.target.value = '';
});
$('exportBtn').addEventListener('click', () => exportZip().catch(err => { setStatus(`Ошибка экспорта: ${err.message}`); alert(err.message); }));
$('previewBtn').addEventListener('click', showPreview);
$('newBtn').addEventListener('click', () => {
  if (!confirm('Создать новый проект? Несохранённые изменения будут потеряны.')) return;
  projectFiles.clear(); assetUrlMap.clear(); updateName('Новый проект');
  editor.setComponents('<main style="max-width:1000px;margin:50px auto;padding:30px;font-family:Arial,sans-serif"><h1>Мой новый сайт</h1><p>Начните добавлять элементы из панели слева.</p></main>');
  editor.setStyle(''); setStatus('Создан новый проект.');
});
document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t === tab));
  $('textPanel').classList.toggle('hidden', tab.dataset.tab !== 'text');
  $('styleManager').classList.toggle('hidden', tab.dataset.tab !== 'styles');
  $('traitManager').classList.toggle('hidden', tab.dataset.tab !== 'traits');
  $('codePanel').classList.toggle('hidden', tab.dataset.tab !== 'code');
  if (tab.dataset.tab === 'code') openCodePanel();
}));
