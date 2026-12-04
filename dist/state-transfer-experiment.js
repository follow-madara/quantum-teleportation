import {input, bloch} from './physics.js';
import {measureAndPrepare, teleportation, entanglementSwapping,
  noiseChannel, jointMeasurements} from './state-transfer-physics.js';

export const EXPERIMENT_MODES = Object.freeze(['classical', 'teleportation', 'swapping']);
const stageModes = ['classical', 'teleportation', 'teleportation', 'swapping'];
const defaults = {
  theta: Math.PI / 3, phi: Math.PI / 4, basis: 'Z', quality: 1,
  qualityCA: 1, qualityAB: 1, noise: 'none', strength: 0, channels: [],
  correction: 'auto',
  equipment: {source: true, bellMeasurement: true, classicalChannel: true, correctionX: true, correctionZ: true},
  hardware: {transmissions: [], detectorEfficiencies: [], bellEfficiency: 1, duration: 0}
};

function mergeConfig(current, patch) {
  for (const key of Object.keys(patch)) {
    if (!Object.hasOwn(defaults, key)) throw new RangeError(`Unknown configuration field ${key}`);
  }
  return structuredClone({...current, ...patch,
    equipment: {...current.equipment, ...patch.equipment},
    hardware: {...current.hardware, ...patch.hardware}});
}

function validate(config) {
  for (const [key, value] of Object.entries(config.equipment)) {
    if (!Object.hasOwn(defaults.equipment, key) || typeof value !== 'boolean') {
      throw new TypeError('Equipment fields must be known boolean switches');
    }
  }
  for (const key of Object.keys(config.hardware)) {
    if (!Object.hasOwn(defaults.hardware, key)) throw new RangeError(`Unknown hardware field ${key}`);
  }
  if (!Array.isArray(config.channels) || !Array.isArray(config.hardware.transmissions)
    || !Array.isArray(config.hardware.detectorEfficiencies)) throw new TypeError('Expected arrays');
  if (config.correction !== 'auto' && (!Number.isInteger(config.correction)
    || config.correction < 0 || config.correction > 3)) throw new RangeError('Invalid correction');
  measureAndPrepare(config);
  teleportation(config);
  entanglementSwapping({qualityCA: config.qualityCA, qualityAB: config.qualityAB,
    channels: config.channels, hardware: config.hardware});
}

function calculate(mode, config, correction = 0) {
  const quality = config.equipment.source ? config.quality : 0;
  if (mode === 'classical') return measureAndPrepare(config);
  if (mode === 'teleportation') return teleportation({...config, quality, correction});
  return entanglementSwapping({qualityCA: config.equipment.source ? config.qualityCA : 0,
    qualityAB: config.equipment.source ? config.qualityAB : 0,
    channels: [...config.channels, {qubit: 3, noise: config.noise, strength: config.strength}],
    correction, hardware: config.hardware});
}

function score(state, config) {
  const target = input(config.theta, config.phi), vector = bloch(state);
  return (1 + target.reduce((sum, x, i) => sum + x * vector[i], 0)) / 2;
}

function validateBases(bases, mode) {
  if (bases === undefined) return;
  if (mode !== 'swapping' || !Array.isArray(bases) || bases.length !== 2
    || bases.some(basis => !['X', 'Y', 'Z'].includes(basis))) throw new RangeError('Expected two swapping measurement bases');
}

export class StateTransferExperiment {
  #status = 'new';
  #stage = 1;
  #mode = 'classical';
  #config;
  #trial = null;
  #nextId = 1;
  #random;
  #listeners = new Set();
  #series = null;
  #runningSeries = false;
  #generation = 0;
  #timer = null;
  #wake = null;

  constructor({random = Math.random, config = {}} = {}) {
    if (typeof random !== 'function') throw new TypeError('random must be a function');
    this.#random = random;
    this.#config = mergeConfig(defaults, config);
    validate(this.#config);
  }

  get snapshot() {
    const trial = this.#trial && {...this.#trial};
    if (trial) {
      delete trial.model;
      delete trial.verificationState;
    }
    return structuredClone({status: this.#status, stage: this.#stage, mode: this.#mode,
      config: this.#config, trial, series: this.#series});
  }

  subscribe(listener) {
    if (this.#status === 'destroyed') throw new Error('Experiment is destroyed');
    if (typeof listener !== 'function') throw new TypeError('Expected listener');
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #emit(type) {
    for (const listener of [...this.#listeners]) listener({type, snapshot: this.snapshot});
  }

  #ready() {
    if (this.#status !== 'active') throw new Error('Call init before an action or after pause');
    if (this.#runningSeries) throw new Error('A series is already running');
  }

  #expect(phase) {
    if (this.#trial?.phase !== phase) throw new Error(`Expected phase ${phase}`);
  }

  #draw() {
    const value = this.#random();
    if (!Number.isFinite(value) || value < 0 || value >= 1) throw new RangeError('random must return a number in [0, 1)');
    return value;
  }

  #sample(probabilities) {
    const value = this.#draw();
    let sum = 0;
    for (let i = 0; i < probabilities.length; i++) {
      sum += Math.max(0, probabilities[i]);
      if (value < sum) return i;
    }
    return probabilities.findLastIndex(p => p > 0);
  }

  #cancelWait() {
    clearTimeout(this.#timer);
    this.#timer = null;
    this.#wake?.();
    this.#wake = null;
  }

  init() {
    if (this.#status === 'destroyed') throw new Error('Experiment is destroyed');
    this.#status = 'active';
    this.#emit('init');
    return this.snapshot;
  }

  pause() {
    if (this.#status === 'destroyed' || this.#status === 'new') throw new Error('Experiment is not initialized');
    this.#status = 'paused';
    this.#generation++;
    this.#cancelWait();
    this.#emit('pause');
    return this.snapshot;
  }

  reset() {
    if (this.#status === 'destroyed') throw new Error('Experiment is destroyed');
    this.#generation++;
    this.#cancelWait();
    this.#trial = null;
    this.#series = null;
    this.#emit('reset');
    return this.snapshot;
  }

  destroy() {
    if (this.#status === 'destroyed') return;
    this.#generation++;
    this.#cancelWait();
    this.#status = 'destroyed';
    this.#trial = null;
    this.#series = null;
    this.#listeners.clear();
    this.#random = null;
  }

  setStage(stage) {
    this.#ready();
    if (!Number.isInteger(stage) || stage < 1 || stage > 5) throw new RangeError('Expected stage 1–5');
    this.#stage = stage;
    if (stage < 5) this.#mode = stageModes[stage - 1];
    this.#trial = null;
    this.#series = null;
    this.#emit('stage');
    return this.snapshot;
  }

  setMode(mode) {
    this.#ready();
    if (!EXPERIMENT_MODES.includes(mode)) throw new RangeError('Unknown experiment mode');
    this.#mode = mode;
    if (this.#stage !== 5 && stageModes[this.#stage - 1] !== mode) {
      this.#stage = stageModes.indexOf(mode) + 1;
    }
    this.#trial = null;
    this.#series = null;
    this.#emit('mode');
    return this.snapshot;
  }

  configure(patch) {
    this.#ready();
    if (this.#trial && this.#trial.phase !== 'verified') throw new Error('Finish or reset the current trial before reconfiguration');
    const config = mergeConfig(this.#config, patch);
    validate(config);
    this.#config = config;
    this.#trial = null;
    this.#series = null;
    this.#emit('configure');
    return this.snapshot;
  }

  setClassicalChannel(available) {
    this.#ready();
    if (typeof available !== 'boolean') throw new TypeError('Expected boolean');
    this.#config.equipment.classicalChannel = available;
    if (this.#trial && ['prepared', 'measured'].includes(this.#trial.phase)) {
      this.#trial.config.equipment.classicalChannel = available;
    }
    this.#emit('channel');
    return this.snapshot;
  }

  #prepare(config) {
    if (this.#trial && this.#trial.phase !== 'verified') throw new Error('Finish or reset the current trial');
    const model = calculate(this.#mode, config);
    if (this.#mode !== 'classical' && !config.equipment.bellMeasurement) model.successProbability = 0;
    this.#trial = {id: this.#nextId++, phase: 'prepared', mode: this.#mode,
      config: structuredClone(config), model, outcome: null, messageReceived: false,
      success: null, failureReason: null, forcedOutcome: false, result: null};
  }

  prepare() {
    this.#ready();
    this.#prepare(this.#config);
    this.#emit('prepare');
    return this.snapshot;
  }

  #measure(outcome) {
    this.#expect('prepared');
    const trial = this.#trial, branches = trial.model.branches;
    if (outcome !== undefined && (!Number.isInteger(outcome) || !branches[outcome] || branches[outcome].p <= 1e-14)) {
      throw new RangeError('Selected outcome is impossible');
    }
    const detected = this.#draw() < trial.model.successProbability;
    const enabled = trial.mode === 'classical' || trial.config.equipment.bellMeasurement;
    const selected = outcome ?? (detected && enabled ? this.#sample(branches.map(branch => branch.p)) : null);
    trial.success = detected && enabled;
    trial.failureReason = !enabled ? 'bell-measurement-disabled' : !detected ? 'loss-or-detection-failure' : null;
    trial.outcome = trial.success ? selected : null;
    trial.forcedOutcome = outcome !== undefined;
    trial.phase = 'measured';
  }

  measure({outcome} = {}) {
    this.#ready();
    this.#measure(outcome);
    this.#emit('measure');
    return this.snapshot;
  }

  #sendMessage() {
    this.#expect('measured');
    this.#trial.messageReceived = this.#trial.success && this.#trial.config.equipment.classicalChannel;
    this.#trial.phase = 'transmitted';
  }

  sendMessage() {
    this.#ready();
    this.#sendMessage();
    this.#emit('message');
    return this.snapshot;
  }

  #correct(correction) {
    if (!['measured', 'transmitted'].includes(this.#trial?.phase)) throw new Error('Measure before correction');
    if (correction !== 'auto' && (!Number.isInteger(correction) || correction < 0 || correction > 3)) {
      throw new RangeError('Invalid correction');
    }
    const trial = this.#trial, config = trial.config;
    let mask = correction === 'auto' ? (trial.messageReceived ? trial.outcome : 0) : correction;
    mask &= (config.equipment.correctionX ? 1 : 0) | (config.equipment.correctionZ ? 2 : 0);
    let state = null, conditionalState = null, fidelity = null, conditionalFidelity = null;
    if (trial.success) {
      if (trial.mode === 'classical') {
        const prepared = trial.messageReceived ? trial.model.branches[trial.outcome].state
          : new Float64Array([.5, 0, 0, 0, 0, 0, .5, 0]);
        state = noiseChannel(prepared, {noise: config.noise, strength: config.strength});
        fidelity = score(state, config);
        conditionalState = state;
        conditionalFidelity = fidelity;
      } else {
        const model = calculate(trial.mode, config, mask), branch = model.branches[trial.outcome];
        state = trial.messageReceived ? (branch.bob ?? branch.cb) : (model.bob ?? model.cb);
        fidelity = trial.messageReceived ? branch.fidelity : model.fidelity;
        conditionalState = branch.bob ?? branch.cb;
        conditionalFidelity = branch.fidelity;
      }
    }
    trial.verificationState = conditionalState;
    trial.result = {id: trial.id, mode: trial.mode, outcome: trial.outcome, forcedOutcome: trial.forcedOutcome,
      success: trial.success, failureReason: trial.failureReason, messageReceived: trial.messageReceived,
      correction: trial.mode === 'classical' ? null : mask,
      universallyCorrect: trial.success && trial.mode !== 'classical' ? mask === trial.outcome : null,
      state, fidelity, conditionalFidelity, successProbability: trial.model.successProbability,
      duration: trial.model.duration, verificationPassed: null, jointOutcome: null};
    trial.phase = 'corrected';
  }

  correct({correction = this.#config.correction} = {}) {
    this.#ready();
    this.#correct(correction);
    this.#emit('correct');
    return this.snapshot;
  }

  #verify(bases) {
    this.#expect('corrected');
    validateBases(bases, this.#trial.mode);
    const result = this.#trial.result;
    if (result.success) {
      if (bases) {
        const joint = jointMeasurements(this.#trial.verificationState, ...bases);
        result.jointOutcome = this.#sample(joint.probabilities);
        result.bases = [...bases];
        result.jointProbabilities = joint.probabilities;
      } else result.verificationPassed = this.#draw() < result.conditionalFidelity;
    }
    this.#trial.phase = 'verified';
  }

  verify({bases} = {}) {
    this.#ready();
    this.#verify(bases);
    this.#emit('verify');
    return structuredClone(this.#trial.result);
  }

  #run({outcome, correction = this.#config.correction, bases} = {}, config = this.#config) {
    validateBases(bases, this.#mode);
    if (correction !== 'auto' && (!Number.isInteger(correction) || correction < 0 || correction > 3)) {
      throw new RangeError('Invalid correction');
    }
    const modelBranches = this.#mode === 'classical' ? 2 : 4;
    if (outcome !== undefined && (!Number.isInteger(outcome) || outcome < 0 || outcome >= modelBranches)) {
      throw new RangeError('Invalid outcome');
    }
    this.#prepare(config);
    try {
      this.#measure(outcome);
      this.#sendMessage();
      this.#correct(correction);
      this.#verify(bases);
    } catch (error) {
      this.#trial = null;
      throw error;
    }
    return structuredClone(this.#trial.result);
  }

  run(options = {}) {
    this.#ready();
    const result = this.#run(options);
    this.#emit('trial');
    return result;
  }

  async runSeries(count, {ensemble = 'fixed', ...options} = {}) {
    this.#ready();
    if (!Number.isSafeInteger(count) || count < 1) throw new RangeError('Expected positive trial count');
    if (!['fixed', 'uniform'].includes(ensemble)) throw new RangeError('Unknown ensemble');
    validateBases(options.bases, this.#mode);
    const generation = this.#generation;
    const series = {requested: count, attempts: 0, successes: 0, failures: 0,
      successRate: null, meanFidelity: null, meanConditionalFidelity: null, verificationPasses: 0, verificationRate: null,
      outcomeCounts: Array(this.#mode === 'classical' ? 2 : 4).fill(0),
      jointCounts: [0, 0, 0, 0], forcedOutcome: options.outcome !== undefined,
      ensemble, completed: false, interrupted: false};
    this.#series = series;
    this.#runningSeries = true;
    let fidelitySum = 0, conditionalFidelitySum = 0, verificationCount = 0;
    try {
      for (let i = 0; i < count; i++) {
        if (this.#status !== 'active' || generation !== this.#generation) break;
        const config = structuredClone(this.#config);
        if (ensemble === 'uniform' && this.#mode !== 'swapping') {
          config.theta = Math.acos(1 - 2 * this.#draw());
          config.phi = 2 * Math.PI * this.#draw();
        }
        const result = this.#run(options, config);
        series.attempts++;
        if (result.success) {
          series.successes++;
          fidelitySum += result.fidelity;
          conditionalFidelitySum += result.conditionalFidelity;
          series.outcomeCounts[result.outcome]++;
          if (result.jointOutcome !== null) series.jointCounts[result.jointOutcome]++;
          if (result.verificationPassed !== null) {
            verificationCount++;
            series.verificationPasses += Number(result.verificationPassed);
          }
        } else series.failures++;
        series.successRate = series.successes / series.attempts;
        series.meanFidelity = series.successes ? fidelitySum / series.successes : null;
        series.meanConditionalFidelity = series.successes ? conditionalFidelitySum / series.successes : null;
        series.verificationRate = verificationCount ? series.verificationPasses / verificationCount : null;
        this.#emit('trial');
        if (i + 1 < count && this.#status === 'active' && generation === this.#generation && (i + 1) % 10 === 0) {
          await new Promise(resolve => {
            this.#wake = resolve;
            this.#timer = setTimeout(resolve, 0);
          });
          this.#timer = null;
          this.#wake = null;
        }
      }
      series.completed = series.attempts === count;
      series.interrupted = !series.completed;
      if (this.#series === series) this.#emit('series');
      return structuredClone(series);
    } finally {
      this.#runningSeries = false;
      this.#cancelWait();
    }
  }
}
