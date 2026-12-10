// The facts of the made-up "Klinik Gigi Contoh". Pages, booking logic and the chat script all read these.
// Dentists, hours and holidays agree with the WhatsApp clinic demo (a test checks it).

/** hours[getDay()] is null or [openMin, closeMin]. Closed on Sundays. */
export const HOURS = [null, [540, 1080], [540, 1080], [540, 1080], [540, 1080], [540, 1080], [540, 1080]];
export const HOURS_TEXT = 'Monday to Saturday, 9am to 6pm';
export const HOLIDAYS = ['2026-12-25', '2027-01-01', '2027-02-06', '2027-02-07', '2027-02-08'];

export const FRONT_DESK = 'Farah';
export const PLACE = 'Taman Contoh, Selangor (a made-up place for this demo)';
export const PARKING = 'There is street parking on Jalan Contoh and a small car park behind the clinic (made-up for this demo).';
export const PRICE_LINE = 'The dentist tells you the price before any treatment.';

export const DENTISTS = [
  { id: 'aina', name: 'Dr. Aina', does: 'family dentistry', languages: ['BM', 'English'] },
  { id: 'weiling', name: 'Dr. Wei Ling', does: "children's dentistry", languages: ['English', 'BM', '中文'] },
  { id: 'ravi', name: 'Dr. Ravi', does: 'fillings and whitening', languages: ['English', 'BM', 'Tamil'] },
];

const ALL = DENTISTS.map((d) => d.id);

export const TREATMENTS = [
  {
    id: 'checkup',
    name: 'Check-up & cleaning',
    minutes: 45,
    dentists: ALL,
    steps: [
      'The dentist asks about your teeth and any worries.',
      'They look at your teeth and gums.',
      'A hygiene clean removes plaque and stains.',
      'You agree a plan for the next visit, if one is needed.',
    ],
    aftercare: 'Your gums may feel a little tender for a day. Brush gently and keep flossing.',
  },
  {
    id: 'fillings',
    name: 'Fillings',
    minutes: 60,
    dentists: ['aina', 'ravi'],
    steps: [
      'The dentist looks at the tooth and tells you the price.',
      'The area is numbed.',
      'The decayed part is cleaned out.',
      'The filling is placed and shaped to fit your bite.',
    ],
    aftercare: 'Wait until the numbness has gone before you eat, so you do not bite your cheek.',
  },
  {
    id: 'whitening',
    name: 'Whitening consultation',
    minutes: 30,
    dentists: ['ravi'],
    steps: [
      'Dr. Ravi checks that your teeth and gums are healthy.',
      'You look at the shade guide together.',
      'He explains the options and what to expect.',
    ],
    aftercare: 'The dentist explains how to care for your teeth after any whitening you choose.',
  },
  {
    id: 'child',
    name: "Children's check-up",
    minutes: 30,
    dentists: ['weiling'],
    steps: [
      'Dr. Wei Ling says hello and shows your child the chair and the tools.',
      'She counts and looks at your child\'s teeth.',
      'She shows how to brush, in a way a child can follow.',
    ],
    aftercare: 'Help your child brush twice a day, and bring them back for their next check-up.',
  },
  {
    id: 'toothache',
    name: 'Toothache and urgent visits',
    minutes: 30,
    dentists: ALL,
    steps: [
      'Tell us on the form what hurts and for how long.',
      'The first free dentist sees you.',
      'They find the cause and tell you the price before any treatment.',
    ],
    aftercare: 'For a medical emergency, go to the nearest hospital.',
  },
];

export const PANELS = ['Panel Contoh Sdn Bhd', 'Insurans Contoh', 'Kad Kesihatan Contoh', 'Takaful Contoh', 'Jaminan Contoh Berhad'];

export const POLICIES = [
  'Payment by cash, card or online transfer.',
  'More than 15 minutes late may mean a new appointment.',
  "Please give 24 hours' notice to cancel.",
];

export const BRING = ['your IC or passport', 'your panel or insurance card', 'a list of your medicines', 'any old X-rays'];

export const FAQ = [
  { id: 'hours', q: 'When are you open?', a: `We are open ${HOURS_TEXT}. We are closed on Sundays and public holidays.` },
  { id: 'price', q: 'How much does a visit cost?', a: `${PRICE_LINE} Prices depend on what the dentist finds.` },
  { id: 'pay', q: 'How can I pay?', a: POLICIES[0] },
  { id: 'late', q: 'What if I am late?', a: POLICIES[1] },
  { id: 'cancel', q: 'Can I cancel or change my visit?', a: `${POLICIES[2]} You can change or cancel on the Book page.` },
  { id: 'children', q: 'Do you see children?', a: "Yes. Dr. Wei Ling does children's check-ups, and we have a children's corner." },
  { id: 'languages', q: 'Which languages do the dentists speak?', a: DENTISTS.map((d) => `${d.name}: ${d.languages.join(', ')}`).join('. ') + '.' },
  { id: 'parking', q: 'Is there parking?', a: PARKING },
  { id: 'access', q: 'Is the entrance step-free?', a: 'Yes, the entrance is step-free.' },
  { id: 'bring', q: 'What should I bring?', a: `Please bring ${BRING.slice(0, -1).join(', ')} and ${BRING[BRING.length - 1]}.` },
];
