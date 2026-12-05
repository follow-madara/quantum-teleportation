import { simulate, reduced, bloch } from "./physics.js";
import { sampleBranch } from "./teleport-transfer-physics.js";
import { randomPureState, verify } from "./transfer-physics.js";
// Illustrative equipment values, not specifications of real devices.
export const equipment = {
  channel: { short: { distanceKm: 5 }, long: { distanceKm: 50 } },
  memory: { short: { t2Seconds: 0.0005 }, long: { t2Seconds: 0.05 } },
  source: { ideal: { quality: 1 }, imperfect: { quality: 0.85 } },
  bell: { ideal: { bellEfficiency: 1 }, partial: { bellEfficiency: 0.5 } },
};
export const defaults = {
  distanceKm: 5,
  alphaDbPerKm: 0.2,
  signalKmPerSecond: 200000,
  t2Seconds: 0.0005,
  quality: 0.85,
  bellEfficiency: 0.5,
  preparationSeconds: 0.001,
  bellSeconds: 0.0001,
};
export function resolveEquipment(config) {
  if (!["ideal", "limited"].includes(config.mode))
    throw new RangeError("Unknown setup mode");
  const p = { ...defaults };
  for (const key of ["channel", "memory", "source", "bell"]) {
    const choice = equipment[key][config[key]];
    if (!choice) throw new RangeError("Unknown equipment choice");
    Object.assign(p, choice);
  }
  if (config.mode === "ideal")
    Object.assign(p, {
      alphaDbPerKm: 0,
      t2Seconds: Infinity,
      quality: 1,
      bellEfficiency: 1,
    });
  return p;
}
function parameters(options) {
  const p = { ...defaults, ...options };
  for (const key of [
    "distanceKm",
    "alphaDbPerKm",
    "preparationSeconds",
    "bellSeconds",
  ])
    if (!Number.isFinite(p[key]) || p[key] < 0)
      throw new RangeError(`Invalid ${key}`);
  if (
    !Number.isFinite(p.signalKmPerSecond) ||
    p.signalKmPerSecond <= 0 ||
    !(p.t2Seconds >= 0) ||
    !(Number.isFinite(p.t2Seconds) || p.t2Seconds === Infinity)
  )
    throw new RangeError("Invalid propagation speed or memory lifetime");
  for (const key of ["quality", "bellEfficiency"])
    if (!Number.isFinite(p[key]) || p[key] < 0 || p[key] > 1)
      throw new RangeError(`Invalid ${key}`);
  return p;
}
export function photonSurvival(distanceKm, alphaDbPerKm = 0.2) {
  if (
    !Number.isFinite(distanceKm) ||
    distanceKm < 0 ||
    !Number.isFinite(alphaDbPerKm) ||
    alphaDbPerKm < 0
  )
    throw new RangeError("Invalid fibre parameters");
  return 10 ** ((-alphaDbPerKm * distanceKm) / 10);
}
export function signalDelay(distanceKm, speed = 200000) {
  if (
    !Number.isFinite(distanceKm) ||
    distanceKm < 0 ||
    !Number.isFinite(speed) ||
    speed <= 0
  )
    throw new RangeError("Invalid classical channel");
  return distanceKm / speed;
}
export function coherenceAt(seconds, t2Seconds) {
  if (
    !Number.isFinite(seconds) ||
    seconds < 0 ||
    !(t2Seconds >= 0) ||
    !(Number.isFinite(t2Seconds) || t2Seconds === Infinity)
  )
    throw new RangeError("Invalid memory interval");
  if (seconds === 0 || t2Seconds === Infinity) return 1;
  if (t2Seconds === 0) return 0;
  return Math.exp(-seconds / t2Seconds);
}
export function modelMetrics(options = {}) {
  const p = parameters(options),
    tau = signalDelay(p.distanceKm, p.signalKmPerSecond),
    survival = photonSurvival(p.distanceKm, p.alphaDbPerKm);
  // One resource photon travels Alice -> Bob. An ideal herald returns to Alice.
  const lossSeconds = p.preparationSeconds + 2 * tau;
  const deliveredSeconds = p.preparationSeconds + 3 * tau + p.bellSeconds;
  const memoryBeforeMessageSeconds = tau + p.bellSeconds,
    memorySeconds = 2 * tau + p.bellSeconds;
  const coherence = coherenceAt(memorySeconds, p.t2Seconds),
    successProbability = survival * p.bellEfficiency;
  const meanAttemptSeconds =
    (1 - survival) * lossSeconds + survival * deliveredSeconds;
  return {
    photonProbability: survival,
    successProbability,
    messageSeconds: tau,
    distributionSeconds: 2 * tau,
    lossSeconds,
    deliveredSeconds,
    memoryBeforeMessageSeconds,
    memorySeconds,
    coherence,
    meanAttemptSeconds,
    expectedAttempts:
      successProbability > 0 ? 1 / successProbability : Infinity,
    expectedWaitSeconds:
      successProbability > 0
        ? meanAttemptSeconds / successProbability
        : Infinity,
    ratePerSecond:
      successProbability === 0
        ? 0
        : meanAttemptSeconds === 0
          ? Infinity
          : successProbability / meanAttemptSeconds,
    // Uniform pure input ensemble, conditioned on successful delivery, not on passing a check.
    meanConditionalFidelity: 0.5 + (p.quality * (1 + 2 * coherence)) / 6,
  };
}
export function conditionalState(original, options = {}, outcome = 0) {
  if (!Number.isInteger(outcome) || outcome < 0 || outcome > 3)
    throw new RangeError("Invalid Bell outcome");
  const p = parameters(options),
    m = modelMetrics(p);
  // B dephasing commutes with all Alice operations and measurements. Applying
  // the existing kernel's phase channel before them is equivalent to storage
  // throughout herald + Bell operation + final message, before Bob's gates.
  const result = simulate({
    theta: Math.acos(Math.max(-1, Math.min(1, original[2]))),
    phi: Math.atan2(original[1], original[0]),
    quality: p.quality,
    noise: "phase",
    strength: 1 - m.coherence,
  });
  return {
    density: reduced(result.branches[outcome].corrected),
    probabilities: result.branches.map((b) => b.p),
  };
}
export function samplePhysicalAttempt(options = {}, random = Math.random) {
  const p = parameters(options),
    m = modelMetrics(p);
  const base = {
    status: "photon-loss",
    physicalSeconds: m.lossSeconds,
    messageSeconds: m.messageSeconds,
    memorySeconds: 0,
    coherence: null,
    outcome: null,
    fidelity: null,
    checkPassed: null,
  };
  if (random() >= m.photonProbability) return base;
  // A new input is prepared only after a resource distribution succeeds.
  const original = randomPureState(random);
  const survived = {
    ...base,
    status: "bell-failure",
    physicalSeconds: m.deliveredSeconds,
    memorySeconds: m.memorySeconds,
    coherence: m.coherence,
  };
  // Heralded inconclusive measurement: no erroneous bit is substituted.
  if (random() >= p.bellEfficiency) return survived;
  const first = conditionalState(original, p, 0),
    outcome = sampleBranch(
      first.probabilities.map((p) => ({ p })),
      random,
    );
  const output = outcome === 0 ? first : conditionalState(original, p, outcome);
  const check = verify(original, bloch(output.density), random);
  return {
    ...survived,
    status: "delivered",
    outcome,
    fidelity: check.fidelity,
    checkPassed: check.passed,
  };
}
