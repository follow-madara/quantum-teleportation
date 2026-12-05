import {addedVariance, applyTeleportNoise, dbToR, fidelityCV, gaussianGenerator} from './cv.js';

export const signalScale = 32;

// One coherent mode per point, in the convention [x,p] = i.
export function sampleCvRun(strokes, {db, extraVariance, seed}) {
  const r = dbToR(db);
  const gaussian = gaussianGenerator(seed);
  const drawPair = () => ({x: gaussian(), y: gaussian()});
  const marginalSD = Math.sqrt(Math.cosh(2 * r) / 2) / signalScale;
  const before = [];
  let squaredError = 0;

  const after = strokes.map(stroke => {
    const output = applyTeleportNoise(stroke, r, signalScale, stroke.map(drawPair), extraVariance);
    for (const [index, point] of output.entries()) {
      // A separate sample from Bob's unconditional marginal, independent of the input.
      const noise = drawPair();
      before.push({x: .5 + marginalSD * noise.x, y: .5 + marginalSD * noise.y});
      squaredError += (point.x - stroke[index].x) ** 2 + (point.y - stroke[index].y) ** 2;
    }
    return output;
  });

  return {
    before, after, db, extraVariance, modes: before.length,
    fidelity: fidelityCV(r, extraVariance),
    quadratureVariance: addedVariance(r, extraVariance),
    rms: before.length ? Math.sqrt(squaredError / before.length) : null,
  };
}

// Resample the drawing by arc length so pointer event frequency does not define the modes.
export function sampleStroke(points, spacing = .014) {
  if (!points.length) return [];
  const sampled = [points[0]];
  let remaining = spacing;
  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1], to = points[index];
    const dx = to.x - from.x, dy = to.y - from.y;
    const length = Math.hypot(dx, dy);
    while (length >= remaining) {
      sampled.push({x: from.x + dx * remaining / length, y: from.y + dy * remaining / length});
      remaining += spacing;
    }
    remaining -= length;
  }
  const last = points.at(-1), previous = sampled.at(-1);
  if (Math.hypot(last.x - previous.x, last.y - previous.y) > spacing / 4) sampled.push(last);
  return sampled;
}
