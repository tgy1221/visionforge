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
  // Texting: "address pls", "buka x?" ("open or not?"), "kt" for kat.
  'pls', 'plz', 'bro', 'sis', 'kak', 'bang', 'x', 'kt',
  // Filler that customers type and owners rarely do: "kalau lambat kena caj?", "where exactly?", "gear problem fix price".
  'kena', 'kalau', 'kalo', 'klu', 'dulu', 'dlu', 'masuk', 'sorang', 'seorang', 'per', 'exactly', 'problem', 'issue', 'lagi', 'sikit',
  'camne', 'macamana', 'mcm',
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

// Synonym groups: each word or phrase maps to one key, or to several ("weekend" is Saturday and Sunday). Chinese entries are
// character pairs, as the engine reads Chinese ("几点开" holds 几点 and 点开).
// "halal" is its own word: pork-free is a different claim, so it is never grouped with it.
export const GROUPS = [
  ['price', ['price', 'prices', 'pricing', 'cost', 'costs', 'how much', 'berapa', 'brp', 'harga', 'hrg', 'rm', 'fee', 'fees', 'charge',
    'charges', 'caj', 'yuran', 'rate', 'rates', 'kos', 'ringgit', '多少', '价钱', '价格', '几钱', '收费', '费用']],
  // "Today" and "tomorrow" ask about opening hours, not about a thing: "open today?" gets the hours lines.
  ['hours', ['open', 'opens', 'opening', 'buka', 'bukak', 'dibuka', 'close', 'closes', 'closed', 'closing', 'tutup', 'ditutup', 'hours',
    'hour', 'waktu', 'pukul', 'pkl', 'time', 'what time', 'operating', 'operation', 'today', 'hari ini', 'tonight', 'malam ini',
    'tomorrow', 'esok', 'besok', '几点', '营业', '开门', '关门', '时间']],
  // "Jam" is Malay for hour, and also the food: it holds both keys, and the engine drops one for each question.
  [['hours', 'jam'], ['jam']],
  ['where', ['where', 'mana', 'mn', 'address', 'alamat', 'location', 'located', 'lokasi', 'near', 'nearby', 'dekat', 'direction', 'directions',
    'map', 'find you', 'landmark', '地址', '在哪', '哪里', '位置']],
  ['parking', ['park', 'parking', 'car park', 'letak kereta', 'tempat letak kereta', 'parkir']],
  ['delivery', ['deliver', 'delivers', 'delivery', 'deliveries', 'hantar', 'penghantaran', 'shipping', 'ship', 'postage', 'courier',
    'kurier', 'pos']],
  ['booking', ['book', 'booking', 'bookings', 'reserve', 'reservation', 'appointment', 'appointments', 'tempah', 'tempahan', 'temujanji',
    'janji temu', 'slot']],
  ['pay', ['pay', 'paying', 'payment', 'payments', 'bayar', 'bayaran', 'pembayaran', 'card', 'cards', 'kad', 'cash', 'tunai', 'e wallet',
    'ewallet', 'duitnow', 'transfer', 'online banking', 'qr', 'tng', 'touch n go']],
  // "PH" is how owners write public holiday ("Sunday & PH: Closed"); "P.H." reaches the engine as "p h".
  ['holiday', ['holiday', 'holidays', 'public holiday', 'public holidays', 'cuti', 'cuti umum', 'ph', 'p h']],
  [['d5', 'd6'], ['weekend', 'weekends', 'hujung minggu']],
  [ALL_DAYS, ['daily', 'everyday', 'every day', 'setiap hari', 'tiap hari']],
  [['d0', 'd1', 'd2', 'd3', 'd4'], ['weekday', 'weekdays', 'hari bekerja', 'hari kerja']],
  ['tax', ['tax', 'taxes', 'sst', 'gst', 'cukai', 'service tax', 'sales tax']],
  ['month', ['month', 'months', 'monthly', 'a month', 'per month', 'sebulan', 'bulan', 'bulanan', 'bln']],
  ['tyre', ['tyre', 'tyres', 'tire', 'tires', 'tayar']],
  ['change', ['change', 'changes', 'tukar', 'replace', 'ganti']],
  ['coffee', ['coffee', 'kopi']],
  ['tea', ['tea', 'teh']],
  ['iced', ['iced', 'ice', 'ais', 'peng']],
  ['pork', ['pork', 'babi', 'khinzir']],
  ['pickup', ['pickup', 'pick up', 'self pickup', 'self collect', 'collect', 'collection', 'ambil']],
  ['class', ['class', 'classes', 'kelas']],
  ['service', ['service', 'services', 'servicing', 'servis']],
  ['egg', ['egg', 'eggs', 'telur']],
  ['chicken', ['chicken', 'ayam']],
  ['rice', ['rice', 'nasi']],
  ['noodle', ['noodle', 'noodles', 'mee', 'mi']],
  ['cake', ['cake', 'cakes', 'kek']],
  ['vegetarian', ['vegetarian', 'vegan', 'vege', 'veggie', 'sayur', 'sayuran']],
  ['drink', ['drink', 'drinks', 'minuman', 'beverage', 'beverages']],
  // Service and shop nouns from owners' price lists (nouns only: a verb group such as fix/baiki half-matches too many lines).
  ['wash', ['wash', 'washing', 'basuh', 'cuci', 'mencuci']],
  ['engine', ['engine', 'enjin']],
  ['motorcycle', ['motor', 'motorcycle', 'motorbike', 'motosikal']],
  ['screen', ['screen', 'skrin', 'lcd']],
  ['phone', ['phone', 'fon', 'handphone', 'hp', 'telefon', 'smartphone']],
  ['bicycle', ['bike', 'bikes', 'bicycle', 'bicycles', 'basikal']],
  ['free', ['free', 'percuma', 'foc', 'free of charge']],
  ['trial', ['trial', 'percubaan', 'cuba']],
  // Nouns only: "daftar 3 subjek dapat diskaun" is about enrolling, and must not answer "registration fee?" before the fee line.
  ['register', ['registration', 'pendaftaran', 'enrolment', 'enrollment']],
  ['discount', ['discount', 'discounts', 'diskaun', 'potongan']],
  ['subject', ['subject', 'subjects', 'subjek']],
  ['baby', ['baby', 'babies', 'bayi', 'infant']],
  ['balloon', ['balloon', 'balloons', 'belon']],
  ['instalment', ['instalment', 'installment', 'instalments', 'installments', 'ansuran']],
  ['detergent', ['detergent', 'soap', 'sabun', 'pencuci']],
  ['clothes', ['clothes', 'clothing', 'baju', 'pakaian']],
  ['colour', ['colour', 'color', 'colouring', 'coloring', 'warna']],
  ['package', ['package', 'packages', 'pakej']],
  ['briyani', ['briyani', 'biryani', 'beriani']],
  ['women', ['women', 'woman', 'ladies', 'lady', 'wanita', 'perempuan']],
  ['men', ['men', 'man', 'gents', 'lelaki']],
  ['kids', ['kid', 'kids', 'child', 'children', 'kanak', 'budak']],
  ['message', ['message', 'messages', 'mesej']],
  ['people', ['people', 'person', 'pax', 'orang', 'org']],
  ['haircut', ['haircut', 'haircuts', 'gunting rambut', 'potong rambut', 'cut']],
  ['hair', ['hair', 'rambut']],
  // Clinic, bakery, seller and workshop words from the visitor runs.
  ['tooth', ['tooth', 'teeth', 'gigi']],
  ['filling', ['filling', 'fillings', 'tampal', 'tampalan']],
  ['extraction', ['extraction', 'extractions', 'cabut', 'cabutan']],
  ['wisdom', ['wisdom', 'wisdom tooth', 'wisdom teeth', 'gigi bongsu', 'cabut gigi bongsu']],
  ['size', ['size', 'sizes', 'saiz', 'ukuran']],
  ['inch', ['inch', 'inches', 'inci']],
  ['chocolate', ['chocolate', 'choc', 'coklat', 'cokelat']],
  ['pregnancy', ['pregnancy', 'kehamilan']],
  ['test', ['test', 'tests', 'ujian']],
  ['car', ['car', 'cars', 'kereta']],
  ['tow', ['tow', 'towing', 'tunda']],
  ['warranty', ['warranty', 'waranti', 'jaminan']],
  ['aircond', ['aircond', 'aircon', 'air cond', 'air con', 'air conditioner', 'penghawa dingin']],
  ...DAYS.map((names, i) => [`d${i}`, names]),
];

// "Near" asks where in a question, but on a line it is often about other places ("delivery to nearby areas"), so a line
// whose only where word is one of these counts as an address line, not one that says where the business is.
export const NEAR = new Set(['near', 'nearby', 'dekat']);

// On a where or hours question these name the business itself ("where is the salon?", "kedai buka tak?"), not a thing to find,
// so they are not matched: the shop's name line must not beat its address. Folded forms included ("centre" → "centr").
export const PLACE_NOUNS = new Set([
  'kedai', 'shop', 'stor', 'store', 'outlet', 'premis', 'restoran', 'restaurant', 'salon', 'salun', 'klinik', 'clinic', 'farmasi',
  'pharmacy', 'dobi', 'laundry', 'taska', 'tadika', 'pusat', 'centr', 'centre', 'center', 'caf', 'cafe', 'kaf', 'kafe', 'sini', 'situ',
  'plac', 'place', 'tempat', 'bengkel', 'workshop', 'spa', 'studio', 'butik', 'boutique', 'gym', 'court', 'gelanggang', 'homestay',
  'hotel', 'office', 'pejabat', 'premise', 'bakery',
]);

// Parts of a question that name no item, dropped from the question only: "anak saya darjah 5" asks about Std 5, and
// "pukul brp boleh hantar anak?" is about dropping a child off (opening hours), not delivery.
export const QUESTION_FILLER = /\b(?:(?:hantar|drop) (?:anak|budak|kids?|child)(?: (?:saya|aku|i|kami))?|anak (?:saya|aku|i|kami))\b/g;

// Medical and legal questions always go to a person, before the text is searched.
// They run on the question with every non-letter turned into one space. "Ubat gigi" is toothpaste, "pain au chocolat" a pastry,
// a "pain relief massage" a service on a price list, a "pregnancy test kit" or a "blood pressure monitor" a product, a
// "diagnostic scan" a workshop job and a badminton or food court a place, so those stay ordinary questions.
export const MEDICAL_LEGAL = [
  /\bmedicine/, /\bmedication/, /\bubat\b(?! gigi\b)/, /\bpainkiller/, /\bantibiotic/, /\bsymptom/, /\bhurt/,
  /\bpains?\b(?! au\b| relief massages?\b)/, /\bpainful\b/, /\bsakit\b/, /\bngilu\b/, /\bbleed/, /\bberdarah\b/, /\bswollen\b/, /\bswell/, /\bbengkak\b/,
  /\ballerg/, /\balergi/, /过敏/, /\balahan\b/, /\bpregnan(?!cy test (kits?|strips?)\b)/, /\bhamil\b/, /\bmengandung\b/, /\bdose\b/, /\bdos\b/, /\bprescri/, /\binfect/, /\bfever\b/,
  /\bdemam\b/, /\bsick\b/, /\bsue\b/, /\bsuing\b/, /\bsaman\b/, /\blawyer/, /\bpeguam\b/, /\blegal\b/, /\b(to|in) court\b(?! \d)/,
  /\bcourt (case|order|action|summons)\b/, /\bmahkamah\b/,
  // A reading ("my blood pressure 150/95") goes to a person; a check or a monitor for sale does not.
  /(?<!\b(check|cek|semak|ukur|periksa|free)( my)? )\bblood (pressure|sugar)\b(?! (monitors?|machines?|meters?|sets?|checks?|tests?)\b)/,
  /(?<!\b(mesin|alat|meter|cek|check|semak|ukur|periksa) )\btekanan darah\b/, /\bdarah tinggi\b/,
];
// A blood pressure word with a reading in the question ("my BP 160/100", "blood pressure check result 160") goes to a person; the
// engine checks the number (60–299, not an amount such as "BP check RM5").
export const BP_WORD = /\b(bp|blood pressure|tekanan darah)\b|血压/;
// "Diagnose" is medical unless the question is about a machine ("can you diagnose my engine?").
export const DIAGNOSE = /\bdiagnos(e|ed|es|is|ing)\b/;
export const MACHINE = /\b(engine|enjin|car|cars|kereta|motor|motorbike|motosikal|aircond|aircon|gearbox|brakes?|computer|laptop|phone|telefon|machine|mesin|printer|tv)\b/;
// "Is it safe" is medical only within four words of a health word ("safe to park" is not medical), and "selamat" before
// pagi, petang, datang and the like is a greeting.
export const SAFE_WORD = /^(safe|safely|selamat)$/;
export const SELAMAT_GREETING = /^(pagi|petang|malam|siang|tengahari|datang|hari|tinggal|jalan|sejahtera|menjamu|pengantin)$/;
// Treatments count as health words too: "is whitening safe?" is for a person to answer.
export const HEALTH_WORD = new RegExp(`^(${[
  'pregnan\\w*', 'hamil', 'child', 'children', 'kids?', 'baby', 'babies', 'bayi', 'anak', 'allerg\\w*', 'alahan', 'eat', 'eating', 'drink',
  'drinking', 'makan', 'makanan', 'minum', 'tooth', 'teeth', 'gigi', 'skin', 'kulit', 'health\\w*', 'kesihatan', 'medical', 'perubatan',
  'treatments?', 'rawatan', 'procedures?', 'prosedur', 'whitening', 'pemutihan', 'fillings?', 'tampalan', 'braces', 'pendakap', 'scaling',
  'extractions?', 'cabut', 'implants?', 'crowns?', 'veneers?', 'xrays?', 'ray', 'an(a)?esthe\\w*', 'bius', 'injections?', 'suntik\\w*',
  'vaccines?', 'vaksin\\w*', 'laser', 'botox', 'fillers?', 'facials?', 'peels?', 'surgery', 'pembedahan', 'therapy', 'terapi', 'massages?',
  'urut',
].join('|')})$`);

// Refunds, complaints and emergencies: the text is searched as usual, and a person is told as well.
export const REFUND = [
  /\brefund/, /\bmoney back\b/, /\bdeposit back\b/, /\b(wang|duit) (balik|semula)\b/, /\bpulang(kan)? (wang|duit)\b/, /\bbayar balik\b/,
  /\bcomplain/, /\baduan\b/, /\bemergenc/, /\bkecemasan\b/, /\b(tak|tidak) puas hati\b/, /\bganti rugi\b/, /\brosak (balik|semula)\b/,
];
// "Want claim" is a complaint when the question names damage ("scratch after wash, want claim"); "boleh claim insurance?" is not.
export const CLAIM = /\bclaim\b/;
export const DAMAGE = /\b(scratch\w*|calar|rosak|damage\w*|pecah|broke|broken|hilang|lost|kemek|dent\w*)\b/;

// "Jam" is "o'clock" unless the question is about traffic.
export const TRAFFIC = /\b(traffic|stuck|sesak|jem)\b/;
