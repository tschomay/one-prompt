// Lints the story package against docs/story.md § Lint. Exit code 1 on any violation.
// Usage: npm run lint:story

import { ROOMS } from '../src/logic/rooms.js';
import { BEATS, PLANTS, HIDDEN, TILE_PROPS, TRIGGERS, SILENT_ROOMS } from '../src/logic/story.js';
import { lintStory } from '../src/logic/story-lint.js';

const problems = lintStory({
  rooms: ROOMS, beats: BEATS, plants: PLANTS, hidden: HIDDEN, tileProps: TILE_PROPS, silentRooms: SILENT_ROOMS, triggers: TRIGGERS,
});

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\nstory lint: ${problems.length} problem(s)`);
  process.exitCode = 1;
} else {
  console.log(
    `story lint: clean. ${BEATS.length} beats, ${Object.keys(PLANTS).length} plants, ` +
    `${Object.keys(HIDDEN).length} hidden facts, ${ROOMS.length} rooms (${Object.keys(SILENT_ROOMS).length} silent).`,
  );
}
