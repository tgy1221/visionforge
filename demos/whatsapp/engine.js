// Chat engine for the WhatsApp assistant demo: scripted, no AI, no network, no clock.
// A business (see businesses.js) is data: facts, keyword intents, answers and step-by-step flows.
// `step` never mutates the chat it is given; it returns a new one plus the bot messages it added.

export const money = (sen) => `RM ${(sen / 100).toFixed(2)}`;
export const rm = (ringgit) => `RM ${ringgit.toLocaleString('en-US')}`;

/** Lowercase, letters and digits only, single spaces, padded with one space each side. */
export const norm = (text) => ` ${String(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;

export const PERSON = { id: 'person', label: 'Talk to a person' };
export const BACK = { id: 'back', label: 'Back to start' };
const PERSON_TEXT = "I've let the team know. Someone will reply here soon.";
export const FALLBACK_TEXT = "I'm a demo with a short script, so I don't know that one. I've passed your message to the team.";
const REASK_TEXT = 'Please pick one of the options below.';
const RESUME_TEXT = 'Back to where we were: pick one of the options below.';
const YES_WORDS = ['yes', 'ok', 'okay', 'ya', 'yup', 'sure', 'confirm', 'boleh', 'betul'];
const NO_WORDS = ['no', 'tak', 'tidak', 'change', 'tukar', 'ubah'];
const HANDBACK_TEXT = "Thanks for waiting. I'm back if you need anything else.";

const menuChoices = (biz) => [...biz.menu, PERSON];

/** The first intent whose keyword starts a word in the text (or whose pattern matches).
 *  Keywords of one or two letters ("hi") must be whole words, so "highway" is not a greeting.
 *  A keyword written "=close" must also be a whole word ("closest" is not "close"). */
const hits = (q, k) => (k.startsWith('=') ? q.includes(` ${k.slice(1)} `) : q.includes(k.length <= 2 ? ` ${k} ` : ` ${k}`));

export function matchIntent(biz, text) {
  const q = norm(text);
  if (!q.trim()) return null;
  const hit = (k) => hits(q, k);
  for (const intent of biz.intents) {
    if (intent.keys.some(hit)) return intent.id;
    if (intent.re?.test(String(text).toLowerCase())) return intent.id;
  }
  return null;
}

/** A new chat: the greeting and the main menu. */
export function start(biz, now) {
  return {
    biz: biz.id,
    log: [{ from: 'bot', text: biz.greeting, at: now }],
    choices: menuChoices(biz),
    flow: null,
    botOn: true,
    person: false,
    records: [],
  };
}

/** person > last record's kind > question (the customer said something) > null. */
export function chatTag(chat) {
  if (chat.person) return 'person';
  if (chat.records.length) return chat.records.at(-1).kind;
  return chat.log.some((m) => m.from === 'customer') ? 'question' : null;
}

export const takeOver = (chat) => ({ ...structuredClone(chat), botOn: false, choices: [] });

export function staffReply(biz, chat, text, now) {
  const c = structuredClone(chat);
  c.log.push({ from: 'staff', who: biz.staff, text, at: now });
  return c;
}

export function handBack(biz, chat, now) {
  const c = structuredClone(chat);
  Object.assign(c, { botOn: true, person: false, flow: null, choices: menuChoices(biz) });
  c.log.push({ from: 'bot', text: HANDBACK_TEXT, at: now });
  return c;
}

/** Take one input ({ choice } or { text }); return the new chat and the bot messages added. */
export function step(biz, chat, input, now) {
  let choice = null;
  if (input.choice !== undefined) {
    choice = chat.choices.find((c) => c.id === input.choice);
    if (!choice || choice.disabled) return { chat, said: [] };
  } else if (!String(input.text ?? '').trim()) {
    return { chat, said: [] };
  }
  const c = structuredClone(chat);
  const before = c.log.length;
  c.log.push({ from: 'customer', text: choice ? choice.label : String(input.text).trim(), at: now });
  if (!c.botOn) return { chat: c, said: [] };
  const bot = (text, extra = {}) => c.log.push({ from: 'bot', text, at: now, ...extra });

  if (choice) {
    if (choice.id === BACK.id) toMenu(biz, c, bot, null);
    else if (c.flow) applyFlowChoice(biz, c, choice, now, bot, null);
    else handleIntent(biz, c, choice.id, now, bot, null);
  } else {
    const text = String(input.text);
    if (c.flow) {
      const typed = typedChoice(biz, c, text) ?? stepWords(biz, c, text);
      const intent = typed ? null : matchIntent(biz, text);
      const info = intent && intent !== PERSON.id && !biz.flows[intent] ? biz.answers[intent] : undefined;
      const takenLabel = typed ? null : takenPick(c, text);
      if (typed) applyFlowChoice(biz, c, typed, now, bot, text);
      else if (takenLabel) bot(`${takenLabel} is taken, please pick another time.`);
      else if (typeof info === 'string') {
        // A side question ("where are you?") gets its answer; the flow and its buttons stay.
        bot(info);
        bot(RESUME_TEXT);
      } else if (intent) {
        c.flow = null;
        handleIntent(biz, c, intent, now, bot, text);
      } else if (c.flow.typing) {
        // We asked the customer to type something (a job number) and this is not it: a person takes over.
        c.person = true;
        toMenu(biz, c, bot, FALLBACK_TEXT);
      } else bot(REASK_TEXT);
    } else {
      // A typed "1" or "2" at the opening menu picks that menu option, like in other numbered lists.
      const n = Number(text.trim());
      const picked = Number.isInteger(n) ? c.choices.filter((x) => x.id !== BACK.id)[n - 1] : null;
      const intent = picked ? picked.id : matchIntent(biz, text);
      if (intent) handleIntent(biz, c, intent, now, bot, text);
      else {
        c.person = true;
        toMenu(biz, c, bot, FALLBACK_TEXT);
      }
    }
  }
  return { chat: c, said: c.log.slice(before + 1) };
}

function toMenu(biz, c, bot, text) {
  c.flow = null;
  c.choices = menuChoices(biz);
  if (text) bot(text);
  else bot('What else can I help with?');
}

function handleIntent(biz, c, id, now, bot, text) {
  if (id === PERSON.id) {
    c.person = true;
    return toMenu(biz, c, bot, PERSON_TEXT);
  }
  if (biz.flows[id]) return startFlow(biz, c, id, now, bot, text);
  const answer = biz.answers[id];
  if (answer === undefined) return toMenu(biz, c, bot, FALLBACK_TEXT);
  if (typeof answer === 'object' && answer.person) c.person = true;
  toMenu(biz, c, bot, typeof answer === 'string' ? answer : answer.text);
}

// ---- Flows ----

const QTY = [1, 2, 3, 4].map((n) => ({ id: String(n), label: String(n) }));
const CONFIRM = [{ id: 'yes', label: 'Yes, confirm' }, { id: 'change', label: 'Change' }];

function startFlow(biz, c, id, now, bot, text) {
  c.flow = { id, i: 0, ctx: {}, sub: null };
  // A typed question that already holds the answer to the first step (e.g. a job number) skips its question.
  const first = currentStep(biz, c.flow);
  const resolved = text && first.freeText ? first.freeText(text, c.flow.ctx) : null;
  const option = resolved && first.options(c.flow.ctx, now).find((x) => x.id === resolved && !x.disabled);
  if (option) {
    c.flow.ctx[first.key] = option.id;
    c.flow.ctx[`${first.key}Label`] = option.label;
    c.flow.i = 1;
  }
  present(biz, c, now, bot);
}

const currentStep = (biz, flow) => biz.flows[flow.id].steps[flow.i];

/** Typed text as one of the current choices: its label, its 1-based number, or the step's own reading. */
function typedChoice(biz, c, text) {
  const enabled = c.choices.filter((x) => !x.disabled);
  const q = norm(text);
  // "Kopi O" matches the button "Kopi O · RM 3.50".
  const byLabel = enabled.find((x) => norm(x.label) === q || norm(x.label.split(' · ')[0]) === q);
  if (byLabel) return byLabel;
  // "2" picks the second option, unless the options are themselves numbers (then the label match above decides).
  // The number counts the list as shown, taken slots included; a taken one cannot be picked.
  const options = c.choices.filter((x) => x.id !== BACK.id);
  const n = Number(text.trim());
  const numericLabels = options.some((x) => /^\d+$/.test(x.label));
  if (!numericLabels && Number.isInteger(n) && n >= 1 && n <= options.length) return options[n - 1].disabled ? null : options[n - 1];
  const s = currentStep(biz, c.flow);
  const id = s.freeText?.(text, c.flow.ctx);
  return id ? enabled.find((x) => x.id === id) ?? null : null;
}

/** The clock time of a taken slot the customer typed (its number in the list, or its time), else null. */
function takenPick(c, text) {
  const options = c.choices.filter((x) => x.id !== BACK.id);
  const n = Number(text.trim());
  const q = norm(text);
  const hit = Number.isInteger(n) && n >= 1 && n <= options.length && !options.some((x) => /^\d+$/.test(x.label))
    ? options[n - 1]
    : options.find((x) => x.disabled && norm(x.label.split(' · ')[0]) === q);
  return hit?.disabled ? hit.label.split(' · ')[0] : null;
}

/** Words the current step understands beyond its buttons: an item's name in a cart
 *  (also while asking how many, to switch item), yes or no at a confirm. */
function stepWords(biz, c, text) {
  const s = currentStep(biz, c.flow);
  const q = norm(text);
  const said = (words) => words.some((w) => q.includes(` ${w} `));
  if (s.kind === 'cart') {
    const item = s.items.find((x) => (x.keys ?? [x.name.toLowerCase()]).some((k) => hits(q, k)));
    return item ? { id: item.id } : null;
  }
  if (s.kind === 'confirm') {
    if (said(NO_WORDS)) return { id: 'change' };
    if (said(YES_WORDS)) return { id: 'yes' };
  }
  return null;
}

/** Ask the current step (skipping steps whose `when` says no), or finish the flow. */
function present(biz, c, now, bot) {
  const flow = biz.flows[c.flow.id];
  while (c.flow.i < flow.steps.length && flow.steps[c.flow.i].when && !flow.steps[c.flow.i].when(c.flow.ctx)) c.flow.i++;
  if (c.flow.i >= flow.steps.length) return finish(biz, c, now, bot);
  const s = flow.steps[c.flow.i];
  const ctx = c.flow.ctx;
  let ask;
  let options;
  if (s.kind === 'cart') {
    const item = s.items.find((x) => x.id === ctx.item);
    if (c.flow.sub === 'qty') {
      ask = `How many ${item.name} (${money(item.price)} each)?`;
      options = QTY;
    } else {
      const cart = ctx.cart ?? [];
      ask = cart.length ? `In your order: ${cartText(s.items, cart)}. Anything else?` : s.ask;
      options = s.items.map((x) => ({ id: x.id, label: `${x.name} · ${money(x.price)}` }));
      if (cart.length) options.push({ id: 'done', label: "That's all" });
    }
  } else if (s.kind === 'confirm') {
    ask = s.ask(ctx, now);
    options = CONFIRM;
  } else {
    ask = typeof s.ask === 'function' ? s.ask(ctx, now) : s.ask;
    options = s.options(ctx, now);
    if (!options.some((x) => !x.disabled)) {
      c.person = true;
      return toMenu(biz, c, bot, "Sorry, nothing is free for that just now. I've passed this to the team.");
    }
  }
  c.choices = [...options, BACK];
  bot(ask);
}

function applyFlowChoice(biz, c, choice, now, bot, text) {
  const s = currentStep(biz, c.flow);
  const ctx = c.flow.ctx;
  // A button that only asks for typing ("Another number") keeps the step and says what to type,
  // unless the customer already typed something the step reads.
  if (choice.again && !(text && s.freeText?.(text, ctx))) {
    c.flow.typing = true;
    return bot(choice.again, { ask: 'type' });
  }
  delete c.flow.typing;
  if (s.kind === 'cart') {
    if (choice.id === 'done') c.flow.i++;
    else if (s.items.some((x) => x.id === choice.id)) {
      ctx.item = choice.id;
      c.flow.sub = 'qty';
    } else {
      const cart = ctx.cart ?? [];
      const line = cart.find((l) => l.id === ctx.item);
      if (line) line.qty += Number(choice.id);
      else cart.push({ id: ctx.item, qty: Number(choice.id) });
      ctx.cart = cart;
      delete ctx.item;
      c.flow.sub = null;
    }
  } else if (s.kind === 'confirm') {
    if (choice.id === 'change') c.flow = { id: c.flow.id, i: 0, ctx: {}, sub: null };
    else c.flow.i++;
  } else {
    ctx[s.key] = choice.id;
    ctx[`${s.key}Label`] = choice.label;
    c.flow.i++;
  }
  present(biz, c, now, bot);
}

function finish(biz, c, now, bot) {
  const result = biz.flows[c.flow.id].done(c.flow.ctx, now, c);
  for (const line of result.say) {
    if (typeof line === 'string') bot(line);
    else bot(line.text, { kind: line.kind, ...(line.href ? { href: line.href } : {}) });
  }
  if (result.record) c.records.push({ ...result.record, at: now });
  if (result.person) c.person = true;
  c.flow = null;
  c.choices = menuChoices(biz);
}

/** "2 × Kopi O, 1 × Kaya butter toast". */
export const cartText = (items, cart) =>
  cart.map((l) => `${l.qty} × ${items.find((x) => x.id === l.id).name}`).join(', ');

/** Cart total in sen. */
export const cartTotal = (items, cart) => cart.reduce((sum, l) => sum + l.qty * items.find((x) => x.id === l.id).price, 0);

// ---- Owner's inbox ----

/** null → "New customer"; { count: 3, noun: 'order', daysAgo: 21 } → "3 past orders, last one 3 weeks ago". */
export function historyText(h) {
  if (!h) return 'New customer';
  const when = h.daysAgo < 14 ? [h.daysAgo, 'day'] : h.daysAgo < 60 ? [Math.floor(h.daysAgo / 7), 'week'] : [Math.floor(h.daysAgo / 30), 'month'];
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return `${plural(h.count, `past ${h.noun}`)}, last one ${plural(...when)} ago`;
}

/** The business's seeded chats as inbox entries: { id, name, ago (minutes), history, chat }. */
export function exampleChats(biz, now) {
  return biz.examples.map((x, i) => {
    const at = new Date(now.getTime() - x.ago * 60000);
    return {
      id: `${biz.id}-${i}`,
      name: x.name,
      ago: x.ago,
      history: x.history ?? null,
      chat: {
        biz: biz.id,
        log: x.log.map(([from, text]) => ({ from, text, at })),
        choices: [],
        flow: null,
        botOn: true,
        person: Boolean(x.person),
        records: x.record ? [{ ...x.record, at }] : [],
      },
    };
  });
}

/** Needs-a-person chats first (the visitor first among them), then the visitor, then the newest. */
export function inbox(visitor, examples) {
  const rank = (x) => [chatTag(x.chat) === 'person' ? 0 : 1, x === visitor ? 0 : 1, x.ago];
  return [visitor, ...examples].sort((a, b) => {
    const [ra, rb] = [rank(a), rank(b)];
    return ra[0] - rb[0] || ra[1] - rb[1] || ra[2] - rb[2];
  });
}

/** Every order and booking across the chats, newest first, with the customer's name. */
export function today(chats) {
  return chats.flatMap((x) => x.chat.records.map((r) => ({ ...r, name: x.name }))).sort((a, b) => b.at - a.at);
}
