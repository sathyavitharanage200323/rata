// Weighted, monotonic loading progress.
// Each stage has a weight; the overall value is the weighted average of the
// per-stage fractions and can never move backward (AGENT_RULES Rule 7).
export function createLoadProgress(stages) {
  const entries = stages.map((s) => ({ id: s.id, label: s.label, weight: s.weight, fraction: 0, counter: '' }));
  const byId = new Map(entries.map((e) => [e.id, e]));
  const totalWeight = entries.reduce((sum, e) => sum + e.weight, 0) || 1;
  let value = 0;

  function overall() {
    const raw = entries.reduce((sum, e) => sum + e.weight * e.fraction, 0) / totalWeight;
    value = Math.max(value, Math.min(1, raw));
    return value;
  }

  function set(id, fraction, counter = '') {
    const e = byId.get(id);
    if (!e) return;
    e.fraction = Math.max(e.fraction, Math.min(1, fraction)); // never backward per stage
    e.counter = counter;
    overall();
  }

  function current() {
    return entries.find((e) => e.fraction < 1) || entries[entries.length - 1];
  }

  function complete() {
    entries.forEach((e) => { e.fraction = 1; });
    overall();
  }

  return { entries, overall, set, current, complete };
}
