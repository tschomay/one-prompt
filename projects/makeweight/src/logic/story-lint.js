// Story Package linter (after axiom-weaver's plant-obligation walk, as adapted in game #1),
// plus the story↔board checks the game factory asked for after game #1.
// Pure: no I/O.
//
// Errors (block the build):
//   plant_after_payoff   a payoff names a plant beat that isn't strictly earlier
//   plant_not_declared   the named plant beat never lists the fact in reader_must_learn
//   hidden_fact_leaked   a beat says a fact must stay hidden, but it was already revealed
//   revealed_twice       a fact is revealed by two beats
//   unknown_*            references to facts / characters / beats / puzzles that don't exist
//   order_*              beat order missing, duplicated or out of sequence
//   mention_not_on_board a puzzle beat mentions a prop/entity id that isn't in that puzzle's level
//   goal_not_named       a puzzle's start beat doesn't mention the puzzle's goal object
//   name_not_on_board    a line says the name of a prop (e.g. "the bakery hatch") that isn't on that board
//   speaker_absent       a line is spoken by someone not in characters_present
// Warnings:
//   dropped_setup        a fact is revealed but never paid off
//   cause_after_effect   a fact is revealed before a fact it is caused_by
//   never_revealed       a fact is declared but never revealed

export function lintStory(story, { levels = null } = {}) {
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
  for (let i = 1; i < beats.length; i++) if (beats[i].order <= beats[i - 1].order) err('order_sequence', `${beats[i].id} is listed after ${beats[i - 1].id} but has a lower order`);
  for (const f of story.facts) for (const c of f.caused_by || []) if (!factIds.has(c)) err('unknown_fact', `${f.id}.caused_by references unknown fact ${c}`);
  for (const e of story.fabula || []) for (const f of e.facts || []) if (!factIds.has(f)) err('unknown_fact', `fabula ${e.id} references unknown fact ${f}`);

  const sorted = [...beats].sort((a, b) => a.order - b.order);
  const learnedAt = new Map();
  for (const b of sorted) for (const f of b.reader_must_learn || []) {
    if (!factIds.has(f)) err('unknown_fact', `${b.id}.reader_must_learn references unknown fact ${f}`);
    if (learnedAt.has(f)) err('revealed_twice', `${f} revealed in ${learnedAt.get(f).id} and again in ${b.id}`);
    else learnedAt.set(f, b);
  }

  // Vocabulary of prop names across every level (for name_not_on_board).
  const levelById = new Map((levels || []).map((l) => [l.id, l]));
  const vocab = new Map(); // lowercased name -> prop id
  for (const l of levels || []) for (const p of l.props || []) if (p.name) vocab.set(p.name.toLowerCase(), p.id);

  const paidOff = new Set();
  for (const b of sorted) {
    const present = new Set(b.characters_present || []);
    for (const c of present) if (!charIds.has(c)) err('unknown_character', `${b.id}.characters_present has unknown ${c}`);
    for (const l of b.lines || []) {
      if (!l.who) { err('bad_line', `${b.id} has a line with no speaker`); continue; }
      if (!charIds.has(l.who)) err('unknown_character', `${b.id} line spoken by unknown ${l.who}`);
      else if (l.who !== 'narrator' && !present.has(l.who)) err('speaker_absent', `${b.id}: ${l.who} speaks but isn't in characters_present`);
      if (typeof l.text !== 'string' || !l.text.trim()) err('bad_line', `${b.id} line by ${l.who} has no text`);
    }
    for (const f of b.must_stay_hidden || []) {
      if (!factIds.has(f)) err('unknown_fact', `${b.id}.must_stay_hidden references unknown fact ${f}`);
      const at = learnedAt.get(f);
      if (at && at.order <= b.order) err('hidden_fact_leaked', `${f} must stay hidden in ${b.id} but was revealed in ${at.id}`);
    }
    for (const p of b.pays_off || []) {
      if (!factIds.has(p.fact_ref)) { err('unknown_fact', `${b.id}.pays_off references unknown fact ${p.fact_ref}`); continue; }
      paidOff.add(p.fact_ref);
      if (p.plant === null) continue;
      const plant = byId.get(p.plant);
      if (!plant) { err('unknown_beat', `${b.id}.pays_off names unknown plant beat ${p.plant}`); continue; }
      if (!(plant.order < b.order)) err('plant_after_payoff', `${b.id} pays off ${p.fact_ref} planted in ${plant.id}, which is not earlier`);
      if (!(plant.reader_must_learn || []).includes(p.fact_ref)) err('plant_not_declared', `${b.id} says ${p.fact_ref} was planted in ${plant.id}, but ${plant.id} never declares it`);
    }

    // story ↔ board
    const t = b.trigger || {};
    if (!levels || !t.puzzle) continue;
    if (!levelById.get(t.puzzle)) { err('unknown_puzzle', `${b.id} triggers on unknown puzzle ${t.puzzle}`); continue; }
    // a beat may play on a different board than the one that triggers it (the weighing plays on the Great Scale)
    const lv = levelById.get(b.board || t.puzzle);
    if (!lv) { err('unknown_puzzle', `${b.id} plays on unknown board ${b.board}`); continue; }
    const onBoard = new Set([...(lv.props || []).map((p) => p.id), ...lv.entities.map((e) => e.id), ...(lv.scales || []).map((s) => s.id), ...(lv.spouts || []).map(() => 'spout'), ...(lv.drains || []).map(() => 'drain')]);
    for (const m of b.mentions || []) if (!onBoard.has(m)) err('mention_not_on_board', `${b.id} mentions "${m}", which isn't on board ${lv.id}`);
    if (t.at === 'start' && !b.board) {
      const goalIds = goalObjects(lv);
      if (!goalIds.some((g) => (b.mentions || []).includes(g))) err('goal_not_named', `${b.id} (start of ${lv.id}) never names the goal object (${goalIds.join(' / ')})`);
    }
    const propNamesHere = new Set((lv.props || []).map((p) => (p.name || '').toLowerCase()));
    for (const l of b.lines || []) {
      const text = l.text.toLowerCase();
      for (const [name, id] of vocab) if (text.includes(name) && !propNamesHere.has(name)) err('name_not_on_board', `${b.id} says "${name}" (${id}), but board ${lv.id} has no such prop`);
    }
  }

  for (const [f, b] of learnedAt) {
    if (!paidOff.has(f)) warn('dropped_setup', `${f} is revealed in ${b.id} but never paid off`);
    const fact = story.facts.find((x) => x.id === f);
    for (const c of fact.caused_by || []) {
      const cb = learnedAt.get(c);
      if (cb && cb.order > b.order) warn('cause_after_effect', `${f} (revealed ${b.id}) is caused by ${c}, revealed later in ${cb.id}`);
    }
  }
  for (const f of factIds) if (!learnedAt.has(f)) warn('never_revealed', `${f} is declared but never revealed to the player`);
  // every puzzle has a start beat
  for (const l of levels || []) if (!sorted.some((b) => b.trigger?.at === 'start' && b.trigger.puzzle === l.id)) err('puzzle_without_intro', `${l.id} has no start beat`);

  return { errors, warnings, learnedAt };
}

// The physical things a puzzle's goal is about: its goal place props, and the scale for scale goals.
export function goalObjects(lv) {
  const out = [];
  for (const g of lv.goal.at || []) for (const w of g.in) if (typeof w === 'string') out.push(w.replace(/^spot:/, ''));
  for (const g of lv.goal.pos || []) out.push(g.s);
  for (const g of lv.goal.apart || []) out.push(g.s);
  return [...new Set(out)];
}

export function toldLedger(story) {
  const sorted = [...story.beats].sort((a, b) => a.order - b.order);
  return sorted.map((b) => ({ beat: b.id, learned: b.reader_must_learn || [], hidden: b.must_stay_hidden || [], paysOff: (b.pays_off || []).map((p) => p.fact_ref) }));
}
