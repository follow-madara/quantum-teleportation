import {CABLES, REPEATER_TYPES, createRepeaterChain, createNetworkState,
  stepNetwork, networkMetrics, swapWerner} from './repeaters-physics.js';
import {repeatersContent} from './repeaters-content.js';

function freezeTree(value) {
  for (const child of Object.values(value)) if (child && typeof child === 'object') freezeTree(child);
  return Object.freeze(value);
}
export const REPEATER_LEVELS = freezeTree(structuredClone(repeatersContent.levels));

function fail(code, message) {
  const error = new RangeError(message);
  error.code = code;
  throw error;
}
function levelById(id) {
  const level = REPEATER_LEVELS.find(entry => entry.id === id);
  if (!level) fail('unknown-level', 'Unknown repeater level');
  return level;
}
function edgeBetween(level, from, to) {
  const edge = level.edges.find(entry => (entry.from === from && entry.to === to)
    || (entry.from === to && entry.to === from));
  if (!edge) fail('invalid-route', 'Route must follow available fiber edges');
  return edge;
}

function compileDesign(level, design) {
  const {route, repeaters, cables} = design;
  if (!Array.isArray(route) || !repeaters || !cables) fail('invalid-design', 'Expected route, repeaters and cables');
  if (!route.length) {
    if (Object.keys(repeaters).length || Object.keys(cables).length) fail('invalid-design', 'Empty route cannot contain equipment');
    return null;
  }
  if (route.length < 2 || route[0] !== level.endpoints[0] || route.at(-1) !== level.endpoints[1]
    || new Set(route).size !== route.length || route.some(id => !level.nodes.some(node => node.id === id))) {
    fail('invalid-route', 'Expected a simple route between the two cities');
  }
  const edges = route.slice(1).map((to, i) => edgeBetween(level, route[i], to));
  for (const [edgeId, cable] of Object.entries(cables)) {
    if (!edges.some(edge => edge.id === edgeId) || !Object.hasOwn(CABLES, cable)) fail('invalid-cable', 'Unknown cable or edge outside route');
  }
  for (const [nodeId, entry] of Object.entries(repeaters)) {
    if (!route.slice(1, -1).includes(nodeId) || !Object.hasOwn(REPEATER_TYPES, entry?.type)
      || Object.keys(entry).some(key => !['type', 'purification'].includes(key))) {
      fail('invalid-repeater', 'Repeaters must occupy internal route sites and use a known type');
    }
  }
  const segments = [], nodes = [];
  let spans = [];
  for (let i = 0; i < edges.length; i++) {
    const edge = edges[i];
    spans.push({lengthKm: edge.lengthKm, terrain: edge.terrain, cable: cables[edge.id] ?? 'standard'});
    const repeater = repeaters[route[i + 1]];
    if (repeater || i === edges.length - 1) {
      segments.push({spans});
      spans = [];
      if (repeater) nodes.push(repeater);
    }
  }
  let chain;
  try {
    chain = createRepeaterChain({...level.hardware, segments, repeaters: nodes, fidelityThreshold: level.targets.fidelity});
  } catch (error) {
    if (/Purification/.test(error.message)) error.code = 'purification-unavailable';
    throw error;
  }
  if (chain.budgetSpent > level.budget + 1e-9) fail('budget-exceeded', 'Design exceeds level budget');
  chain.nodes.forEach((node, i) => { node.siteId = route.filter(id => repeaters[id])[i]; });
  chain.blocks.forEach(block => {
    block.internalNodes.forEach(node => { node.siteId = chain.nodes[node.id - 1].siteId; });
  });
  return chain;
}

export class RepeatersExperiment {
  #status = 'new';
  #level;
  #design = {route: [], repeaters: {}, cables: {}};
  #chain = null;
  #state = null;
  #random;
  #listeners = new Set();
  #running = false;
  #timer = null;
  #generation = 0;
  #lastError = null;
  #run = null;

  constructor({level = 'plain', random = Math.random} = {}) {
    if (typeof random !== 'function') throw new TypeError('random must be a function');
    this.#level = levelById(level);
    this.#random = random;
  }

  #alive() {
    if (this.#status === 'destroyed') throw new Error('Experiment is destroyed');
  }

  #editable() {
    this.#alive();
    if (this.#status === 'new') throw new Error('Call init before editing');
    if (this.#running) throw new Error('Pause continuous simulation before editing');
  }

  #ready() {
    this.#alive();
    if (this.#status !== 'active') throw new Error('Call init before stepping or after pause');
    if (this.#running) throw new Error('Continuous simulation is already running');
    if (!this.#chain) fail('no-route', 'Select a route before simulation');
  }

  #assessment(metrics) {
    if (!this.#chain) return {passed: false, reasons: ['no-route'], diagnostics: []};
    const reasons = [], diagnostics = [];
    if (metrics.pairsDelivered < this.#level.targets.minimumPairs) reasons.push('collect-data');
    if (metrics.meanFidelity !== null && metrics.meanFidelity < this.#level.targets.fidelity) reasons.push('fidelity-below-threshold');
    if (metrics.effectiveRateHz < this.#level.targets.effectiveRateHz) reasons.push('rate-below-threshold');
    if (metrics.memoryTimeouts) diagnostics.push('memory-expired');
    if (this.#chain.links.some(link => link.successProbability < .005)) diagnostics.push('fiber-loss');
    const ideal = swapWerner(this.#chain.links.map(link => link.visibility), this.#chain.nodes.map(node => node.swapFidelity));
    if (!this.#chain.blocks.some(block => block.purification) && ideal.fidelity < this.#level.targets.fidelity) diagnostics.push('swapping-noise');
    return {passed: reasons.length === 0, reasons, diagnostics};
  }

  get snapshot() {
    const metrics = this.#chain ? networkMetrics(this.#chain, this.#state) : null;
    return structuredClone({status: this.#status, running: this.#running, level: this.#level,
      design: this.#design, network: this.#chain, simulation: this.#state, metrics,
      budget: {limit: this.#level.budget, spent: this.#chain?.budgetSpent ?? 0,
        remaining: this.#level.budget - (this.#chain?.budgetSpent ?? 0)},
      assessment: this.#assessment(metrics), lastError: this.#lastError, run: this.#run});
  }

  subscribe(listener) {
    this.#alive();
    if (typeof listener !== 'function') throw new TypeError('Expected listener');
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #emit(type) {
    for (const listener of [...this.#listeners]) listener({type, snapshot: this.snapshot});
  }

  #stop() {
    this.#generation++;
    this.#running = false;
    clearTimeout(this.#timer);
    this.#timer = null;
  }

  init() {
    this.#alive();
    this.#status = 'active';
    this.#emit('init');
    return this.snapshot;
  }

  pause() {
    this.#alive();
    if (this.#status === 'new') throw new Error('Experiment is not initialized');
    if (this.#run?.status === 'running') this.#run.status = 'paused';
    this.#stop();
    this.#status = 'paused';
    this.#emit('pause');
    return this.snapshot;
  }

  reset({keepDesign = true} = {}) {
    this.#alive();
    if (typeof keepDesign !== 'boolean') throw new TypeError('keepDesign must be boolean');
    this.#stop();
    this.#run = null;
    if (!keepDesign) {
      this.#design = {route: [], repeaters: {}, cables: {}};
      this.#chain = null;
    }
    this.#state = this.#chain ? createNetworkState(this.#chain) : null;
    this.#lastError = null;
    this.#emit('reset');
    return this.snapshot;
  }

  destroy() {
    if (this.#status === 'destroyed') return;
    this.#stop();
    this.#run = null;
    this.#status = 'destroyed';
    this.#chain = null;
    this.#state = null;
    this.#design = {route: [], repeaters: {}, cables: {}};
    this.#lastError = null;
    this.#listeners.clear();
    this.#random = null;
  }

  setLevel(id) {
    this.#editable();
    const level = levelById(id);
    this.#stop();
    this.#run = null;
    this.#level = level;
    this.#design = {route: [], repeaters: {}, cables: {}};
    this.#chain = null;
    this.#state = null;
    this.#lastError = null;
    this.#emit('level');
    return this.snapshot;
  }

  applyDesign({route = [], repeaters = {}, cables = {}} = {}) {
    this.#editable();
    const design = structuredClone({route, repeaters, cables});
    const chain = compileDesign(this.#level, design);
    this.#stop();
    this.#run = null;
    this.#design = design;
    this.#chain = chain;
    this.#state = chain ? createNetworkState(chain) : null;
    this.#lastError = null;
    this.#emit('design');
    return this.snapshot;
  }

  setRoute(route) {
    this.#editable();
    if (!Array.isArray(route)) fail('invalid-route', 'Expected route node array');
    const repeaters = Object.fromEntries(Object.entries(this.#design.repeaters).filter(([id]) => route.slice(1, -1).includes(id)));
    const edgeIds = route.slice(1).map((to, i) => edgeBetween(this.#level, route[i], to).id);
    const cables = Object.fromEntries(Object.entries(this.#design.cables).filter(([id]) => edgeIds.includes(id)));
    return this.applyDesign({route, repeaters, cables});
  }

  setCable(edgeId, cable) {
    this.#editable();
    return this.applyDesign({...this.#design, cables: {...this.#design.cables, [edgeId]: cable}});
  }

  placeRepeater(nodeId, type, {purification = false} = {}) {
    this.#editable();
    return this.applyDesign({...this.#design,
      repeaters: {...this.#design.repeaters, [nodeId]: {type, purification}}});
  }

  removeRepeater(nodeId) {
    this.#editable();
    if (!Object.hasOwn(this.#design.repeaters, nodeId)) fail('invalid-repeater', 'No repeater at this site');
    const repeaters = {...this.#design.repeaters};
    delete repeaters[nodeId];
    return this.applyDesign({...this.#design, repeaters});
  }

  #advance() {
    this.#state = stepNetwork(this.#chain, this.#state, {random: this.#random});
    const run = this.#run;
    if (run && run.status !== 'completed') run.steps++;
    this.#emit('step');
    if (!run || this.#run !== run || run.status === 'completed') return;
    const reason = run.targetPairs !== null && this.#state.stats.pairsDelivered - run.startPairs >= run.targetPairs ? 'sample-complete'
      : run.maxDurationSeconds !== null && this.#state.timeSeconds - run.startedAt >= run.maxDurationSeconds ? 'time-limit'
        : run.maxSteps !== null && run.steps >= run.maxSteps ? 'step-limit' : null;
    if (reason) {
      this.#stop();
      run.status = 'completed';
      run.stopReason = reason;
      this.#emit('run-complete');
    }
  }

  step() {
    this.#ready();
    this.#advance();
    return this.snapshot;
  }

  runSteps(count) {
    this.#ready();
    if (!Number.isSafeInteger(count) || count < 1 || count > 1000000) throw new RangeError('Expected 1–1000000 simulation steps');
    const generation = this.#generation;
    for (let i = 0; i < count && this.#status === 'active' && generation === this.#generation; i++) this.#advance();
    return this.snapshot;
  }

  start({intervalMs = 30, stepsPerTick = 1, targetPairs = null, maxDurationSeconds = null, maxSteps = null, resume = false} = {}) {
    this.#ready();
    if (!Number.isFinite(intervalMs) || intervalMs < 1 || intervalMs > 1000
      || !Number.isSafeInteger(stepsPerTick) || stepsPerTick < 1 || stepsPerTick > 1000) {
      throw new RangeError('Expected interval 1–1000 ms and 1–1000 steps per tick');
    }
    if (targetPairs !== null && (!Number.isSafeInteger(targetPairs) || targetPairs < 1)
      || maxDurationSeconds !== null && (!Number.isFinite(maxDurationSeconds) || maxDurationSeconds <= 0)
      || maxSteps !== null && (!Number.isSafeInteger(maxSteps) || maxSteps < 1)
      || typeof resume !== 'boolean') throw new RangeError('Invalid run limits');
    if (resume && this.#run?.status !== 'paused') throw new Error('No paused run to resume');
    if (!resume) this.#run = {kind: targetPairs === null && maxDurationSeconds === null && maxSteps === null ? 'continuous' : 'measurement',
      targetPairs, maxDurationSeconds, maxSteps, steps: 0, startPairs: this.#state.stats.pairsDelivered,
      startedAt: this.#state.timeSeconds, status: 'running', stopReason: null};
    else this.#run.status = 'running';
    this.#running = true;
    const generation = this.#generation;
    const tick = () => {
      this.#timer = null;
      if (!this.#running || this.#status !== 'active' || generation !== this.#generation) return;
      try {
        for (let i = 0; i < stepsPerTick && this.#running && this.#status === 'active'
          && generation === this.#generation; i++) this.#advance();
      } catch (error) {
        this.#stop();
        this.#status = 'paused';
        if (this.#run) this.#run.status = 'paused';
        this.#lastError = {code: error.code ?? 'simulation-error', message: error.message};
        this.#emit('error');
        return;
      }
      if (this.#running && this.#status === 'active' && generation === this.#generation) this.#timer = setTimeout(tick, intervalMs);
    };
    this.#timer = setTimeout(tick, intervalMs);
    this.#emit('start');
    return this.snapshot;
  }
}
