// The café's week: chapters, beats, counters, tags and site copy for the growth demo.
// Story days are fixed (ad Monday; search, visit, order Wednesday; pickup Thursday 8:30am;
// news Friday; pickup Saturday 10am) so the closed Tuesday never shows up as "tomorrow".
// `{name}` is replaced with the visitor's own café name by fillName.
// Every beat that changes a counter has an `event` for the owner's Latest box, so it never lags the counters.
// `lang` and `dish` are her taps on the site, which play mode makes by itself (step mode waits for the visitor's).
// `sayWithout3d` is the caption when this browser can't show the 3D menu.

const tag = (text, parts = []) => ({ text, parts });
const festive = { name: 'Festive ad', page: 'ai-ads.html', price: 2500 };
const landing = { name: 'Corporate Landing Page', page: 'small-business.html', price: 1500 };
const menu3d = { name: '3D menu', page: 'interactive-3d.html', price: 5000 };
const whatsapp = { name: 'WhatsApp AI Assistant', page: 'small-business.html', price: 4000 };

export const CAFE = {
  id: 'cafe',
  name: 'Kopi Contoh',
  menu: [
    { id: 'kopi-o', name: 'Kopi O', price: 3.5 },
    { id: 'kaya-toast', name: 'Kaya butter toast', price: 6 },
    { id: 'flat-white', name: 'Flat white', price: 11 },
    { id: 'half-boiled-eggs', name: 'Half-boiled eggs', price: 4.5 },
    { id: 'pandan-chiffon', name: 'Pandan chiffon', price: 7.5 },
    { id: 'iced-teh-tarik', name: 'Iced teh tarik', price: 5 },
  ],
  hours: [
    { day: 'Monday', hours: '7.30am – 6pm' },
    { day: 'Tuesday', hours: 'Closed' },
    { day: 'Wednesday', hours: '7.30am – 6pm' },
    { day: 'Thursday', hours: '7.30am – 6pm' },
    { day: 'Friday', hours: '7.30am – 6pm' },
    { day: 'Saturday', hours: '8am – 8pm' },
    { day: 'Sunday', hours: '8am – 8pm' },
  ],
  site: {
    headline: {
      en: 'Slow coffee. Kaya toast. Good mornings.',
      bm: 'Kopi santai. Roti kaya. Pagi yang tenang.',
      zh: '慢慢喝咖啡，吃咖椰吐司，早晨好心情。',
    },
    menuNames: {
      'kopi-o': { en: 'Kopi O', bm: 'Kopi O', zh: '咖啡乌' },
      'kaya-toast': { en: 'Kaya butter toast', bm: 'Roti bakar kaya mentega', zh: '咖椰牛油烤面包' },
      'flat-white': { en: 'Flat white', bm: 'Flat white', zh: '馥芮白' },
      'half-boiled-eggs': { en: 'Half-boiled eggs', bm: 'Telur separuh masak', zh: '半生熟蛋' },
      'pandan-chiffon': { en: 'Pandan chiffon', bm: 'Kek pandan chiffon', zh: '班兰戚风蛋糕' },
      'iced-teh-tarik': { en: 'Iced teh tarik', bm: 'Teh tarik ais', zh: '冰拉茶' },
    },
  },
  kit: { price: 8800, alone: 13000 },
  chapters: [
    {
      id: 'start', title: 'Start', screen: 'start', tag: null, link: null,
      beats: [{ id: 'intro', ms: 6000, say: 'One week at {name}. Watch a made-up café get seen, found, visited, ordered from and come back to.' }],
    },
    {
      id: 'seen', title: 'Seen', screen: 'feed',
      tag: tag('This step: AI video ad in English, BM and 中文 · RM 2,500 on its own', [festive]),
      link: { href: '../ads/', text: 'See all the ads' },
      beats: [
        { id: 'ad-plays', ms: 5500, say: 'Monday. The café\'s short video ad plays on TikTok, Instagram and Facebook. 1,380 people see it.', set: { seen: 1380 }, event: 'Ad live · 1,380 people saw it today' },
        { id: 'week-reach', ms: 5500, say: 'By the end of the week the ad has reached 2,140 people. The ad budget is paid by the café.', set: { seen: 2140 }, event: 'Ad reach · 2,140 people this week' },
      ],
    },
    {
      id: 'found', title: 'Found', screen: 'listing',
      tag: tag('This step: Google listing set-up · in the Growth Kit'),
      link: null,
      beats: [
        { id: 'search', ms: 6000, say: 'Wednesday. Someone searches "kopi near me". The café\'s Google Business Profile shows hours, photos and directions.', set: { listingViews: 790, directions: 66 }, event: 'Found on Google · 790 listing views · 66 asked for directions' },
        { id: 'website', ms: 5500, say: 'She taps Website.', set: { listingViews: 860, directions: 74 }, event: 'Website tap from your listing · 860 views · 74 asked for directions' },
      ],
    },
    {
      id: 'visits', title: 'Visits', screen: 'site',
      tag: tag('This step: Corporate Landing Page RM 1,500 + 3D menu RM 5,000 · language switch in the Growth Kit', [landing, menu3d]),
      link: { href: '../cafe/', text: 'Open the full café site' },
      beats: [
        { id: 'site-opens', ms: 6000, say: 'The café\'s own site opens. Of those visits, 58% came from the ad, 31% from search and 11% from elsewhere.', set: { visits: 371, fromAd: 58, fromSearch: 31, fromOther: 11 }, event: 'New site visit · 371 this week · 58% from the ad' },
        { id: 'language', ms: 6000, say: 'She switches the language and turns a dish in 3D.', sayWithout3d: 'She switches the language and reads the menu.', set: { visits: 412 }, event: 'Site visits · 412 this week · 58% from the ad', lang: 'bm', dish: 'kaya-toast' },
      ],
    },
    {
      id: 'orders', title: 'Orders', screen: 'chat',
      tag: tag('This step: WhatsApp AI Assistant · RM 4,000', [whatsapp]),
      link: { href: '../whatsapp/#cafe', text: 'Chat with the full assistant' },
      beats: [
        { id: 'ask', ms: 2200, say: 'She asks to order for pickup. The assistant answers at once.', set: { orders: 94, revenue: 1229.5 }, event: 'New chat · answered at once · 94 orders this week' },
        { id: 'pick-toast', ms: 1800, say: 'She picks a dish.', choice: 'Kaya butter toast' },
        { id: 'pick-teh', ms: 1800, say: 'And a drink.', choice: 'Iced teh tarik' },
        { id: 'pick-done', ms: 1600, say: 'Nothing else.', choice: "That's all" },
        { id: 'pick-time', ms: 1800, say: 'Pickup is Thursday morning.', choice: 'Yes, 8:30am' },
        { id: 'confirmed', ms: 2800, say: 'Confirmed. The café sees the order on its phone.', set: { orders: 95, revenue: 1240.5 }, event: 'New order K-1044 · RM 11.00 · pickup Thu 8:30am' },
      ],
    },
    {
      id: 'back', title: 'Comes back', screen: 'comeback',
      tag: tag('This step: come-back messages (Growth Kit) + stamps by the WhatsApp AI Assistant', [whatsapp]),
      link: null,
      beats: [
        { id: 'collected', ms: 3000, say: 'Thursday. Her order is ready and collected. She has 1 stamp. 9 more and her next drink is free.', set: { cameBack: 32 }, event: 'Order K-1044 collected · stamp card started · 32 came back this week' },
        { id: 'news', ms: 3000, say: 'Friday. The café sends this week\'s news to the 210 people who said yes to messages.', set: { newsSent: 210 }, event: 'News sent · to 210 people who said yes' },
        { id: 'save-one', ms: 2200, say: 'She asks for one for Saturday.', choice: 'Yes, save one for Saturday' },
        { id: 'saved', ms: 3000, say: 'Saved for Saturday 10am.', set: { orders: 96, revenue: 1248, cameBack: 33 }, event: 'Order K-1051 · Pandan chiffon · RM 7.50 · Sat 10am' },
      ],
    },
    {
      id: 'reviews', title: 'Reviews', screen: 'review',
      tag: tag('This step: review requests · in the Growth Kit'),
      link: null,
      beats: [
        { id: 'thanks', ms: 6000, say: 'Saturday. Every customer gets a thank-you with a link to review the café on Google.', set: { reviews: 8, rating: 4.8 }, event: 'Review link sent to every customer · 8 reviews this week, average 4.8' },
        { id: 'five-stars', ms: 5500, say: 'She taps 5 stars and writes a line on the listing.', set: { reviews: 9 }, event: 'New review · five stars · 9 reviews, average 4.8' },
      ],
    },
    {
      id: 'week', title: 'The week', screen: 'week', tag: null,
      link: { href: '../../small-business.html#start', text: 'Get this for my business' },
      beats: [{ id: 'summary', ms: 15000, say: 'One week at {name}. These are made-up numbers to show what you would see on your own screen.', event: 'End of the week · 96 orders · RM 1,248.00' }],
    },
  ],
};
