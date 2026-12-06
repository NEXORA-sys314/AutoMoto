/**
 * One spelling per make and model. Listings arrive from several sites, half in Hebrew and half in
 * English, with stray spaces, capitals and fuel words in the model name ("TIGGO8 PRO PHEV",
 * "Tiggo 8 Pro", "טיגו 8 פרו"). Market estimates compare like with like, so they key on these.
 */

export const MAKE_NAMES: Record<string, string> = {
  "מזדה": "Mazda", "מ.ג'י": "MG", "מ.ג׳י": "MG", "בי ווי די": "BYD", "byd auto": "BYD", "seat": "Seat",
  "וולבו": "Volvo", "קאדילאק": "Cadillac", "xpeng": "Xpeng", "jaecoo": "Jaecoo", "זיקאר": "Zeekr", "zeekr": "Zeekr",
  "ג'נסיס": "Genesis", "סקיוול": "Skywell", "skywell": "Skywell", "וויה": "Voyah", "voyah": "Voyah",
  "ds automobiles": "DS", "אוואטר": "Avatr", "אווטאר": "Avatr", "מקסוס": "Maxus", "maxus": "Maxus",
  "aion": "GAC", "גי.איי.סי": "GAC", "הונגצ'י": "Hongqi", "kgm": "KGM", "קיי ג'י מובילי": "KGM", "קיי גי אם": "KGM",
  "סאנגיונג": "KGM", "ssangyong": "KGM", "אורה": "ORA", "ג'אק": "JAC", "ג'יי איי סי": "JAC", "jac": "JAC",
  "וואי": "WEY", "wey": "WEY", "קרייזלר": "Chrysler", "לנדרובר": "Land Rover", "מזארטי": "Maserati", "פרארי": "Ferrari",
  "דיימלר קרייזלר": "Mercedes", "mercedes-benz": "Mercedes", "דייהטסו": "Daihatsu", "ביואיק": "Buick",
  "למבורגיני": "Lamborghini", "אסטון מרטין": "Aston Martin", "דאציה": "Dacia", "ג'יפ אוונג'ר": "Jeep",
  "איויאיסי": "EVeasy", "eveasy": "EVeasy", "אבראט": "Abarth", "איווייס": "Aiways", "יודו": "Yudo",
  "דיפאל": "Deepal", "פאריזון": "Farizon", "פוטון": "Foton", "קארמה": "Karma", "ג'יוואן": "Geewan", "פורתינג": "Forthing",
  "יונדאי": "Hyundai", "קיה": "Kia", "פיג'ו": "Peugeot", "סקודה": "Skoda", "רנו": "Renault", "צ'רי": "Chery",
  "סיטרואן": "Citroen", "ניסאן": "Nissan", "טויוטה": "Toyota", "מיצובישי": "Mitsubishi", "שברולט": "Chevrolet",
  "סובארו": "Subaru", "סיאט": "Seat", "פורד": "Ford", "אאודי": "Audi", "אופל": "Opel", "מרצדס": "Mercedes",
  "סוזוקי": "Suzuki", "ג'יפ": "Jeep", "פולקסווגן": "Volkswagen", "טסלה": "Tesla", "איסוזו": "Isuzu", "קופרה": "Cupra",
  "אלפא רומיאו": "Alfa Romeo", "הונדה": "Honda", "לקסוס": "Lexus", "פיאט": "Fiat", "מיני": "Mini", "ג'ילי": "Geely",
  "יגואר": "Jaguar", "פורשה": "Porsche", "דונגפנג": "Dongfeng", "אינפיניטי": "Infiniti", "לינק אנד קו": "Lynk & Co",
};

/** Hebrew model names (and odd spellings) to the English the other sites use. Keys are already squashed. */
const MODELS: Record<string, string> = {
  "אלנטרה": "elantra", "קונה": "kona", "וניו": "venue", "סונטה": "sonata", "אקסנט": "accent", "סנטהפה": "santafe",
  "פליסייד": "palisade", "איוניק": "ioniq", "טוסון": "tucson", "סלטוס": "seltos", "סטוניק": "stonic", "סיד": "ceed",
  "ריו": "rio", "סורנטו": "sorento", "פורטה": "forte", "פיקנטו": "picanto", "נירו": "niro", "ספורטז": "sportage",
  "קרניבל": "carnival", "סופרב": "superb", "קאמיק": "kamiq", "סקאלה": "scala", "קארוק": "karoq", "פאביה": "fabia",
  "ראפיד": "rapid", "אניאק": "enyaq", "יטי": "yeti", "אוקטביה": "octavia", "קודיאק": "kodiaq", "מגאן": "megane",
  "קליאו": "clio", "קפצור": "captur", "ארקנה": "arkana", "קאדגר": "kadjar", "קנגו": "kangoo", "גראנדקופה": "grandcoupe",
  "קלאוס": "koleos", "קולאוס": "koleos", "טראפיק": "trafic", "אוסטרל": "austral", "טיגו8פרו": "tiggo8pro",
  "טיגו7פרו": "tiggo7pro", "ברלינגו": "berlingo", "c4ספייסטורר": "c4spacetourer", "גמפי": "jumpy", "קשקאי": "qashqai",
  "סנטרה": "sentra", "גוק": "juke", "מיקרה": "micra", "ארמדה": "armada", "אלטימה": "altima", "איקסטרייל": "xtrail",
  "יאריסקרוס": "yariscross", "היילקס": "hilux", "לנדקרוזר": "landcruiser", "אייגו": "aygo", "טקומה": "tacoma",
  "פרואייס": "proace", "proacecity": "proace", "קאמרי": "camry", "אוריס": "auris", "קורולהקרוס": "corollacross",
  "גראנדהיילנדר": "grandhighlander", "סיינה": "sienna", "סיטי": "city", "קורולה": "corolla", "יאריס": "yaris",
  "אקליפסקרוס": "eclipsecross", "ספייססטאר": "spacestar", "פאגרו": "pajero", "לנסר": "lancer", "אאוטלנדר": "outlander",
  "l200": "l200", "ספארק": "spark", "טראקס": "trax", "טריילבליזר": "trailblazer", "אקוינוקס": "equinox",
  "טרוורס": "traverse", "קורבט": "corvette", "מאליבו": "malibu", "בלייזר": "blazer", "סילברדוev": "silverado",
  "קפטיבהספורט": "captiva", "פורסטר": "forester", "xvcrosstrek": "xv", "crosstrek": "xv", "ארונה": "arona",
  "אטקה": "ateca", "לאון": "leon", "איביזה": "ibiza", "פוקוס": "focus", "אדג": "edge", "קוגה": "kuga", "ברונקו": "bronco",
  "פומה": "puma", "מוקה": "mokka", "mokkax": "mokka", "קרוסלנד": "crossland", "crosslandx": "crossland", "קורסה": "corsa",
  "grandlandx": "grandland", "גרנדלנדx": "grandland", "גרנדלנד": "grandland", "קומבו": "combo", "אסטרה": "astra",
  "אסטרהברלינה": "astra", "אדם": "adam", "אינסיגניה": "insignia", "זפירה": "zafira", "ויטארה": "vitara",
  "איגניס": "ignis", "sx4crossover": "crossover", "scross": "crossover", "סוויפט": "swift", "jaecoo7": "7",
  "גראנדצירוקי": "grandcherokee", "גרנדצירוקי": "grandcherokee", "רנגלר": "wrangler", "קומפאס": "compass",
  "צירוקי": "cherokee", "רנגייד": "renegade", "רוביקון": "wrangler", "טיגואן": "tiguan", "פולו": "polo",
  "פאסאט": "passat", "טרנספורטר": "transporter", "אטלס": "atlas", "גטה": "jetta", "גולף": "golf", "tcross": "tcross",
  "רינגרובראווק": "evoque", "rangeroverevoque": "evoque", "דיפנדר": "defender", "ריינגרוברספורט": "rangeroversport",
  "רינגרוברספורט": "rangeroversport", "rrsportp530": "rangeroversport", "rangroversport": "rangeroversport",
  "רינגרובר": "rangerover", "דיסקבריספורט": "discoverysport", "רינגרוברולאר": "velar", "פורמנטור": "formentor",
  "סטלביו": "stelvio", "גוליטה": "giulietta", "גוליה": "giulia", "טונאלה": "tonale", "גאז": "jazz", "קופר": "cooper",
  "קאנטרימן": "countryman", "דובלו": "doblo", "סקודו": "scudo", "פונטו": "punto", "טיפו": "tipo", "דוקאטו": "ducato",
  "קאיין": "cayenne", "מקאן": "macan", "פאנאמרה": "panamera", "718בוקסטר": "boxster", "קאיימן": "cayman",
  "רקסטון": "rexton", "קורנדו": "korando", "רודיוס": "rodius", "אקטיוןספורט": "actyon", "אסקלייד": "escalade",
  "לבנטה": "levante", "גיבלי": "ghibli", "גראנדוויאגר": "grandvoyager", "גראנדקראוון": "grandcaravan",
  "צאלנגר": "challenger", "קאליבר": "caliber", "גרני": "journey", "טריוס": "terios", "לקרוס": "lacrosse", "לודגי": "lodgy",
  "סיירהev": "sierra", "האמרev": "hummer", "hummerev": "hummer", "בוקס": "box", "קוראז": "courage",
  "סיליון05": "sealion5", "סיליאון05": "sealion5", "סיליאון07": "sealion7", "sealion05": "sealion5", "סילu": "sealu",
  "סיל5": "seal5", "אטו2": "atto2", "דולפיןסרף": "dolphinsurf", "byddolphin": "dolphin", "סטארייemi": "starray",
  "geometryc": "geometryc", "lynkco01": "01", "lynkco02": "02", "lynkco08": "08", "zeekrx": "x", "zeekr7x": "7x",
  "zeekr001": "001", "avatr11": "11", "eterron9": "eterron9", "אי-טרון9": "eterron9", "איטרון9": "eterron9",
  "edeliver5combi": "edeliver5", "aionht": "ht", "aiony": "y", "jac40": "40", "jac30": "30", "gwm5": "5",
  "funkycat": "funkycat", "weycoffee01": "coffee01", "seres3": "3", "e3": "3", "e-js4": "ejs4", "omoda7": "7",
  "glaקלאס": "gla", "claקלאס": "cla", "cקלאס": "c", "sקלאס": "s", "eקלאס": "e", "aקלאס": "a", "clsקלאס": "cls",
  "gclass": "g", "glcקופה": "glccoupe", "eqa250plus": "eqa", "סדרה1": "1", "סדרה2": "2", "סדרה3": "3", "סדרה4": "4",
  "סדרה5": "5", "סדרה7": "7", "3series": "3", "nx450phev": "nx", "nx350h": "nx", "is300h": "is",
  "genesisgv60": "gv60", "i25": "accent", "e-pace": "epace", "f-pace": "fpace", "i-pace": "ipace",
  "הוסדו": "hs", "אקסטרייל": "xtrail", "גטס": "getz", "הילנדר": "highlander", "טונדרה": "tundra", "אוונסיס": "avensis",
  "פיאסטה": "fiesta", "סוניק": "sonic", "אורלנדו": "orlando", "קרוז": "cruze", "ארטאון": "arteon", "אימפרזה": "impreza",
  "מקסימה": "maxima", "קאדי": "caddy", "פרונטרה": "frontera", "גראנלנד": "grandland", "קרוסלנדx": "crossland",
  "אוקטביהסטיישן": "octavia", "911קאררה": "911", "carrera911": "911", "גוניור": "junior", "c3אירקרוסר": "c3aircross", "טיאגו4פרו": "tiggo4pro",
  "גלקסיe5": "galaxye5", "zssuv": "zs", "7crossback": "7", "glccoupe": "glc", "גיולייטה": "giulietta", "ehs7": "ehs7", "e-hs9": "ehs9", "גראנדקופהקולאוס": "koleos",
};

/** Words that say how the car is powered rather than which car it is. Fuel is compared separately. */
const FUEL_WORDS = /\b(phev|hev|bev|ev|hybrid|plug-?in|היברידי|חשמלי|פלאגאין)\b/gi;
const squash = (s: string) => s.toLowerCase().replace(/[\s\-_.'׳"״/()·,+]+/g, "");

export function canonMake(make: string): string {
  const t = (make ?? "").trim();
  return MAKE_NAMES[t] ?? MAKE_NAMES[t.toLowerCase()] ?? t;
}

/** The model as one comparable token: "TIGGO8 PRO PHEV" → "tiggo8pro", "קשקאי" → "qashqai". */
export function canonModel(make: string, model: string): string {
  const mk = canonMake(make);
  let m = (model ?? "").trim();
  // Some sites repeat the make in the model ("ZEEKR X", "JAC 40", "LYNKCO 01").
  for (const p of [mk, mk.replace(/\s|&/g, ""), "lynkco", "lynk & co"]) {
    if (p && m.toLowerCase().startsWith(p.toLowerCase() + " ")) { m = m.slice(p.length).trim(); break; }
  }
  const raw = squash(model ?? "");
  if (MODELS[raw]) return MODELS[raw];
  const k = squash(m.replace(FUEL_WORDS, " "));
  return MODELS[k] ?? (k || raw);
}

export const canonKey = (l: { make: string; model: string }) => `${canonMake(l.make).toLowerCase()}|${canonModel(l.make, l.model)}`;

/** Trim level when the source puts it first in the description ("SUPREME · carwiz"). */
export function trimOf(l: { description?: string }): string | undefined {
  const d = l.description;
  if (!d || !d.includes(" · ")) return undefined;
  const t = d.split(" · ")[0].trim();
  return t && t.length <= 40 && !t.includes(":") ? squash(t) : undefined;
}

/** Previous ownership when the source states it (freesbe: "בעלות קודמת: ליסינג"). */
export function prevOwnershipOf(l: { description?: string }): "private" | "lease" | "rental" | "company" | undefined {
  const m = l.description?.match(/בעלות קודמת:\s*([^·]+)/);
  if (!m) return undefined;
  const v = m[1];
  return /השכרה/.test(v) ? "rental" : /ליסינג/.test(v) ? "lease" : /חברה/.test(v) ? "company" : /פרטי/.test(v) ? "private" : undefined;
}

/** Every spelling we know for a canonical model token (the Hebrew ones above plus the token itself). */
export function modelSpellings(canonical: string): string[] {
  return [canonical, ...Object.keys(MODELS).filter((k) => MODELS[k] === canonical)];
}
/** Every spelling we know for a canonical make ("Mazda" → "mazda", "מזדה", …). */
export function makeSpellings(make: string): string[] {
  return [make.toLowerCase(), ...Object.keys(MAKE_NAMES).filter((k) => MAKE_NAMES[k] === make)];
}
export { squash as squashName };
