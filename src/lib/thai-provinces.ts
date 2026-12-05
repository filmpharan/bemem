export type ThaiRegion =
  | "ภาคกลาง"
  | "ภาคเหนือ"
  | "ภาคตะวันออกเฉียงเหนือ"
  | "ภาคตะวันออก"
  | "ภาคตะวันตก"
  | "ภาคใต้";

export interface ThaiProvince {
  id: string;
  nameTh: string;
  nameEn: string;
  region: ThaiRegion;
}

/**
 * Non-province SVG feature included in @svg-maps/thailand (Songkhla Lake).
 */
export const MAP_WATER_FEATURE_IDS = new Set<string>(["lksg"]);

/**
 * Complete 77 official provinces of Thailand mapped to @svg-maps/thailand location IDs.
 */
export const THAI_PROVINCES: ThaiProvince[] = [
  // ภาคกลาง
  { id: "bkk", nameTh: "กรุงเทพมหานคร", nameEn: "Bangkok", region: "ภาคกลาง" },
  { id: "spk", nameTh: "สมุทรปราการ", nameEn: "Samut Prakan", region: "ภาคกลาง" },
  { id: "nbi", nameTh: "นนทบุรี", nameEn: "Nonthaburi", region: "ภาคกลาง" },
  { id: "pte", nameTh: "ปทุมธานี", nameEn: "Pathum Thani", region: "ภาคกลาง" },
  { id: "aya", nameTh: "พระนครศรีอยุธยา", nameEn: "Phra Nakhon Si Ayutthaya", region: "ภาคกลาง" },
  { id: "atg", nameTh: "อ่างทอง", nameEn: "Ang Thong", region: "ภาคกลาง" },
  { id: "lri", nameTh: "ลพบุรี", nameEn: "Lop Buri", region: "ภาคกลาง" },
  { id: "sbr", nameTh: "สิงห์บุรี", nameEn: "Sing Buri", region: "ภาคกลาง" },
  { id: "cnt", nameTh: "ชัยนาท", nameEn: "Chai Nat", region: "ภาคกลาง" },
  { id: "sri", nameTh: "สระบุรี", nameEn: "Saraburi", region: "ภาคกลาง" },
  { id: "nyk", nameTh: "นครนายก", nameEn: "Nakhon Nayok", region: "ภาคกลาง" },
  { id: "nsn", nameTh: "นครสวรรค์", nameEn: "Nakhon Sawan", region: "ภาคกลาง" },
  { id: "uti", nameTh: "อุทัยธานี", nameEn: "Uthai Thani", region: "ภาคกลาง" },
  { id: "kpt", nameTh: "กำแพงเพชร", nameEn: "Kamphaeng Phet", region: "ภาคกลาง" },
  { id: "sti", nameTh: "สุโขทัย", nameEn: "Sukhothai", region: "ภาคกลาง" },
  { id: "plk", nameTh: "พิษณุโลก", nameEn: "Phitsanulok", region: "ภาคกลาง" },
  { id: "pct", nameTh: "พิจิตร", nameEn: "Phichit", region: "ภาคกลาง" },
  { id: "pnb", nameTh: "เพชรบูรณ์", nameEn: "Phetchabun", region: "ภาคกลาง" },
  { id: "spb", nameTh: "สุพรรณบุรี", nameEn: "Suphan Buri", region: "ภาคกลาง" },
  { id: "npt", nameTh: "นครปฐม", nameEn: "Nakhon Pathom", region: "ภาคกลาง" },
  { id: "skn", nameTh: "สมุทรสาคร", nameEn: "Samut Sakhon", region: "ภาคกลาง" },
  { id: "skm", nameTh: "สมุทรสงคราม", nameEn: "Samut Songkhram", region: "ภาคกลาง" },

  // ภาคตะวันออก
  { id: "cbi", nameTh: "ชลบุรี", nameEn: "Chon Buri", region: "ภาคตะวันออก" },
  { id: "ryg", nameTh: "ระยอง", nameEn: "Rayong", region: "ภาคตะวันออก" },
  { id: "cti", nameTh: "จันทบุรี", nameEn: "Chanthaburi", region: "ภาคตะวันออก" },
  { id: "trt", nameTh: "ตราด", nameEn: "Trat", region: "ภาคตะวันออก" },
  { id: "cco", nameTh: "ฉะเชิงเทรา", nameEn: "Chachoengsao", region: "ภาคตะวันออก" },
  { id: "pri", nameTh: "ปราจีนบุรี", nameEn: "Prachin Buri", region: "ภาคตะวันออก" },
  { id: "skw", nameTh: "สระแก้ว", nameEn: "Sa Kaeo", region: "ภาคตะวันออก" },

  // ภาคตะวันออกเฉียงเหนือ
  { id: "nma", nameTh: "นครราชสีมา", nameEn: "Nakhon Ratchasima", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "brm", nameTh: "บุรีรัมย์", nameEn: "Buriram", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "srn", nameTh: "สุรินทร์", nameEn: "Surin", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "ssk", nameTh: "ศรีสะเกษ", nameEn: "Si Sa Ket", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "ubn", nameTh: "อุบลราชธานี", nameEn: "Ubon Ratchathani", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "yst", nameTh: "ยโสธร", nameEn: "Yasothon", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "cpm", nameTh: "ชัยภูมิ", nameEn: "Chaiyaphum", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "acr", nameTh: "อำนาจเจริญ", nameEn: "Amnat Charoen", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "bkn", nameTh: "บึงกาฬ", nameEn: "Bueng Kan", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "nbp", nameTh: "หนองบัวลำภู", nameEn: "Nong Bua Lam Phu", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "kkn", nameTh: "ขอนแก่น", nameEn: "Khon Kaen", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "udn", nameTh: "อุดรธานี", nameEn: "Udon Thani", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "lei", nameTh: "เลย", nameEn: "Loei", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "nki", nameTh: "หนองคาย", nameEn: "Nong Khai", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "mkm", nameTh: "มหาสารคาม", nameEn: "Maha Sarakham", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "ret", nameTh: "ร้อยเอ็ด", nameEn: "Roi Et", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "ksn", nameTh: "กาฬสินธุ์", nameEn: "Kalasin", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "snk", nameTh: "สกลนคร", nameEn: "Sakon Nakhon", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "npm", nameTh: "นครพนม", nameEn: "Nakhon Phanom", region: "ภาคตะวันออกเฉียงเหนือ" },
  { id: "mdh", nameTh: "มุกดาหาร", nameEn: "Mukdahan", region: "ภาคตะวันออกเฉียงเหนือ" },

  // ภาคเหนือ
  { id: "cmi", nameTh: "เชียงใหม่", nameEn: "Chiang Mai", region: "ภาคเหนือ" },
  { id: "lpn", nameTh: "ลำพูน", nameEn: "Lamphun", region: "ภาคเหนือ" },
  { id: "lpg", nameTh: "ลำปาง", nameEn: "Lampang", region: "ภาคเหนือ" },
  { id: "utd", nameTh: "อุตรดิตถ์", nameEn: "Uttaradit", region: "ภาคเหนือ" },
  { id: "pre", nameTh: "แพร่", nameEn: "Phrae", region: "ภาคเหนือ" },
  { id: "nan", nameTh: "น่าน", nameEn: "Nan", region: "ภาคเหนือ" },
  { id: "pyo", nameTh: "พะเยา", nameEn: "Phayao", region: "ภาคเหนือ" },
  { id: "cri", nameTh: "เชียงราย", nameEn: "Chiang Rai", region: "ภาคเหนือ" },
  { id: "msn", nameTh: "แม่ฮ่องสอน", nameEn: "Mae Hong Son", region: "ภาคเหนือ" },

  // ภาคตะวันตก
  { id: "tak", nameTh: "ตาก", nameEn: "Tak", region: "ภาคตะวันตก" },
  { id: "rbr", nameTh: "ราชบุรี", nameEn: "Ratchaburi", region: "ภาคตะวันตก" },
  { id: "kri", nameTh: "กาญจนบุรี", nameEn: "Kanchanaburi", region: "ภาคตะวันตก" },
  { id: "pbi", nameTh: "เพชรบุรี", nameEn: "Phetchaburi", region: "ภาคตะวันตก" },
  { id: "pkn", nameTh: "ประจวบคีรีขันธ์", nameEn: "Prachuap Khiri Khan", region: "ภาคตะวันตก" },

  // ภาคใต้
  { id: "nrt", nameTh: "นครศรีธรรมราช", nameEn: "Nakhon Si Thammarat", region: "ภาคใต้" },
  { id: "kbi", nameTh: "กระบี่", nameEn: "Krabi", region: "ภาคใต้" },
  { id: "pna", nameTh: "พังงา", nameEn: "Phangnga", region: "ภาคใต้" },
  { id: "pkt", nameTh: "ภูเก็ต", nameEn: "Phuket", region: "ภาคใต้" },
  { id: "sni", nameTh: "สุราษฎร์ธานี", nameEn: "Surat Thani", region: "ภาคใต้" },
  { id: "rng", nameTh: "ระนอง", nameEn: "Ranong", region: "ภาคใต้" },
  { id: "cpn", nameTh: "ชุมพร", nameEn: "Chumphon", region: "ภาคใต้" },
  { id: "ska", nameTh: "สงขลา", nameEn: "Songkhla", region: "ภาคใต้" },
  { id: "stn", nameTh: "สตูล", nameEn: "Satun", region: "ภาคใต้" },
  { id: "trg", nameTh: "ตรัง", nameEn: "Trang", region: "ภาคใต้" },
  { id: "plg", nameTh: "พัทลุง", nameEn: "Phatthalung", region: "ภาคใต้" },
  { id: "ptn", nameTh: "ปัตตานี", nameEn: "Pattani", region: "ภาคใต้" },
  { id: "yla", nameTh: "ยะลา", nameEn: "Yala", region: "ภาคใต้" },
  { id: "nwt", nameTh: "นราธิวาส", nameEn: "Narathiwat", region: "ภาคใต้" },
];

const PROVINCE_BY_ID = new Map<string, ThaiProvince>(
  THAI_PROVINCES.map((p) => [p.id, p])
);

const PROVINCE_BY_THAI_NAME = new Map<string, ThaiProvince>(
  THAI_PROVINCES.map((p) => [p.nameTh, p])
);

export const THAI_PROVINCES_SORTED: ThaiProvince[] = [...THAI_PROVINCES].sort(
  (a, b) => a.nameTh.localeCompare(b.nameTh, "th")
);

export function getProvinceById(id: string): ThaiProvince | undefined {
  return PROVINCE_BY_ID.get(id);
}

export function getProvinceByThaiName(nameTh: string): ThaiProvince | undefined {
  return PROVINCE_BY_THAI_NAME.get(nameTh.trim());
}

const PROVINCE_ALIASES: Record<string, string> = {
  กทม: "กรุงเทพมหานคร",
  "กทม.": "กรุงเทพมหานคร",
  กรุงเทพ: "กรุงเทพมหานคร",
  "กรุงเทพฯ": "กรุงเทพมหานคร",
  bkk: "กรุงเทพมหานคร",
  bangkok: "กรุงเทพมหานคร",
  โคราช: "นครราชสีมา",
  korat: "นครราชสีมา",
  อยุธยา: "พระนครศรีอยุธยา",
  ayutthaya: "พระนครศรีอยุธยา",
  พัทยา: "ชลบุรี",
  pattaya: "ชลบุรี",
  หาดใหญ่: "สงขลา",
  "hat yai": "สงขลา",
  hatyai: "สงขลา",
  หัวหิน: "ประจวบคีรีขันธ์",
  "hua hin": "ประจวบคีรีขันธ์",
  เกาะสมุย: "สุราษฎร์ธานี",
  สมุย: "สุราษฎร์ธานี",
  samui: "สุราษฎร์ธานี",
  พังงา: "พังงา",
  "phang nga": "พังงา",
  ชลบุรี: "ชลบุรี",
  chonburi: "ชลบุรี",
  buriram: "บุรีรัมย์",
  "buri ram": "บุรีรัมย์",
  sisaket: "ศรีสะเกษ",
  "si sa ket": "ศรีสะเกษ",
  lopburi: "ลพบุรี",
  "lop buri": "ลพบุรี",
  prachinburi: "ปราจีนบุรี",
  "prachin buri": "ปราจีนบุรี",
  chainat: "ชัยนาท",
  "chai nat": "ชัยนาท",
  singburi: "สิงห์บุรี",
  "sing buri": "สิงห์บุรี",
  suphanburi: "สุพรรณบุรี",
  "suphan buri": "สุพรรณบุรี",
};

const PROVINCE_BY_EN_LOWER = new Map<string, string>(
  THAI_PROVINCES.map((p) => [p.nameEn.toLowerCase(), p.nameTh])
);

/**
 * Normalizes a raw province name (with prefixes like "จ."/"จังหวัด", aliases like "กทม."/"โคราช",
 * or English spellings) to one of the 77 official Thai province names.
 * Returns empty string if no match is found.
 */
export function normalizeThaiProvinceName(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^(จังหวัด|จ\.)\s*/u, "")
    .replace(/\s+/g, " ");

  if (!cleaned) return "";

  if (PROVINCE_BY_THAI_NAME.has(cleaned)) {
    return cleaned;
  }

  const lower = cleaned.toLowerCase();
  if (PROVINCE_ALIASES[lower]) {
    return PROVINCE_ALIASES[lower];
  }
  if (PROVINCE_BY_EN_LOWER.has(lower)) {
    return PROVINCE_BY_EN_LOWER.get(lower)!;
  }

  // Fallback: check if any official Thai province name is contained in the string
  const partial = THAI_PROVINCES.find((p) => cleaned.includes(p.nameTh));
  return partial ? partial.nameTh : "";
}

/**
 * Normalizes a Thai district/amphoe/khet name for matching against GeoJSON `amp_th`
 * by stripping prefixes like "อำเภอ", "อ.", "เขต" and collapsing whitespace.
 */
export function normalizeThaiDistrictName(raw: string): string {
  return raw
    .trim()
    .replace(/^(อำเภอ|อ\.|เขต)\s*/u, "")
    .replace(/\s+/g, "")
    .toLowerCase();
}

