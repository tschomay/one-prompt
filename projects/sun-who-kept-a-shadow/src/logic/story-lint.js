// Story Package linter, adapted from axiom-weaver's plant-obligation walk (ADR 0004 there,
// ADR 0004 here). Pure function: no I/O, so it runs in tests, the CLI and (if ever needed) the game.
//
// Errors (block a build):
//   plant_after_payoff     – a payoff names a plant beat that does not come strictly earlier
//   plant_not_declared     – the named plant beat never lists the fact in reader_must_learn
//   unknown_*              – references to facts / characters / beats / puzzles that don't exist
//   hidden_fact_leaked     – a beat says a fact must stay hidden, but it was already revealed
//   revealed_twice         – a fact appears in reader_must_learn of two beats
//   order_*                – beat order is missing, duplicated or out of sequence
// Warnings (craft judgements):
//   dropped_setup          – a fact is revealed but never paid off
//   cause_after_effect     – a fact is revealed before a fact it is caused_by

export function lintStory(story, { puzzleIds = null } = {}) {
  const errors = [];
  const warnings = [];
  const err = (code, msg) => errors.push({ code, msg });
  const warn = (code, msg) => warnings.push({ code, msg });

  const charIds = new Set(story.characters.map((c) => c.id));
  const factIds = new Set(story.facts.map((f) => f.id));
  const beats = [...story.beats];
  const byId = new Map();

  for (const b of beats) {
    if (byId.has(b.id)) err('duplicate_beat', `beat id ${b.id} appears twice`);
    byId.set(b.id, b);
    if (typeof b.order !== 'number') err('order_missing', `${b.id} has no numeric order`);
  }
  const orders = beats.map((b) => b.order);
  if (new Set(orders).size !== orders.length) err('order_duplicate', 'two beats share an order');
  for (let i = 1; i < beats.length; i++) {
    if (beats[i].order <= beats[i - 1].order) err('order_sequence', `${beats[i].id} is listed after ${beats[i - 1].id} but has a lower order`);
  }

  for (const f of story.facts) {
    for (const c of f.caused_by || []) if (!factIds.has(c)) err('unknown_fact', `${f.id}.caused_by references unknown fact ${c}`);
  }
  for (const e of story.fabula || []) {
    for (const f of e.facts || []) if (!factIds.has(f)) err('unknown_fact', `fabula ${e.id} references unknown fact ${f}`);
  }

  // Told-ledger: fact -> beat where the player first learns it.
  const learnedAt = new Map();
  const sorted = [...beats].sort((a, b) => a.order - b.order);
  for (const b of sorted) {
    for (const f of b.reader_must_learn || []) {
      if (!factIds.has(f)) err('unknown_fact', `${b.id}.reader_must_learn references unknown fact ${f}`);
      if (learnedAt.has(f)) err('revealed_twice', `${f} revealed in ${learnedAt.get(f).id} and again in ${b.id}`);
      else learnedAt.set(f, b);
    }
  }

  const paidOff = new Set();
  for (const b of sorted) {
    // characters
    for (const c of b.characters_present || []) if (!charIds.has(c)) err('unknown_character', `${b.id}.characters_present has unknown ${c}`);
    for (const l of b.lines || []) {
      if (l.who && !charIds.has(l.who)) err('unknown_character', `${b.id} line spoken by unknown ${l.who}`);
      if (!l.who && !l.cmd) err('bad_line', `${b.id} has a line with neither who nor cmd`);
      if (!l.cmd && l.who && typeof l.text !== 'string') err('bad_line', `${b.id} line by ${l.who} has no text`);
    }
    // hidden facts
    for (const f of b.must_stay_hidden || []) {
      if (!factIds.has(f)) err('unknown_fact', `${b.id}.must_stay_hidden references unknown fact ${f}`);
      const at = learnedAt.get(f);
      if (at && at.order <= b.order) err('hidden_fact_leaked', `${f} must stay hidden in ${b.id} but was revealed in ${at.id}`);
    }
    // plant obligation walk
    for (const p of b.pays_off || []) {
      if (!factIds.has(p.fact_ref)) { err('unknown_fact', `${b.id}.pays_off references unknown fact ${p.fact_ref}`); continue; }
      paidOff.add(p.fact_ref);
      if (p.plant === null) continue;
      const plant = byId.get(p.plant);
      if (!plant) { err('unknown_beat', `${b.id}.pays_off names unknown plant beat ${p.plant}`); continue; }
      if (!(plant.order < b.order)) err('plant_after_payoff', `${b.id} pays off ${p.fact_ref} planted in ${plant.id}, which is not earlier`);
      if (!(plant.reader_must_learn || []).includes(p.fact_ref)) err('plant_not_declared', `${b.id} says ${p.fact_ref} was planted in ${plant.id}, but ${plant.id} never declares it`);
    }
    // triggers
    const t = b.trigger || {};
    if (puzzleIds && t.puzzle && !puzzleIds.includes(t.puzzle)) err('unknown_puzzle', `${b.id} triggers on unknown puzzle ${t.puzzle}`);
  }

  for (const [f, b] of learnedAt) {
    if (!paidOff.has(f)) warn('dropped_setup', `${f} is revealed in ${b.id} but never paid off`);
    const fact = story.facts.find((x) => x.id === f);
    for (const c of fact.caused_by || []) {
      const cb = learnedAt.get(c);
      if (cb && cb.order > b.order) warn('cause_after_effect', `${f} (revealed ${b.id}) is caused by ${c}, revealed later in ${cb.id}`);
    }
  }
  for (const f of factIds) {
    if (!learnedAt.has(f)) warn('never_revealed', `${f} is declared but never revealed to the player`);
  }

  return { errors, warnings, learnedAt };
}

// The "what the player knows" ledger: after each beat, which facts are known.
export function toldLedger(story) {
  const sorted = [...story.beats].sort((a, b) => a.order - b.order);
  const known = [];
  return sorted.map((b) => {
    const learned = b.reader_must_learn || [];
    known.push(...learned);
    return { beat: b.id, learned, hidden: b.must_stay_hidden || [], paysOff: (b.pays_off || []).map((p) => p.fact_ref), knownCount: known.length };
  });
}
