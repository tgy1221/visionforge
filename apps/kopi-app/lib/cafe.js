// Kopi Contoh, the made-up café of demos/cafe/. Facts copied from that page (a test checks them).

export const CAFE = { name: 'Kopi Contoh', place: 'Taman Contoh, Selangor', staff: 'Mei, Kopi Contoh team' };

/** Prices in sen. */
export const MENU = [
  { id: 'kopi-o', name: 'Kopi O', price: 350 },
  { id: 'kaya-toast', name: 'Kaya butter toast', price: 600 },
  { id: 'flat-white', name: 'Flat white', price: 1100 },
  { id: 'eggs', name: 'Half-boiled eggs', price: 450 },
  { id: 'chiffon', name: 'Pandan chiffon', price: 750 },
  { id: 'teh-tarik', name: 'Iced teh tarik', price: 500 },
];

/** By getDay() (0 = Sunday): null when closed, else [openMin, closeMin]. */
export const HOURS = [[480, 1200], [450, 1080], null, [450, 1080], [450, 1080], [450, 1080], [480, 1200]];

/** Loyalty (made up for this demo): one stamp per collected order, ten for a free drink. */
export const START_STAMPS = 4;
export const REWARD = { stamps: 10, items: ['kopi-o', 'teh-tarik'] };

/** Example promos the owner might send. */
export const PROMOS = ['Pandan chiffon 20% off this weekend', 'Iced teh tarik is back for the hot season'];

/** The demo's sign-in code, shown on screen (a real app emails it). */
export const CODE = '2468';

export const money = (sen) => `RM ${(sen / 100).toFixed(2)}`;
