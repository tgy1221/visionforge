import { makeReply, mountChat } from '../chat.js';
import { fmtTime } from '../open-now.js';
import { HOURS, MENU, FAQ, GIFT_AMOUNTS, STAMPS, PLACE, STREET, HAMPER } from './data.js';
import { rm } from './logic.js';

// Demo chatbot for the made-up Kopi Contoh: scripted answers that state only the facts in data.js.
// No AI and no network calls. First matching entry wins.

const faq = (id) => FAQ.find((f) => f.id === id).a;

const hoursText = () => {
  const t = (d) => (HOURS[d] ? `${fmtTime(HOURS[d][0])} – ${fmtTime(HOURS[d][1])}` : 'closed');
  return `We're open Monday ${t(1)}, Tuesday ${t(2)}, Wednesday – Friday ${t(3)}, Saturday – Sunday ${t(6)}.`;
};

// Hyphens read as spaces, so "kopi-o" is "Kopi O" and "onde onde" is "Onde-onde".
const norm = (s) => s.toLowerCase().replace(/-/g, ' ');

// Longest dish name found in the question as whole words.
const dishIn = (raw) => {
  const q = norm(raw);
  return MENU.filter((m) => new RegExp(`\\b${norm(m.name).replace(/[^a-z0-9 ]/g, '.')}\\b`).test(q))
    .sort((a, b) => b.name.length - a.name.length)[0];
};

/** A dish's price, its note and the labels the menu shows on it. */
const dishAnswer = (m) => {
  const labels = [m.veg && 'vegetarian', m.spicy && 'spicy', m.egg && 'egg'].filter(Boolean);
  return `${m.name}: ${rm(m.price)} (example price).${m.note ? ` ${m.note}.` : ''}${labels.length ? ` Marked on the menu: ${labels.join(', ')}.` : ''}`;
};

const money = (id) => rm(MENU.find((m) => m.id === id).price);
const gifts = GIFT_AMOUNTS.map((a) => `RM ${a / 100}`);
const whereText = `We're at ${STREET}, ${PLACE} (a made-up place for this demo). The LRT stop is a short walk away and the entrance is step-free.`;

const SCRIPT = [
  // Hamper, beans and Kopi Kaki come before dish names: the one-word dish "Kopi" would otherwise answer them.
  {
    keys: ['deliver', 'ship', 'online shop', 'beans', 'hamper', 'cny'],
    answer: `Orders on this page are for pick-up: tap "Order ahead" and pay at the counter when you collect. The ${HAMPER.name} (RM ${HAMPER.price / 100}) ships from ${HAMPER.ships}: pre-order it in our online shop ("Shop online" at the top of the page).`,
  },
  {
    keys: ['stamp', 'loyalty', 'reward', 'kopi kaki', '=app'],
    answer: `Kopi Kaki stamps: ${STAMPS.per}, and ${STAMPS.reward}. The demo app is linked in the Kopi Kaki section.`,
  },
  { when: (raw) => !!dishIn(raw), answer: (raw) => dishAnswer(dishIn(raw)) },
  {
    keys: ['nasi lemak'],
    answer: `Nasi lemak telur is ${money('nasi-lemak-telur')} and nasi lemak ayam goreng is ${money('nasi-lemak-ayam')} (example prices). Both are spicy and have egg.`,
  },
  // Parking, "close to" / "near" and "open house" come before opening hours: "close" and "open" would otherwise answer them.
  { keys: ['parking', 'park', 'car park'], answer: faq('parking') },
  { keys: ['close to', 'close by', 'near'], answer: whereText },
  { keys: ['cater', 'open house'], answer: faq('catering') },
  { keys: ['hour', 'open', '=close', '=closes', 'buka', 'tutup', 'pukul', 'what time', 'tuesday'], answer: hoursText },
  { keys: ['where', 'address', 'location', 'find you', 'direction', 'lrt', 'train'], answer: whereText },
  {
    keys: ['order ahead', 'pick up', 'pickup', 'pick-up', 'takeaway', 'take away', 'pre order', 'tapau', 'bungkus'],
    answer: 'Yes. Tap "Order ahead", add what you want, choose a pick-up time (from 20 minutes away) and pay at the counter. Nothing is charged in this demo.',
  },
  { keys: ['gift'], answer: `Gift cards come in ${gifts.slice(0, -1).join(', ')} or ${gifts.at(-1)}, with three designs and your own message. Try it in the Gift cards section.` },
  {
    keys: ['menu', 'price', 'berapa', 'harga', 'how much', 'cost'],
    answer: `The menu has four parts: Kopi & teh, Breakfast, Rice & noodles, and Cakes & kuih. For example, Kopi O is ${money('kopi-o')}, Kaya butter toast is ${money('kaya-toast')} and Curry laksa is ${money('curry-laksa')} (example prices). Ask me about any dish.`,
  },
  {
    keys: ['vegetarian', 'vegan', 'veggie'],
    answer: 'Every drink is vegetarian, and so are the kaya toast, half-boiled eggs, breakfast set, vegetarian fried rice and the cakes and kuih. The menu labels vegetarian, spicy and egg on each dish.',
  },
  { keys: ['pork', 'halal', 'lard', 'muslim', 'kitchen'], answer: faq('kitchen') },
  { keys: ['child', 'kid', 'baby', 'high chair', 'toddler'], answer: faq('children') },
  { keys: ['wifi', 'wi fi', 'laptop', 'internet', 'socket', 'plug'], answer: faq('wifi') },
  { keys: ['=pet', '=pets', '=dog', '=dogs', '=cat', '=cats'], answer: faq('pets') },
  { keys: ['pay', 'cash', 'visa', 'wallet', 'ewallet'], answer: faq('payment') },
  { keys: ['reserv', 'queue', 'table', 'booking', '=book', 'waiting', 'tempah', 'meja'], answer: faq('reserve') },
  { keys: ['event', 'party', 'office'], answer: faq('catering') },
  // A message that is only a Malay day ("isnin?", "hari Ahad macam mana", "sabtu ni buka?") asks about the hours;
  // a day inside another question ("sabtu ada durian?") does not.
  { when: (raw) => DAY_ONLY.test(raw), answer: hoursText },
  // Greetings last, so "Hi, are you open on Tuesday?" answers the question.
  { keys: ['=hi', '=hello', '=hey', 'salam', 'good morning'], answer: 'Hi! Ask me about opening hours, the menu, ordering ahead or parking.' },
];

const DAY_ONLY =
  /^\s*(hari\s+)?(isnin|selasa|rabu|khamis|jumaat|sabtu|ahad)(\s+(ni|ini))?(\s+(buka|bukak|open|macam mana|camne|mcm mana))?\s*\??\s*$/i;

export const PROMPT = 'Ask me about opening hours, the menu, ordering ahead or parking.';
const FALLBACK = "I'm a demo bot with a short script, so I don't know that one. Please email hello@example.com and the café will reply.";

/** The scripted reply to a visitor's question. */
export const reply = makeReply(SCRIPT, { prompt: PROMPT, fallback: FALLBACK });

if (typeof document !== 'undefined') mountChat({ reply, greeting: `Hi! ${PROMPT}` });
