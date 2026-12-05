// The hidden source prepares independent copies of sqrt(1-p)|0> + sqrt(p)|1>.
// Only outcomes in Z are used to reconstruct p.
export function createZExperiment(probabilities, random = Math.random) {
  const ones = new Uint32Array(probabilities.length);
  let copiesPerPixel = 0;

  return {
    get copiesPerPixel() { return copiesPerPixel; },
    measure(batch) {
      if (!Number.isSafeInteger(batch) || batch < 1 || copiesPerPixel + batch > 0xffffffff) {
        throw new RangeError('Недопустимый размер серии');
      }
      for (let pixel = 0; pixel < ones.length; pixel += 1) {
        const probability = probabilities[pixel];
        let count = ones[pixel];
        for (let copy = 0; copy < batch; copy += 1) {
          if (random() < probability) count += 1;
        }
        ones[pixel] = count;
      }
      copiesPerPixel += batch;
    },
    count(pixel) { return ones[pixel]; },
    estimate(pixel) { return copiesPerPixel ? ones[pixel] / copiesPerPixel : null; },
    get maxStandardError() { return copiesPerPixel ? .5 / Math.sqrt(copiesPerPixel) : null; },
    reset() {
      ones.fill(0);
      copiesPerPixel = 0;
    },
  };
}
