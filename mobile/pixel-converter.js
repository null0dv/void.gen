
  const PALETTES = {
    dusk: ['#131321', '#232343', '#3d315d', '#674978', '#97578b', '#ce7495', '#f5a39d', '#ffd2a4', '#fff0cf', '#a8c9b8', '#6ca79f', '#3e727d', '#2d4b65', '#547bad', '#859bd0', '#c5b6e8'],
    handheld: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
    neon: ['#101126', '#222247', '#472166', '#763391', '#c63b92', '#ff74ab', '#8135cc', '#3f61ce', '#38a6e3', '#5fffe2', '#ffd77b', '#f7eaff'],
    ink: ['#241a24', '#442b35', '#623842', '#8b493f', '#b45a49', '#d68056', '#ebac72', '#f4c987', '#f9e4b6', '#fff3da', '#84907b', '#566d63'],
    gray: ['#131317', '#2f2f35', '#494a50', '#65666d', '#85868d', '#a5a6ac', '#c8c9ce', '#f3f3f6'],
  };
  const GRID_SHORT_EDGE = 207;
  const GRID_LONG_EDGE = 266;
  const original = document.querySelector('#original');
  const pixels = document.querySelector('#pixels');
  const originalButton = document.querySelector('#show-original');
  const pixelButton = document.querySelector('#show-pixels');
  const fileInput = document.querySelector('#file');
  const drop = document.querySelector('#drop');
  const download = document.querySelector('#download');
  const status = document.querySelector('#status');
  const filename = document.querySelector('#filename');
  const dimensions = document.querySelector('#dimensions');
  const paletteInput = document.querySelector('#palette');
  const sizeInput = document.querySelector('#grid-size');
  const swatches = document.querySelector('#swatches');
  const matrix = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  let colors = [];
  let outputName = 'pixel-press-demo.png';
  let originalSize = [0, 0];
  let isOriginal = false;
  let revision = 0;

  function updatePalette() {
    const palette = PALETTES[paletteInput.value];
    colors = palette.map(hex => hex.slice(1).match(/../g).map(channel => parseInt(channel, 16)));
    swatches.replaceChildren(...palette.map(color => {
      const swatch = document.createElement('span');
      swatch.style.backgroundColor = color;
      return swatch;
    }));
    document.querySelector('#palette-count').textContent = palette.length + ' 色';
  }

  function fittedSize(width, height, maxWidth, maxHeight) {
    const ratio = Math.min(maxWidth / width, maxHeight / height);
    return [Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(height * ratio))];
  }

  function drawResized(canvas, source, width, height) {
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(source, 0, 0, width, height);
    return context;
  }

  function convert(wantOriginal) {
    const [width, height] = originalSize;
    const longEdge = Number(sizeInput.value);
    const [maxColumns, maxRows] = longEdge
      ? [longEdge, longEdge]
      : width > height ? [GRID_LONG_EDGE, GRID_SHORT_EDGE] : [GRID_SHORT_EDGE, GRID_LONG_EDGE];
    const [columns, rows] = fittedSize(width, height, maxColumns, maxRows);
    const grid = document.createElement('canvas');
    const context = drawResized(grid, original, columns, rows);
    const raster = context.getImageData(0, 0, columns, rows);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        const index = (y * columns + x) * 4;
        if (raster.data[index + 3] === 0) continue;
        const dither = (matrix[(y % 4) * 4 + x % 4] - 7.5) * 1.8;
        const red = raster.data[index] + dither;
        const green = raster.data[index + 1] + dither;
        const blue = raster.data[index + 2] + dither;
        let closest = colors[0];
        let minimum = Infinity;
        for (const color of colors) {
          const distance = 2 * (red - color[0]) ** 2 + 4 * (green - color[1]) ** 2 + 3 * (blue - color[2]) ** 2;
          if (distance < minimum) {
            minimum = distance;
            closest = color;
          }
        }
        raster.data.set(closest, index);
      }
    }
    pixels.width = columns;
    pixels.height = rows;
    pixels.getContext('2d').putImageData(raster, 0, 0);
    show(wantOriginal);
  }

  function setSource(source, width, height, label) {
    const previewLimit = Math.min(1600, Math.max(width, height));
    drawResized(original, source, ...fittedSize(width, height, previewLimit, previewLimit));
    originalSize = [width, height];
    filename.textContent = label;
    filename.title = label;
    convert(false);
  }

  function sizePreview() {
    const canvas = isOriginal ? original : pixels;
    if (!canvas.width || !canvas.height) return;
    const stage = canvas.parentElement;
    const padding = parseFloat(getComputedStyle(stage).paddingLeft) * 2;
    const fit = Math.min((stage.clientWidth - padding) / canvas.width,
      (stage.clientHeight - padding) / canvas.height);
    const scale = !isOriginal && fit >= 1 ? Math.floor(fit) : fit;
    canvas.style.width = Math.max(1, Math.floor(canvas.width * scale)) + 'px';
    canvas.style.height = Math.max(1, Math.floor(canvas.height * scale)) + 'px';
  }

  function show(wantOriginal) {
    isOriginal = wantOriginal;
    original.hidden = !wantOriginal;
    pixels.hidden = wantOriginal;
    originalButton.setAttribute('aria-pressed', String(wantOriginal));
    pixelButton.setAttribute('aria-pressed', String(!wantOriginal));
    dimensions.textContent = wantOriginal ? originalSize.join(' × ') + ' px' : pixels.width + ' × ' + pixels.height + ' 格';
    sizePreview();
  }

  function announce(message, isError = false) {
    status.hidden = !message;
    status.toggleAttribute('data-error', isError);
    status.textContent = message;
  }

  async function load(file) {
    if (!file) return;
    const job = ++revision;
    download.disabled = false;
    if (!/\.(jpe?g|jfif|png|webp)$/i.test(file.name) && !/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      announce('請選擇 JPG、PNG 或 WebP 圖片。', true);
      return;
    }
    if (file.size > 25 * 1024 ** 2) {
      announce('圖片超過 25 MB，請選擇較小的檔案。', true);
      return;
    }
    download.disabled = true;
    announce('正在轉換圖片…');
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (job !== revision) return;
      setSource(image, image.naturalWidth, image.naturalHeight, file.name);
      outputName = (file.name.replace(/\.[^.]+$/, '') || 'image') + '-pixel.png';
      announce('轉換完成，可以下載 PNG。');
    } catch {
      if (job === revision) announce('無法讀取這張圖片，請選擇另一個檔案。', true);
    } finally {
      URL.revokeObjectURL(url);
      if (job === revision) download.disabled = false;
    }
  }

  paletteInput.addEventListener('change', () => { updatePalette(); convert(false); });
  sizeInput.addEventListener('change', () => convert(false));
  originalButton.addEventListener('click', () => show(true));
  pixelButton.addEventListener('click', () => show(false));
  new ResizeObserver(sizePreview).observe(pixels.parentElement);
  drop.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    load(file);
  });
  window.addEventListener('dragover', event => {
    if (event.dataTransfer.types.includes('Files')) event.preventDefault();
  });
  window.addEventListener('drop', event => {
    if (event.dataTransfer.files.length) {
      event.preventDefault();
      drop.classList.remove('dragging');
      load(event.dataTransfer.files[0]);
    }
  });
  drop.addEventListener('dragover', event => {
    if (event.dataTransfer.types.includes('Files')) drop.classList.add('dragging');
  });
  drop.addEventListener('dragleave', event => {
    if (!drop.contains(event.relatedTarget)) drop.classList.remove('dragging');
  });
  download.addEventListener('click', () => {
    const name = outputName;
    const output = document.createElement('canvas');
    const scale = Math.min(12, Math.floor(3840 / Math.max(pixels.width, pixels.height)));
    output.width = pixels.width * scale;
    output.height = pixels.height * scale;
    const context = output.getContext('2d');
    context.imageSmoothingEnabled = false;
    context.drawImage(pixels, 0, 0, output.width, output.height);
    output.toBlob(blob => {
      if (!blob) {
        announce('PNG 匯出失敗，請再試一次。', true);
        return;
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = name;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }, 'image/png');
  });

  function createSample() {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 576;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 380);
    gradient.addColorStop(0, '#302754');
    gradient.addColorStop(.47, '#955d91');
    gradient.addColorStop(1, '#fdac97');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 960, 576);
    ctx.fillStyle = '#ffe9ba';
    ctx.beginPath();
    ctx.arc(614, 172, 62, 0, Math.PI * 2);
    ctx.fill();

    function shape(color, points) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (const point of points.slice(1)) ctx.lineTo(...point);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#e4a2b0';
    for (const [x, y, width] of [[168, 170, 186], [225, 181, 160], [685, 213, 161], [53, 229, 154], [744, 154, 127]]) {
      ctx.fillRect(x, y, width, 4);
    }
    shape('#70638b', [[0, 293], [100, 225], [174, 290], [291, 178], [434, 320], [512, 266], [628, 322], [744, 254], [823, 322], [960, 238], [960, 400], [0, 400]]);
    shape('#baa1bd', [[199, 265], [291, 178], [365, 251], [313, 230], [293, 247], [270, 224], [249, 252]]);
    shape('#4a486f', [[0, 323], [135, 286], [305, 367], [427, 328], [535, 356], [646, 323], [723, 340], [872, 283], [960, 290], [960, 415], [0, 415]]);
    shape('#334c64', [[0, 373], [153, 330], [317, 383], [415, 369], [531, 393], [663, 373], [786, 333], [960, 347], [960, 576], [0, 576]]);
    shape('#6c9ba0', [[599, 386], [723, 389], [657, 413], [738, 448], [960, 470], [960, 576], [306, 576], [495, 521], [483, 478], [570, 452], [623, 421], [561, 406]]);
    shape('#f7b89c', [[618, 407], [654, 409], [633, 421], [691, 455], [762, 469], [696, 481], [765, 512], [558, 512], [619, 488], [557, 477], [652, 451], [607, 424]]);
    shape('#26334c', [[0, 417], [133, 437], [272, 499], [339, 518], [419, 548], [333, 576], [0, 576]]);
    shape('#26253e', [[960, 383], [907, 400], [852, 455], [757, 521], [740, 576], [960, 576]]);
    for (const [x, y, height] of [[41, 477, 163], [99, 486, 113], [169, 522, 144], [213, 536, 90], [272, 549, 64], [912, 488, 158], [856, 513, 105], [809, 545, 76], [955, 481, 180]]) {
      shape('#18192b', [[x - height * .22, y], [x - height * .12, y - height * .42],
        [x - height * .17, y - height * .39], [x, y - height],
        [x + height * .16, y - height * .38], [x + height * .08, y - height * .44],
        [x + height * .23, y], [x + height * .036, y + 12], [x + height * .025, y + 33],
        [x - height * .03, y + 33], [x - height * .04, y + 9]]);
    }
    return canvas;
  }

  const sample = createSample();
  updatePalette();
  setSource(sample, sample.width, sample.height, filename.textContent);


const isDesktop = /\/mobile\/pixel-converter\.html$/.test(location.pathname);
const gallery = new URLSearchParams(location.hash.slice(1));
const returnLink = document.querySelector('.return-link');
if (isDesktop) {
  returnLink.href = '../sd-dashboard.full.html';
  returnLink.textContent = '返回 VOID GEN';
} else if (gallery.has('gallery-id')) {
  returnLink.href = '/?gallery=1';
  returnLink.textContent = '返回圖庫';
}

async function loadGallerySource() {
  const desktopBlob = isDesktop && gallery.get('gallery-blob');
  const pocketId = !isDesktop && gallery.get('gallery-id');
  if (!desktopBlob && !pocketId) return;
  const job = revision;
  download.disabled = true;
  announce('正在讀取圖庫原圖…');
  const signal = AbortSignal.timeout(30000);
  try {
    let url;
    let name;
    if (desktopBlob) {
      url = new URL(desktopBlob);
      if (url.protocol !== 'blob:' || url.origin !== location.origin) throw new Error();
      name = gallery.get('name');
    } else {
      const record = await fetch('/api/gallery/' + encodeURIComponent(pocketId), { cache: 'no-store', signal });
      if (!record.ok) throw new Error();
      const image = await record.json();
      url = new URL(image.url, location.origin);
      if (url.origin !== location.origin || !url.pathname.startsWith('/media/')) throw new Error();
      name = image.name;
    }
    const response = await fetch(url, { cache: 'no-store', signal });
    if (!response.ok) throw new Error();
    const blob = await response.blob();
    if (job !== revision) return;
    const filename = typeof name === 'string' ? name.replace(/[^\p{L}\p{N} ._()-]/gu, '-').trim().slice(0, 120) : '';
    await load(new File([blob], filename || 'void-gallery.png', { type: blob.type }));
  } catch {
    if (job === revision) {
      download.disabled = false;
      announce('無法讀取圖庫原圖，請返回圖庫重試。', true);
    }
  } finally {
    if (desktopBlob) {
      URL.revokeObjectURL(desktopBlob);
      history.replaceState(history.state, '', location.pathname + location.search);
    }
  }
}
void loadGallerySource();
