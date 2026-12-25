# Tribal Island: ideas for later

## The tribe
- Hero is the hunter.
- Peng is the gatherer. Only she can tell edible plants from bad ones.
- Peng is also the potter: clay shaped on a wheel, then fired.
- Kai is the fisherman. Only he sees where a fish really is under the water.

## Later: beyond the island
- Expand the map so distant lands and islands can be explored, each with its own population.
- Voyages by boat.
- Trading, alliances and war. To the winner go the spoils.

## Later: crafting
- Glass, made where lightning strikes the beach sand, for goggles and decorative tiles.
- A bow, and arrows with knapped heads.
- No metal yet: there is no way to mine or smelt it.

## The world

- Similar to Earth, but not Earth: the game is free to invent creatures, plants and skies. First signs of it are the second moon and the drifters, glowing bells that rise off the pond after dark.
- One day lasts twelve minutes of real time, so an hour on the island is half a minute (HOUR in 55-day.js, and resting skips a night in five seconds; it was an hour a day before 0.21.0). Hunger, thirst, pig feed and the stork's appetite keep the pace of real minutes, so a short day does not mean more chores. The island is near the equator and the world has no tilt, so the sun takes the same path every day and a sundial stays true.
- The village eats: about one good meal a day per person, from the store.
- Ideas for later: more night creatures, tame drifters as lanterns, water in fired pots, a torch, telling the hour at night by the moons.
- Glowbells open only at night. Peng digs them up and plants them as lasting light. More things to do at night are to come.

## Expeditions

- The day is twelve minutes. Long days suit trips far from camp and voyages by boat to other islands, and resting skips the night.
- To solve before the first long trip: resting only works at the home fire, and people away from camp eat only what they carry.

## Open world

- The goals are only a guide. Crafting and building are limited by materials and buildable land, never by a count: any number of pens, huts, cellars, sundials, tents, rugs, pots and tools. Extra tools are kept as spares for newcomers and, later, trade.
- Leather comes from large mammals and makes lashings, rope, tents, rugs and canteens.
- Pigs follow the game clock: 115 days in the womb, grown at six months, with one island day counting as a month (PIGMONTH in 69-village.js).
- Resources stay plentiful for now: everything gathered grows or washes back within minutes, and wild boars return soon.

## Family

- Peng says yes only when there is a second hut, for the two of them.
- A baby takes nine island days (one day counts as a month, as with the pigs). After birth a child grows one year a day and is grown at fourteen.
- Every hut has room for four. Children eat, play, sleep at home, and help from the age of five.
- Next: grown children join as full members of the tribe who take orders, with skills of their own.

## Screens

- One game for every screen: computer, tablet and phone. The layout adapts; the game itself is never cut down for a phone.
- Speed dial: Hero, Peng, and a third place for whoever is chosen from the tribe directory.
- On touch screens each person has two favorite actions; the rest slide out. Dodge and other urgent buttons light up by themselves.
- The goal shows one unfinished step, and opens on a tap.
- The hand never covers the work: tools reach out above the finger, and strokes and circles can be made anywhere on the bench. New crafts follow this rule.
- Speed: people far away use simpler shapes, and only grass in view is planted (`src/50b-savings.js`). `tests/perf.mjs` counts what is drawn. Next in line: palms and their shadows, terrain.
- Still to do: watch frame rate, heat and battery on real phones.

## The stork

- A tall day hunter with a horned bill. It roosts on the crag west of the falls and sleeps at night.
- It wants piglets. A sow drives it off, unless Hero has drawn her away. Once she is dead the young have nobody, and it comes for them.
- It lands only where nobody is within about 6 m. Run at it and it flies off, and lets go of what it holds.
- It risks the pen only when it is starving, and it can be seen circling first. A grown sow in the pen may fight it off.
- Two stones from the sling bring it down; another takes over the crag after about 25 minutes. Hero or Kai can stand guard at a pen (`src/67b-guard.js`).
- Ideas: its feathers for arrows and its bill as things to make from, a nest with eggs, a roof for the pen.

## The sea

- Hero builds a raft on the beach (`src/63-raft.js`). Kai paddles it anywhere around the island and fishes from it with a line, a spear or a net.
- Tuna travel in one school that leaps and moves along the coast. Groupers live off the raft in any deep water. The goliath grouper takes only a whole catfish on a bone hook.
- A shark comes for what fights on the line. Hauling holds the fish still for it; letting go lets the fish dodge. It takes pieces out of the giant rather than all of it.
- A heavy fish pulls the raft: the bow swings to the line and the giant drags it tens of meters. Towing tires the fish.
- Rocks standing in water are measured where they meet the surface (`findReef` in `src/61-seafish.js`). Fish, sharks, the school and the raft all go round them.
- The catch stays on deck until somebody carries it home.
- Ideas: passengers, a sail, weather and waves, a dugout canoe made with the axe, other islands beyond the edge.

## Pictures

- Every material and every thing to make has a drawing in `src/61b-icons.js`, used in the crafting menu and the inventory. New ones need one too; `tests/menu.mjs` reports any that are missing.

## The stream

- It winds now. The island is laid out on the old line and then bent (`src/48-bend.js`), so saved camps and plants keep their places.

## Accounts

- An email and a PIN, on top of anonymous Supabase sessions. See `supabase/README.md`.
- Only play counts: a device nobody touches never overwrites one that is being played.
