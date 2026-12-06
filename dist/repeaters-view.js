export function siteTitle(level, id) {
  if (id === level.endpoints[0]) return 'Город A';
  if (id === level.endpoints[1]) return 'Город B';
  return `Пункт ${level.nodes.filter(node => node.kind === 'site').findIndex(node => node.id === id) + 1}`;
}

export function routeEdges(level, route) {
  return route.slice(1).map((id, i) => level.edges.find(edge =>
    edge.from === route[i] && edge.to === id || edge.to === route[i] && edge.from === id)).filter(Boolean);
}

export function nextSites(level, draft) {
  if (draft.at(-1) === level.endpoints[1]) return [];
  return level.edges.flatMap(edge => {
    const id = edge.from === draft.at(-1) ? edge.to : edge.to === draft.at(-1) ? edge.from : null;
    return id && !draft.includes(id) ? [{id, edge}] : [];
  });
}

export function segmentEdges(snapshot, segmentId) {
  const segments = [[]];
  for (const edge of routeEdges(snapshot.level, snapshot.design.route)) {
    segments.at(-1).push(edge.id);
    const index = segments.flat().length;
    if (snapshot.design.repeaters[snapshot.design.route[index]]) segments.push([]);
  }
  return segments[segmentId] ?? [];
}

export function memoryCells(snapshot, siteId) {
  if (!snapshot.network || !snapshot.simulation) return [];
  const index = siteId === snapshot.level.endpoints[0] ? 0
    : siteId === snapshot.level.endpoints[1] ? snapshot.network.links.length
      : snapshot.network.nodes.find(node => node.siteId === siteId)?.id;
  if (index === undefined) return [];
  if (snapshot.simulation.pending && snapshot.level.endpoints.includes(siteId)) {
    const pending = snapshot.simulation.pending;
    const endpoint = siteId === snapshot.level.endpoints[0] ? 0 : 1;
    return [0, 1].map(slot => ({blockId: null, slot, filled: slot === 0,
      visibility: slot === 0 ? pending.visibility : null,
      ageSeconds: slot === 0 ? snapshot.simulation.timeSeconds - pending.endpointBirths[endpoint] : null,
      lifetimeSeconds: snapshot.network.endpointMemorySeconds, comparing: slot === 0}));
  }
  return snapshot.network.blocks.flatMap(block => {
    if (block.left.id !== index && block.right.id !== index) return [];
    const stored = snapshot.simulation.blocks[block.id];
    const pairs = stored.ready ? [stored.ready] : stored.buffer;
    const endpoint = block.left.id === index ? block.left : block.right;
    return Array.from({length: endpoint.memorySlots}, (_, slot) => {
      const pair = pairs[slot];
      return {blockId: block.id, slot, filled: Boolean(pair), visibility: pair?.visibility ?? null,
        ageSeconds: pair ? snapshot.simulation.timeSeconds - pair.createdAt : null,
        lifetimeSeconds: endpoint.memorySeconds,
        comparing: Boolean(pair && pair.availableAt > snapshot.simulation.timeSeconds)};
    });
  });
}
