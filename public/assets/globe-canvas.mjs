import { geoDistance, geoGraticule, geoOrthographic, geoPath } from './vendor/globe-geo.mjs';

const tau = Math.PI * 2;
const initialCenter = [-71, 11];
const maxZoom = 1.75;
const minZoom = .85;
const graticule = geoGraticule().step([15, 15])();
const normalize = longitude => ((longitude + 180) % 360 + 360) % 360 - 180;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function dots(context) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 6;
  const brush = tile.getContext('2d');
  brush.fillStyle = '#a9e9ff';
  for (const [x, y, radius] of [[1.5, 1.5, .62], [4.5, 4.5, .52]]) {
    brush.beginPath();
    brush.arc(x, y, radius, 0, tau);
    brush.fill();
  }
  return context.createPattern(tile, 'repeat');
}

function circle(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
}

function drawRings(ctx, x, y, radius, size) {
  const inset = size < 450 ? .58 : 1;
  for (const [offset, opacity, pattern] of [[10, .33, []], [25, .22, [2, 5]], [39, .18, []]]) {
    ctx.strokeStyle = 'rgba(129,208,251,' + opacity + ')';
    ctx.setLineDash(pattern);
    circle(ctx, x, y, radius + offset * inset);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (let tick = 0; tick < 96; tick += 1) {
    const angle = tick * tau / 96;
    const major = tick % 8 === 0;
    const active = (tick > 6 && tick < 12) || (tick > 58 && tick < 65) || (tick > 85 && tick < 90);
    const distance = radius + (major ? 31 : 34) * inset;
    const end = radius + (active ? 49 : major ? 46 : 40) * inset;
    ctx.strokeStyle = active ? '#528eaf' : major ? '#4b7087' : '#233847';
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance);
    ctx.lineTo(x + Math.cos(angle) * end, y + Math.sin(angle) * end);
    ctx.stroke();
  }
  for (const [start, end, color] of [[-.72, -.39, '#87dfff'], [1.65, 2.25, '#325c77'], [3.9, 4.46, '#5cabd7']]) {
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(x, y, radius + 17 * inset, start, end);
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  ctx.lineWidth = 1;
}

export function createGlobe(canvas, { onFrame, onSpinChange }) {
  const context = canvas.getContext('2d');
  if (!context) return null;
  const pattern = dots(context);
  const projection = geoOrthographic().clipAngle(90).precision(.48);
  const trace = geoPath(projection, context);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const center = initialCenter.slice();
  let geography, zoom = 1, width = 0, height = 0, spinning = false, visible = true;
  let animation = 0, frame = 0, lastTime = null;
  const pointers = new Map();
  let pinch = 0;

  function draw() {
    if (width < 2 || height < 2) return;
    const size = Math.min(width, height);
    const x = width / 2;
    const y = height / 2;
    const radius = Math.max(1, size * (size < 450 ? .44 : .425) * zoom);
    projection.translate([x, y]).scale(radius).rotate([-center[0], -center[1], 0]);
    context.clearRect(0, 0, width, height);

    const halo = context.createRadialGradient(x, y, radius * .83, x, y, radius + 36);
    halo.addColorStop(0, '#0a244000');
    halo.addColorStop(.58, '#244e692c');
    halo.addColorStop(1, '#10202a00');
    context.fillStyle = halo;
    circle(context, x, y, radius + 36);
    context.fill();

    drawRings(context, x, y, radius, size);
    const ocean = context.createRadialGradient(x - radius * .31, y - radius * .36, radius * .09, x, y, radius);
    ocean.addColorStop(0, '#142c3e');
    ocean.addColorStop(.64, '#0a1724');
    ocean.addColorStop(1, '#050d16');
    circle(context, x, y, radius);
    context.fillStyle = ocean;
    context.fill();
    context.save();
    context.clip();

    if (geography) {
      context.beginPath();
      trace(geography.land);
      context.fillStyle = '#25435a';
      context.fill();
      context.globalAlpha = .72;
      context.fillStyle = pattern;
      context.fill();
      context.globalAlpha = 1;
      context.strokeStyle = '#7aafca8c';
      context.lineWidth = .65;
      context.stroke();
      context.beginPath();
      trace(geography.peru);
      context.fillStyle = '#2a82b6';
      context.fill();
      context.strokeStyle = '#91e2ff';
      context.lineWidth = 1.1;
      context.stroke();
    }

    context.beginPath();
    trace(graticule);
    context.lineWidth = .62;
    context.strokeStyle = '#82bdd259';
    context.stroke();
    const shade = context.createLinearGradient(x - radius, y - radius, x + radius, y + radius);
    shade.addColorStop(0, '#030b1700');
    shade.addColorStop(.58, '#030b1700');
    shade.addColorStop(1, '#030b1790');
    circle(context, x, y, radius);
    context.fillStyle = shade;
    context.fill();
    context.restore();

    circle(context, x, y, radius);
    context.strokeStyle = '#a0dfffab';
    context.lineWidth = 1.05;
    context.stroke();
    onFrame?.({
      zoom,
      point(coordinates) {
        if (geoDistance(center, coordinates) > Math.PI / 2 - .02) return null;
        const [px, py] = projection(coordinates);
        if (px < 14 || py < 14 || px > width - 14 || py > height - 14) return null;
        return { x: px, y: py, side: px > width * .59 ? 'left' : 'right' };
      }
    });
  }

  function queue() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function tick(time) {
    frame = 0;
    if (animation) {
      const { start, from, turn, tilt, restoreZoom } = animation;
      const phase = Math.min(1, (time - start) / 720);
      const amount = 1 - (1 - phase) ** 3;
      center[0] = normalize(from[0] + turn * amount);
      center[1] = from[1] + tilt * amount;
      if (restoreZoom) zoom = from[2] + (1 - from[2]) * amount;
      if (phase === 1) animation = 0;
    } else if (spinning && visible && !document.hidden) {
      const elapsed = lastTime == null ? 0 : Math.min(48, time - lastTime);
      center[0] = normalize(center[0] + elapsed * .0032);
    }
    lastTime = time;
    draw();
    if (animation || spinning && visible && !document.hidden) queue();
    else lastTime = null;
  }

  function setSpin(value) {
    spinning = value;
    lastTime = null;
    if (value) animation = 0;
    onSpinChange?.(value);
    queue();
  }

  function gesture() {
    animation = 0;
    if (spinning) setSpin(false);
  }

  function rotate(longitude, latitude) {
    center[0] = normalize(center[0] + longitude);
    center[1] = clamp(center[1] + latitude, -89, 89);
    queue();
  }

  function scale(multiplier) {
    zoom = clamp(zoom * multiplier, minZoom, maxZoom);
    queue();
  }

  function recentre(point, restoreZoom = false) {
    gesture();
    if (reducedMotion.matches) {
      center[0] = point[0];
      center[1] = point[1];
      if (restoreZoom) zoom = 1;
    } else {
      animation = {
        start: performance.now(), from: [...center, zoom],
        turn: normalize(point[0] - center[0]), tilt: point[1] - center[1], restoreZoom
      };
    }
    queue();
  }

  function twoFingerDistance() {
    const [first, second] = pointers.values();
    return second ? Math.hypot(first.x - second.x, first.y - second.y) : 0;
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    gesture();
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    pinch = twoFingerDistance();
    canvas.dataset.dragging = 'true';
  });
  canvas.addEventListener('pointermove', event => {
    const prior = pointers.get(event.pointerId);
    if (!prior) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size > 1) {
      const next = twoFingerDistance();
      if (pinch > 0 && next > 0) scale(next / pinch);
      pinch = next;
    } else {
      const factor = 167 / Math.max(160, Math.min(width, height) * zoom);
      rotate((prior.x - event.clientX) * factor, (event.clientY - prior.y) * factor);
    }
  });
  function release(event) {
    pointers.delete(event.pointerId);
    pinch = twoFingerDistance();
    if (!pointers.size) delete canvas.dataset.dragging;
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, release);

  canvas.addEventListener('wheel', event => {
    if (document.activeElement !== canvas) return;
    event.preventDefault();
    gesture();
    scale(Math.exp(-clamp(event.deltaY, -100, 100) * .0025));
  }, { passive: false });

  canvas.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const vector = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 9], ArrowDown: [0, -9] }[event.key];
    if (!vector && !['+', '=', '-', 'Home'].includes(event.key)) return;
    event.preventDefault();
    gesture();
    if (vector) rotate(...vector);
    else if (event.key === 'Home') recentre(initialCenter, true);
    else scale(event.key === '-' ? 1 / 1.17 : 1.17);
  });

  new ResizeObserver(() => {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const pixels = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * pixels);
    canvas.height = Math.round(height * pixels);
    context.setTransform(pixels, 0, 0, pixels, 0, 0);
    queue();
  }).observe(canvas);

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    lastTime = null;
    if (visible && spinning) queue();
  }).observe(canvas);
  document.addEventListener('visibilitychange', () => {
    lastTime = null;
    if (spinning) queue();
  });
  reducedMotion.addEventListener('change', event => {
    if (event.matches) {
      animation = 0;
      setSpin(false);
    }
  });

  return {
    setGeography(data) { geography = data; queue(); },
    centre(point) { recentre(point); },
    reset() { recentre(initialCenter, true); },
    spin: setSpin,
    zoom(multiplier) { gesture(); scale(multiplier); },
    refresh: queue,
    zoomBounds: [minZoom, maxZoom]
  };
}
