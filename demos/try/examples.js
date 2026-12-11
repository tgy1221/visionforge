// Five made-up businesses for the try-it demo, written as an owner would type them in a phone note.
// The café, clinic and workshop keep the facts of their own demos (demos/cafe, demos/clinic, demos/whatsapp).
// Each has five suggested questions: the ones a customer asks, and one the text cannot answer.

export const GENERIC_QUESTIONS = ['What are your opening hours?', 'Where are you?', 'How do I pay?', 'Do you deliver?'];

export const EXAMPLES = [
  {
    id: 'cafe',
    label: 'Café',
    name: 'Kopi Contoh',
    text: `Kopi Contoh, café in Taman Contoh

Drinks:
- Kopi O RM 3.50
- Iced teh tarik RM 5.00
- Flat white RM 11.00

Food:
- Kaya butter toast RM 6.00
- Half-boiled eggs RM 4.50
- Pandan chiffon RM 7.50

Monday 7.30am to 6pm
Tuesday: closed
Wednesday to Friday 7.30am to 6pm
Saturday and Sunday 8am to 8pm

Address: Jalan Contoh 3, Taman Contoh, Selangor
Parking: street parking on Jalan Contoh 3, and a small car park behind the café
Our kitchen is pork-free: no pork, no lard.
We take cash, cards and e-wallets.
Order ahead for pickup on our website.`,
    questions: ['how much is kopi o', 'are you open on tuesday', 'any pork in the food?', 'where to park', 'can I bring my dog?'],
  },
  {
    id: 'clinic',
    label: 'Clinic',
    name: 'Klinik Gigi Contoh',
    text: `Klinik Gigi Contoh, dental clinic in Taman Contoh

Treatments:
- Check-up and cleaning
- Fillings
- Teeth whitening
- Children's dentistry

Our dentists:
- Dr. Aina: family dentistry
- Dr. Wei Ling: children's dentistry
- Dr. Ravi: fillings and whitening

Open Monday to Saturday, 9am to 6pm
Closed on Sundays and public holidays

Book online or at the front desk. New patients welcome.
Toothache or a broken tooth? Tell us when you book and we will try to see you the same day.
We accept most company panels. Ask us about yours when you book.
Address: Jalan Contoh 5, Taman Contoh, Selangor
Parking: street parking on Jalan Contoh, and a small car park behind the clinic`,
    questions: ['are you open on saturday?', 'how do I book?', 'how much is whitening?', 'is there parking?', 'my tooth hurts, what medicine?'],
  },
  {
    id: 'workshop',
    label: 'Workshop',
    name: 'Bengkel Contoh',
    text: `Bengkel Contoh, car service and repairs

Prices for a sedan. Small cars cost a little less, SUVs and MPVs a little more.
- Minor service: RM 170 to 210
- Major service: RM 500 to 620
- Tyre change: RM 220 to 280 a tyre
- Brake pads (front): RM 180 to 240
- Aircond check: RM 60

Open Monday to Saturday, 9am to 6pm. Closed on Sundays.
Walk in for a minor service, or book a slot to skip the queue.
We tell you the price before we start any work.
Address: Jalan Contoh 9, Taman Contoh, Selangor
We take cash, cards and DuitNow.`,
    questions: ['how much is a minor service?', 'berapa tukar tayar?', 'are you open on sunday?', 'can I walk in?', 'do you fix motorbikes?'],
  },
  {
    id: 'tuition',
    label: 'Tuition',
    name: 'Pusat Tuisyen Contoh',
    text: `Pusat Tuisyen Contoh, tuition centre in Taman Contoh

Subjects: Maths, Science, English, Bahasa Melayu
Levels: Year 1 to Form 5

Fees per subject, monthly:
- Year 1 to 6: RM 80
- Form 1 to 3: RM 100
- Form 4 and 5 (SPM): RM 120
4 classes a month, 1.5 hours each.

Class times:
- Weekdays 3pm to 9pm
- Saturday 9am to 1pm
- Closed on Sundays

Small classes, at most 10 students.
Free trial class for new students. Book it with us first.
Address: Jalan Contoh 12, Taman Contoh, Selangor`,
    questions: ['berapa yuran sebulan untuk SPM?', 'what subjects do you have?', 'is there a free trial class?', 'open on saturday?',
      'do you have online classes?'],
  },
  {
    id: 'baker',
    label: 'Home baker',
    name: 'Kek Contoh',
    text: `Kek Contoh, home baker in Taman Contoh

Cakes (1kg / 2kg):
- Pandan gula melaka: RM 75 / RM 140
- Chocolate moist: RM 80 / RM 150
- Burnt cheesecake: RM 95 / RM 180
- Red velvet: RM 85 / RM 160

Order at least 3 days ahead.
Deposit 50%, non-refundable. Pay the rest on pickup.
Pickup from our home in Taman Contoh, 10am to 7pm.
Delivery to Taman Contoh and nearby areas: RM 10. Further areas by arrangement.
Custom writing on the cake is free.`,
    questions: ['how much is the chocolate cake?', 'can I get my deposit back?', 'do you deliver to Taman Contoh?',
      'how many days before must I order?', 'do you sell cupcakes?'],
  },
];
