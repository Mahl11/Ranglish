// Free & Robust Translation and Linguistic Analysis Service for Ranglish (Anak Rantau Edition)
// Provides high-accuracy full-sentence Indonesian translation, context-driven emotional tone analysis,
// philosophical psychological insights (maknaFilosofis), and authentic Temen Ngobrol / Anak Jaksel nuances.

import { normalizeToGaulSlang, isSongInput, classifyText, sanitizeEnglishSentence, cleanExampleSentence } from '../utils/textClassifier.js';
import { generateSentencePhonetics } from '../utils/sentenceTranslator.js';
import { normalizePronounsToJaksel } from '../utils/pronounNormalizer.js';
import { generateDynamicRantauNote, generateDynamicMaknaFilosofis } from '../utils/rantauInsightGenerator.js';
import vocab1000 from '../data/vocab1000.json' with { type: 'json' };

export { normalizePronounsToJaksel };

// Specific words/patterns to recognize as unrecognized/gibberish queries
const UNRECOGNIZED_WORDS = new Set(['whirl-winds', 'asdfghjkl']);
const VALID_EN_ID_COGNATES = new Set([
  'hotel', 'menu', 'radio', 'video', 'film', 'bus', 'museum', 'bank',
  'taxi', 'sofa', 'agenda', 'campus', 'studio', 'internet', 'email', 'laptop',
  'tablet', 'pasta', 'pizza', 'burger', 'salad', 'steak', 'yogurt', 'mango',
  'festival', 'drama', 'genre', 'album', 'solo', 'duo', 'trio', 'piano',
  'guitar', 'violin', 'robot', 'laser', 'radar', 'vitamin', 'protein', 'diet',
]);

/**
 * Fetch high-accuracy sentence translation using open endpoints with dual fallback.
 * Backward compatible: returns clean translated string.
 */
export async function fetchLiveTranslation(text) {
  const details = await fetchDualTranslationDetails(text);
  return details.translation;
}

/**
 * STANDAR 1: Cross-verifies translation from both Google Translate GTX and MyMemory API.
 * Returns { translation, confidence, gtx, myMemory } for deep linguistic validation.
 */
export async function fetchDualTranslationDetails(text) {
  const clean = text.trim();
  if (!clean) return { translation: '', confidence: 'low', gtx: '', myMemory: '' };

  // 1. Google Translate GTX endpoint (3000ms timeout)
  const fetchGoogleGTX = async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    try {
      const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=id&dt=t&q=${encodeURIComponent(clean)}`;
      const res = await fetch(gtxUrl, { method: 'GET', signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && Array.isArray(data[0])) {
          const translated = data[0].map(item => item[0]).filter(Boolean).join('');
          if (translated && translated.trim().length > 0) {
            return normalizePronounsToJaksel(translated.trim());
          }
        }
      }
    } catch {
      clearTimeout(timeoutId);
    }
    return '';
  };

  // 2. MyMemory Translation API (3000ms timeout)
  const fetchMyMemory = async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    try {
      const myMemoryUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=en|id`;
      const res = await fetch(myMemoryUrl, { method: 'GET', signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        const text2 = data?.responseData?.translatedText;
        if (text2 && !text2.toLowerCase().includes('mymemory warning')) {
          return normalizePronounsToJaksel(text2.trim());
        }
      }
    } catch {
      clearTimeout(timeoutId);
    }
    return '';
  };

  const [gtxRes, myMemRes] = await Promise.all([fetchGoogleGTX(), fetchMyMemory()]);
  const gtx = gtxRes || '';
  const myMem = myMemRes || '';

  let translation = gtx || myMem || '';
  let confidence = 'low';

  if (gtx && myMem) {
    const gtxNorm = gtx.toLowerCase().trim();
    const myMemNorm = myMem.toLowerCase().trim();
    if (gtxNorm === myMemNorm) {
      confidence = 'high';
      translation = gtx;
    } else {
      const gtxWords = new Set(gtxNorm.split(/\s+/));
      const hasOverlap = myMemNorm.split(/\s+/).some(w => gtxWords.has(w) && w.length > 2);
      if (hasOverlap) {
        confidence = 'high';
        translation = gtx;
      } else {
        confidence = 'medium';
        translation = gtx;
      }
    }
  } else if (gtx || myMem) {
    confidence = 'medium';
  }

  return {
    translation: normalizePronounsToJaksel(translation),
    confidence,
    gtx: normalizePronounsToJaksel(gtx),
    myMemory: normalizePronounsToJaksel(myMem),
  };
}

async function queryGtxSingle(clean, sl = 'auto', tl = 'id', timeoutMs = 4500) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
      sl
    )}&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(clean)}`;
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) return { translated: '', detectedLang: '' };
    const data = await res.json();
    const translated = Array.isArray(data?.[0])
      ? data[0].map((item) => item?.[0]).filter(Boolean).join('').trim()
      : '';
    const detectedLang = typeof data?.[2] === 'string' ? data[2].toLowerCase() : '';
    return { translated, detectedLang };
  } catch {
    clearTimeout(timeoutId);
    return { translated: '', detectedLang: '' };
  }
}

async function queryMyMemoryPair(clean, langpair = 'en|id', timeoutMs = 4500) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      clean
    )}&langpair=${encodeURIComponent(langpair)}`;
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) return '';
    const data = await res.json();
    const txt = data?.responseData?.translatedText || '';
    if (!txt || txt.toLowerCase().includes('mymemory warning')) return '';
    return txt.trim();
  } catch {
    clearTimeout(timeoutId);
    return '';
  }
}

/**
 * Bidirectional live translator with automatic source-language detection (EN <-> ID).
 * Handles single-word Indonesian queries (e.g. "bahagia", "kecewa") that static word lists miss.
 */
export async function fetchBidirectionalTranslation(text, preferIndoToEn = false) {
  const clean = String(text || '').trim();
  if (!clean) {
    return { direction: 'en-id', detectedLang: '', translation: '' };
  }

  const lowerClean = clean.toLowerCase();

  if (preferIndoToEn) {
    const [gtxRes, myMemRes] = await Promise.all([
      queryGtxSingle(clean, 'id', 'en'),
      queryMyMemoryPair(clean, 'id|en'),
    ]);
    const raw =
      (gtxRes.translated && gtxRes.translated.toLowerCase() !== lowerClean && gtxRes.translated) ||
      (myMemRes && myMemRes.toLowerCase() !== lowerClean && myMemRes) ||
      '';
    return {
      direction: 'id-en',
      detectedLang: 'id',
      translation: raw,
    };
  }

  const autoRes = await queryGtxSingle(clean, 'auto', 'id');

  // If Google GTX identifies Indonesian OR echoes back identical text, flip direction to id -> en
  if (
    autoRes.detectedLang === 'id' ||
    autoRes.detectedLang === 'ms' ||
    (autoRes.translated && autoRes.translated.toLowerCase() === lowerClean)
  ) {
    const [gtxEn, myMemEn] = await Promise.all([
      queryGtxSingle(clean, 'id', 'en'),
      queryMyMemoryPair(clean, 'id|en'),
    ]);
    const enCandidate =
      (gtxEn.translated && gtxEn.translated.toLowerCase() !== lowerClean && gtxEn.translated) ||
      (myMemEn && myMemEn.toLowerCase() !== lowerClean && myMemEn) ||
      '';
    if (enCandidate) {
      return {
        direction: 'id-en',
        detectedLang: autoRes.detectedLang || 'id',
        translation: enCandidate,
      };
    }
  }

  if (autoRes.translated && autoRes.translated.toLowerCase() !== lowerClean) {
    return {
      direction: 'en-id',
      detectedLang: autoRes.detectedLang || 'en',
      translation: normalizePronounsToJaksel(autoRes.translated),
    };
  }

  // Fallback to MyMemory en|id if GTX auto lookup failed
  const myMemId = await queryMyMemoryPair(clean, 'en|id');
  if (myMemId && myMemId.toLowerCase() !== lowerClean) {
    return {
      direction: 'en-id',
      detectedLang: 'en',
      translation: normalizePronounsToJaksel(myMemId),
    };
  }

  return {
    direction: 'en-id',
    detectedLang: autoRes.detectedLang || '',
    translation: '',
  };
}

/**
 * Idiom & Phrasal Verb Dictionary with historical etymology,
 * register notes, and verified 3-situation examples.
 */
export const COMMON_IDIOMS = [
  {
    regex: /\bpiece of cake\b/i,
    key: 'piece of cake',
    arti: 'gampang banget / enteng kayak makan kue',
    asalUsul: 'Berasal dari tradisi perlombaan "cakewalk" di abad ke-19, di mana peserta yang menang mendapatkan kue besar dengan usaha yang relatif santai.',
    penjelasan: 'Dipakai buat menggambarkan tugas, pekerjaan, atau ujian yang sangat mudah diselesaikan tanpa hambatan berarti.',
    maknaFilosofis: 'Tbh idiom ini nunjukin mindset percaya diri yang positif. Mengibaratkan rintangan sesederhana menikmati sepotong kue membantu meredakan rasa cemas sebelum memulai tugas berat.',
    situasi: [
      `"Don't stress over tomorrow's quiz; as long as you reviewed the material, it will be a piece of cake." ("Gak usah cemas mikirin kuis besok; selama lu udah ngulang materinya, itu bakal gampang banget.")`,
      `"Fixing this bug turned out to be a piece of cake for our senior engineer." ("Benerin bug ini ternyata enteng banget buat engineer senior kita.")`,
      `"A: 'Can we assemble this desk before lunch?' — B: 'Totally, it's a piece of cake!' (A: 'Bisa gak kita rakit meja ini sebelum makan siang?' — B: 'Bisa banget lah, itu mah enteng kayak makan kue!')"`,
    ]
  },
  {
    regex: /\bbreak a leg\b/i,
    key: 'break a leg',
    arti: 'semoga sukses / selamat tampil (ucapan penyemangat)',
    asalUsul: 'Berasal dari takhayul panggung teater zaman dulu: mengucapkan "good luck" secara langsung dianggap bisa membawa sial, jadi mereka membalikkan ucapannya menjadi "break a leg".',
    penjelasan: 'Ucapan khas sebelum seseorang naik panggung, tampil presentasi, atau ikut audisi penting.',
    maknaFilosofis: 'Honestly, tradisi membalikkan doa ini mencerminkan psikologi manusia yang unik: kadang kita memilih cara yang paradoks untuk meredakan ketegangan mental sebelum menghadapi momen penentuan.',
    situasi: [
      `"I know you've practiced for weeks, so go out there and break a leg!" ("Gw tahu lu udah latihan berminggu-minggu, jadi maju ke panggung dan tampilkan yang terbaik!")`,
      `"Before stepping into the boardroom for his pitch, his team texted: 'Break a leg, mate!'" ("Sebelum masuk ruang rapat buat presentasi proyek, timnya nge-chat: 'Semoga sukses besar, bro!'")`,
      `"She took a deep breath behind the curtains as the director whispered: 'Break a leg!'" ("Dia narik napas panjang di balik tirai panggung pas sutradaranya berbisik: 'Tampil yang memukau ya!'")`,
    ]
  },
  {
    regex: /\bcold turkey\b/i,
    key: 'cold turkey',
    arti: 'berhenti total secara mendadak dari kebiasaan buruk',
    asalUsul: 'Berasal dari deskripsi fisik orang yang berhenti adiksi mendadak: kulitnya merinding dingin dan pucat menyerupai daging kalkun mentah.',
    penjelasan: 'Dipakai saat seseorang menghentikan kebiasaan adiktif (merokok, scrolling medsos, ngopi berlebih) secara langsung 100%, bukan bertahap.',
    maknaFilosofis: 'Secara psikologis, metode "cold turkey" membutuhkan tekad willpower yang luar biasa besar. Ini adalah uji komitmen tertinggi antara kenyamanan instan masa lalu dengan kebebasan masa depan.',
    situasi: [
      `"He realized social media was draining his focus, so he decided to quit cold turkey." ("Dia sadar medsos bikin fokusnya berantakan, jadi dia mutusin buat berhenti total seketika.")`,
      `"Quitting smoking cold turkey isn't easy, but his determination paid off." ("Berhenti ngerokok secara langsung sekaligus itu emang gak gampang, tapi tekad kuatnya beneran membuahkan hasil.")`,
      `"I used to drink five cups of coffee a day until I went cold turkey last month." ("Dulu gw biasa minum lima cangkir kopi sehari sampe akhirnya gw stop total bulan lalu.")`,
    ]
  },
  {
    regex: /\bstick(ing)?\s+around\b/i,
    key: 'stick around',
    arti: 'tetap tinggal / bertahan / nemenin di sini',
    asalUsul: 'Berasal dari bahasa sehari-hari abad ke-19 yang mengibaratkan seseorang yang "menempel" (stick) pada suatu tempat atau lingkaran pertemanan daripada beranjak pergi.',
    penjelasan: 'Dipakai saat lu atau seseorang memilih untuk tetap tinggal di suatu tempat, bertahan dalam situasi sulit, atau terus menemani orang lain.',
    maknaFilosofis: 'Di era serba instan di mana orang gampang pergi saat situasi rumit, "sticking around" adalah wujud loyalitas dan kehadiran nyata yang paling bernilai dalam sebuah hubungan atau perjuangan.',
    situasi: [
      `"Thanks for sticking around when things got really overwhelming." ("Makasih banyak ya udah tetep bertahan nemenin pas situasi bener-bener berat.")`,
      `"Are you planning on sticking around after the event finishes?" ("Lu ada rencana buat tetep nongkrong di sini abis acaranya kelar?")`,
      `"There's no point in sticking around if nobody values what you bring to the table." ("Gak ada gunanya tetep tinggal kalau gak ada yang ngehargain kontribusi lu.")`,
    ]
  },
  {
    regex: /\b(you\s+)?owe\s+yourself\b/i,
    key: 'owe yourself',
    arti: 'berutang pada diri sendiri / berhak memprioritaskan diri sendiri',
    asalUsul: 'Berasal dari konsep psikologi etika modern dan self-compassion yang mengadopsi metafora finansial: jika kita merasa wajib membayar utang kepada orang lain, maka kita memiliki kewajiban moral yang setara untuk memberikan kebaikan, istirahat, dan penghargaan kepada diri kita sendiri.',
    penjelasan: 'Dipakai untuk mengingatkan seseorang yang terlalu memforsir diri atau selalu mementingkan orang lain (people pleaser) agar mulai merawat dan menghargai dirinya sendiri.',
    maknaFilosofis: 'Kita sering merasa bersalah saat beristirahat atau memilih diri sendiri. "Owe yourself" mengingatkan bahwa menghargai diri sendiri bukanlah keegoisan, melainkan prasyarat agar kita tetap waras dan mampu terus melangkah.',
    situasi: [
      `"You owe yourself a good night's sleep after everything you went through today." ("Lu berutang pada diri sendiri tidur yang nyenyak malam ini abis semua yang lu lewatin hari ini.")`,
      `"Stop beating yourself up; you owe yourself some forgiveness." ("Berhenti nyalahin diri sendiri terus; lu berutang maaf dan kebaikan ke diri lu sendiri.")`,
      `"After months of relentless work, she realized she owed herself a long vacation." ("Abis berbulan-bulan kerja tanpa henti, dia sadar kalau dia berutang liburan panjang buat dirinya sendiri.")`,
    ]
  },
  {
    regex: /\bhit the sack\b/i,
    key: 'hit the sack',
    arti: 'pergi tidur / rebahan karena tepar',
    asalUsul: 'Berasal dari zaman dulu ketika kasur tidur rakyat jelata terbuat dari karung goni (sack) yang diisi jerami.',
    penjelasan: 'Slang kasual yang sangat populer saat tubuh sudah kelelahan dan ingin segera tidur.',
    maknaFilosofis: 'Real talk, mengakui bahwa tubuh sudah kelelahan dan butuh istirahat adalah bentuk respek tertinggi pada diri sendiri. Tidur bukan tanda kemalasan, tapi proses recharge energi agar bisa melangkah lebih jauh besok.',
    situasi: [
      `"It's already past midnight and my eyes are heavy, I think I'm gonna hit the sack." ("Udah lewat tengah malam dan mata gw udah berat banget, kayaknya gw mau langsung tidur.")`,
      `"After working overtime to finish the sprint, the whole engineering team was ready to hit the sack." ("Abis lembur nyelesaiin sprint kerjaan, seluruh tim engineer udah siap buat langsung tepar di kasur.")`,
      `"A: 'Wanna play one more game?' — B: 'Nah bro, I have an early meeting tomorrow, time to hit the sack.' (A: 'Mau main satu ronde lagi gak?' — B: 'Gak dulu bro, besok gw ada meeting pagi, waktunya tidur.')"`,
    ]
  },
  {
    regex: /\bunder the weather\b/i,
    key: 'under the weather',
    arti: 'lagi gak enak badan / meriang / kurang fit',
    asalUsul: 'Istilah maritim pelaut zaman dulu: ketika badai menerpa, penumpang yang mabuk laut disuruh turun ke bawah geladak agar terlindung dari cuaca buruk.',
    penjelasan: 'Cara sopan dan natural untuk mengabarkan bahwa kondisi tubuh sedang kurang sehat tanpa harus merinci penyakit.',
    maknaFilosofis: 'Secara sosial, frasa ini mencerminkan kesopanan dalam menjaga batasan privasi medis sembari tetap mengomunikasikan kebutuhan untuk memulihkan diri dengan elegan.',
    situasi: [
      `"I won't be able to make it to lunch today because I'm feeling a bit under the weather." ("Gw kayaknya gak bisa ikut makan siang hari ini karena badan gw lagi agak kurang fit.")`,
      `"She sent a quick email to her manager saying she was under the weather and needed rest." ("Dia ngirim email singkat ke managernya ngabarin kalo dia lagi meriang dan butuh istirahat.")`,
      `"Take some warm tea and rest up; you look a little under the weather today." ("Minum teh hangat terus istirahat gih; muka lu kelihatan agak pucat dan kurang enak badan hari ini.")`,
    ]
  },
  {
    regex: /\bclose call\b/i,
    key: 'close call',
    arti: 'nyaris celaka / tipis banget selamatnya',
    asalUsul: 'Berasal dari dunia wasit olahraga abad ke-19, di mana keputusan yang sangat tipis jaraknya disebut "a close call".',
    penjelasan: 'Digunakan saat seseorang baru saja terhindar dari bahaya atau kegagalan dengan selisih yang sangat tipis.',
    maknaFilosofis: 'Momen "close call" sering kali menjadi wake-up call spiritual: mengingatkan kita betapa rapuhnya garis batas antara keberuntungan dan musibah, dan membuat kita lebih menghargai keselamatan hari ini.',
    situasi: [
      `"The speeding car missed my bike by mere inches—man, that was a close call!" ("Mobil ngebut itu nyaris banget nabrak motor gw selisih beberapa senti—asli, itu tipis banget selamatnya!")`,
      `"We submitted the pitch deck with just two minutes left before deadline, what a close call!" ("Kita submit berkas presentasinya pas sisa dua menit sebelum deadline, beneran deg-degan nyaris telat!")`,
      `"A: 'Did you get caught by the rain?' — B: 'Nope, I made it inside right as it poured, very close call!' (A: 'Lu sempet kehujanan gak?' — B: 'Enggak, pas gw masuk rumah pas hujannya tumpah, tipis banget!')"`,
    ]
  },
  {
    regex: /\b(?:is|are|really)?\s*hard to beat\b/i,
    key: 'hard to beat',
    arti: 'tiada tandingannya / paling juara / gak ada lawan',
    asalUsul: 'Berasal dari dunia kompetisi dan olahraga: jika sesuatu "hard to beat" (sulit dikalahkan), artinya kualitas atau keunggulannya berada di level tertinggi sehingga hampir mustahil mencari tandingan yang lebih baik.',
    penjelasan: 'Dipakai saat kamu ingin memuji sesuatu yang kualitasnya luar biasa mantap, memuaskan, atau tiada duanya—terutama untuk makanan enak, suasana santai, promo hemat, atau pilihan terbaik.',
    maknaFilosofis: 'Idiom ini sering dipakai bukan untuk membandingkan secara sombong, melainkan bentuk apresiasi tulus atas kenikmatan atau momen sederhana yang begitu sempurna sampai susah dicari penggantinya.',
    situasi: [
      `"When it comes to a weekend breakfast, warm fluffy pancakes are really hard to beat." ("Kalo urusan sarapan akhir pekan, pancake hangat yang lembut tuh beneran tiada tandingannya / paling juara.")`,
      `"A hot cup of coffee on a rainy morning is hard to beat." ("Secangkir kopi panas di pagi yang hujan tuh beneran gak ada lawannya.")`,
      `"For that price and quality, this local spot is hard to beat." ("Buat harga dan kualitas segitu, tempat lokal ini susah banget dicari tandingannya.")`,
    ]
  },
  {
    regex: /\blook forward to\b/i,
    key: 'look forward to',
    arti: 'gak sabar nungguin / sangat antusias menanti',
    asalUsul: 'Phrasal verb di mana kata "to" berfungsi sebagai preposisi (sehingga wajib diikuti kata benda atau Verb-ing).',
    penjelasan: 'Frasa ramah dan positif yang lazim dipakai di akhir email maupun obrolan rencana liburan.',
    maknaFilosofis: 'Antisipasi positif terhadap masa depan adalah salah satu pilar kebahagiaan manusia. Memiliki sesuatu yang dinanti-nanti memberikan energi dan harapan untuk melewati hari-hari yang melelahkan.',
    situasi: [
      `"I'm really looking forward to meeting your family this weekend." ("Gw beneran udah gak sabar pengen ketemu keluarga lu akhir pekan ini.")`,
      `"Thank you for the productive interview; I look forward to hearing from you soon." ("Terima kasih atas wawancaranya; gw sangat menantikan kabar baik dari lu segera.")`,
      `"After three months of intense work, the team is looking forward to taking a vacation." ("Abis tiga bulan kerja intens, tim udah gak sabar banget buat liburan yang memuaskan.")`,
    ]
  },
  {
    regex: /\bfigure(?:\s+\w+)?\s+out\b/i,
    key: 'figure out',
    arti: 'mencari jalan keluar / memecahkan atau memahami masalah',
    asalUsul: 'Dari kata "figure" (angka/hitung) di abad ke-19 yang bermakna menghitung kalkulasi matematis sampai menemukan solusinya.',
    penjelasan: 'Sangat sering digunakan saat proses berpikir memecahkan teka-teki, masalah teknis, atau memahami motif seseorang.',
    maknaFilosofis: 'Hidup ini pada dasarnya adalah rangkaian misteri yang perlahan kita pecahkan. Menyadari bahwa kita tidak harus tahu semua jawaban sekarang, tapi percaya bahwa kita akan "figure it out", adalah bentuk kedamaian batin.',
    situasi: [
      `"It took us three hours to figure out why the server kept disconnecting." ("Butuh waktu tiga jam buat kita nemuin kenapa servernya terus-terusan putus koneksi.")`,
      `"Don't worry if things seem confusing right now, we will figure it out together." ("Gak usah panik kalo sekarang kelihatan rumit, kita bakal cari jalan keluarnya bareng-bareng.")`,
      `"A: 'Did you understand his reaction?' — B: 'Honestly, I still can't figure out why he was so upset.' (A: 'Lu ngerti gak kenapa dia bereaksi gitu?' — B: 'Jujur, gw masih belum bisa paham kenapa dia bisa semarah itu.')"`,
    ]
  },
  {
    regex: /\bgive up\b/i,
    key: 'give up',
    arti: 'menyerah / pasrah / berhenti mencoba',
    asalUsul: 'Phrasal verb klasik bahasa Inggris yang melukiskan penyerahan kendali atau penghentian perjuangan.',
    penjelasan: 'Bisa dipakai untuk menyerah dari perjuangan, atau menghentikan kebiasaan.',
    maknaFilosofis: 'Terkadang ada garis tipis antara keteguhan hati yang heroik dan kepasrahan yang bijaksana. Mengetahui kapan harus terus berjuang dan kapan harus melepaskan adalah puncak kedewasaan emosional.',
    situasi: [
      `"No matter how steep the learning curve is, promise me you won't give up." ("Gimanapun susahnya proses belajarnya, janji sama gw lu gak bakal nyerah.")`,
      `"He worked on that application for a year and refused to give up until it launched." ("Dia ngerjain aplikasi itu selama setahun dan nolak buat nyerah sampe beneran berhasil rilis.")`,
      `"A: 'The gym workout is killing me!' — B: 'Push through the last set, don't give up now!' (A: 'Latihan gym-nya bikin remuk badan gw!' — B: 'Kuatkan diri buat set terakhir, jangan nyerah sekarang!')"`,
    ]
  },
  {
    regex: /\bshake(?:\s+\w+)?\s+up\b/i,
    key: 'shake (someone) up',
    arti: 'bikin kaget, terguncang secara emosional, atau goyah ketenangannya',
    asalUsul: 'Metafora dari benda yang dikocok keras sehingga isi di dalamnya goyah dan tidak stabil.',
    penjelasan: 'Dipakai saat ada kejadian mendadak atau kabar mengejutkan yang mengguncang mental/emosi seseorang.',
    maknaFilosofis: 'Guncangan hidup sering kali membongkar ilusi stabilitas yang kita bangun. Walau terasa menakutkan, momen terguncang ini membuka kesempatan untuk menata ulang prioritas hidup yang lebih kokoh.',
    situasi: [
      `"Did you hear the loud thud outside last night? It shook me up a bit." ("Lu denger suara dentuman keras di luar semalem gak? Itu sempet bikin gw kaget dan goyah dikit.")`,
      `"Take a deep breath and stay calm; don't let this sudden news shake you up." ("Tarik napas panjang dan tetep tenang; jangan biarin berita mendadak itu bikin mental lu goyah.")`,
      `"The near-accident really shook him up, but thankfully he walked away uninjured." ("Kejadian nyaris celaka itu beneran bikin dia syok berat, tapi syukurlah dia selamat tanpa luka sedikitpun.")`,
    ]
  },
  {
    regex: /\bspill the beans\b/i,
    key: 'spill the beans',
    arti: 'bocorin rahasia tanpa sengaja',
    asalUsul: 'Berasal dari proses voting rahasia Yunani Kuno: pemilih menjatuhkan kacang ke dalam toples. Jika toplesnya tumpah, hasil rahasia langsung ketahuan sebelum waktunya.',
    penjelasan: 'Slang kasual yang sangat umum saat rahasia atau kejutan terlanjur bocor.',
    maknaFilosofis: 'Menjaga kepercayaan dan rahasia orang lain adalah pondasi integritas dalam persahabatan. Sekali "kacang tertumpah", dibutuhkan waktu lama untuk mengumpulkan kembali rasa percaya yang tercecer.',
    situasi: [
      `"We planned a surprise party for Sarah, but her brother accidentally spilled the beans." ("Kita udah ngerencanain pesta kejutan buat Sarah, tapi kakaknya malah gak sengaja ngebocorin rahasianya.")`,
      `"Don't tell Kevin about the startup idea yet; he's notorious for spilling the beans." ("Jangan cerita ide startup ini ke Kevin dulu; dia terkenal suka ember dan gampang bocorin rahasia.")`,
      `"A: 'How did she find out about the bonus?' — B: 'Someone in HR must have spilled the beans.' (A: 'Kok dia bisa tahu soal bonus itu?' — B: 'Pasti ada orang HR yang gak sengaja bocorin rahasianya.')"`,
    ]
  }
];

/**
 * Helper to detect if translation is just a letter-by-letter echo/transliteration without meaning.
 */
function isTransliterationEcho(text, translation) {
  const t1 = text.toLowerCase().replace(/[^a-z0-9]/g, '');
  const t2 = translation.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!t2 || t1 === t2) return true;
  if (Math.abs(t1.length - t2.length) <= 2 && t1.length > 5) {
    let diff = 0;
    const minLen = Math.min(t1.length, t2.length);
    for (let i = 0; i < minLen; i++) {
      if (t1[i] !== t2[i]) diff++;
    }
    diff += Math.abs(t1.length - t2.length);
    if (diff <= 2) return true;
  }
  return false;
}

const STOPWORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'am', 'was', 'were', 'be', 'been', 'being',
  'to', 'of', 'and', 'in', 'on', 'at', 'by', 'for', 'with', 'about', 'as',
  'into', 'like', 'through', 'after', 'over', 'between', 'out', 'against',
  'during', 'without', 'before', 'under', 'around', 'among', 'that', 'this',
  'these', 'those', 'it', 'its', 'you', 'your', 'i', 'my', 'me', 'we', 'our',
  'us', 'they', 'their', 'them', 'he', 'his', 'him', 'she', 'her', 'hers',
  'do', 'does', 'did', 'have', 'has', 'had', 'will', 'would', 'shall',
  'should', 'can', 'could', 'may', 'might', 'must', 'just', 'so', 'too', 'very'
]);

/**
 * ATURAN MUTLAK MASALAH 3:
 * Validasi apakah kalimat contoh mengandung teks asli user (atau focusPhrase)
 * baik secara verbatim, frasa kontigu 3+ kata, atau minimal 1 kata signifikan unik.
 */
export function validateExampleContainsOriginal(exampleStr, originalText, focusPhrase = null) {
  if (!exampleStr || typeof exampleStr !== 'string') return false;

  // Extract English portion before Indonesian translation in parentheses
  const parenIdx = exampleStr.indexOf('(');
  const englishPart = (parenIdx !== -1 ? exampleStr.slice(0, parenIdx) : exampleStr).toLowerCase();

  // 1. Verbatim check: focusPhrase or originalText directly in English part
  if (focusPhrase && focusPhrase.trim().length > 0) {
    if (englishPart.includes(focusPhrase.toLowerCase().trim())) {
      return true;
    }
  }

  const cleanOriginal = (originalText || '').toLowerCase().trim();
  if (cleanOriginal && englishPart.includes(cleanOriginal)) {
    return true;
  }

  // 2. 3+ word contiguous phrase matching
  const origWords = cleanOriginal.replace(/[^\w\s']/g, '').split(/\s+/).filter(Boolean);
  if (origWords.length >= 3) {
    for (let i = 0; i <= origWords.length - 3; i++) {
      const sub = origWords.slice(i, i + 3).join(' ');
      if (englishPart.includes(sub)) return true;
    }
  }

  // 3. Check for at least ONE significant (longest, non-stopword) word
  const significantWords = origWords
    .map(w => w.replace(/[^\w']/g, ''))
    .filter(w => w.length >= 3 && !STOPWORDS.has(w))
    .sort((a, b) => b.length - a.length);

  if (significantWords.length > 0) {
    const topKeywords = significantWords.slice(0, 3);
    const hasMatch = topKeywords.some(kw => {
      const reg = new RegExp(`\\b${kw}\\b`, 'i');
      return reg.test(englishPart);
    });
    if (hasMatch) return true;
  } else if (origWords.length > 0) {
    // If all words are stopwords (e.g. "when i was your man"), check if any word >= 3 chars appears
    const anyWord = origWords.filter(w => w.length >= 3);
    if (anyWord.some(w => new RegExp(`\\b${w}\\b`, 'i').test(englishPart))) {
      return true;
    }
  }

  return false;
}

/**
/**
 * Validates and sanitizes example inputs (either string or situational context object).
 */
export function validateAndSanitizeExample(exampleInput, originalText, translation, focusPhrase = null) {
  if (!exampleInput) {
    return `"${originalText}" ("${translation}")`;
  }

  // Handle object format: { situasi, en, id }
  if (typeof exampleInput === 'object' && exampleInput !== null) {
    let enText = String(exampleInput.en || exampleInput.sentence || exampleInput.text || '').trim();
    let idText = String(exampleInput.id || exampleInput.arti || exampleInput.translation || '').trim();
    let situasi = String(exampleInput.situasi || exampleInput.context || exampleInput.setting || '').trim();

    if (!enText) {
      return `"${originalText}" ("${translation}")`;
    }

    if (enText.startsWith('"') && enText.endsWith('"') && enText.length > 2) {
      enText = enText.slice(1, -1).trim();
    }

    enText = sanitizeEnglishSentence(enText, originalText, situasi, idText);

    const isGrounded = validateExampleContainsOriginal(enText, originalText, focusPhrase);
    if (!isGrounded) {
      return {
        situasi: situasi || 'Situasi umum',
        en: `"${originalText}"`,
        id: `(${translation})`
      };
    }

    const cleanId = idText.startsWith('(') && idText.endsWith(')')
      ? idText
      : `(${idText.replace(/^\(+|\)+$/g, '').trim()})`;

    return {
      situasi,
      en: enText,
      id: cleanId
    };
  }

  const exampleStr = String(exampleInput).trim();

  // Grounding check
  const isGrounded = validateExampleContainsOriginal(exampleStr, originalText, focusPhrase);
  if (!isGrounded) {
    return `"${originalText}" ("${translation}")`;
  }

  return cleanExampleSentence(exampleStr, originalText);
}

/**
 * In-memory buffer to prevent repetitive template selection across consecutive searches.
 */
const recentTemplateIndices = new Map();

export function pickVariedTemplate(categoryKey, templates, lastUsedIndex = -1) {
  if (!templates || templates.length === 0) return "";
  if (templates.length === 1) return templates[0];

  const lastIndex = recentTemplateIndices.has(categoryKey)
    ? recentTemplateIndices.get(categoryKey)
    : lastUsedIndex;

  const availableIndices = [];
  for (let i = 0; i < templates.length; i++) {
    if (i !== lastIndex) {
      availableIndices.push(i);
    }
  }

  const chosenIndex =
    availableIndices.length > 0
      ? availableIndices[Math.floor(Math.random() * availableIndices.length)]
      : 0;

  recentTemplateIndices.set(categoryKey, chosenIndex);
  return templates[chosenIndex];
}

/**
 * Detect emotional tone of the input sentence.
 * Returns: 'angry_breakup' | 'reflective_philosophical' | 'sad_heartbroken' | 'romantic_love' | 'casual_chill'
 */
export function detectSentenceTone(text, translation) {
  const combined = `${text} ${translation}`.toLowerCase();

  // 1. Angry / Breakup / Betrayal
  if (
    /\b(better\s+off\s+without|better\s+of\s+without|angry\s+towards|angry\s+at|hate\s+you|hate\s+u|liar|cheated|cheat|fight|break\s+up|broke\s+up|toxic|shitty|annoying|leave\s+me\s+alone|fuck|damn|hell|disgusted|marah|kesel|benci|muak|kecewa|putus|jijik|gak\s+butuh|emosi|nyebelin)\b/i.test(
      combined
    )
  ) {
    return 'angry_breakup';
  }

  // 2. Reflective / Philosophical / Deep Monologue / Fate & Destiny
  if (
    /\b(fate|destiny|future|behind|cross(\s+the)?\s+line|hides|unknown|horizon|abyss|purpose|meaning|journey|path|choices?|fear|courage|hesitate|wonder|reflection|whisper|silent|silence|darkness|universe|takdir|nasib|masa\s+depan|melewati\s+batas|merenung|filosofis|makna\s+hidup|arah\s+hidup|batin|perenungan)\b/i.test(
      combined
    )
  ) {
    return 'reflective_philosophical';
  }

  // 3. Sad / Heartbroken / Grief / Longing
  if (
    /\b(cry|crying|tears|broken\s+heart|miss\s+you|miss\s+u|alone|lonely|sad|grief|sorrow|depressed|heartbreak|empty|hurts|pain|sedih|nangis|kehilangan|hampa|patah\s+hati|rindu|sepi|rapuh|kangen|merana)\b/i.test(
      combined
    )
  ) {
    return 'sad_heartbroken';
  }

  // 4. Romantic / Love / Affection / Tender Soul & Light Metaphors
  if (
    /\b(love|sweetheart|darling|forever|crush|kiss|hug|lips|beloved|fall\s+in\s+love|soul|souls|cherish|adore|precious|my\s+world|mean\s+the\s+world|means\s+the\s+world|you\s+mean|in\s+my\s+soul|of\s+my\s+soul|beautiful|sweetest|cinta|sayang|cantik|manis|romantis|baper|naksir|peluk|kekasih|pujaan|jiwaku|hatiku|kesayangan|belahan\s+jiwa)\b/i.test(
      combined
    )
  ) {
    return 'romantic_love';
  }

  return 'casual_chill';
}

/**
 * Extract clean primary definition (stripping multi-option delimiters like commas, slashes, or "atau").
 */
export function getPrimaryMeaning(translation) {
  if (!translation || typeof translation !== 'string') return '';
  const first = translation.split(/[,;\/]|(?:\s+atau\s+)/i)[0].trim();
  return first || translation.trim();
}

/**
 * Detect grammatical part-of-speech for single words to produce natural, contextual sentences.
 * Returns: 'adverb' | 'adjective' | 'verb' | 'noun'
 */
export function detectWordPartOfSpeech(word, translation) {
  const w = (word || '').toLowerCase().trim();
  const t = (translation || '').toLowerCase().trim();

  // 0. Auxiliaries / Be-verbs (must never be treated as nouns)
  const beVerbs = new Set(['be', 'is', 'am', 'are', 'was', 'were', 'been', 'being']);
  const modalAux = new Set([
    'can', 'could', 'will', 'would', 'shall', 'should', 'may', 'might', 'must',
    'do', 'does', 'did', 'have', 'has', 'had'
  ]);
  if (beVerbs.has(w) || modalAux.has(w)) {
    return 'auxiliary';
  }

  // 1. Adverbs (words modifying actions/states)
  const nonAdverbLy = new Set([
    'family', 'friendly', 'lovely', 'lonely', 'silly', 'ugly', 'early', 'holy',
    'daily', 'weekly', 'monthly', 'yearly', 'orderly', 'lively', 'costly'
  ]);
  const isAdverbLy = w.endsWith('ly') && w.length > 3 && !nonAdverbLy.has(w);
  const commonAdverbs = new Set([
    'often', 'seldom', 'never', 'always', 'sometimes', 'soon', 'already',
    'perhaps', 'maybe', 'together', 'abroad', 'anyway', 'somehow', 'well',
    'now', 'then', 'today', 'yesterday', 'tomorrow', 'here', 'there',
    'everywhere', 'nowhere', 'somewhere', 'anywhere', 'too', 'very',
    'quite', 'rather', 'almost', 'nearly', 'fast', 'hard', 'late', 'even'
  ]);
  const isAdverbIndo = /^(dengan|secara|seketika|langsung)\s+/i.test(t);

  if (isAdverbLy || commonAdverbs.has(w) || isAdverbIndo) {
    return 'adverb';
  }

  // 2. Adjectives (words describing characteristics, emotions, qualities)
  const isAdjSuffix = /(?:ful|less|able|ible|ive|ous|ish|ic|al|ent|ant|ary|ory)$/i.test(w) && w.length > 4;
  const commonAdjectives = new Set([
    'good', 'bad', 'happy', 'sad', 'big', 'small', 'hot', 'cold', 'cool', 'warm',
    'new', 'old', 'easy', 'hard', 'soft', 'heavy', 'light', 'dark', 'bright',
    'rich', 'poor', 'safe', 'clean', 'dirty', 'quiet', 'loud', 'calm', 'angry',
    'crazy', 'weird', 'awkward', 'cute', 'sweet', 'nice', 'fine', 'strong', 'weak',
    'sick', 'ill', 'dead', 'alive', 'ready', 'open', 'close', 'sure', 'certain',
    'true', 'false', 'real', 'fake', 'pure', 'raw', 'dry', 'wet', 'deep', 'shallow',
    'wide', 'narrow', 'high', 'low', 'tall', 'short', 'smart', 'dumb', 'stupid',
    'lazy', 'busy', 'free', 'expensive', 'cheap', 'fresh', 'tight', 'loose',
    'proud', 'shy', 'nervous', 'anxious', 'curious', 'urgent', 'jealous', 'generous',
    'stubborn', 'honest', 'patient', 'creative', 'reliable', 'grateful', 'clumsy',
    'relieved', 'exhausted', 'comfortable', 'confused', 'scared', 'tired'
  ]);
  const isAdjIndo = /^(merasa|sangat|terasa|cukup|agak)\s+/i.test(t);

  if (isAdjSuffix || commonAdjectives.has(w) || isAdjIndo) {
    return 'adjective';
  }

  // 3. Verbs (words describing actions, processes)
  const isVerbIndo = /^(me|meng|men|meny|mem|ber|ter(?=[a-z]{4,}))/i.test(t);
  const commonVerbs = new Set([
    'make', 'do', 'go', 'come', 'take', 'give', 'get', 'see', 'look', 'find',
    'think', 'tell', 'ask', 'work', 'seem', 'feel', 'try', 'leave', 'call',
    'keep', 'let', 'begin', 'start', 'help', 'show', 'hear', 'play', 'run',
    'move', 'live', 'believe', 'bring', 'happen', 'write', 'provide', 'sit',
    'stand', 'lose', 'pay', 'meet', 'include', 'continue', 'set', 'learn',
    'change', 'lead', 'understand', 'watch', 'follow', 'stop', 'create', 'speak',
    'read', 'allow', 'add', 'spend', 'grow', 'open', 'walk', 'win', 'offer',
    'remember', 'love', 'consider', 'appear', 'buy', 'wait', 'serve', 'die',
    'send', 'expect', 'build', 'stay', 'fall', 'cut', 'reach', 'kill', 'remain',
    'suggest', 'raise', 'pass', 'sell', 'require', 'report', 'decide', 'pull',
    'manage', 'handle', 'improve', 'solve', 'check', 'protect'
  ]);

  if (isVerbIndo || commonVerbs.has(w)) {
    return 'verb';
  }

  // 4. Nouns (objects, people, abstract ideas)
  return 'noun';
}

/**
 * Generate 6 natural, grammatically correct contextual example sentences for single words.
 * Strictly avoids generic boilerplate / nonsense phrases like "focus on [adverb]"!
 */
export function getSingleWordExamplePool(lower, cleanTranslation) {
  const primary = getPrimaryMeaning(cleanTranslation);
  const pos = detectWordPartOfSpeech(lower, cleanTranslation);

  if (pos === 'auxiliary') {
    if (lower === 'were') {
      return [
        `"Where were you last night? We were looking for you everywhere!" ("Tadi malem lu di mana? Kita nyariin lu ke mana-mana!")`,
        `"They were so happy when they heard the good news." ("Mereka seneng banget pas denger kabar baik itu.")`,
        `"If I were in your position, I would take that opportunity right away." ("Kalo gw ada di posisi lu, gw bakal langsung ambil kesempatan emas itu.")`,
        `"We were just talking about you a minute ago!" ("Kita baru aja ngomongin lu semenit yang lalu!")`,
        `"You were absolutely right about that decision." ("Lu bener-bener tepat soal keputusan yang itu.")`,
        `"Things were quite different back in the day." ("Dulu situasinya cukup beda dibanding sekarang.")`
      ];
    }
    if (lower === 'was') {
      return [
        `"I was at home all day yesterday." ("Kemarin seharian gw di rumah aja.")`,
        `"She was really surprised to see everyone there." ("Dia kaget banget ngeliat semua orang ada di sana.")`,
        `"It was such a memorable experience for all of us." ("Itu pengalaman yang berkesan banget buat kita semua.")`,
        `"He was thinking about moving to a new city." ("Dia sempat kepikiran buat pindah ke kota baru.")`,
        `"I was wondering if you had some free time today." ("Gw sempet mikir barangkali lu ada waktu luang hari ini.")`,
        `"The weather was surprisingly nice this morning." ("Cuacanya tumben seger dan cerah banget tadi pagi.")`
      ];
    }
    if (lower === 'are') {
      return [
        `"Are you ready to head out now?" ("Lu udah siap berangkat sekarang?")`,
        `"We are so grateful for all your support." ("Kita bersyukur banget atas semua dukungan lu.")`,
        `"They are always welcoming to new team members." ("Mereka selalu ramah dan terbuka ke anggota tim baru.")`,
        `"You are one of the most reliable friends I have." ("Lu salah satu temen paling bisa diandelin yang gw punya.")`,
        `"Where are you guys heading this weekend?" ("Kalian akhir pekan ini mau ke mana nih?")`,
        `"These moments are what make life meaningful." ("Momen-momen kayak gini yang bikin hidup jadi bermakna.")`
      ];
    }
    if (lower === 'is') {
      return [
        `"She is always punctual for every single meeting." ("Dia selalu tepat waktu di setiap pertemuan.")`,
        `"Everything is going according to plan so far." ("Sejauh ini semuanya berjalan sesuai rencana.")`,
        `"He is one of the kindest mentors you could ask for." ("Dia salah satu mentor paling baik yang bisa lu harapkan.")`,
        `"This is exactly what we have been looking for." ("Ini bener-bener hal yang udah kita cari-cari dari kemarin.")`,
        `"Patience is key when learning a new skill." ("Kesabaran tuh kunci pas lagi belajar keahlian baru.")`,
        `"Today is going to be a productive day." ("Hari ini bakal jadi hari yang produktif.")`
      ];
    }
    if (lower === 'been') {
      return [
        `"How have you been lately?" ("Gimana kabar lu akhir-akhir ini?")`,
        `"I have been waiting here for almost an hour." ("Gw udah nunggu di sini hampir sejam.")`,
        `"She has been to Bali three times already." ("Dia udah pernah ke Bali tiga kali.")`,
        `"It has been a really long and tiring day." ("Hari ini bener-bener hari yang panjang dan melelahkan.")`,
        `"We have been working together since college." ("Kita udah kerja bareng sejak zaman kuliah.")`,
        `"Where have you been all morning?" ("Dari tadi pagi lu ke mana aja?")`
      ];
    }
    if (lower === 'being') {
      return [
        `"Why are you being so quiet today?" ("Kenapa lu tumben diem banget hari ini?")`,
        `"The car is currently being repaired at the shop." ("Mobilnya lagi dibenerin di bengkel sekarang.")`,
        `"Thank you for being so patient with me." ("Makasih ya udah begitu sabar ngadepin gw.")`,
        `"He was just being playful; don't take it personally." ("Dia cuma lagi becanda kok; jangan dimasukin ke hati ya.")`,
        `"Being honest with yourself is the first step to growing." ("Jujur sama diri sendiri itu langkah awal buat berkembang.")`,
        `"Our new strategy is being tested right now." ("Strategi baru kita lagi diuji coba sekarang.")`
      ];
    }
    return [
      `"You ${lower} definitely give it a try when you have time." ("Lu ${primary} beneran nyobain itu pas lu ada waktu.")`,
      `"We ${lower} always be prepared for unexpected changes." ("Kita ${primary} selalu siap buat perubahan yang gak terduga.")`,
      `"She asked if you ${lower} help her with this task." ("Dia nanya apakah lu ${primary} bantuin dia ngerjain tugas ini.")`,
      `"I think we ${lower} take a short break before continuing." ("Menurut gw kita ${primary} istirahat bentar sebelum lanjut.")`,
      `"They ${lower} understand the situation much better now." ("Mereka ${primary} paham situasinya jauh lebih baik sekarang.")`,
      `"It ${lower} make a huge difference in the long run." ("Hal itu ${primary} bawa perbedaan gede dalam jangka panjang.")`
    ];
  }

  if (pos === 'adverb') {
    return [
      `"Please let me know ${lower} if anything changes." ("Tolong kabarin gw ${primary} ya kalo ada perubahan apa-apa.")`,
      `"She responded ${lower} after reading the urgent message." ("Dia ngebales ${primary} abis baca pesan penting itu.")`,
      `"We need to handle this situation ${lower} before it gets worse." ("Kita harus beresin situasi ini ${primary} sebelum makin parah.")`,
      `"He realized ${lower} that something was completely off." ("Dia nyadar ${primary} kalo ada yang bener-bener janggal.")`,
      `"They decided to leave ${lower} to avoid the heavy rush hour." ("Mereka mutusin buat cabut ${primary} biar gak kejebak macet parah jam pulang.")`,
      `"I will get back to you ${lower} once I finish this task." ("Gw bakal kabarin lu lagi ${primary} begitu kelar tugas ini.")`
    ];
  }

  if (pos === 'adjective') {
    return [
      `"It's really important to stay ${lower} even when things get tough." ("Penting banget buat tetep ${primary} walau situasinya lagi berat.")`,
      `"Everyone could tell that she was feeling pretty ${lower} today." ("Semua orang bisa nangkep kalo dia lagi ngerasa cukup ${primary} hari ini.")`,
      `"Finding a ${lower} solution is our top priority right now." ("Nemu solusi yang ${primary} jadi prioritas utama kita sekarang.")`,
      `"Don't be too ${lower}, just take things one step at a time." ("Jangan terlalu ${primary}, jalanin aja pelan-pelan selangkah demi selangkah.")`,
      `"That was a really ${lower} experience that taught us a lot." ("Itu pengalaman yang bener-bener ${primary} dan ngajarin kita banyak hal.")`,
      `"We really need someone who is ${lower} to handle this project." ("Kita beneran butuh orang yang ${primary} buat nanganin proyek ini.")`
    ];
  }

  if (pos === 'verb') {
    return [
      `"Let's make sure to ${lower} every single detail carefully before moving forward." ("Yuk pastiin kita ${primary} setiap detailnya secara teliti sebelum lanjut.")`,
      `"She tried her best to ${lower} the situation so everyone stayed calm." ("Dia berusaha sebaik mungkin buat ${primary} situasinya biar semua orang tetep tenang.")`,
      `"Can you help me ${lower} this whenever you have some free time?" ("Bisa bantu gw ${primary} ini pas lu lagi ada waktu luang gak?")`,
      `"Take your time if you still need to ${lower} everything step by step." ("Santai aja kalo lu masih perlu ${primary} semuanya tahap demi tahap.")`,
      `"Knowing when to ${lower} makes a huge difference in the outcome." ("Tahu kapan harus ${primary} bawa pengaruh gede banget ke hasil akhirnya.")`,
      `"We need someone who can ${lower} this with full confidence." ("Kita butuh orang yang bisa ${primary} hal ini dengan penuh rasa percaya diri.")`
    ];
  }

  // Noun default
  return [
    `"We should discuss the ${lower} together before making any big move." ("Kita harus rembukan bareng soal ${primary} ini sebelum ambil langkah besar.")`,
    `"Having a solid ${lower} in place will save us a lot of trouble later on." ("Punya ${primary} yang matang bakal nyelametin kita dari banyak ribet ke depannya.")`,
    `"She shared a really thoughtful perspective on that topic earlier." ("Tadi dia ngebagiin sudut pandang yang berbobot banget soal topik itu.")`,
    `"Focusing on the right ${lower} helps everyone stay on the same page." ("Fokus ke ${primary} yang tepat ngebantu semua orang tetep sefrekuensi.")`,
    `"It took a lot of effort, but that ${lower} was totally worth it." ("Emang butuh banyak usaha, tapi ${primary} itu beneran sepadan hasilnya.")`,
    `"A small adjustment to the ${lower} completely improved the workflow." ("Penyesuaian kecil di ${primary} langsung bikin alur kerjanya jauh lebih lancar.")`
  ];
}

/**
 * Regenerate alternative example sentence on-demand for "Kurang Pas? Coba Lagi" button.
 */
export function regenerateAlternativeExample(rawText, cleanTranslation, tone, classifiedType = 'sentence', currentExample = "") {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const words = text.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  const isQuestion =
    text.endsWith('?') ||
    /^(what|why|how|where|when|who|which|whose|whom|is|are|am|was|were|do|does|did|can|could|will|would|should|may|might|have|has|had)\b/i.test(text);

  let pool = [];

  if (classifiedType === 'song') {
    pool = [
      `In everyday conversation, you can naturally use "${text}" when expressing how you feel. (Di obrolan sehari-hari, lu bisa wajar memakai "${text}" pas lagi ngungkapin perasaan lu.)`,
      `Reflecting on that moment, he admitted: "${text}." (Merenungkan momen itu, dia mengakui: "${cleanTranslation}".)`,
      `When speaking from the heart, she whispered: "${text}." (Pas lagi ngomong dari lubuk hati terdalam, dia berbisik: "${cleanTranslation}".)`,
      `You can borrow this line directly: "${text}" to describe what you are going through. (Lu bisa langsung pinjam kalimat "${text}" buat melukiskan apa yang lagi lu alamin.)`,
      `It captures that vulnerable feeling so well: "${text}." (Kalimat ini nangkep perasaan rapuh itu dengan pas: "${cleanTranslation}".)`,
      `Whenever you need words for that exact sentiment, just say: "${text}." (Tiap kali lu butuh kata-kata buat rasa itu, tinggal bilang: "${cleanTranslation}".)`,
    ];
  } else if (classifiedType === 'movie') {
    pool = [
      `In a memorable confrontation, the line hits hard: "${text}." (Di adegan konfrontasi yang membekas, dialog ini kena banget: "${cleanTranslation}".)`,
      `Delivering this line with calm intensity: "${text}." (Nyampein kalimat ini dengan ketegasan yang tenang: "${cleanTranslation}".)`,
      `Just like an iconic scene, you can declare: "${text}." (Persis adegan film legendaris, lu bisa tegasin: "${cleanTranslation}".)`,
      `When words need weight, this line says it all: "${text}." (Pas perkataan butuh bobot mendalam, kalimat ini udah cukup: "${cleanTranslation}".)`,
      `Spoken with quiet confidence: "${text}." (Diucapkan dengan rasa percaya diri yang tenang: "${cleanTranslation}".)`,
      `A classic, impactful line to remember: "${text}." (Kalimat klasik dan berbobot buat diinget: "${cleanTranslation}".)`,
    ];
  } else if (classifiedType === 'word' || wordCount === 1) {
    pool = getSingleWordExamplePool(lower, cleanTranslation);
  } else if (classifiedType === 'phrase') {
    pool = [
      `"Using '${text}' in your conversation sounds very natural." ("Pake frasa '${text}' di obrolan lu kedengeran alami banget.")`,
      `"Finding the right ${text} can make a huge difference in your journey." ("Nemu ${cleanTranslation} yang pas bisa ngebawa perubahan gede di perjalanan lu.")`,
      `"They spent the whole afternoon talking about their ${text}." ("Mereka ngabisin sepanjang sore ngebahas ${cleanTranslation} mereka.")`,
      `"Just trying to manage ${text} better every single day." ("Lagi nyoba nata ${cleanTranslation} biar lebih beres tiap harinya.")`,
      `"In daily communication, you can naturally say: '${text}'" ("Di percakapan sehari-hari, lu bisa dengan alami ngomong: '${cleanTranslation}'")`,
      `"A clear and handy phrase to express ${cleanTranslation}: '${text}'" ("Frasa praktis dan jelas buat nyampein ${cleanTranslation}: '${text}'")`,
    ];
  } else if (isQuestion) {
    pool = [
      `"Pausing for a second, she asked genuinely: '${text}'" ("Sempat terdiam sejenak, dia bertanya dengan tulus: '${cleanTranslation}'")`,
      `"Curious about what was happening, he asked: '${text}'" ("Penasaran sama apa yang lagi terjadi, dia nanya: '${cleanTranslation}'")`,
      `"A straightforward question you can naturally ask: '${text}'" ("Pertanyaan lugas yang bisa lu lontarkan secara alami: '${cleanTranslation}'")`,
      `"To clarify the situation without awkwardness, just ask: '${text}'" ("Biar situasinya jelas tanpa canggung, tinggal tanya: '${cleanTranslation}'")`,
      `"She turned around and wondered aloud: '${text}'" ("Dia noleh dan bertanya-tanya penasaran: '${cleanTranslation}'")`,
      `"In honest conversation, you might ask: '${text}'" ("Di obrolan yang jujur, lu bisa nanya: '${cleanTranslation}'")`,
    ];
  } else if (tone === 'reflective_philosophical') {
    pool = [
      `"Reflecting quietly on what lies ahead, she whispered: '${text}'" ("Merenung tenang soal apa yang menanti di depan, dia berbisik: '${cleanTranslation}'")`,
      `"Standing before an unknown journey, you can say: '${text}'" ("Berdiri di hadapan perjalanan yang belum pasti, lu bisa bilang: '${cleanTranslation}'")`,
      `"In moments of deep personal reflection: '${text}'" ("Di momen perenungan diri yang mendalam: '${cleanTranslation}'")`,
      `"Contemplating the upcoming turn of events, I murmured: '${text}'" ("Merenungkan arah masa depan yang bakal terjadi, gw bergumam: '${cleanTranslation}'")`,
      `"When pondering the path ahead, she said: '${text}'" ("Pas lagi mikirin jalan di depan, dia bilang: '${cleanTranslation}'")`,
      `"Looking into the distance with a quiet heart: '${text}'" ("Menatap ke kejauhan dengan hati yang tenang: '${cleanTranslation}'")`,
    ];
  } else if (tone === 'sad_heartbroken') {
    pool = [
      `"Late at night when everything goes quiet, you might feel: '${text}'" ("Pas larut malam saat suasana hening, lu mungkin ngerasa: '${cleanTranslation}'")`,
      `"Holding back a heavy sigh, she admitted: '${text}'" ("Nahan napas berat, dia ngaku: '${cleanTranslation}'")`,
      `"Whenever old memories resurface, all I can say is: '${text}'" ("Tiap kali memori lama muncul lagi, yang bisa gw bilang cuma: '${cleanTranslation}'")`,
      `"Sitting alone with overwhelming thoughts: '${text}'" ("Duduk sendirian dengan pikiran berkecamuk: '${cleanTranslation}'")`,
      `"It hurts to admit it, but honestly: '${text}'" ("Sakit emang buat ngakuinnya, tapi sejujurnya: '${cleanTranslation}'")`,
      `"In a moment of vulnerability, he confessed: '${text}'" ("Di momen batin lagi rapuh, dia ngaku: '${cleanTranslation}'")`,
    ];
  } else if (tone === 'angry_breakup') {
    pool = [
      `"After thinking it through, I stood my ground and said: '${text}'" ("Abis mikir panjang, gw pasang batasan tegas dan bilang: '${cleanTranslation}'")`,
      `"Looking him right in the eye, she declared: '${text}'" ("Natap langsung ke matanya, dia tegas bilang: '${cleanTranslation}'")`,
      `"Setting a clear boundary once and for all: '${text}'" ("Masang batasan jelas biar beres: '${cleanTranslation}'")`,
      `"Tired of being taken for granted, he blurted out: '${text}'" ("Udah capek disepelein terus, dia langsung ngomong: '${cleanTranslation}'")`,
      `"I refuse to tolerate this any longer: '${text}'" ("Gw nolak buat mentoleransi ini lebih lama lagi: '${cleanTranslation}'")`,
      `"Enough is enough, so I made it clear: '${text}'" ("Cukup ya cukup, jadi gw pertegas: '${cleanTranslation}'")`,
    ];
  } else if (tone === 'romantic_love') {
    pool = [
      `"I don't say sweet things often, but honestly: '${text}'" ("Gw gak sering ngomong manis, tapi beneran deh: '${cleanTranslation}'")`,
      `"Every time I look into your eyes, I think: '${text}'" ("Tiap kali gw natap mata lu, gw mikir: '${cleanTranslation}'")`,
      `"Holding hands quietly under the evening sky: '${text}'" ("Genggaman tangan tenang di bawah langit sore: '${cleanTranslation}'")`,
      `"A genuine reminder of how much you mean to me: '${text}'" ("Pengingat tulus soal betapa berartinya lu buat gw: '${cleanTranslation}'")`,
      `"Softly sharing what has been on my heart: '${text}'" ("Dengan lembut ngungkapin apa yang ada di hati gw: '${cleanTranslation}'")`,
      `"No grand gestures needed, just simple honesty: '${text}'" ("Gak butuh gaya-gayaan berlebihan, cukup kejujuran sederhana: '${cleanTranslation}'")`,
    ];
  } else {
    // 💬 Neutral sentence default: Realistic situational dialogues, never meta-tutorials
    const isCorrelative = /^the\s+(more|less|sooner|harder|longer|better|greater)\b/i.test(text);
    const isFirstPerson = /^(i|we|my|our)\b/i.test(text) || /\b(i'm|i've|i'd|i\s+feel|i\s+think)\b/i.test(text);
    const isSecondPerson = /^(you|your)\b/i.test(text) || /\b(you're|you've|you'd)\b/i.test(text);

    if (isCorrelative) {
      pool = [
        `"The truth is, ${text}, the more complicated things get." ("Kenyataannya, ${cleanTranslation}, situasinya malah makin rumit.")`,
        `"I realized that ${text}, the harder it becomes to find any real clue." ("Gw sadar kalau ${cleanTranslation}, makin susah buat nemu petunjuk jelas.")`,
        `"It felt like chasing shadows; ${text}, the less sense any of this makes." ("Rasanya kayak ngejar bayangan; ${cleanTranslation}, makin gak masuk akal semua ini.")`,
        `"She told me that ${text}, the further away the truth seems." ("Dia bilang ke gw kalau ${cleanTranslation}, kebenarannya malah kelihatan makin jauh.")`,
        `"No matter how fast we move, ${text}, the more exhausted we feel." ("Secepet apapun kita jalan, ${cleanTranslation}, rasanya malah makin capek.")`,
        `"It became obvious that ${text}, the more tension grew between them." ("Makin jelas kalau ${cleanTranslation}, tensi di antara mereka malah makin kerasa.")`,
      ];
    } else if (isFirstPerson) {
      pool = [
        `"Honestly, ${text}, and that's why I need to take a step back." ("Jujur aja, ${cleanTranslation}, dan itu alasannya gw perlu ambil jeda sejenak.")`,
        `"I had to admit that ${text}, even though it wasn't easy to say out loud." ("Gw harus ngakuin kalau ${cleanTranslation}, meskipun gak gampang buat diucapin.")`,
        `"During our discussion, she paused when I said: '${text}.'" ("Pas obrolan kita, dia sempat terdiam waktu gw bilang: '${cleanTranslation}.'")`,
        `"To be completely real with you, ${text}." ("Biar bener-bener jujur sama lu ya, ${cleanTranslation}.")`,
        `"Sitting there in silence, all I could think was: '${text}.'" ("Duduk diam di sana, yang ada di pikiran gw cuma: '${cleanTranslation}.'")`,
        `"I wanted to make sure everyone understood that ${text}." ("Gw pengen pastiin semua orang paham kalau ${cleanTranslation}.")`,
      ];
    } else if (isSecondPerson) {
      pool = [
        `"You can't just expect everything to be fine when ${text}." ("Lu gak bisa cuma ngarepin semuanya baik-baik aja pas ${cleanTranslation}.")`,
        `"I noticed that ${text}, so I wanted to check in on you." ("Gw ngeh kalau ${cleanTranslation}, makanya gw pengen nanyain kabar lu.")`,
        `"Before making any hasty decisions, remember that ${text}." ("Sebelum ambil keputusan gegabah, inget kalau ${cleanTranslation}.")`,
        `"She looked at you and said: '${text},' which changed the whole mood." ("Dia natap lu dan bilang: '${cleanTranslation},' yang langsung ngubah suasana.")`,
        `"It's important to realize that ${text} before it's too late." ("Penting buat sadar kalau ${cleanTranslation} sebelum semuanya terlambat.")`,
        `"They all agreed that ${text} was the main issue here." ("Mereka semua sepakat kalau ${cleanTranslation} emang jadi isu utamanya.")`,
      ];
    } else {
      pool = [
        `"In situations like this, remember that ${text}." ("Di situasi kayak gini, inget kalau ${cleanTranslation}.")`,
        `"It's always worth considering whether ${text} makes sense for our current situation." ("Selalu patut dipertimbangkan apakah ${cleanTranslation} masuk akal buat situasi kita sekarang.")`,
        `"It's pretty clear that ${text} under these circumstances." ("Cukup jelas kalau ${cleanTranslation} di kondisi kayak gini.")`,
        `"She smiled gently and said: '${text}.'" ("Dia senyum tipis terus bilang: '${cleanTranslation}.'")`,
        `"Everyone in the room agreed that ${text}." ("Semua orang di ruangan itu setuju kalau ${cleanTranslation}.")`,
        `"In everyday conversations, you'll often hear: '${text}.'" ("Di obrolan sehari-hari, lu bakal sering denger: '${cleanTranslation}.'")`,
      ];
    }
  }

  // Filter out current example if present
  const available = pool.filter(ex => ex.trim() !== currentExample.trim());
  const selected = available.length > 0
    ? available[Math.floor(Math.random() * available.length)]
    : pool[0];

  return validateAndSanitizeExample(selected, text, cleanTranslation);
}

/**
 * Generate rich, informative, educational analysis for ANY arbitrary sentence, lyric, or dialogue.
 * Satisfies all quality standards:
 * - Standar 1: Cross-verified translation, idiom priority & strict pronoun normalization (gw/lu)
 * - Standar 2: Grammatically correct examples across contextual emotional tones (default 1 example)
 * - Standar 3: Insightful, Temen Ngobrol notes with authentic Jaksel interjections
 * - Standar 4: maknaFilosofis field with emotional/psychological insight
 * - Standar 5: Confidence level tracking ('high' | 'medium' | 'low')
 */
export async function generateRichSentenceAnalysis(rawText, exampleCount = 1, options = {}) {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const phonetics = generateSentencePhonetics(text);

  // 1. Check for known idioms FIRST
  const detectedIdioms = COMMON_IDIOMS.filter(item => item.regex.test(lower));
  const isKnownIdiom = detectedIdioms.length > 0;

  // 2. Fetch dual translation with cross-verification
  const { translation: rawLiveTranslation, confidence: dualConfidence, myMemory: rawMyMem } = await fetchDualTranslationDetails(text);

  const cleanTranslationRaw = normalizePronounsToJaksel(rawLiveTranslation);
  const myMemTranslation = normalizePronounsToJaksel(rawMyMem);

  // VALIDASI B2: Unrecognized words / Echo check / Gibberish
  const isCognate = VALID_EN_ID_COGNATES.has(lower);
  const isMyMemEcho = myMemTranslation && myMemTranslation.toLowerCase().trim() === lower;
  const isEchoOrEmpty =
    !isCognate &&
    (!cleanTranslationRaw ||
      cleanTranslationRaw.trim().length === 0 ||
      cleanTranslationRaw.toLowerCase().trim() === lower ||
      (isMyMemEcho && isTransliterationEcho(lower, cleanTranslationRaw)) ||
      isTransliterationEcho(lower, cleanTranslationRaw) ||
      UNRECOGNIZED_WORDS.has(lower)) &&
    !isKnownIdiom;

  if (isEchoOrEmpty) {
    return {
      arti: 'Waduh, tbh kata/frasa ini belum ke-detect di database gw maupun hasil translate. Coba double check ejaannya ya, atau who knows ini slang yang emang super niche.',
      cara_baca: phonetics || text.toLowerCase(),
      penggunaan: [],
      catatan: 'Kalau ini kata yang beneran valid, coba search lagi dengan ejaan lain, atau kasih kalimat lengkapnya biar AI-nya lebih gampang nangkep konteksnya.',
      confidenceLevel: 'low',
      isUnrecognized: true,
      isInstant: false,
      success: true,
    };
  }

  let cleanTranslation = cleanTranslationRaw;
  let finalConfidence = dualConfidence;

  if (isKnownIdiom) {
    cleanTranslation = detectedIdioms[0].arti;
    finalConfidence = 'high';
  }

  // Determine classifiedType (MASALAH 2 POIN 1: gunakan classifiedType dari caller jika tersedia)
  const classification = classifyText(text, options);
  const classifiedType = options?.classifiedType || classification.type;

  let tone = detectSentenceTone(text, cleanTranslation);

  // 3. Grammatical structure & input shape classification
  const words = text.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  const isQuestion =
    text.endsWith('?') ||
    /^(what|why|how|where|when|who|which|whose|whom|is|are|am|was|were|do|does|did|can|could|will|would|should|may|might|have|has|had)\b/i.test(text);

  const isActionOrImperative =
    /^(please\s+)?(hug|help|tell|let|make|give|take|call|listen|look|wait|stop|try|come|go|bring|show|ask|remember|forget|keep|hold|send|check|find|leave|stand|wake|run)\b/i.test(text);

  // Self-check safeguard: Ensure romantic/intimate words trigger romantic_love
  const hasRomanticWords =
    /\b(soul|souls|light|lights|heart|hearts|love|darling|sweet|cinta|sayang|jiwa|hatiku|belahan\s+jiwa|mean\s+the\s+world|my\s+world|shine|glow)\b/i.test(
      text
    ) ||
    /\b(cinta|sayang|jiwa|hati|terang|belahan\s+jiwa)\b/i.test(cleanTranslation);

  if (
    tone !== 'angry_breakup' &&
    tone !== 'reflective_philosophical' &&
    tone !== 'sad_heartbroken' &&
    hasRomanticWords
  ) {
    tone = 'romantic_love';
  }

  let examples = [];
  let note = '';
  let maknaFilosofis = '';
  let finalArti = cleanTranslation;

  // ══════════════════════════════════════════════════════════════════════════════
  // GENERATE CONTEXTUAL EXAMPLES, CATATAN & MAKNA FILOSOFIS BY CATEGORY & TONE
  // ATURAN MASALAH 4: MINIMAL 6 VARIASI TEMPLATE DENGAN PEMILIHAN ACAK BER-BUFFER
  // ══════════════════════════════════════════════════════════════════════════════

  if (isKnownIdiom) {
    const mainIdiom = detectedIdioms[0];
    examples = mainIdiom.situasi;
    const etymology = mainIdiom.asalUsul ? ` ${mainIdiom.asalUsul}` : '';
    note = `Tbh ini idiom otentik yang hits banget: "${mainIdiom.key}" yang artinya "${mainIdiom.arti}".${etymology} ${mainIdiom.penjelasan} Luwes banget dipake pas lagi chat atau ngobrol kasual!`;
    maknaFilosofis = mainIdiom.maknaFilosofis || `Secara filosofis, idiom seperti ini memperkaya cara pandang kita terhadap dinamika hidup dengan analogi yang cerdas dan menyegarkan.`;
  } else if (classifiedType === 'word' || wordCount === 1) {
    // 🔍 SINGLE WORD CONTEXT (VERB / NOUN / ADJECTIVE)
    if (lower === 'trace') {
      finalArti = 'Melacak / Menelusuri / Jejak';
      const tracePool = [
        `"Police are working day and night to trace the origin of the phone call." ("Polisi kerja siang malam buat melacak asal-usul panggilan telepon itu.")`,
        `"The suspect vanished into the crowded subway without leaving a trace." ("Tersangka ngilang di kereta bawah tanah yang padat tanpa ninggalin jejak sedikitpun.")`,
        `"Can you help me trace where this bug came from?" ("Bisa bantu gw telusuri bug kodingan ini dari mana?")`,
        `"She could trace every happy memory back to their first meeting." ("Dia bisa menelusuri tiap memori bahagia kembali ke pertemuan pertama mereka.")`,
        `"Without leaving a trace, the mysterious car drove away." ("Tanpa ninggalin jejak sedikitpun, mobil misterius itu melaju pergi.")`,
        `"Let's trace the server logs together to solve this." ("Yuk kita telusuri log servernya bareng biar cepet kelar.")`,
      ];
      examples = [pickVariedTemplate('trace_examples', tracePool)];
      note = `Tbh kata 'trace' ini tuh fleksibel dan sering banget kepake di film detektif atau dunia teknologi. Sebagai kata kerja (verb), artinya melacak atau menelusuri alur data/kejadian; sedangkan sebagai kata benda (noun), artinya jejak. Dijamin asik banget dipake pas lu lagi ngomongin investigasi atau nyari akar masalah!`;
      maknaFilosofis = `Real talk, keinginan manusia buat menelusuri (to trace) akar masalah adalah bentuk kesadaran diri yang tinggi. Kita gak bisa bener-bener paham kondisi hari ini tanpa tahu jejak langkah yang nuntun kita sampe ke titik ini. Which is kenapa memahami asal-usul selalu jadi kunci utama penyelesaian krisis apapun.`;
    } else if (lower === 'angry') {
      finalArti = 'Marah / Kesal / Murka';
      const angryPool = [
        `"She was so angry when she found out they had been lying to her all along." ("Dia kesel banget pas tahu mereka udah bohongin dia dari awal.")`,
        `"Take a deep breath; there's no point in making big decisions when you're angry." ("Tarik napas panjang; gak ada gunanya ambil keputusan penting pas lu lagi emosi/marah.")`,
        `"Is he still angry at me after what happened yesterday?" ("Dia masih marah sama gw ya setelah apa yang terjadi kemarin?")`,
        `"It's okay to feel angry, but make sure you express it constructively." ("Wajar kok ngerasa marah, tapi pastiin lu luapkan dengan cara yang membangun.")`,
        `"Walking away when angry prevents saying things you might regret." ("Menjauh sejenak pas lagi marah nyegah lu ngomong hal-hal yang bakal disesali.")`,
        `"He looked visibly angry but chose to stay quiet." ("Kelihatan jelas dia lagi marah banget, tapi dia milih buat tetep diam.")`,
      ];
      examples = [pickVariedTemplate('angry_word_examples', angryPool)];
      note = `Nah ini nih kata dasar emosi yang literally paling sering kepake. Tbh bedanya sama 'mad' atau 'furious', 'angry' ini adalah istilah paling universal dan netral buat ngungkapin rasa kesel lu.`;
      maknaFilosofis = `Tbh dari kacamata psikologi emosi, marah adalah sinyal alami bahwa batas personal (boundary) lu sedang dilanggar. Menolak merasa marah justru tidak sehat; kuncinya adalah menyalurkannya secara asertif tanpa destruktif.`;
    } else if (lower === 'were') {
      finalArti = 'To be bentuk lampau (past tense) dari "are" untuk subjek you, we, they, jamak, atau pengandaian (if I were...)';
      const werePool = [
        `"Where were you last night? We were looking for you everywhere!" ("Tadi malem lu di mana? Kita nyariin lu ke mana-mana!")`,
        `"They were so happy when they heard the good news." ("Mereka seneng banget pas denger kabar baik itu.")`,
        `"If I were in your position, I would take that opportunity right away." ("Kalo gw ada di posisi lu, gw bakal langsung ambil kesempatan emas itu.")`,
        `"We were just talking about you a minute ago!" ("Kita baru aja ngomongin lu semenit yang lalu!")`,
        `"You were absolutely right about that decision." ("Lu bener-bener tepat soal keputusan yang itu.")`,
        `"Things were quite different back in the day." ("Dulu situasinya cukup beda dibanding sekarang.")`
      ];
      examples = [pickVariedTemplate('were_examples', werePool)];
      note = `To be bentuk lampau (past tense) yang wajib nempel pas lu ngomongin subjek jamak (we, they), kata ganti "you", atau pengandaian (if I were you). Inget: sekarang pake "are", masa lalu pake "were"! Bukan kata benda ya, jadi jangan pernah pasang "the were"!`;
      maknaFilosofis = `Dalam bahasa Inggris, kata kerja lampau seperti 'were' memisahkan apa yang pernah terjadi dengan realitas hari ini. Mengakui masa lalu tanpa terjebak di dalamnya adalah kunci kedewasaan emosional.`;
    } else if (lower === 'was') {
      finalArti = 'To be bentuk lampau (past tense) dari "am / is" untuk subjek tunggal (I, he, she, it)';
      const wasPool = [
        `"I was at home all day yesterday." ("Kemarin seharian gw di rumah aja.")`,
        `"She was really surprised to see everyone there." ("Dia kaget banget ngeliat semua orang ada di sana.")`,
        `"It was such a memorable experience for all of us." ("Itu pengalaman yang berkesan banget buat kita semua.")`,
        `"He was thinking about moving to a new city." ("Dia sempat kepikiran buat pindah ke kota baru.")`,
        `"I was wondering if you had some free time today." ("Gw sempet mikir barangkali lu ada waktu luang hari ini.")`,
        `"The weather was surprisingly nice this morning." ("Cuacanya tumben seger dan cerah banget tadi pagi.")`
      ];
      examples = [pickVariedTemplate('was_examples', wasPool)];
      note = `To be lampau untuk subjek tunggal (I, he, she, it). Dipakai buat menyatakan kondisi, profesi, atau keberadaan di masa lalu (kemarin, tadi, dulu). Bedanya sama were: tunggal pake "was", jamak & you pake "were"!`;
      maknaFilosofis = `Menggunakan 'was' menyiratkan perjalanan yang telah tuntas. Apapun yang pernah terjadi (it was), itu membentuk siapa diri kita hari ini.`;
    } else if (lower === 'are') {
      finalArti = 'To be masa kini (present tense) untuk subjek you, we, they, atau jamak';
      const arePool = [
        `"Are you ready to head out now?" ("Lu udah siap berangkat sekarang?")`,
        `"We are so grateful for all your support." ("Kita bersyukur banget atas semua dukungan lu.")`,
        `"They are always welcoming to new team members." ("Mereka selalu ramah dan terbuka ke anggota tim baru.")`,
        `"You are one of the most reliable friends I have." ("Lu salah satu temen paling bisa diandelin yang gw punya.")`,
        `"Where are you guys heading this weekend?" ("Kalian akhir pekan ini mau ke mana nih?")`,
        `"These moments are what make life meaningful." ("Momen-momen kayak gini yang bikin hidup jadi bermakna.")`
      ];
      examples = [pickVariedTemplate('are_examples', arePool)];
      note = `To be masa kini (present tense). Wajib dipake buat "you are", "we are", "they are", dan kata benda jamak (misal: "my friends are...").`;
      maknaFilosofis = `'Are' adalah penanda kehadiran di saat ini (present moment). Bukan kemarin, bukan esok, tapi realitas yang sedang kita jalani sekarang.`;
    } else {
      // General single word (6 variations with smart POS awareness)
      finalArti = cleanTranslation;
      const pos = detectWordPartOfSpeech(lower, cleanTranslation);
      const wordPool = getSingleWordExamplePool(lower, cleanTranslation);
      examples = [pickVariedTemplate(`word_pool_${pos}`, wordPool)];
      note = generateDynamicRantauNote(text, cleanTranslation, tone, wordCount);
      maknaFilosofis = generateDynamicMaknaFilosofis(text, cleanTranslation, tone, wordCount);
    }
  } else if (classifiedType === 'phrase') {
    // 🌸 NOUN PHRASE / ACTION PHRASE / IDIOM PHRASE (6 variations, context-aware)
    finalArti = cleanTranslation;

    const isNegativeNP =
      tone === 'angry_breakup' ||
      tone === 'sad_heartbroken' ||
      /toxic|problem|issue|trouble|bad|fail|loss|pain|risk|danger|bahaya|masalah|rusak/i.test(lower) ||
      /bahaya|masalah|rusak/i.test(cleanTranslation);

    const isReflexiveSelfPhrase =
      /\b(yourself|myself|himself|herself|themselves|ourselves|oneself)\b/i.test(lower);

    const isActionOrVerbPhrase =
      isReflexiveSelfPhrase ||
      /^(owe|owing|stick|sticking|hang|hanging|give|giving|hold|holding|look|looking|run|running|show|showing|come|coming|go|going|take|taking|get|getting|make|making|figure|figuring|keep|keeping|break|breaking|turn|turning|stand|standing|carry|carrying|bring|bringing|fall|falling|grow|growing|put|putting|set|setting|catch|catching|pick|picking|pass|passing|call|calling|leave|leaving|love|loving|trust|trusting|forgive|forgiving|blame|blaming|help|helping|respect|respecting|remind|reminding|push|pushing|treat|treating|express|expressing|allow|allowing)\b/i.test(lower) ||
      /\b(around|up|out|down|off|on|away|in|over|through|back)\b/i.test(lower);

    let phrasePool;
    if (isReflexiveSelfPhrase) {
      phrasePool = [
        `"You really ${text} a moment of peace after dealing with all that stress." ("Lu beneran ${cleanTranslation} momen tenang abis ngadepin semua tekanan itu.")`,
        `"Never forget that you ${text} the same kindness and compassion you give to others." ("Jangan pernah lupa kalau lu ${cleanTranslation} kebaikan dan empati yang sama kayak yang lu kasih ke orang lain.")`,
        `"After working so hard for months, you ${text} a proper break." ("Abis kerja keras berbulan-bulan, lu ${cleanTranslation} istirahat yang layak.")`,
        `"Taking time to ${text} is never selfish; it's necessary for your well-being." ("Nyediain waktu buat ${cleanTranslation} gak pernah egois; itu perlu buat kesehatan batin lu.")`,
        `"Sometimes you just need to pause and ${text} some patience." ("Kadang lu cuma butuh berhenti sejenak dan ${cleanTranslation} sedikit kesabaran.")`,
        `"You ${text} honesty, even when it's hard to face." ("Lu ${cleanTranslation} kejujuran, bahkan pas kenyataannya berat buat dihadapi.")`,
      ];
    } else if (isActionOrVerbPhrase) {
      phrasePool = [
        `"Thanks for ${text} when things got tough." ("Makasih ya udah ${cleanTranslation} pas situasi lagi susah.")`,
        `"There is really no point in ${text} if you don't feel appreciated." ("Beneran gak ada gunanya ${cleanTranslation} kalau lu gak ngerasa dihargai.")`,
        `"I never expected everyone to start ${text} for so long." ("Gw gak pernah nyangka semua orang bakal mulai ${cleanTranslation} selama ini.")`,
        `"Sometimes, simply ${text} is the best support you can give." ("Kadang-kadang, sekadar ${cleanTranslation} adalah dukungan terbaik yang bisa lu kasih.")`,
        `"She hesitated before deciding on ${text}." ("Dia sempat ragu sebelum akhirnya milih buat ${cleanTranslation}.")`,
        `"You will realize that ${text} actually taught you a lot about patience." ("Lu bakal sadar kalau ${cleanTranslation} justru ngajarin lu banyak hal tentang kesabaran.")`,
      ];
    } else if (isNegativeNP) {
      phrasePool = [
        `"Getting involved with the ${text} can ruin your future plans." ("Terjebak sama ${cleanTranslation} bisa ngerusak rencana masa depan lu.")`,
        `"He realized he was in the ${text} business and decided to walk away." ("Dia sadar kalau dia ada di urusan ${cleanTranslation} dan milih buat pergi.")`,
        `"Honestly, it all started from the ${text} environment." ("Jujur ya, semuanya berawal dari lingkungan ${cleanTranslation}.")`,
        `"Steering clear of ${text} is the best decision you can make." ("Menjauh dari ${cleanTranslation} adalah keputusan terbaik yang bisa lu ambil.")`,
        `"Nobody wants to deal with a ${text} situation." ("Gak ada orang yang mau berurusan sama situasi ${cleanTranslation}.")`,
        `"Recognizing a ${text} early saves a lot of heartache." ("Menyadari ${cleanTranslation} sejak awal nyelametin lu dari banyak sakit hati.")`,
      ];
    } else {
      phrasePool = [
        `"Finding the right ${text} can make a huge difference in your journey." ("Nemu ${cleanTranslation} yang pas bisa ngebawa perubahan gede di perjalanan lu.")`,
        `"They spent the whole afternoon talking about their ${text}." ("Mereka ngabisin sepanjang sore ngebahas ${cleanTranslation} mereka.")`,
        `"Just trying to manage ${text} better every single day." ("Lagi nyoba nata ${cleanTranslation} biar lebih beres tiap harinya.")`,
        `"Having ${text} ready makes the entire process seamless." ("Nyiapin ${cleanTranslation} bikin seluruh prosesnya berjalan mulus.")`,
        `"She shared a thoughtful perspective on ${text}." ("Dia ngebagiin sudut pandang yang berbobot soal ${cleanTranslation}.")`,
        `"Focusing on the right ${text} helps keep things on track." ("Fokus ke ${cleanTranslation} yang tepat ngebantu semuanya tetep teratur.")`,
      ];
    }
    examples = [pickVariedTemplate(`phrase_pool_${isActionOrVerbPhrase ? 'action' : isNegativeNP ? 'neg' : 'pos'}`, phrasePool)];
    note = generateDynamicRantauNote(text, cleanTranslation, tone, wordCount);
    maknaFilosofis = generateDynamicMaknaFilosofis(text, cleanTranslation, tone, wordCount);
  } else if (classifiedType === 'song') {
    // 🎵 PURE SONG LYRIC CONTEXT (6 variations weaving the text)
    const songPool = [
      `In everyday conversation, you can naturally use "${text}" when expressing how you feel. (Di obrolan sehari-hari, lu bisa wajar memakai "${text}" pas lagi ngungkapin perasaan lu.)`,
      `Reflecting on that moment, he admitted: "${text}." (Merenungkan momen itu, dia mengakui: "${cleanTranslation}.")`,
      `When speaking from the heart, she whispered: "${text}." (Pas lagi ngomong dari lubuk hati terdalam, dia berbisik: "${cleanTranslation}.")`,
      `You can borrow this line directly: "${text}" to describe what you are going through. (Lu bisa langsung pinjam kalimat "${text}" buat melukiskan apa yang lagi lu alamin.)`,
      `It captures that vulnerable feeling so well: "${text}." (Kalimat ini nangkep perasaan rapuh itu dengan pas: "${cleanTranslation}.")`,
      `Whenever you need words for that exact sentiment, just say: "${text}." (Tiap kali lu butuh kata-kata buat rasa itu, tinggal bilang: "${cleanTranslation}.")`,
    ];
    examples = [pickVariedTemplate('song_pool', songPool)];
    note = generateDynamicRantauNote(text, cleanTranslation, tone, wordCount);
    maknaFilosofis = generateDynamicMaknaFilosofis(text, cleanTranslation, tone, wordCount);
  } else if (classifiedType === 'movie') {
    // 🎬 PURE MOVIE CONTEXT (6 variations weaving the text)
    const moviePool = [
      `In a memorable confrontation, the line hits hard: "${text}." (Di adegan konfrontasi yang membekas, dialog ini kena banget: "${cleanTranslation}.")`,
      `Delivering this line with calm intensity: "${text}." (Nyampein kalimat ini dengan ketegasan yang tenang: "${cleanTranslation}.")`,
      `Just like an iconic scene, you can declare: "${text}." (Persis adegan film legendaris, lu bisa tegasin: "${cleanTranslation}.")`,
      `When words need weight, this line says it all: "${text}." (Pas perkataan butuh bobot mendalam, kalimat ini udah cukup: "${cleanTranslation}.")`,
      `Spoken with quiet confidence: "${text}." (Diucapkan dengan rasa percaya diri yang tenang: "${cleanTranslation}.")`,
      `A classic, impactful line to remember: "${text}." (Kalimat klasik dan berbobot buat diinget: "${cleanTranslation}.")`,
    ];
    examples = [pickVariedTemplate('movie_pool', moviePool)];
    note = generateDynamicRantauNote(text, cleanTranslation, tone, wordCount);
    maknaFilosofis = generateDynamicMaknaFilosofis(text, cleanTranslation, tone, wordCount);
  } else if (isQuestion) {
    // ❓ QUESTION CONTEXT (6 variations, clean & direct)
    const questionPool = [
      `"Pausing for a second, she asked genuinely: '${text}'" ("Sempat terdiam sejenak, dia bertanya dengan tulus: '${cleanTranslation}'")`,
      `"Curious about what was happening, he asked: '${text}'" ("Penasaran sama apa yang lagi terjadi, dia nanya: '${cleanTranslation}'")`,
      `"A straightforward question you can naturally ask: '${text}'" ("Pertanyaan lugas yang bisa lu lontarkan secara alami: '${cleanTranslation}'")`,
      `"To clarify the situation without awkwardness, just ask: '${text}'" ("Biar situasinya jelas tanpa canggung, tinggal tanya: '${cleanTranslation}'")`,
      `"She turned around and wondered aloud: '${text}'" ("Dia noleh dan bertanya-tanya penasaran: '${cleanTranslation}'")`,
      `"In honest conversation, you might ask: '${text}'" ("Di obrolan yang jujur, lu bisa nanya: '${cleanTranslation}'")`,
    ];
    examples = [pickVariedTemplate('question_pool', questionPool)];
    note = generateDynamicRantauNote(text, cleanTranslation, tone, wordCount);
    maknaFilosofis = generateDynamicMaknaFilosofis(text, cleanTranslation, tone, wordCount);
  } else if (tone === 'reflective_philosophical') {
    // 🌌 REFLECTIVE / PHILOSOPHICAL CONTEXT (6 variations, grounded & non-whisper cliché)
    const reflectivePool = [
      `"Reflecting quietly on what lies ahead, she whispered: '${text}'" ("Merenung tenang soal apa yang menanti di depan, dia berbisik: '${cleanTranslation}'")`,
      `"Standing before an unknown journey, you can say: '${text}'" ("Berdiri di hadapan perjalanan yang belum pasti, lu bisa bilang: '${cleanTranslation}'")`,
      `"In moments of deep personal reflection: '${text}'" ("Di momen perenungan diri yang mendalam: '${cleanTranslation}'")`,
      `"Contemplating the upcoming turn of events, I murmured: '${text}'" ("Merenungkan arah masa depan yang bakal terjadi, gw bergumam: '${cleanTranslation}'")`,
      `"When pondering the path ahead, she said: '${text}'" ("Pas lagi mikirin jalan di depan, dia bilang: '${cleanTranslation}'")`,
      `"Looking into the distance with a quiet heart: '${text}'" ("Menatap ke kejauhan dengan hati yang tenang: '${cleanTranslation}'")`,
    ];
    examples = [pickVariedTemplate('reflective_pool', reflectivePool)];
    note = generateDynamicRantauNote(text, cleanTranslation, tone, wordCount);
    maknaFilosofis = generateDynamicMaknaFilosofis(text, cleanTranslation, tone, wordCount);
  } else if (tone === 'sad_heartbroken') {
    // 🌧️ SAD / HEARTBROKEN CONTEXT (6 variations)
    const sadPool = [
      `"Late at night when everything goes quiet, you might feel: '${text}'" ("Pas larut malam saat suasana hening, lu mungkin ngerasa: '${cleanTranslation}'")`,
      `"Holding back a heavy sigh, she admitted: '${text}'" ("Nahan napas berat, dia ngaku: '${cleanTranslation}'")`,
      `"Whenever old memories resurface, all I can say is: '${text}'" ("Tiap kali memori lama muncul lagi, yang bisa gw bilang cuma: '${cleanTranslation}'")`,
      `"Sitting alone with overwhelming thoughts: '${text}'" ("Duduk sendirian dengan pikiran berkecamuk: '${cleanTranslation}'")`,
      `"It hurts to admit it, but honestly: '${text}'" ("Sakit emang buat ngakuinnya, tapi sejujurnya: '${cleanTranslation}'")`,
      `"In a moment of vulnerability, he confessed: '${text}'" ("Di momen batin lagi rapuh, dia ngaku: '${cleanTranslation}'")`,
    ];
    examples = [pickVariedTemplate('sad_pool', sadPool)];
    note = generateDynamicRantauNote(text, cleanTranslation, tone, wordCount);
    maknaFilosofis = generateDynamicMaknaFilosofis(text, cleanTranslation, tone, wordCount);
  } else if (tone === 'angry_breakup') {
    // 💔 ANGRY / BREAKUP CONTEXT (6 variations)
    const angryPool = [
      `"After thinking it through, I stood my ground and said: '${text}'" ("Abis mikir panjang, gw pasang batasan tegas dan bilang: '${cleanTranslation}'")`,
      `"Looking him right in the eye, she declared: '${text}'" ("Natap langsung ke matanya, dia tegas bilang: '${cleanTranslation}'")`,
      `"Setting a clear boundary once and for all: '${text}'" ("Masang batasan jelas biar beres: '${cleanTranslation}'")`,
      `"Tired of being taken for granted, he blurted out: '${text}'" ("Udah capek disepelein terus, dia langsung ngomong: '${cleanTranslation}'")`,
      `"I refuse to tolerate this any longer: '${text}'" ("Gw nolak buat mentoleransi ini lebih lama lagi: '${cleanTranslation}'")`,
      `"Enough is enough, so I made it clear: '${text}'" ("Cukup ya cukup, jadi gw pertegas: '${cleanTranslation}'")`,
    ];
    examples = [pickVariedTemplate('angry_pool', angryPool)];
    note = generateDynamicRantauNote(text, cleanTranslation, tone, wordCount);
    maknaFilosofis = generateDynamicMaknaFilosofis(text, cleanTranslation, tone, wordCount);
  } else if (tone === 'romantic_love') {
    // 💖 ROMANTIC / LOVE CONTEXT (6 variations)
    const romanticPool = [
      `"I don't say sweet things often, but honestly: '${text}'" ("Gw gak sering ngomong manis, tapi beneran deh: '${cleanTranslation}'")`,
      `"Every time I look into your eyes, I think: '${text}'" ("Tiap kali gw natap mata lu, gw mikir: '${cleanTranslation}'")`,
      `"Holding hands quietly under the evening sky: '${text}'" ("Genggaman tangan tenang di bawah langit sore: '${cleanTranslation}'")`,
      `"A genuine reminder of how much you mean to me: '${text}'" ("Pengingat tulus soal betapa berartinya lu buat gw: '${cleanTranslation}'")`,
      `"Softly sharing what has been on my heart: '${text}'" ("Dengan lembut ngungkapin apa yang ada di hati gw: '${cleanTranslation}'")`,
      `"No grand gestures needed, just simple honesty: '${text}'" ("Gak butuh gaya-gayaan berlebihan, cukup kejujuran sederhana: '${cleanTranslation}'")`,
    ];
    examples = [pickVariedTemplate('romantic_pool', romanticPool)];
    note = generateDynamicRantauNote(text, cleanTranslation, tone, wordCount);
    maknaFilosofis = generateDynamicMaknaFilosofis(text, cleanTranslation, tone, wordCount);
  } else if (isActionOrImperative) {
    // ⚡ ACTION / IMPERATIVE CONTEXT (6 variations)
    const actionPool = [
      `"Take a deep breath and remember to ${text}." ("Tarik napas panjang dan jangan lupa buat ${cleanTranslation}.")`,
      `"Whenever things get overwhelming, don't hesitate to ${text}." ("Tiap kali situasi mulai berasa berat, jangan sungkan buat ${cleanTranslation}.")`,
      `"Before moving to the next step, make sure to ${text}." ("Sebelum lanjut ke tahap berikutnya, pastiin lu ${cleanTranslation}.")`,
      `"If you ever feel stuck, the best thing to do is ${text}." ("Kalo lu sempet ngerasa buntu, hal terbaik yang bisa dilakuin adalah ${cleanTranslation}.")`,
      `"A simple yet powerful rule to live by: always ${text}." ("Aturan simpel tapi berbobot buat dipegang: selalu ${cleanTranslation}.")`,
      `"No matter what happens around you, promise to ${text}." ("Gimanapun situasi sekitar lu, janji buat selalu ${cleanTranslation}.")`,
    ];
    examples = [pickVariedTemplate('action_pool', actionPool)];
    note = generateDynamicRantauNote(text, cleanTranslation, tone, wordCount);
    maknaFilosofis = generateDynamicMaknaFilosofis(text, cleanTranslation, tone, wordCount);
  } else {
    // 💬 NEUTRAL SENTENCE DEFAULT: Real situational dialogues, never meta-tutorials
    const isCorrelative = /^the\s+(more|less|sooner|harder|longer|better|greater)\b/i.test(text);
    const isFirstPerson = /^(i|we|my|our)\b/i.test(text) || /\b(i'm|i've|i'd|i\s+feel|i\s+think)\b/i.test(text);
    const isSecondPerson = /^(you|your)\b/i.test(text) || /\b(you're|you've|you'd)\b/i.test(text);

    let situationalPool = [];

    if (isCorrelative) {
      situationalPool = [
        `"The truth is, ${text}, the more complicated things get." ("Kenyataannya, ${cleanTranslation}, situasinya malah makin rumit.")`,
        `"I realized that ${text}, the harder it becomes to find any real clue." ("Gw sadar kalau ${cleanTranslation}, makin susah buat nemu petunjuk jelas.")`,
        `"It felt like chasing shadows; ${text}, the less sense any of this makes." ("Rasanya kayak ngejar bayangan; ${cleanTranslation}, makin gak masuk akal semua ini.")`,
        `"She told me that ${text}, the further away the truth seems." ("Dia bilang ke gw kalau ${cleanTranslation}, kebenarannya malah kelihatan makin jauh.")`,
        `"No matter how fast we move, ${text}, the more exhausted we feel." ("Secepet apapun kita jalan, ${cleanTranslation}, rasanya malah makin capek.")`,
        `"It became obvious that ${text}, the more tension grew between them." ("Makin jelas kalau ${cleanTranslation}, tensi di antara mereka malah makin kerasa.")`,
      ];
    } else if (isFirstPerson) {
      situationalPool = [
        `"Honestly, ${text}, and that's why I need to take a step back." ("Jujur aja, ${cleanTranslation}, dan itu alasannya gw perlu ambil jeda sejenak.")`,
        `"I had to admit that ${text}, even though it wasn't easy to say out loud." ("Gw harus ngakuin kalau ${cleanTranslation}, meskipun gak gampang buat diucapin.")`,
        `"During our discussion, she paused when I said: '${text}.'" ("Pas obrolan kita, dia sempat terdiam waktu gw bilang: '${cleanTranslation}.'")`,
        `"To be completely real with you, ${text}." ("Biar bener-bener jujur sama lu ya, ${cleanTranslation}.")`,
        `"Sitting there in silence, all I could think was: '${text}.'" ("Duduk diam di sana, yang ada di pikiran gw cuma: '${cleanTranslation}.'")`,
        `"I wanted to make sure everyone understood that ${text}." ("Gw pengen pastiin semua orang paham kalau ${cleanTranslation}.")`,
      ];
    } else if (isSecondPerson) {
      situationalPool = [
        `"You can't just expect everything to be fine when ${text}." ("Lu gak bisa cuma ngarepin semuanya baik-baik aja pas ${cleanTranslation}.")`,
        `"I noticed that ${text}, so I wanted to check in on you." ("Gw ngeh kalau ${cleanTranslation}, makanya gw pengen nanyain kabar lu.")`,
        `"Before making any hasty decisions, remember that ${text}." ("Sebelum ambil keputusan gegabah, inget kalau ${cleanTranslation}.")`,
        `"She looked at you and said: '${text},' which changed the whole mood." ("Dia natap lu dan bilang: '${cleanTranslation},' yang langsung ngubah suasana.")`,
        `"It's important to realize that ${text} before it's too late." ("Penting buat sadar kalau ${cleanTranslation} sebelum semuanya terlambat.")`,
        `"They all agreed that ${text} was the main issue here." ("Mereka semua sepakat kalau ${cleanTranslation} emang jadi isu utamanya.")`,
      ];
    } else {
      situationalPool = [
        `"In situations like this, remember that ${text}." ("Di situasi kayak gini, inget kalau ${cleanTranslation}.")`,
        `"It's always worth considering whether ${text} makes sense for our current situation." ("Selalu patut dipertimbangkan apakah ${cleanTranslation} masuk akal buat situasi kita sekarang.")`,
        `"It's pretty clear that ${text} under these circumstances." ("Cukup jelas kalau ${cleanTranslation} di kondisi kayak gini.")`,
        `"She smiled gently and said: '${text}.'" ("Dia senyum tipis terus bilang: '${cleanTranslation}.'")`,
        `"Everyone in the room agreed that ${text}." ("Semua orang di ruangan itu setuju kalau ${cleanTranslation}.")`,
        `"In everyday conversations, you'll often hear: '${text}.'" ("Di obrolan sehari-hari, lu bakal sering denger: '${cleanTranslation}.'")`,
      ];
    }

    examples = [pickVariedTemplate('situational_pool', situationalPool)];
    note = generateDynamicRantauNote(text, cleanTranslation, tone, wordCount);
    maknaFilosofis = generateDynamicMaknaFilosofis(text, cleanTranslation, tone, wordCount);
  }

  const sanitizedExamples = (examples || [])
    .map((ex) => validateAndSanitizeExample(ex, text, cleanTranslation))
    .filter(Boolean)
    .slice(0, Math.max(1, exampleCount));

  return {
    arti: finalArti,
    cara_baca: phonetics || text.toLowerCase(),
    penggunaan: sanitizedExamples,
    catatan: note,
    maknaFilosofis: maknaFilosofis,
    confidenceLevel: finalConfidence,
    isInstant: false,
    success: true
  };
}

/**
 * Generates Dual-Payload for Song Lyrics:
 * - displayContent: full multi-verse translation & emotional meaning (for current session)
 * - savedContent: strictly trimmed focusPhrase (<= 5 words), new example sentence, streaming links (for permanent history)
 */
export async function generateSongDualPayload(rawText, detectedSongInfo = null) {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const phonetics = generateSentencePhonetics(text);

  // 1. Full translation of the complete verses
  const rawFull = await fetchLiveTranslation(text);
  const fullTranslation = normalizePronounsToJaksel(rawFull || text);

  // 2. Extract strict focusPhrase (maximum 5 words)
  const detectedIdioms = COMMON_IDIOMS.filter(item => item.regex.test(lower));
  let focusPhrase = "";

  if (detectedIdioms.length > 0) {
    focusPhrase = detectedIdioms[0].key;
  } else {
    // Pick the most impactful line, taking at most 4-5 words
    const firstLine = text.split("\n")[0].trim();
    const words = firstLine.split(/\s+/).filter(Boolean);
    focusPhrase = words.slice(0, Math.min(5, words.length)).join(" ");
  }

  // Ensure focusPhrase is strictly <= 5 words
  const focusWords = focusPhrase.split(/\s+/).filter(Boolean);
  if (focusWords.length > 5) {
    focusPhrase = focusWords.slice(0, 5).join(" ");
  }

  // 3. Focus phrase meaning
  const rawFocusMeaning = await fetchLiveTranslation(focusPhrase) || "makna frasa lirik pilihan";
  const focusPhraseMeaning = normalizePronounsToJaksel(rawFocusMeaning);

  // 4. Generate contextual original example sentence with focusPhrase (MASALAH 3 POIN 2: focusPhrase WAJIB muncul verbatim)
  const songExampleTemplates = [
    `In everyday conversation, you can naturally use "${focusPhrase}" when expressing your feelings. (Di percakapan sehari-hari, lu bisa wajar memakai "${focusPhrase}" pas lagi ngungkapin perasaan lu.)`,
    `Reflecting on that moment, he admitted: "${focusPhrase}." (Merenungkan momen itu, dia mengakui: "${focusPhraseMeaning}.")`,
    `When speaking from the heart, she whispered: "${focusPhrase}." (Pas lagi ngomong dari lubuk hati terdalam, dia berbisik: "${focusPhraseMeaning}.")`,
    `You can borrow this line directly: "${focusPhrase}" to describe what you're going through. (Lu bisa langsung pinjam kalimat "${focusPhrase}" buat melukiskan apa yang lagi lu alamin.)`,
    `It captures that vulnerable feeling so well: "${focusPhrase}." (Kalimat ini nangkep perasaan rapuh itu dengan pas: "${focusPhraseMeaning}.")`,
    `Whenever you need words for that exact sentiment, just say: "${focusPhrase}." (Tiap kali lu butuh kata-kata buat rasa itu, tinggal bilang: "${focusPhraseMeaning}.")`
  ];

  const rawOriginalExample = pickVariedTemplate('song_dual_example', songExampleTemplates);
  const originalExampleSentence = validateAndSanitizeExample(
    rawOriginalExample,
    text,
    focusPhraseMeaning,
    focusPhrase
  );

  // 5. Emotional meaning explanation
  const meaningExplanation = `Tbh lirik ini membawa nuansa emosional mendalam yang melukiskan suasana hati atau refleksi batin — which is relate banget pas lu lagi dengerin lagu jam 2 pagi. Di obrolan sehari-hari, lu bisa pakai frasa intinya ("${focusPhrase}") buat ngungkapin perasaan jujur ke temen dekat tanpa terdengar kaku!`;

  const songTitle = detectedSongInfo?.title || null;
  const artist = detectedSongInfo?.artist || null;

  const displayContent = {
    isSongLyric: true,
    fullTranslation: fullTranslation || text,
    meaningExplanation: meaningExplanation,
    detectedSong: {
      title: songTitle,
      artist: artist,
    },
    // Visual compatibility fields:
    arti: fullTranslation || text,
    cara_baca: phonetics || text.toLowerCase(),
    catatan: meaningExplanation,
    maknaFilosofis: `Musik adalah bahasa emosi universal. Melalui bait lirik ini, penyanyi melukiskan kerapuhan rasa yang sering kali kita rasakan tapi sulit diungkapkan secara gamblang dalam obrolan sehari-hari.`,
    confidenceLevel: 'high',
    penggunaan: [originalExampleSentence],
    focusPhrase: focusPhrase,
  };

  const savedContent = {
    sourceType: "song",
    songTitle: songTitle,
    artist: artist,
    focusPhrase: focusPhrase,
    focusPhraseMeaning: focusPhraseMeaning,
    originalExampleSentence: originalExampleSentence,
    listenOn: ["Spotify", "YouTube", "Genius"],
    // Compatibility fields for history list storage:
    teks_asli: focusPhrase,
    arti: focusPhraseMeaning,
    cara_baca: generateSentencePhonetics(focusPhrase),
    penggunaan: [originalExampleSentence],
    catatan: meaningExplanation,
    maknaFilosofis: displayContent.maknaFilosofis,
    confidenceLevel: 'high',
    songMetadata: {
      title: songTitle,
      artist: artist,
      listenOn: ["Spotify", "YouTube", "Genius"],
    }
  };

  return {
    isSongLyric: true,
    displayContent,
    savedContent,
    // Flat properties for immediate render fallback
    ...displayContent,
    success: true,
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// COMPREHENSIVE LOCAL BREAKDOWN DICTIONARIES (GUARANTEED OFFLINE / INSTANT 0ms)
// ══════════════════════════════════════════════════════════════════════════════
const BREAKDOWN_KNOWN_PHRASES = {
  "pretty wife": "istri yang cantik",
  "the lights in my soul": "cahaya dalam jiwa gw",
  "lights in my soul": "cahaya dalam jiwa gw",
  "in my soul": "dalam jiwa gw",
  "have no idea": "sama sekali gak paham / gak tau",
  "no idea": "gak ada ide / sama sekali gak tau",
  "i've been through": "udah pernah gw lewatin / alamin",
  "been through": "pernah ngelewatin masa-masa sulit",
  "you have": "lu punya",
  "you got": "lu dapet / lu punya",
  "piece of cake": "gampang banget / sepele",
  "break a leg": "semoga sukses / beruntung!",
  "better off": "lebih bahagia / lebih baik",
  "better off without you": "lebih bahagia tanpa lu",
  "without you": "tanpa lu",
  "with you": "bareng lu",
  "call it a day": "udahan dulu hari ini",
  "couch potato": "orang yang mageran / rebahan melulu",
  "fall in love": "jatuh cinta",
  "figure out": "mencari tahu / memahami",
  "give up": "menyerah",
  "giving up": "menyerah",
  "look forward to": "gak sabar nungguin",
  "make sure": "memastikan",
  "lost myself": "sempat lepas kendali / lupa diri",
  "lose myself": "kehilangan kendali atas diri sendiri",
  "no surprises": "tanpa kejutan buruk atau kepanikan",
  "cut the crap": "stop omong kosong, langsung jujur aja",
  "close call": "nyaris celaka / tipis banget selamatnya",
  "thru these tears": "di balik derasnya air mata ini",
  "through these tears": "di balik derasnya air mata ini",
  "karma police": "polisi karma / hukum sebab-akibat",
  "hang in there": "tetap bertahan dan semangat ya",
  "bite the bullet": "terpaksa jalanin hal yang berat",
  "so far so good": "sejauh ini masih aman terkendali",
  "under the weather": "lagi kurang enak badan",
  "on cloud nine": "senang dan bahagia luar biasa",
  "spill the beans": "bocorin rahasia",
  "once in a blue moon": "jarang banget terjadi",
  "see eye to eye": "sependapat dan sefrekuensi",
  "cost an arm and a leg": "mahal banget gila",
  "hit the sack": "tidur atau istirahat",
  "run out of": "kehabisan",
  "put up with": "mentoleransi / sabar ngadepin",
  "take care of": "merawat / ngurusin",
  "calm down": "tenang dulu ya",
  "cheer up": "semangat dong, jangan sedih",
  "find out": "mencari tahu / menemukan",
  "grow up": "tumbuh dewasa",
  "hold on": "tunggu sebentar",
  "wake up": "bangun tidur",
  "come on": "ayolah",
  "right now": "sekarang juga / saat ini",
  "at all": "sama sekali",
  "as well": "juga",
  "in love": "jatuh cinta",
  "in the end": "pada akhirnya",
  "by the way": "ngomong-ngomong",
  "of course": "tentu saja",
  "each other": "satu sama lain",
  "one another": "satu sama lain",
  "a lot of": "banyak banget",
  "lots of": "banyak banget",
  "so much": "banyak banget",
  "too much": "kebanyakan / berlebihan",
  "kind of": "agak-agak / semacam",
  "sort of": "semacam / rada-rada",
};

const BREAKDOWN_KNOWN_WORDS = {
  i: "gw",
  "i'm": "gw lagi / gw",
  "i've": "gw udah",
  "i'd": "gw bakal",
  "i'll": "gw bakal",
  you: "lu",
  "you're": "lu",
  "you've": "lu udah",
  "you'll": "lu bakal",
  we: "kita",
  "we're": "kita",
  "we've": "kita udah",
  they: "mereka",
  "they're": "mereka",
  "they've": "mereka udah",
  he: "dia (cowo)",
  "he's": "dia",
  she: "dia (cewe)",
  "she's": "dia",
  it: "itu",
  "it's": "itu",
  my: "punya gw",
  your: "punya lu",
  our: "punya kita",
  their: "punya mereka",
  his: "punya dia",
  her: "punya dia",
  me: "gw",
  us: "kita",
  them: "mereka",
  a: "sebuah / suatu",
  an: "sebuah / suatu",
  the: "itu / sang",
  all: "semua",
  some: "beberapa",
  any: "apa pun / ada",
  every: "setiap",
  each: "setiap / masing-masing",
  more: "lebih banyak",
  most: "paling banyak",
  much: "banyak",
  many: "banyak",
  few: "sedikit",
  little: "sedikit",
  what: "apa / apa yang",
  who: "siapa",
  where: "di mana",
  when: "kapan / pas",
  why: "kenapa",
  how: "gimana",
  which: "yang mana",
  that: "itu / bahwa",
  this: "ini",
  these: "ini semua",
  those: "itu semua",
  and: "dan",
  but: "tapi",
  or: "atau",
  so: "jadi / banget",
  if: "kalo / jika",
  because: "karena",
  although: "meskipun",
  though: "padahal / tapi",
  as: "sebagai / seperti",
  than: "daripada",
  have: "punya / memiliki",
  has: "punya",
  had: "punya / sempat",
  having: "lagi punya",
  do: "ngelakuin",
  does: "ngelakuin",
  did: "ngelakuin",
  done: "udah selesai",
  been: "udah pernah / jadi",
  be: "menjadi",
  is: "adalah / lagi",
  are: "adalah / lagi",
  am: "adalah / lagi",
  was: "tadi / waktu itu",
  were: "waktu itu",
  can: "bisa",
  could: "bisa",
  will: "bakal",
  would: "bakal",
  should: "harusnya",
  must: "harus",
  might: "mungkin",
  may: "boleh / mungkin",
  know: "tahu / paham",
  knew: "tahu (dulu)",
  known: "diketahui",
  think: "mikir / ngerasa",
  thought: "pikiran / ngira",
  feel: "ngerasa",
  felt: "ngerasa (tadi)",
  feeling: "perasaan",
  see: "melihat / paham",
  saw: "ngeliat",
  seen: "dilihat",
  look: "ngeliat / keliatan",
  say: "ngomong / bilang",
  said: "bilang",
  tell: "ngasih tau",
  told: "ngasih tau",
  go: "pergi",
  went: "pergi",
  gone: "udah pergi",
  come: "datang",
  came: "datang",
  take: "ngambil / butuh",
  took: "ngambil",
  make: "bikin",
  made: "bikin / dibuat",
  give: "ngasih",
  gave: "ngasih",
  get: "dapat / jadi",
  got: "dapat / paham",
  want: "pengen / mau",
  wanted: "pengen",
  need: "butuh",
  needed: "butuh",
  try: "nyoba",
  tried: "udah nyoba",
  help: "bantu",
  love: "cinta / sayang",
  loved: "disayang",
  like: "suka / kayak",
  liked: "suka",
  hate: "benci",
  hope: "berharap",
  wish: "berharap / andai",
  leave: "pergi / ninggalin",
  left: "kiri / ninggalin",
  keep: "menjaga / tetap",
  stay: "tinggal / bertahan",
  find: "menemukan",
  found: "menemukan",
  lose: "kehilangan / kalah",
  lost: "hilang / lupa diri",
  break: "rusak / istirahat",
  broke: "patah / bokek",
  broken: "hancur / rusak",
  cry: "nangis",
  smile: "senyum",
  talk: "ngobrol",
  speak: "bicara",
  listen: "dengerin",
  hear: "dengar",
  heard: "dengar",
  remember: "ingat",
  forget: "lupa",
  forgot: "lupa",
  understand: "paham",
  no: "tidak / gak ada",
  not: "bukan / gak",
  never: "gak pernah",
  always: "selalu",
  sometimes: "kadang-kadang",
  often: "sering",
  usually: "biasanya",
  idea: "ide / bayangan",
  through: "melalui / ngelewatin",
  about: "tentang / kira-kira",
  after: "setelah",
  before: "sebelum",
  with: "bersama / sama",
  without: "tanpa",
  from: "dari",
  to: "ke / untuk",
  for: "buat / untuk",
  of: "dari",
  in: "di dalam",
  on: "di atas / nyala",
  at: "di",
  by: "oleh / lewat",
  up: "ke atas / naik",
  down: "ke bawah / turun",
  out: "keluar",
  over: "selesai / lewat",
  under: "di bawah",
  again: "lagi",
  now: "sekarang",
  then: "lalu / waktu itu",
  here: "di sini",
  there: "di sana",
  too: "terlalu / juga",
  very: "banget / sangat",
  just: "cuma / baru aja",
  only: "hanya / cuma",
  even: "bahkan",
  still: "masih",
  already: "udah",
  time: "waktu",
  day: "hari",
  night: "malam",
  life: "hidup",
  world: "dunia",
  heart: "hati",
  mind: "pikiran",
  soul: "jiwa",
  friend: "teman",
  people: "orang-orang",
  person: "orang",
  thing: "hal / barang",
  things: "hal-hal",
  way: "cara / jalan",
  good: "bagus / baik",
  better: "lebih baik",
  best: "terbaik",
  bad: "buruk",
  worse: "lebih buruk",
  worst: "paling buruk",
  hard: "susah / keras",
  easy: "gampang",
  real: "nyata",
  true: "bener / jujur",
  right: "bener / tepat",
  wrong: "salah",
  happy: "senang / bahagia",
  sad: "sedih / galau",
  cake: "kue",
  piece: "potongan / bagian",
  leg: "kaki",
  trace: "melacak / menelusuri / jejak",
  wife: "istri",
  husband: "suami",
  pretty: "cantik",
  lights: "cahaya / penerang",
  pointed: "mengingatkan / menunjukkan",
  colleague: "rekan kerja / temen kantor",
  situation: "situasi / keadaan",
};

/**
 * Fallback word/phrase breakdown using smart semantic chunker & local dictionaries.
 * Groups idioms, prepositional units, and phrasal verbs together.
 * Guarantees NEVER returning an empty array for any multi-word sentence!
 */
export async function generateWordBreakdownFallback(text) {
  if (!text || typeof text !== "string") return [];
  const clean = text.trim();
  if (!clean) return [];

  const rawWords = clean.split(/\s+/).filter(Boolean);
  if (rawWords.length === 0) return [];

  // Special case: single word
  if (rawWords.length === 1) {
    const rawWord = rawWords[0];
    const cleanWord = rawWord.replace(/^[^\w']+|[^\w']+$/g, "").toLowerCase();
    let arti =
      BREAKDOWN_KNOWN_WORDS[cleanWord] ||
      vocab1000[cleanWord]?.arti ||
      cleanWord;
    return [{ phrase: rawWord, arti: normalizePronounsToJaksel(arti) }];
  }

  // Multi-word semantic chunking
  const units = [];
  let i = 0;

  while (i < rawWords.length) {
    let matched = false;

    // Try multi-word phrases (longest match from 4 words down to 2)
    for (let len = Math.min(4, rawWords.length - i); len >= 2; len--) {
      const slice = rawWords.slice(i, i + len);
      const joinedClean = slice
        .map((w) => w.replace(/^[^\w']+|[^\w']+$/g, "").toLowerCase())
        .join(" ");

      if (BREAKDOWN_KNOWN_PHRASES[joinedClean]) {
        units.push({
          phrase: slice.join(" "),
          arti: BREAKDOWN_KNOWN_PHRASES[joinedClean],
        });
        i += len;
        matched = true;
        break;
      }
    }

    if (!matched) {
      const current = rawWords[i];
      const cleanCurrent = current.replace(/^[^\w']+|[^\w']+$/g, "");

      // Group 'to' or 'with' with subsequent word if available
      if (
        (cleanCurrent.toLowerCase() === "to" || cleanCurrent.toLowerCase() === "with") &&
        i + 1 < rawWords.length
      ) {
        const nextWord = rawWords[i + 1];
        const cleanNext = nextWord.replace(/^[^\w']+|[^\w']+$/g, "").toLowerCase();
        const nextArti =
          BREAKDOWN_KNOWN_WORDS[cleanNext] ||
          vocab1000[cleanNext]?.arti ||
          cleanNext;
        const prefix = cleanCurrent.toLowerCase() === "to" ? "untuk / ke" : "sama / bareng";
        units.push({
          phrase: `${current} ${nextWord}`,
          arti: `${prefix} ${nextArti}`,
        });
        i += 2;
      } else {
        const cleanWord = cleanCurrent.toLowerCase();
        let arti =
          BREAKDOWN_KNOWN_WORDS[cleanWord] ||
          vocab1000[cleanWord]?.arti ||
          "";

        units.push({
          phrase: current,
          arti: arti,
        });
        i++;
      }
    }
  }

  // If an entire multi-word idiom was matched as a single unit (e.g. "piece of cake"),
  // also add its component words so the user gets multiple rich 3D cards to flip
  if (units.length === 1 && rawWords.length >= 2) {
    const mainIdiom = units[0];
    mainIdiom.arti = `${mainIdiom.arti} (Idiom / Ungkapan)`;
    for (const w of rawWords) {
      const cleanW = w.replace(/^[^\w']+|[^\w']+$/g, "").toLowerCase();
      if (cleanW && cleanW !== mainIdiom.phrase.toLowerCase()) {
        const wArti =
          BREAKDOWN_KNOWN_WORDS[cleanW] ||
          vocab1000[cleanW]?.arti ||
          "";
        units.push({
          phrase: w,
          arti: wArti,
        });
      }
    }
  }

  // If any units are missing an Indonesian translation, try quick fetchLiveTranslation
  const results = await Promise.all(
    units.map(async (unit) => {
      let arti = unit.arti;
      if (!arti || arti.trim().length === 0) {
        try {
          const cleanP = unit.phrase.replace(/^[^\w']+|[^\w']+$/g, "").trim();
          const live = await fetchLiveTranslation(cleanP || unit.phrase);
          if (live && live.trim().toLowerCase() !== cleanP.toLowerCase()) {
            arti = live;
          }
        } catch {
          // ignore error
        }
      }
      if (!arti || arti.trim().length === 0) {
        arti = unit.phrase;
      }
      return {
        phrase: unit.phrase,
        arti: normalizePronounsToJaksel(arti),
      };
    })
  );

  return results.length > 0
    ? results
    : rawWords.map((w) => ({ phrase: w, arti: w }));
}
