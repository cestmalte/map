/* Visa data from Wikipedia, for scripts/build_visa_all.py.

   Wikipedia blocks the build container, so this runs in a browser instead:
   open any page on en.wikipedia.org, paste this file into the developer console,
   wait about two minutes, and save the printed JSON as data/input/visa-wikipedia.json.

   Source: the "Visa requirements for <X> citizens" articles (CC BY-SA 4.0).
   For each passport it reads the main "Visa requirement / Allowed stay" tables,
   then any other table for the places the main table often leaves out
   (Kosovo, Taiwan, Palestine, Northern Cyprus, Hong Kong, Macao).

   Output: {"asOf", "revisions": {PASSPORT: revid}, "dest": [...], "p": {PASSPORT: [token...]}}
   Tokens as in data/visa-all.json: number = visa-free days, "F" visa free (no limit given),
   "T" eTA, "A" visa on arrival, "E" e-visa, "V" visa required, "N" no admission, null = not listed.
   Where a cell offers several ways in ("eVisa / Visa on arrival"), the easiest one wins.
*/
(async () => {
  // Passport -> article title ("Visa requirements for <title> citizens")
  const TITLE = {AFG:"Afghan",AGO:"Angolan",ALB:"Albanian",AND:"Andorran",ARE:"Emirati",ARG:"Argentine",ARM:"Armenian",ATG:"Antigua and Barbuda",AUS:"Australian",AUT:"Austrian",AZE:"Azerbaijani",BDI:"Burundian",BEL:"Belgian",BEN:"Beninese",BFA:"Burkinabe",BGD:"Bangladeshi",BGR:"Bulgarian",BHR:"Bahraini",BHS:"Bahamian",BIH:"Bosnia and Herzegovina",BLR:"Belarusian",BLZ:"Belizean",BOL:"Bolivian",BRA:"Brazilian",BRB:"Barbadian",BRN:"Bruneian",BTN:"Bhutanese",BWA:"Botswana",CAF:"Central African",CAN:"Canadian",CHE:"Swiss",CHL:"Chilean",CHN:"Chinese",CIV:"Ivorian",CMR:"Cameroonian",COD:"Democratic Republic of the Congo",COG:"Republic of the Congo",COL:"Colombian",COM:"Comorian",CPV:"Cape Verdean",CRI:"Costa Rican",CUB:"Cuban",CYN:"Northern Cypriot",CYP:"Cypriot",CZE:"Czech",DEU:"German",DJI:"Djiboutian",DMA:"Dominica",DNK:"Danish",DOM:"Dominican Republic",DZA:"Algerian",ECU:"Ecuadorian",EGY:"Egyptian",ERI:"Eritrean",ESP:"Spanish",EST:"Estonian",ETH:"Ethiopian",FIN:"Finnish",FJI:"Fijian",FRA:"French",FSM:"Micronesian",GAB:"Gabonese",GBR:"British",GEO:"Georgian",GHA:"Ghanaian",GIN:"Guinean",GMB:"Gambian",GNB:"Guinea-Bissauan",GNQ:"Equatorial Guinean",GRC:"Greek",GRD:"Grenadian",GTM:"Guatemalan",GUY:"Guyanese",HKG:"Chinese citizens of Hong Kong",HND:"Honduran",HRV:"Croatian",HTI:"Haitian",HUN:"Hungarian",IDN:"Indonesian",IND:"Indian",IRL:"Irish",IRN:"Iranian",IRQ:"Iraqi",ISL:"Icelandic",ISR:"Israeli",ITA:"Italian",JAM:"Jamaican",JOR:"Jordanian",JPN:"Japanese",KAZ:"Kazakhstani",KEN:"Kenyan",KGZ:"Kyrgyzstani",KHM:"Cambodian",KIR:"Kiribati",KNA:"Saint Kitts and Nevis",KOR:"South Korean",KWT:"Kuwaiti",LAO:"Laotian",LBN:"Lebanese",LBR:"Liberian",LBY:"Libyan",LCA:"Saint Lucian",LIE:"Liechtenstein",LKA:"Sri Lankan",LSO:"Lesotho",LTU:"Lithuanian",LUX:"Luxembourgish",LVA:"Latvian",MAC:"Chinese citizens of Macau",MAR:"Moroccan",MCO:"Monégasque",MDA:"Moldovan",MDG:"Malagasy",MDV:"Maldivian",MEX:"Mexican",MHL:"Marshall Islands",MKD:"citizens of North Macedonia",MLI:"Malian",MLT:"Maltese",MMR:"Myanmar",MNE:"Montenegrin",MNG:"Mongolian",MOZ:"Mozambican",MRT:"Mauritanian",MUS:"Mauritian",MWI:"Malawian",MYS:"Malaysian",NAM:"Namibian",NER:"Nigerien",NGA:"Nigerian",NIC:"Nicaraguan",NLD:"Dutch",NOR:"Norwegian",NPL:"Nepalese",NRU:"Nauruan",NZL:"New Zealand",OMN:"Omani",PAK:"Pakistani",PAN:"Panamanian",PER:"Peruvian",PHL:"Philippine",PLW:"Palauan",PNG:"Papua New Guinean",POL:"Polish",PRK:"North Korean",PRT:"Portuguese",PRY:"Paraguayan",PSE:"Palestinian",QAT:"Qatari",ROU:"Romanian",RUS:"Russian",RWA:"Rwandan",SAU:"Saudi",SDN:"Sudanese",SEN:"Senegalese",SGP:"Singapore",SLB:"Solomon Islands",SLE:"Sierra Leonean",SLV:"Salvadoran",SMR:"Sammarinese",SOM:"Somali",SRB:"Serbian",SSD:"South Sudanese",STP:"Santomean",SUR:"Surinamese",SVK:"Slovak",SVN:"Slovenian",SWE:"Swedish",SWZ:"Swazi",SYC:"Seychellois",SYR:"Syrian",TCD:"Chadian",TGO:"Togolese",THA:"Thai",TJK:"Tajikistani",TKM:"Turkmenistani",TLS:"East Timorese",TON:"Tongan",TTO:"Trinidad and Tobago",TUN:"Tunisian",TUR:"Turkish",TUV:"Tuvaluan",TWN:"Taiwanese",TZA:"Tanzanian",UGA:"Ugandan",UKR:"Ukrainian",URY:"Uruguayan",USA:"United States",UZB:"Uzbekistan",VAT:"Vatican",VCT:"Saint Vincent and the Grenadines",VEN:"Venezuelan",VNM:"Vietnamese",VUT:"Vanuatu",WSM:"Samoan",XKX:"Kosovar",YEM:"Yemeni",ZAF:"South African",ZMB:"Zambian",ZWE:"Zimbabwean"};
  const title = pp => "Visa requirements for " + (/citizens/.test(TITLE[pp]) ? TITLE[pp] : TITLE[pp] + " citizens");

  // Row label -> destination id. Exact labels only, so sub-regions ("Brest and Grodno") never count.
  const NAMES = {Afghanistan:"AFG",Angola:"AGO",Albania:"ALB",Andorra:"AND","United Arab Emirates":"ARE",Argentina:"ARG",Armenia:"ARM","Antigua and Barbuda":"ATG",Australia:"AUS",Austria:"AUT",Azerbaijan:"AZE",Burundi:"BDI",Belgium:"BEL",Benin:"BEN","Burkina Faso":"BFA",Bangladesh:"BGD",Bulgaria:"BGR",Bahrain:"BHR",Bahamas:"BHS","Bosnia and Herzegovina":"BIH",Belarus:"BLR",Belize:"BLZ",Bolivia:"BOL",Brazil:"BRA",Barbados:"BRB",Brunei:"BRN",Bhutan:"BTN",Botswana:"BWA","Central African Republic":"CAF",Canada:"CAN",Switzerland:"CHE",Chile:"CHL",China:"CHN","Côte d'Ivoire":"CIV",Cameroon:"CMR","DR Congo":"COD","Republic of the Congo":"COG",Colombia:"COL",Comoros:"COM","Cabo Verde":"CPV","Costa Rica":"CRI",Cuba:"CUB","Northern Cyprus":"CYN",Cyprus:"CYP",Czechia:"CZE",Germany:"DEU",Djibouti:"DJI",Dominica:"DMA",Denmark:"DNK","Dominican Republic":"DOM",Algeria:"DZA",Ecuador:"ECU",Egypt:"EGY",Eritrea:"ERI",Spain:"ESP",Estonia:"EST",Ethiopia:"ETH",Finland:"FIN",Fiji:"FJI",France:"FRA",Micronesia:"FSM",Gabon:"GAB","United Kingdom":"GBR",Georgia:"GEO",Ghana:"GHA",Guinea:"GIN",Gambia:"GMB","Guinea-Bissau":"GNB","Equatorial Guinea":"GNQ",Greece:"GRC",Grenada:"GRD",Guatemala:"GTM",Guyana:"GUY",Honduras:"HND",Croatia:"HRV",Haiti:"HTI",Hungary:"HUN",Indonesia:"IDN",India:"IND",Ireland:"IRL",Iran:"IRN",Iraq:"IRQ",Iceland:"ISL",Israel:"ISR",Italy:"ITA",Jamaica:"JAM",Jordan:"JOR",Japan:"JPN",Kazakhstan:"KAZ",Kenya:"KEN",Kyrgyzstan:"KGZ",Cambodia:"KHM",Kiribati:"KIR","Saint Kitts and Nevis":"KNA","South Korea":"KOR",Kuwait:"KWT",Laos:"LAO",Lebanon:"LBN",Liberia:"LBR",Libya:"LBY","Saint Lucia":"LCA",Liechtenstein:"LIE","Sri Lanka":"LKA",Lesotho:"LSO",Lithuania:"LTU",Luxembourg:"LUX",Latvia:"LVA",Morocco:"MAR",Monaco:"MCO",Moldova:"MDA",Madagascar:"MDG",Maldives:"MDV",Mexico:"MEX","Marshall Islands":"MHL","North Macedonia":"MKD",Mali:"MLI",Malta:"MLT",Myanmar:"MMR",Montenegro:"MNE",Mongolia:"MNG",Mozambique:"MOZ",Mauritania:"MRT",Mauritius:"MUS",Malawi:"MWI",Malaysia:"MYS",Namibia:"NAM",Niger:"NER",Nigeria:"NGA",Nicaragua:"NIC",Netherlands:"NLD",Norway:"NOR",Nepal:"NPL",Nauru:"NRU","New Zealand":"NZL",Oman:"OMN",Pakistan:"PAK",Panama:"PAN",Peru:"PER",Philippines:"PHL",Palau:"PLW","Papua New Guinea":"PNG",Poland:"POL","North Korea":"PRK",Portugal:"PRT",Paraguay:"PRY",Palestine:"PSE",Qatar:"QAT",Romania:"ROU",Russia:"RUS",Rwanda:"RWA","Saudi Arabia":"SAU",Sudan:"SDN",Senegal:"SEN",Singapore:"SGP","Solomon Islands":"SLB","Sierra Leone":"SLE","El Salvador":"SLV","San Marino":"SMR",Somalia:"SOM",Serbia:"SRB","South Sudan":"SSD","São Tomé and Príncipe":"STP",Suriname:"SUR",Slovakia:"SVK",Slovenia:"SVN",Sweden:"SWE",Eswatini:"SWZ",Seychelles:"SYC",Syria:"SYR",Chad:"TCD",Togo:"TGO",Thailand:"THA",Tajikistan:"TJK",Turkmenistan:"TKM","Timor-Leste":"TLS",Tonga:"TON","Trinidad and Tobago":"TTO",Tunisia:"TUN",Turkey:"TUR",Tuvalu:"TUV",Taiwan:"TWN",Tanzania:"TZA",Uganda:"UGA",Ukraine:"UKR",Uruguay:"URY","United States":"USA",Uzbekistan:"UZB","Vatican City":"VAT","Saint Vincent and the Grenadines":"VCT",Venezuela:"VEN",Vietnam:"VNM",Vanuatu:"VUT",Samoa:"WSM",Kosovo:"XKX",Yemen:"YEM","South Africa":"ZAF",Zambia:"ZMB",Zimbabwe:"ZWE",
    "The Bahamas":"BHS","Cape Verde":"CPV","Democratic Republic of the Congo":"COD","Czech Republic":"CZE","The Gambia":"GMB","Federated States of Micronesia":"FSM",Vatican:"VAT","Turkish Republic of Northern Cyprus":"CYN","North Cyprus":"CYN","Australia and territories":"AUS","United Kingdom and Crown dependencies":"GBR","United States and territories":"USA","France and territories":"FRA","New Zealand and territories":"NZL","Denmark and territories":"DNK","China and territories":"CHN","Ireland (Republic of)":"IRL","China (People's Republic of)":"CHN","Mainland China":"CHN","Taiwan (Republic of China)":"TWN","Palestinian Territory":"PSE","Palestinian territories":"PSE","State of Palestine":"PSE","East Timor":"TLS","Ivory Coast":"CIV","Hong Kong":"HKG",Macao:"MAC",Macau:"MAC",Swaziland:"SWZ","Türkiye":"TUR",Burma:"MMR"};
  const EXTRA = new Set(["XKX", "TWN", "PSE", "CYN", "HKG", "MAC"]);
  const DEST = [...new Set(Object.values(NAMES))].filter(d => d !== "HKG" && d !== "MAC").sort().concat(["HKG", "MAC"]);

  // Wikipedia wording -> map category. Order matters: the easiest way in wins.
  function category(text) {
    const s = text.toLowerCase().replace(/\[citation needed ?\]/g, "").trim();
    if (/visa waiver program/.test(s)) return "T";
    if (/mainland travel permit for taiwan/.test(s)) return "V";
    if (/travel banned|travel prohibited|admission refused|travel illegal|issuance suspended|travel restricted|admission restrict/.test(s)) return "N";
    if (/visa not required|freedom of movement|visa free|id card valid|id card is enough|indefinite|home return permit|visitor'?’?s? permit|easy visitor permit|entry permit on arrival|^permit on arrival/.test(s)
        && !/^visa required ?visa not required\(exceptional/.test(s)) return "F";
    if (/\beta\b|eta-il|eta uk|electronic travel auth|electronical travel|evisitor|\besta\b|nzeta|k-eta|electronic border system|electronic authori|\bease\b|pre-enrolment|^ave$/.test(s)) return "T";
    if (/visa on arrival|\bevoa\b|e-voa/.test(s)) return "A";
    if (/evisa|e-visa|online visa|electronic visa|electronic entry visa|tourist card|e600|online entry permit/.test(s)) return "E";
    if (/visa required|vesa required|invitation required|special permit|permission required|special entry permit|restricted visa|affidavit|visa restricted|visa restrictions|particular visit regime|travel certificate/.test(s)) return "V";
    return null;
  }
  function days(text) {
    const m = text.toLowerCase().match(/(\d+)\s*(day|week|month|year)/);
    if (!m) return null;
    const n = +m[1];
    return { day: n, week: n * 7, month: n * 30, year: n * 365 }[m[2]];
  }
  const clean = el => (el?.textContent || "").replace(/\s+/g, " ").trim();

  // Articles whose current revision is broken: read this revision instead.
  // Tunisia: the table was blanked on 13 Dec 2026; 5 Dec 2026 is the last full version.
  const OLDID = { TUN: 1389718656 };

  async function one(pp) {
    const q = OLDID[pp] ? "oldid=" + OLDID[pp] : "redirects=1&page=" + encodeURIComponent(title(pp));
    const j = await fetch("/w/api.php?action=parse&format=json&prop=text|revid&formatversion=2&" + q).then(r => r.json());
    if (!j.parse) return null;
    const doc = new DOMParser().parseFromString(j.parse.text, "text/html");
    doc.querySelectorAll("sup.reference, .reference, style").forEach(e => e.remove());
    const found = {};
    const tables = [...doc.querySelectorAll("table.wikitable")];
    const main = tables.filter(t => /(Visa|Entry) requirement/i.test(clean(t.rows[0])));
    for (const t of main) for (const r of [...t.rows].slice(1)) {
      const id = NAMES[clean(r.cells[0])];
      if (!id || found[id] || r.cells.length < 2) continue;
      found[id] = [clean(r.cells[1]), clean(r.cells[2])];
    }
    for (const t of tables) for (const r of t.rows) {   // the extra places, from any table
      if (r.cells.length < 2) continue;
      const id = NAMES[clean(r.cells[0]).replace(/^(China|People's Republic of China|Cyprus|Israel)\s*[-–]?\s*/, "")];
      if (!id || !EXTRA.has(id) || found[id] || !category(clean(r.cells[1]))) continue;
      found[id] = [clean(r.cells[1]), clean(r.cells[2])];
    }
    const row = DEST.map(d => {
      const f = found[d];
      if (!f) return null;
      const c = category(f[0]);
      if (c !== "F") return c;
      return days(f[1]) || "F";
    });
    return { revid: j.parse.revid, row };
  }

  const out = { asOf: new Date().toISOString().slice(0, 10), revisions: {}, dest: DEST, p: {} };
  const ids = window.VISA_ONLY || Object.keys(TITLE);   // set VISA_ONLY = ["TUN"] to redo a few
  let i = 0;
  async function worker() {
    while (i < ids.length) {
      const pp = ids[i++];
      try {
        const r = await one(pp);
        if (r && r.row.some(t => t != null)) { out.p[pp] = r.row; out.revisions[pp] = r.revid; }
        else console.warn("no usable table:", pp);
      } catch (e) { console.warn(pp, e); }
    }
  }
  await Promise.all([worker(), worker(), worker(), worker(), worker()]);
  out.p = Object.fromEntries(Object.entries(out.p).sort());
  window.VISA_WIKIPEDIA = out;
  console.log(JSON.stringify(out));
})();
