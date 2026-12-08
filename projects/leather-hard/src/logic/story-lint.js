// The story linter's rules (docs/story.md § Lint), as a function of its inputs so tests can feed it
// broken story data. Returns a list of problems; an empty list is a clean story.

export function lintStory({ rooms, beats, plants, hidden, tileProps, silentRooms, triggers }) {
  const problems = [];
  const bad = (rule, message) => problems.push(`[${rule}] ${message}`);
  const roomById = new Map(rooms.map((r) => [r.id, r]));
  const indexOf = (beatList, name, field) => beatList.findIndex((b) => b[field].includes(name));

  // unique beat ids, known triggers and rooms
  const ids = new Set();
  for (const beat of beats) {
    if (ids.has(beat.id)) bad('beat_ids', `duplicate beat id ${beat.id}`);
    ids.add(beat.id);
    if (!triggers.includes(beat.trigger)) bad('unknown_trigger', `${beat.id} has trigger "${beat.trigger}"`);
    if (!roomById.has(beat.room)) bad('unknown_room', `${beat.id} plays in unknown room ${beat.room}`);
  }

  // plant_not_declared: every plant, payoff and reveal names something declared, and is set up once
  for (const beat of beats) {
    for (const name of beat.plants) if (!plants[name]) bad('plant_not_declared', `${beat.id} plants undeclared ${name}`);
    for (const name of beat.reveals) if (!hidden[name]) bad('plant_not_declared', `${beat.id} reveals undeclared ${name}`);
    for (const name of beat.payoffs) {
      if (!plants[name] && !hidden[name]) bad('plant_not_declared', `${beat.id} pays off undeclared ${name}`);
    }
  }
  for (const name of Object.keys(plants)) {
    const count = beats.filter((b) => b.plants.includes(name)).length;
    if (count !== 1) bad('plant_not_declared', `plant ${name} is planted by ${count} beats (want exactly 1)`);
  }
  for (const name of Object.keys(hidden)) {
    const count = beats.filter((b) => b.reveals.includes(name)).length;
    if (count !== 1) bad('plant_not_declared', `hidden fact ${name} is revealed by ${count} beats (want exactly 1)`);
  }

  // plant_after_payoff: a plant is planted strictly before it pays off; a hidden fact is not used before its reveal
  beats.forEach((beat, j) => {
    for (const name of beat.payoffs) {
      if (plants[name]) {
        const s = indexOf(beats, name, 'plants');
        if (s < 0 || s >= j) bad('plant_after_payoff', `${beat.id} pays off ${name}, planted at ${s < 0 ? 'nowhere' : beats[s].id}`);
      } else if (hidden[name]) {
        const r = indexOf(beats, name, 'reveals');
        if (r < 0 || j < r) bad('plant_after_payoff', `${beat.id} pays off hidden ${name} before its reveal`);
      }
    }
  });

  // dropped_setup: every plant pays off somewhere
  for (const name of Object.keys(plants)) {
    if (!beats.some((b) => b.payoffs.includes(name))) bad('dropped_setup', `plant ${name} (${plants[name].name}) never pays off`);
  }

  // hidden_fact_leaked: no line before the reveal carries the hidden text
  for (const [name, fact] of Object.entries(hidden)) {
    const r = indexOf(beats, name, 'reveals');
    if (r < 0) continue;
    const needle = fact.text.toLowerCase();
    beats.slice(0, r).forEach((beat) => {
      for (const line of beat.lines) {
        if (line.toLowerCase().includes(needle)) bad('hidden_fact_leaked', `${beat.id} says ${name} before ${beats[r].id} reveals it`);
      }
    });
  }

  // story_board: a beat's props exist in its room. Tile props must be glyphs on the map; decor must be in props.
  for (const beat of beats) {
    const room = roomById.get(beat.room);
    if (!room) continue;
    for (const prop of beat.props) {
      const glyph = tileProps[prop];
      if (glyph) {
        if (!room.map.some((row) => row.includes(glyph))) bad('story_board', `${beat.id} names ${prop}, but ${room.id} has no '${glyph}' tile`);
      } else if (!room.props.includes(prop)) {
        bad('story_board', `${beat.id} names ${prop}, but ${room.id} does not place it`);
      }
    }
  }

  // room_coverage: every room has a beat, or is marked silent with a reason
  for (const room of rooms) {
    const has = beats.some((b) => b.room === room.id);
    if (!has && !silentRooms[room.id]) bad('room_coverage', `room ${room.id} has no beat and is not marked silent`);
  }
  for (const id of Object.keys(silentRooms)) {
    if (!roomById.has(id)) bad('room_coverage', `silent room ${id} does not exist`);
  }

  return problems;
}
