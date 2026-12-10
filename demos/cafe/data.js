// Kopi Contoh (a made-up café): the facts the page, the logic and the chat all agree on.
// Prices are in sen. Everything here is example data for the demo.

// Sun..Sat, [open, close] in minutes after midnight; null = closed.
export const HOURS = [[480, 1200], [450, 1080], null, [450, 1080], [450, 1080], [450, 1080], [480, 1200]];

export const PLACE = 'Taman Contoh, Selangor';
export const STREET = 'Jalan Contoh 3';

export const CATEGORIES = [
  { id: 'drinks', name: 'Kopi & teh' },
  { id: 'breakfast', name: 'Breakfast' },
  { id: 'rice', name: 'Rice & noodles' },
  { id: 'cakes', name: 'Cakes & kuih' },
];

const d = (id, name, price, cat, o = {}) => ({ id, name, price, cat, veg: false, spicy: false, egg: false, ...o });

export const MENU = [
  d('kopi-o', 'Kopi O', 350, 'drinks', { veg: true }),
  d('kopi', 'Kopi', 380, 'drinks', { veg: true }),
  d('kopi-peng', 'Kopi peng', 450, 'drinks', { veg: true }),
  d('iced-teh-tarik', 'Iced teh tarik', 500, 'drinks', { veg: true }),
  d('teh-o-limau', 'Teh O limau', 400, 'drinks', { veg: true }),
  d('flat-white', 'Flat white', 1100, 'drinks', { veg: true }),
  d('kaya-toast', 'Kaya butter toast', 600, 'breakfast', { veg: true, egg: true }),
  d('half-boiled-eggs', 'Half-boiled eggs', 450, 'breakfast', { veg: true, egg: true }),
  d('breakfast-set', 'Breakfast set', 1250, 'breakfast', { veg: true, egg: true, note: 'Kaya toast, two half-boiled eggs and a Kopi O' }),
  d('nasi-lemak-telur', 'Nasi lemak telur', 750, 'breakfast', { spicy: true, egg: true }),
  d('nasi-lemak-ayam', 'Nasi lemak ayam goreng', 1290, 'rice', { spicy: true, egg: true }),
  d('mee-goreng', 'Mee goreng', 950, 'rice', { spicy: true, egg: true }),
  d('curry-laksa', 'Curry laksa', 1350, 'rice', { spicy: true, egg: true }),
  d('veg-fried-rice', 'Vegetarian fried rice', 900, 'rice', { veg: true, egg: true }),
  d('pandan-chiffon', 'Pandan chiffon', 750, 'cakes', { veg: true, egg: true }),
  d('kuih-lapis', 'Kuih lapis', 300, 'cakes', { veg: true, note: '2 pieces' }),
  d('onde-onde', 'Onde-onde', 350, 'cakes', { veg: true, note: '4 pieces' }),
  d('banana-cake', 'Banana cake with gula Melaka', 650, 'cakes', { veg: true, egg: true }),
];

export const HAMPER = { name: 'CNY Kopi Hamper', price: 11800, ships: '12 Jan' };

export const FAQ = [
  { id: 'parking', q: 'Where can I park?', a: `Street parking on ${STREET} and a small car park behind the café. The LRT stop is a short walk away.` },
  { id: 'children', q: 'Are children welcome?', a: 'Yes. We have high chairs, and the kitchen can make small portions on request.' },
  { id: 'wifi', q: 'Is there Wi-Fi, and can I bring a laptop?', a: 'Yes to both. Free Wi-Fi and power sockets along the window bench. At weekend lunch we ask laptop users to share big tables.' },
  { id: 'kitchen', q: 'What is in your kitchen?', a: 'Our kitchen is pork-free: no pork, no lard.' },
  { id: 'pets', q: 'Can I bring my pet?', a: 'Pets are welcome on the patio, on a lead. Not inside.' },
  { id: 'payment', q: 'How can I pay?', a: 'We take cash, cards and e-wallets.' },
  { id: 'reserve', q: 'Do you take reservations?', a: 'On weekdays, email hello@example.com. At weekends, join the walk-in queue on this page and we will call your number. Any day, you can also ask for a table on WhatsApp (demo).' },
  { id: 'catering', q: 'How much notice do you need for catering?', a: 'Please give us at least 3 days for groups up to 50, and a week for more. Send the form on this page or email hello@example.com.' },
];

export const GIFT_AMOUNTS = [2000, 3000, 5000, 10000];
export const GIFT_DESIGNS = ['kopi', 'pandan', 'festive'];

export const STAMPS = { per: '1 stamp for every collected order', reward: '10 stamps = a free Kopi O or Iced teh tarik' };

// A made-up story for this demo.
export const STORY = [
  { year: '1968', text: 'Pak Hamid opens a kopi stall by the market with a charcoal stove and a cloth filter.' },
  { year: '1994', text: 'The stall becomes a small shop on Jalan Contoh 3, with marble tables and kaya made in the back.' },
  { year: '2019', text: 'The family roasts its first batch of beans in-house and adds the flat white.' },
  { year: 'Today', text: 'Three generations, one street, and the same cloth filter hangs behind the counter.' },
];

// Example "how busy" level (0-100) for each hour from 7am to 7pm (index 0 = 7am). Made-up numbers.
export const BUSY = [20, 55, 70, 60, 40, 55, 80, 70, 40, 25, 30, 50, 60];
