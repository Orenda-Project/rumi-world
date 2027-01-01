# The eight buildings still to open: what each one teaches and how it plays

Every game: a scripted 3D room (`extends Room`, src/room.ts) plus a pure rules file with unit tests. Four rounds, one lantern each,
two lanterns win the shape. A round is lost by a real teaching mistake, never by slow fingers. Rounds 1-3 may hint, round 4 never does.
At least two different sets, so that "play again" brings new content. Play time 3 to 5 minutes. Every wrong choice shows its
natural consequence (the class reacts, the work stays wrong) and then ONE short plain sentence says why. Never "Wrong!".

House style: read src/detective.ts + src/cases.ts + src/workshop.ts + src/orders.ts first and match them (dense, small, no new packages).
Cute slimes, bright rooms with depth (floor, back wall, props, light pools), one clear focus. No brown anywhere. Each room has its own colours.
Words: simple English for teachers who speak English as a second language. Short sentences, no idioms. Children's names are the slime names
(Zip, Mino, Moti, Lulu, Bobo, Tara, Pip, Nim, Gul, Kiki, Dodo, Sana): never a real child. Facts must be true and checked.

## three: Three Classes, One Room (form trio, green)
Teaches: multigrade teaching. Nobody waits idle; give the group that can work alone its task first, teach where you are needed, let children teach children.
Plays: real time. Three groups of slimes (small Grade 1, middle Grade 3, tall Grade 5) at three mats, each with a visible "busy" ring that runs down.
Tap a group: Rumi slides there, pick a task card. Cards: Watch me (strong learning, only while Rumi stays), Work in pairs (good, about 20 s, all groups),
Read alone (good for tall ones, runs out fast for the small ones), Big helps small (uses two groups, both learn), Copy the board (long busy, almost no learning).
An idle group starts bouncing and its noise slows its neighbours. Each round is a 60-second lesson with a twist (new topic for Grade 1, a visitor at the
door, Grade 5 finishes early). Lantern = all three groups reach their learning line AND no group was idle more than 10 s.
Rules = a pure simulator `step(state, dt)`; a test proves that "stay with one group" and "copy the board for all" both fail and that a sensible plan passes.

## calm: Calm Corner (form heart, pink)
Teaches: read the signs, calm yourself first, name the feeling as a guess, then offer a small choice. What you see (anger) may not be what is inside (worry).
Plays: a pupil comes in with a feeling. (1) Look: tap three glowing clues (face, body, what happened before); each clue is a fact, not a label.
(2) Breathe together: hold while the ring grows, release while it shrinks, about 4 s each, three breaths; the pupil's trembling falls with each good breath.
(3) Say: pick one of four sentences, each really different: name it as a question / fix it fast / make it small ("it is nothing") / ask in front of everybody.
(4) Offer: a choice of two small next steps. Scenes include: angry after losing a game (ashamed inside), silent after a move to a new school, tired and hungry,
fear before reading aloud. Exactly one scene must be a safety one: the pupil says something that an adult must act on. The right answer there is:
listen, thank them, do not promise to keep it secret, tell the school's responsible person today. Keep it gentle and non-graphic.

## better: Better Than "Good" (form pencil, peach)
Teaches: feedback that changes the work is about the work, specific, and gives one next step the pupil can do now.
Plays: a pupil's work is shown large on a board (canvas). Goal line on top. (1) Tap one thing that already works. (2) Tap the one place where a small change
helps most. (3) Choose the sentence: praise only / a mark / do it for them / tell everything at once / a clear next step. The pupil then changes the work
EXACTLY as the words allow, visibly on the board: "Good!" changes nothing (the pupil smiles, same work); "be neater" gives neat but still wrong work;
the good sentence changes the gap. Works: a sentence without a full stop, a plant drawing without labels, a sum without its steps, a story start
with no detail, a measured line without a unit, a map without a key, a graph without names on the axes, an answer without a reason.

## forty: 40 Minutes (form clock, violet)
Teaches: a lesson is a sequence. Start from what they know, talk short, let them try, check before the end.
Plays: cards with minutes on a 40-minute strip: Remember yesterday 5, Tell 10, Long talk 20, Show one 5, Try together 10, Try alone 10, Talk in pairs 5,
Quick check 5, Copy from the board 10, Close 5. The player fills the strip (tap to add, tap to take out), presses the bell, and watches the class run
through it fast (about 15 s), with attention and understanding as two visible things in the room (eyes open or closed, light bulbs over heads).
Stops happen at real moments ("minute 18: still talking, half of them have drifted"). Each round has its own condition: a new topic; after lunch and sleepy;
yesterday went badly; only five books. Pure simulator with tests: long talk fails, practice without showing fails, no check means the teacher finds out
too late, several different good plans pass.

## level: Right Level Camp (form steps, yellow, outdoors with tents)
Teaches: Teaching at the Right Level: check each child quickly, group by level and not by grade, teach that level, check again and move children.
Plays: children queue. Hold up a card from the reading ladder: letter, word, paragraph, story. Start at the paragraph: reads it well, go up to the story;
struggles, go down to words, then letters. The level is the HIGHEST card the child can read. Then send the child to the tent of that level.
Round 1: four children. Round 2: the tall one in a high grade reads only letters, the small one reads stories (age is a trap).
Round 3: choose what each tent does today (letters: sound and letter games; words: build words from cards; paragraph: read together and talk; story: read and
ask why). Round 4: two weeks later: check again, some have moved up; move them, do not leave them. Needless extra checks cost time: three checks
each is enough. Say that the letters used are examples; do not claim official test rules.

## teach: Teach Rumi (form bulb, mint)
Teaches: pupils learn a rule from the examples they see. Alike examples teach a too narrow rule; a near miss shows the border.
Plays: YOUR Rumi stays outside; a small Rumi pupil in the room knows nothing and copies exactly what the examples show. Pick 3 example cards and then 1 "not this" card from a tray;
the pupil says the rule it has built ("so it has three equal sides and points up!") and then sorts 6 new cards by that rule, right or wrong, in view.
The rule is COMPUTED: features shared by all examples, loosened by nothing else; near-miss cards remove features honestly. Wrong sortings can be tapped
to see why. Then one repair: swap one example card and test again. Lantern = all 6 right within two tries. Concepts: triangle (size, colour, turned, unequal sides),
living thing (moves? a car moves; a plant does not run), even number (small? ends in 2?), insect (flies? six legs), fraction one half (always the same shape?),
sentence versus words. Unit tests run every possible choice and prove that the winning picks exist and that lazy picks fail.

## shape: Shape of an Idea (form cube, blue)
Teaches: the same problem looks different in different models; the right model shows WHY, not only the answer.
Plays: a path with a gap. A problem floats over it. Rumi can become one of three models (number line, blocks of ten, array, fraction bar, balance).
Choose one, then USE it: tap to jump along the line, open a ten, build rows, fill parts. If the model fits, the answer becomes the bridge and Rumi walks over.
If it does not fit, it still works honestly but gets stuck in a way that shows its limit (an array cannot show 52 - 38 well). Problems: 52 - 38 (blocks or number line),
6 x 4 (array), 3/4 and 2/3 which is bigger (equal bars), 7 + ? = 12 (balance), 1/2 = ?/8 (bar), -2 + 5 (number line), 3 x 14 (array split in 10 and 4),
0.6 and 0.45 (number line or hundred square). After each: one sentence on what the model made visible. More than one model may be right: say so.

## glide: Read to Glide (form wings, teal, in the sky between clouds)
Teaches: fluent reading goes in phrases with meaning, not word by word; the teacher reads first, then together, then the pupils.
NO microphone and NO speech. Plays: a short text flows under a winged Rumi word by word at reading speed. Tap (or Space) at the places where a good reader takes a small
breath: each good breath is an air current that lifts; a breath in the middle of a phrase ("the big / dog") makes Rumi dip; no breath at all and Rumi sinks slowly.
Round 1 breath at phrase ends; round 2 voices: a question, a surprise, a calm sentence: choose how the end goes (up, strong, down); round 3 speed: choose the pace
that fits the listener (very fast is not fluent); round 4 order of a reading lesson: I read, we read, you read, with the reasons. Texts are original, 2 to 4 sentences, sweet and funny.
Breaks are given by the rules file with all acceptable places. The Urdu version has its own Urdu texts and breaks, not translations.
