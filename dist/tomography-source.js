export const columns = 72;
export const rows = 48;

// Draw the simulator's hidden source once, then read its gray levels as P(1).
export function createProbabilityMap() {
  const artwork = document.createElement('canvas');
  artwork.width = 360;
  artwork.height = 240;
  const ctx = artwork.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 175);
  sky.addColorStop(0, '#242424');
  sky.addColorStop(1, '#777777');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 360, 240);

  const disc = (x, y, radius, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fill();
  };
  const polygon = (points, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.fill();
  };
  for (const [x, y, radius] of [
    [46, 48, 3], [70, 31, 2.5], [96, 65, 2], [125, 25, 2.5], [161, 52, 4], [186, 36, 2],
    [206, 84, 3], [229, 30, 2], [251, 93, 2.5], [318, 27, 3], [336, 85, 2.5], [31, 88, 2],
  ]) disc(x, y, radius, '#d6d6d6');
  // Crescent moon.
  ctx.fillStyle = '#ededed';
  ctx.beginPath();
  ctx.moveTo(278, 27);
  ctx.bezierCurveTo(243, 38, 255, 88, 293, 75);
  ctx.bezierCurveTo(306, 71, 314, 60, 315, 49);
  ctx.bezierCurveTo(303, 74, 264, 52, 278, 27);
  ctx.fill();

  polygon([[0, 143], [46, 114], [70, 128], [112, 82], [155, 132], [188, 108], [236, 145], [289, 106], [360, 144], [360, 240], [0, 240]], '#a2a2a2');
  polygon([[81, 117], [112, 82], [147, 122], [121, 106], [111, 115], [105, 103]], '#d0d0d0');
  polygon([[0, 157], [37, 145], [74, 154], [117, 129], [150, 152], [209, 147], [253, 164], [293, 135], [360, 166], [360, 240], [0, 240]], '#535353');
  polygon([[0, 200], [78, 195], [124, 201], [184, 178], [242, 173], [292, 197], [360, 206], [360, 240], [0, 240]], '#202020');

  ctx.fillStyle = '#d4d4d4';
  ctx.beginPath();
  ctx.arc(220, 167, 30, Math.PI, 2 * Math.PI);
  ctx.fill();
  polygon([[193, 172], [247, 172], [247, 199], [193, 199]], '#989898');
  polygon([[212, 169], [225, 141], [235, 143], [225, 169]], '#484848');
  polygon([[186, 166], [253, 166], [253, 173], [186, 173]], '#e0e0e0');
  ctx.fillStyle = '#ededed';
  ctx.fillRect(201, 179, 9, 7);
  ctx.fillRect(229, 179, 9, 7);
  ctx.fillStyle = '#494949';
  ctx.fillRect(216, 184, 8, 15);

  const exposure = document.createElement('canvas');
  exposure.width = columns;
  exposure.height = rows;
  const reduced = exposure.getContext('2d');
  reduced.drawImage(artwork, 0, 0, columns, rows);
  const rgba = reduced.getImageData(0, 0, columns, rows).data;
  return Float64Array.from({length: columns * rows}, (_, index) => rgba[index * 4] / 255);
}
