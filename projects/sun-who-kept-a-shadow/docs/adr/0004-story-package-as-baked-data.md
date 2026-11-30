# The story is a baked Story Package with a plant/payoff linter

Following the Story Package discipline from `tschomay/axiom-weaver` (Fabula → Syuzhet →
Performance), the narrative is authored as data: a fabula of events, ordered scene cards (here:
*beats* attached to chapters and puzzles), a fact table, and `pays_off` links that name the scene
where each payoff was planted. Unlike axiom-weaver, the Performance layer is not generated at read
time — every line of dialogue is pre-written and baked into `src/content/story.json`. We kept the
linter, because the obligation walk (`plant_after_payoff`, `plant_not_declared`) is exactly the tool
that keeps an "early clue, late payoff" story honest while chapters get reordered and rewritten.
