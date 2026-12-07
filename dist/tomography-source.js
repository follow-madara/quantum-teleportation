export const columns = 72;
export const rows = 48;

export const presetLabels = {
  observatory: 'Обсерватория',
  lighthouse: 'Маяк',
  saturn: 'Сатурн',
};

function drawObservatory(ctx) {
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
}

function drawLighthouse(ctx) {
  const dusk = ctx.createLinearGradient(0, 0, 0, 174);
  dusk.addColorStop(0, '#393939');
  dusk.addColorStop(1, '#9d9d9d');
  ctx.fillStyle = dusk;
  ctx.fillRect(0, 0, 360, 240);
  ctx.fillStyle = '#454545';
  ctx.fillRect(0, 145, 360, 95);
  for (const [x, y, width] of [[18, 169, 75], [121, 165, 49], [151, 185, 71], [31, 205, 51], [259, 191, 83], [117, 220, 95]]) {
    ctx.fillStyle = '#737373';
    ctx.fillRect(x, y, width, 3);
  }
  ctx.fillStyle = '#2c2c2c';
  ctx.beginPath();
  ctx.moveTo(143, 240);
  ctx.lineTo(208, 187);
  ctx.lineTo(261, 169);
  ctx.lineTo(309, 179);
  ctx.lineTo(360, 169);
  ctx.lineTo(360, 240);
  ctx.fill();

  const beam = ctx.createLinearGradient(30, 0, 251, 0);
  beam.addColorStop(0, '#77777730');
  beam.addColorStop(1, '#eeeeee');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(246, 93);
  ctx.lineTo(30, 69);
  ctx.lineTo(30, 124);
  ctx.fill();
  ctx.fillStyle = '#e0e0e0';
  ctx.beginPath();
  ctx.moveTo(234, 176);
  ctx.lineTo(242, 105);
  ctx.lineTo(268, 105);
  ctx.lineTo(276, 176);
  ctx.fill();
  ctx.fillStyle = '#515151';
  ctx.fillRect(238, 127, 34, 13);
  ctx.fillRect(252, 157, 8, 19);
  ctx.fillRect(237, 80, 36, 27);
  ctx.fillStyle = '#f3f3f3';
  ctx.fillRect(243, 86, 24, 13);
  ctx.fillStyle = '#333333';
  ctx.beginPath();
  ctx.moveTo(231, 82);
  ctx.lineTo(255, 61);
  ctx.lineTo(279, 82);
  ctx.fill();
}

function drawSaturn(ctx) {
  ctx.fillStyle = '#282828';
  ctx.fillRect(0, 0, 360, 240);
  for (const [x, y, radius] of [
    [42, 63, 3], [68, 34, 5], [106, 52, 2], [291, 35, 3], [311, 61, 4], [322, 158, 3],
    [287, 207, 4], [207, 205, 2], [93, 193, 3], [52, 173, 2], [32, 113, 4],
  ]) {
    ctx.fillStyle = '#c9c9c9';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(180, 119);
  ctx.rotate(-.43);
  ctx.strokeStyle = '#aeaeae';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.ellipse(0, 0, 133, 35, 0, 0, Math.PI * 2);
  ctx.stroke();
  const light = ctx.createLinearGradient(-58, -45, 59, 49);
  light.addColorStop(0, '#e0e0e0');
  light.addColorStop(1, '#626262');
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(0, 0, 66, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#dadada';
  ctx.beginPath();
  ctx.ellipse(0, 0, 133, 35, 0, 0, Math.PI);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 148, 43, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

const presetDrawings = {observatory: drawObservatory, lighthouse: drawLighthouse, saturn: drawSaturn};

export function createProbabilityMap(preset = 'observatory') {
  const artwork = document.createElement('canvas');
  artwork.width = 360;
  artwork.height = 240;
  presetDrawings[preset](artwork.getContext('2d'));
  return probabilitiesFromImage(artwork);
}

export async function loadProbabilityMap(file) {
  const mime = file.type;
  if (mime ? !/^image\/(png|jpeg|webp)$/.test(mime) : !/\.(png|jpe?g|webp)$/i.test(file.name)) {
    throw new Error('Выберите изображение в формате PNG, JPEG или WebP.');
  }
  const bitmap = await createImageBitmap(file);
  try {
    return probabilitiesFromImage(bitmap);
  } finally {
    bitmap.close();
  }
}

function probabilitiesFromImage(source) {
  const exposure = document.createElement('canvas');
  exposure.width = columns;
  exposure.height = rows;
  const reduced = exposure.getContext('2d');
  const scale = Math.min(columns / source.width, rows / source.height);
  const width = source.width * scale, height = source.height * scale;
  reduced.fillStyle = '#202020';
  reduced.fillRect(0, 0, columns, rows);
  reduced.imageSmoothingQuality = 'high';
  reduced.drawImage(source, (columns - width) / 2, (rows - height) / 2, width, height);
  const rgba = reduced.getImageData(0, 0, columns, rows).data;
  return Float64Array.from({length: columns * rows}, (_, index) => {
    const offset = index * 4;
    const red = rgba[offset], green = rgba[offset + 1], blue = rgba[offset + 2];
    return (green + .2126 * (red - green) + .0722 * (blue - green)) / 255;
  });
}
