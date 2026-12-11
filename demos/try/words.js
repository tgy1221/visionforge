// Word lists for the try-it engine (engine.js). Data only: English, Malay and common Malaysian words.

// Dropped from questions and lines before matching.
export const STOP = new Set([
  'a', 'an', 'the', 'is', 'are', 'am', 'was', 'were', 'be', 'been', 'do', 'does', 'did', 'i', 'you', 'your', 'yours', 'we', 'our', 'they',
  'them', 'their', 'he', 'she', 'it', 'its', 'my', 'me', 'us', 'to', 'of', 'in', 'on', 'at', 'for', 'and', 'or', 'but', 'with', 'by',
  'from', 'as', 'this', 'that', 'these', 'those', 'there', 'here', 'what', 'which', 'who', 'whom', 'how', 'can', 'could', 'will', 'would',
  'should', 'may', 'might', 'must', 'have', 'has', 'had', 'any', 'some', 'got', 'get', 'please', 'tell', 'know', 'want', 'need', 'like',
  'just', 'also', 'about', 'so', 'if', 'then', 'than', 'too', 'very', 'much', 'many', 'make', 'all', 'no', 'yes', 'when', 'pm', 'back',
  'still', 'now', 'go', 'come', 'take', 'way', 'one', 's', 't',
  'saya', 'aku', 'awak', 'anda', 'kamu', 'kami', 'kita', 'dia', 'mereka', 'ada', 'tak', 'tidak', 'ke', 'di', 'dan', 'atau', 'untuk', 'utk',
  'yang', 'yg', 'ini', 'itu', 'boleh', 'nak', 'mahu', 'hendak', 'apa', 'bila', 'macam', 'dengan', 'dgn', 'dari', 'daripada', 'pada',
  'kepada', 'la', 'lah', 'kah', 'ka', 'ni', 'tu', 'guna', 'pakai', 'hari', 'dah', 'sudah', 'belum', 'je', 'jer', 'sahaja', 'saja',
  'juga', 'pun', 'balik', 'tolong', 'sila', 'leh', 'ah', 'ya', 'kat',
]);

// A question made only of these (and stop words) is small talk: it gets the prompt.
export const GREETINGS = new Set([
  'hi', 'hello', 'hey', 'hai', 'helo', 'hallo', 'salam', 'assalamualaikum', 'selamat', 'pagi', 'petang', 'malam', 'good', 'morning',
  'afternoon', 'evening', 'night', 'thanks', 'thank', 'tq', 'ty', 'thx', 'terima', 'kasih', 'bye', 'goodbye', 'ok', 'okay', 'cheers',
  'boss', 'bos',
]);

// Days, Monday first, as keys d0..d6. A range ("Wed–Fri", "Isnin hingga Jumaat") counts every day between.
export const DAYS = [
  ['monday', 'mon', 'isnin'],
  ['tuesday', 'tue', 'tues', 'selasa'],
  ['wednesday', 'wed', 'rabu'],
  ['thursday', 'thu', 'thur', 'thurs', 'khamis'],
  ['friday', 'fri', 'jumaat', 'jumat'],
  ['saturday', 'sat', 'sabtu'],
  ['sunday', 'sun', 'ahad'],
];
export const RANGE_WORDS = ['-', '–', '—', 'to', 'until', 'till', 'hingga', 'sampai', 'ke'];
export const EVERY_DAY = /\b(daily|everyday|every day|setiap hari|tiap hari|7 days|seven days)\b/;

const ALL_DAYS = ['d0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6'];

// Synonym groups: each word or phrase maps to one key, or to several ("weekend" is Saturday and Sunday).
// "halal" is its own word: pork-free is a different claim, so it is never grouped with it.
export const GROUPS = [
  ['price', ['price', 'prices', 'pricing', 'cost', 'costs', 'how much', 'berapa', 'harga', 'rm', 'fee', 'fees', 'charge', 'charges',
    'caj', 'yuran', 'rate', 'rates', 'kos', 'ringgit']],
  ['hours', ['open', 'opens', 'opening', 'buka', 'bukak', 'dibuka', 'close', 'closes', 'closed', 'closing', 'tutup', 'ditutup', 'hours',
    'hour', 'jam', 'waktu', 'pukul', 'time', 'what time', 'operating', 'operation']],
  ['where', ['where', 'mana', 'address', 'alamat', 'location', 'located', 'lokasi', 'near', 'nearby', 'dekat', 'direction', 'directions',
    'map', 'find you', 'landmark']],
  ['parking', ['park', 'parking', 'car park', 'letak kereta', 'tempat letak kereta', 'parkir']],
  ['delivery', ['deliver', 'delivers', 'delivery', 'deliveries', 'hantar', 'penghantaran', 'shipping', 'ship', 'postage', 'courier',
    'kurier', 'pos']],
  ['booking', ['book', 'booking', 'bookings', 'reserve', 'reservation', 'appointment', 'appointments', 'tempah', 'tempahan', 'temujanji',
    'janji temu', 'slot']],
  ['pay', ['pay', 'paying', 'payment', 'payments', 'bayar', 'bayaran', 'pembayaran', 'card', 'cards', 'kad', 'cash', 'tunai', 'e wallet',
    'ewallet', 'duitnow', 'transfer', 'online banking', 'qr', 'tng', 'touch n go']],
  ['today', ['today', 'hari ini', 'tonight', 'malam ini']],
  ['tomorrow', ['tomorrow', 'esok', 'besok']],
  ['holiday', ['holiday', 'holidays', 'public holiday', 'public holidays', 'cuti', 'cuti umum']],
  [['d5', 'd6'], ['weekend', 'weekends', 'hujung minggu']],
  [ALL_DAYS, ['daily', 'everyday', 'every day', 'setiap hari', 'tiap hari']],
  [['d0', 'd1', 'd2', 'd3', 'd4'], ['weekday', 'weekdays', 'hari bekerja', 'hari kerja']],
  ['month', ['month', 'months', 'monthly', 'a month', 'per month', 'sebulan', 'bulan', 'bulanan']],
  ['tyre', ['tyre', 'tyres', 'tire', 'tires', 'tayar']],
  ['change', ['change', 'changes', 'tukar', 'replace', 'ganti']],
  ['coffee', ['coffee', 'kopi']],
  ['tea', ['tea', 'teh']],
  ['egg', ['egg', 'eggs', 'telur']],
  ['chicken', ['chicken', 'ayam']],
  ['rice', ['rice', 'nasi']],
  ['noodle', ['noodle', 'noodles', 'mee', 'mi']],
  ['cake', ['cake', 'cakes', 'kek']],
  ['vegetarian', ['vegetarian', 'vegan', 'vege', 'veggie', 'sayur', 'sayuran']],
  ['drink', ['drink', 'drinks', 'minuman', 'beverage', 'beverages']],
  ...DAYS.map((names, i) => [`d${i}`, names]),
];

// Medical and legal questions always go to a person, before the text is searched.
export const MEDICAL_LEGAL = [
  /\bmedicine/, /\bmedication/, /\bubat/, /\bpainkiller/, /\bantibiotic/, /\bdiagnos/, /\bsymptom/, /\bhurt/, /\bpains?\b/, /\bpainful\b/,
  /\bsakit\b/, /\bngilu\b/, /\bbleed/, /\bberdarah\b/, /\bswollen\b/, /\bswell/, /\bbengkak\b/, /\ballerg/, /\balahan\b/, /\bpregnan/,
  /\bhamil\b/, /\bmengandung\b/, /\bdose\b/, /\bdos\b/, /\bprescri/, /\binfect/, /\bfever\b/, /\bdemam\b/, /\bsick\b/,
  /\bsue\b/, /\bsuing\b/, /\bsaman\b/, /\blawyer/, /\bpeguam\b/, /\blegal\b/, /\bcourt\b/, /\bmahkamah\b/,
];
// "Is it safe" is medical only next to a health word ("selamat pagi" is a greeting; "safe to park" is not medical).
export const SAFE = /\b(safe|safely|selamat)\b/;
export const HEALTH = /\b(pregnan\w*|hamil|child|children|kids?|baby|babies|bayi|anak|allerg\w*|alahan|eat|eating|drink|drinking|makan|minum|tooth|teeth|gigi|skin|kulit|health\w*|kesihatan|medical|perubatan)\b/;

// Refunds, complaints and emergencies: the text is searched as usual, and a person is told as well.
export const REFUND = [
  /\brefund/, /\bmoney back\b/, /\bdeposit back\b/, /\b(wang|duit) (balik|semula)\b/, /\bpulang(kan)? (wang|duit)\b/, /\bbayar balik\b/,
  /\bcomplain/, /\baduan\b/, /\bemergenc/, /\bkecemasan\b/,
];

// "Jam" is "o'clock" unless the question is about traffic.
export const TRAFFIC = /\b(traffic|stuck|sesak|jem)\b/;
