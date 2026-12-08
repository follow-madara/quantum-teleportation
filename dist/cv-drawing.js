import {scenePalette} from './scene-palette.js';
import {sampleStroke} from './cv-experiment.js';

export function samplePlanet() {
  const arc = (cx, cy, rx, ry, tilt, start, end) => sampleStroke(
    Array.from({length: 97}, (_, index) => {
      const t = start + (end - start) * index / 96;
      const x = rx * Math.cos(t), y = ry * Math.sin(t);
      return {x: cx + x * Math.cos(tilt) - y * Math.sin(tilt), y: cy + x * Math.sin(tilt) + y * Math.cos(tilt)};
    })
  );
  return [
    arc(.5, .52, .24, .24, 0, 0, 2 * Math.PI),
    arc(.5, .52, .42, .12, -.46, -.28, Math.PI + .1),
    arc(.5, .52, .38, .08, -.46, -.24, Math.PI + .08),
    arc(.76, .23, .027, .027, 0, 0, 2 * Math.PI),
    [{x: .265, y: .22}, {x: .265, y: .29}],
    [{x: .23, y: .255}, {x: .3, y: .255}],
  ];
}

export function paintDrawing(canvas, strokes, connected = true) {
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = ctx.fillStyle = '#' + scenePalette.lamp.toString(16);
  ctx.lineWidth = size * .006;
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const stroke of strokes) {
    if (connected && stroke.length > 1) {
      ctx.beginPath();
      for (const point of stroke) ctx.lineTo(point.x * size, point.y * size);
      ctx.stroke();
    } else {
      for (const point of stroke) {
        ctx.beginPath();
        ctx.arc(point.x * size, point.y * size, ctx.lineWidth * (connected ? .5 : .35), 0, 2 * Math.PI);
        ctx.fill();
      }
    }
  }
}
