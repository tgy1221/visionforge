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

// Longest dish name found in the question as whole words.
const dishIn = (raw) =>
  MENU.filter((m) => new RegExp(`\\b${m.name.toLowerCase().replace(/[^a-z0-9 ]/g, '.')}\\b`).test(raw))
    .sort((a, b) => b.name.length - a.name.length)[0];

const money = (id) => rm(MENU.find((m) => m.id === id).price);
const gifts = GIFT_AMOUNTS.map((a) => `RM ${a / 100}`);

const SCRIPT = [
  { keys: ['=hi', '=hello', '=hey', 'salam', 'good morning'], answer: 'Hi! Ask me about opening hours, the menu, ordering ahead or parking.' },
  // Hamper, beans and Kopi Kaki come before dish names: the one-word dish "Kopi" would otherwise answer them.
  {
    keys: ['deliver', 'ship', 'online shop', 'beans', 'hamper', 'cny'],
    answer: `We don't deliver food. Order ahead for pick-up; coffee beans and the ${HAMPER.name} (RM ${HAMPER.price / 100}, ships from ${HAMPER.ships}) ship from the online shop.`,
  },
  {
    keys: ['stamp', 'loyalty', 'reward', 'kopi kaki', '=app'],
    answer: `Kopi Kaki stamps: ${STAMPS.per}, and ${STAMPS.reward}. The demo app is linked in the Kopi Kaki section.`,
  },
  {
    when: (raw) => !!dishIn(raw),
    answer: (raw) => {
      const m = dishIn(raw);
      return `${m.name}: ${rm(m.price)} (example price).`;
    },
  },
  {
    keys: ['nasi lemak'],
    answer: `Nasi lemak telur is ${money('nasi-lemak-telur')} and nasi lemak ayam goreng is ${money('nasi-lemak-ayam')} (example prices). Both are spicy and have egg.`,
  },
  { keys: ['hour', 'open', '=close', '=closes', 'buka', 'tutup', 'pukul', 'what time', 'tuesday'], answer: hoursText },
  { keys: ['parking', 'park', 'car park'], answer: faq('parking') },
  {
    keys: ['where', 'address', 'location', 'near', 'close to', 'find you', 'direction', 'lrt', 'train'],
    answer: `We're at ${STREET}, ${PLACE} (a made-up place for this demo). The LRT stop is a short walk away and the entrance is step-free.`,
  },
  {
    keys: ['order ahead', 'pick up', 'pickup', 'pick-up', 'takeaway', 'take away', 'pre order'],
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
  { keys: ['pet', '=dog', '=dogs', '=cat', '=cats'], answer: faq('pets') },
  { keys: ['pay', 'cash', 'visa', 'wallet', 'ewallet'], answer: faq('payment') },
  { keys: ['reserve', 'queue', 'table', 'booking', '=book', 'waiting'], answer: faq('reserve') },
  { keys: ['cater', 'event', 'party', 'office', 'open house'], answer: faq('catering') },
];

export const PROMPT = 'Ask me about opening hours, the menu, ordering ahead or parking.';
const FALLBACK = "I'm a demo bot with a short script, so I don't know that one. Please email hello@example.com and the café will reply.";

/** The scripted reply to a visitor's question. */
export const reply = makeReply(SCRIPT, { prompt: PROMPT, fallback: FALLBACK });

if (typeof document !== 'undefined') mountChat({ reply, greeting: `Hi! ${PROMPT}` });
