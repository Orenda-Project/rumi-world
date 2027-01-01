// Calm Corner: what happens and what is right. No drawing here.
export interface Opt { t: string; ok?: true; why: string; reply: string }
export type Mood = 'angry' | 'quiet' | 'tired' | 'scared' | 'worried'
export type Prop = 'game' | 'move' | 'lunch' | 'book' | 'bell' | 'shop' | 'paper' | 'clock'
export interface Visit {
  who: string; safe?: true; mood: Mood; prop: Prop; outside: string; inside: string
  clues: { face: string; body: string; before: string }
  /** what the pupil tells after breathing (safety visit only) */
  words?: string
  say: Opt[]; offer: Opt[]; picked: string; learnt: string
}
const FIX = 'A fast fix jumps past the feeling. The child does not feel heard.', SMALL = 'It is big to the child. Calling it small closes the door.', CROWD = 'In front of others a child will hide the feeling.'

export const VISITS: Visit[][] = [
  [
    { who: 'Bobo', mood: 'angry', prop: 'game', outside: 'angry', inside: 'ashamed',
      clues: { face: 'His cheeks are red. His eyes stay on the floor.', body: 'His body is tight and shaking.', before: 'He missed the last goal. His team lost.' },
      say: [
        { t: 'You look angry. Did missing that goal feel bad?', ok: true, why: 'A guess asked as a question lets the child correct you.', reply: 'Everyone saw me miss…' },
        { t: 'Play again tomorrow and you will win.', why: FIX, reply: 'You don’t understand!' },
        { t: 'It is only a game. It is nothing.', why: SMALL, reply: 'It is not nothing!' },
        { t: 'Class, look. Bobo, why are you so angry?', why: CROWD, reply: 'Leave me alone!' }],
      offer: [
        { t: 'Do you want some water, or two quiet minutes here?', ok: true, why: 'Two small choices give the child some control again.', reply: 'Two minutes here, please.' },
        { t: 'Go and say sorry to your team. Now.', why: 'Sorry comes later. A child who is still upset cannot mean it.', reply: 'No!' },
        { t: 'No more games for you this week.', why: 'Punishing a feeling teaches the child to hide it.', reply: 'That is not fair!' }],
      picked: 'Two quiet minutes. Bobo’s shoulders drop.', learnt: 'He looked angry. Inside he was ashamed.' },
    { who: 'Tara', mood: 'quiet', prop: 'move', outside: 'silent', inside: 'lonely',
      clues: { face: 'Her mouth is closed. She does not look up.', body: 'She sits very still and holds her bag.', before: 'Her family moved here. This is her first week.' },
      say: [
        { t: 'A new place can feel lonely. Is it like that for you?', ok: true, why: 'Your guess gives her words, and she may say no.', reply: 'I miss my old friends.' },
        { t: 'Just talk to someone and you will be fine.', why: FIX, reply: '…' },
        { t: 'Everybody is new sometimes. No big deal.', why: SMALL, reply: '…' },
        { t: 'Children, Tara is too shy. Who will talk to her?', why: CROWD, reply: 'Please don’t…' }],
      offer: [
        { t: 'Shall Nim show you round, or shall we do it together?', ok: true, why: 'One friendly person is easier than a whole class.', reply: 'Nim, please.' },
        { t: 'Stand up and tell the class about yourself.', why: 'That is the hardest step, not a small one.', reply: 'I can’t…' },
        { t: 'Sit alone until you feel ready to talk.', why: 'Alone is what hurts her. She needs a way in.', reply: '…' }],
      picked: 'Nim comes over. Tara almost smiles.', learnt: 'She looked silent. Inside she was lonely.' },
    { who: 'Pip', safe: true, mood: 'scared', prop: 'bell', outside: 'very quiet', inside: 'afraid',
      clues: { face: 'She looks down and speaks very softly.', body: 'She holds her bag tight and does not sit.', before: 'The last bell rang. She did not go home.' },
      words: 'Someone at home hurts me. Please don’t tell anyone.',
      say: [
        { t: 'Thank you for telling me. You did the right thing.', ok: true, why: 'She hears that telling was safe, and that you are listening.', reply: 'You are not angry with me?' },
        { t: 'Don’t worry. I promise I will not tell anyone.', why: 'You cannot keep that promise. To keep her safe, another adult must know.', reply: 'So nothing will change…' },
        { t: 'Are you sure? Maybe you did not understand.', why: 'Doubt teaches a child to stop telling. Listen, do not judge.', reply: 'Never mind. Forget it.' },
        { t: 'Tell me everything. Who, when, how many times?', why: 'Many questions can frighten and confuse. A trained person will ask.', reply: 'I… I don’t know…' }],
      offer: [
        { t: 'I must tell our child safety person today. Wait here, or come with me?', ok: true, why: 'You were honest, you act today, and she still has a choice.', reply: 'I will come with you.' },
        { t: 'Let’s wait one week and see if it happens again.', why: 'Waiting can leave a child in danger. Tell the responsible person today.', reply: 'One week…' },
        { t: 'I will go to your house and talk to them myself.', why: 'That can put her in more danger. Tell the school’s responsible person.', reply: 'No, please!' }],
      picked: 'Pip walks with you. Today the right adult will know.', learnt: 'A child may be in danger: listen, no secret, tell today.' },
    { who: 'Nim', mood: 'scared', prop: 'book', outside: 'restless', inside: 'afraid of mistakes',
      clues: { face: 'His eyes move fast. He bites his lip.', body: 'His hands shake and he drops his pencil.', before: 'It is nearly his turn to read aloud.' },
      say: [
        { t: 'Are you worried about reading in front of others?', ok: true, why: 'A question names the fear without pushing him.', reply: 'What if they laugh?' },
        { t: 'Just read fast and it will be over.', why: FIX, reply: 'Now I feel worse…' },
        { t: 'Reading is easy. There is nothing to fear.', why: SMALL, reply: 'Not for me…' },
        { t: 'Look, class, Nim is scared of a little page!', why: CROWD, reply: 'I am not reading!' }],
      offer: [
        { t: 'Read one line to me first, or read with a partner?', ok: true, why: 'He still reads, with a step small enough to try.', reply: 'One line, to you.' },
        { t: 'Stand up and read the whole page now.', why: 'A big step while afraid often ends in tears or silence.', reply: 'I can’t!' },
        { t: 'Fine. You never need to read aloud.', why: 'Skipping it for ever makes the fear grow.', reply: 'So I am bad at it.' }],
      picked: 'Nim reads one line softly. He did it.', learnt: 'He looked restless. Inside he was afraid of mistakes.' },
  ],
  [
    { who: 'Gul', mood: 'tired', prop: 'lunch', outside: 'lazy', inside: 'hungry and tired',
      clues: { face: 'Her eyes keep closing.', body: 'Her head is down on her arms. She holds her tummy.', before: 'She came to school without breakfast.' },
      say: [
        { t: 'You look very tired. Are you hungry too?', ok: true, why: 'You ask before you judge. It is not laziness.', reply: 'I did not eat today.' },
        { t: 'Wash your face and you will wake up.', why: FIX, reply: 'Hmm…' },
        { t: 'We are all tired. It is nothing.', why: SMALL, reply: '…' },
        { t: 'Everyone, see who is sleeping in my class!', why: CROWD, reply: 'I was not sleeping!' }],
      offer: [
        { t: 'Water now, or rest five minutes? Then we find you food.', ok: true, why: 'A hungry child cannot learn well. Meet the need first.', reply: 'Water first, please.' },
        { t: 'Stand at the back so you stay awake.', why: 'Standing does not feed her. It only shames her.', reply: 'My legs hurt…' },
        { t: 'Finish all your work, then you may rest.', why: 'With an empty tummy the work will not go in.', reply: 'I can’t think…' }],
      picked: 'Gul drinks some water. Her eyes open.', learnt: 'She looked lazy. Inside she was hungry and tired.' },
    { who: 'Kiki', safe: true, mood: 'worried', prop: 'shop', outside: 'clingy', inside: 'afraid',
      clues: { face: 'She keeps looking at the door.', body: 'She stays close to you and plays with her sleeve.', before: 'Today she took the long road to school.' },
      words: 'A man at the shop gives me sweets. He says it is our secret.',
      say: [
        { t: 'I am glad you told me. You are not in trouble.', ok: true, why: 'She hears that telling was safe, and that you are listening.', reply: 'He said I would be in trouble.' },
        { t: 'It will be our secret too. I will not tell.', why: 'You cannot keep that promise. To keep her safe, another adult must know.', reply: 'Another secret…' },
        { t: 'He is only being kind. Don’t make stories.', why: 'Doubt teaches a child to stop telling. Listen, do not judge.', reply: 'Never mind…' },
        { t: 'Why did you take sweets from him?', why: 'This blames the child. It is never the child’s fault.', reply: 'It is my fault…' }],
      offer: [
        { t: 'I must tell our child safety person today. Wait here, or come with me?', ok: true, why: 'You were honest, you act today, and she still has a choice.', reply: 'I will stay with you.' },
        { t: 'Just don’t go near that shop again.', why: 'This leaves the child to protect herself. An adult must act today.', reply: 'But he waits outside…' },
        { t: 'I will keep an eye on it for a few weeks.', why: 'Waiting can leave a child in danger. Tell the responsible person today.', reply: 'A few weeks…' }],
      picked: 'Kiki stays beside you. Today the right adult will know.', learnt: 'A child may be in danger: listen, no secret, tell today.' },
    { who: 'Moti', mood: 'angry', prop: 'paper', outside: 'naughty', inside: 'worried he is not good',
      clues: { face: 'His eyebrows are down. His eyes are wet.', body: 'His fists are closed tight.', before: 'He looked at a friend’s drawing, then tore up his own.' },
      say: [
        { t: 'Did you feel your drawing was not good enough?', ok: true, why: 'You look behind the tearing, and you ask.', reply: 'Mine is always bad.' },
        { t: 'Here is new paper. Draw it again.', why: FIX, reply: 'No! It will be bad!' },
        { t: 'It was just a piece of paper.', why: SMALL, reply: 'It was my drawing!' },
        { t: 'Why did you do that? Tell the whole class!', why: CROWD, reply: 'Because I wanted to!' }],
      offer: [
        { t: 'Shall we fix this one with tape, or start one small part?', ok: true, why: 'A small part feels possible. A whole new picture does not.', reply: 'Tape it, please.' },
        { t: 'Pick up every piece and sit outside.', why: 'Tidying can come later. Sending him out leaves the worry inside.', reply: 'I hate drawing!' },
        { t: 'Draw three pictures to make up for it.', why: 'Drawing as punishment makes him fear it more.', reply: 'Never!' }],
      picked: 'You tape it together. Moti takes the crayon.', learnt: 'He looked naughty. Inside he felt he was not good.' },
    { who: 'Sana', mood: 'worried', prop: 'clock', outside: 'not listening', inside: 'worried about home',
      clues: { face: 'She looks at the clock again and again.', body: 'Her foot taps. She cannot sit still.', before: 'Her little brother was ill last night.' },
      say: [
        { t: 'Your mind seems far away. Are you worried about home?', ok: true, why: 'A gentle guess, and she is free to say no.', reply: 'My brother was very hot.' },
        { t: 'Do your sums and you will forget about it.', why: FIX, reply: 'I can’t forget…' },
        { t: 'Children get ill. It is nothing.', why: SMALL, reply: 'You did not see him…' },
        { t: 'Sana! Tell everyone why you are not listening.', why: CROWD, reply: 'Nothing…' }],
      offer: [
        { t: 'Draw him a get-well card, or sit near me and start?', ok: true, why: 'Both steps are small and keep her close to the class.', reply: 'A card for him.' },
        { t: 'Stop thinking about it and pay attention.', why: 'Nobody can stop a worry because they are told to.', reply: 'I am trying…' },
        { t: 'You will stay in at break to finish.', why: 'This punishes worry and takes away her rest.', reply: 'That is not fair…' }],
      picked: 'Sana draws a card. Her foot stops tapping.', learnt: 'She looked like not listening. Inside she was worried.' },
  ],
]

export const ROOM = {
  visits: 'Visits', steps: ['Look', 'Breathe', 'Say', 'Offer'], clue: { face: 'Face', body: 'Body', before: 'Before' },
  come: '{who} has come in. Tap the three clues.', breatheAsk: 'Breathe together. Your calm comes first.', listen: '{who} wants to tell you something.', sayAsk: 'What do you say?', offerAsk: 'What do you offer?',
  hold: 'Hold to breathe in', more: 'Keep holding…', letGo: 'Now let go', out: 'Breathe out…', longer: 'Hold a little longer', count: '{n} of 3 breaths', holdKey: 'Hold the button or the Space key',
  first: 'A child is upset. First look. What you see may not be what is inside.',
  facts: 'Three facts, and no label. “Naughty” or “lazy” would be a guess about the child, not a fact.',
  calm: 'When you breathe slowly, the child can borrow your calm.',
  last: 'Last visit. No help this time.',
  safeNote: 'Write down the child’s own words. Tell only those who must know. If the danger is now, stay with the child.',
  next: 'Go on',
  win4: 'Four children felt safe with you.', winN: '{n} of 4 visits went well.', win0: 'The feelings stayed hidden.',
  newShape: 'You can now become a heart anywhere on the planet.', had: 'What you see may not be what is inside.', need: 'Do two visits well and you can keep the heart shape.',
  row: '{who}: looked {a}, felt {b}', missed: 'A first answer closed the child up.', good: 'Calm first, a gentle guess, a small choice.', goodSafe: 'Listened, kept no secret, acted today.',
  line: 'Look for facts, calm yourself, guess the feeling as a question, then give a small choice. If a child may be in danger, tell your school’s responsible person the same day.',
  tryIt: 'When a child is upset tomorrow, take one slow breath, then ask quietly: “Are you worried, or is it something else?”',
  visitors: 'New visitors', label: 'Breathe',
}
/** the natural reward: a visit is a lantern when no choice closed the child up */
export const lit = (v: Visit, says: number[], offers: number[]) => says.length === 1 && offers.length === 1 && !!v.say[says[0]].ok && !!v.offer[offers[0]].ok

// breathing together: hold to grow the ring, let go to shrink it. Slow or unsure fingers never lose anything.
export const IN = 4, OUT = 4, ENOUGH = 0.55, BREATHS = 3
export interface Air { n: number; size: number; phase: 'wait' | 'in' | 'out'; short: boolean }
export const air = (): Air => ({ n: 0, size: 0, phase: 'wait', short: false })
export function breathe(a: Air, dt: number, holding: boolean): Air {
  if (a.n >= BREATHS) return a
  if (a.phase === 'out') {
    a.size = Math.max(0, a.size - dt / OUT)
    if (a.size === 0 || (holding && a.size < 0.15)) { if (!a.short) a.n++; a.phase = 'wait'; a.size = 0; a.short = false }
    return a
  }
  if (holding) { a.phase = 'in'; a.size = Math.min(1, a.size + dt / IN) } else if (a.phase === 'in') { a.phase = 'out'; a.short = a.size < ENOUGH }
  return a
}
