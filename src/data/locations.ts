/**
 * Every Nigerian state (36 + FCT), the main cities in each, and the areas in
 * those cities. Used by every location dropdown (State → City → Area) and by
 * distance estimates. Coordinates are approximate city centres: Sleek never
 * stores or shows anyone's exact location.
 */

export interface CityInfo {
  name: string;
  state: string;
  lat: number;
  lng: number;
  /** Known neighbourhoods. An empty list means people type their area. */
  areas: string[];
}

type Row = [name: string, lat: number, lng: number, areas?: string];

const LAGOS_AREAS =
  'Abraham Adesanya, Abule Egba, Agege, Ago Palace, Agungi, Ajah, Ajegunle, Akoka, Alaba, Alagbado, Alimosho, Amuwo-Odofin, Anthony Village, Apapa, Awoyaya, Badagry, Banana Island, Bariga, Berger, Chevron, Costain, Dolphin Estate, Ebute Metta, Egbeda, Ejigbo, Epe, Fadeyi, Festac, Gbagada, Ibeju-Lekki, Idado, Idimu, Idumota, Ifako-Ijaiye, Igando, Ijesha, Ijora, Ikate, Ikeja, Ikeja GRA, Ikorodu, Ikota, Ikotun, Ikoyi, Ilasamaja, Ilupeju, Iju, Ipaja, Isolo, Iyana Ipaja, Jakande, Ketu, Lagos Island, Lekki, Lekki Phase 1, Magodo, Marina, Maryland, Mende, Mile 2, Mushin, Obalende, Ogba, Ogombo, Ogudu, Ojo, Ojodu, Ojota, Okota, Omole, Oniru, Onipanu, Opebi, Oregun, Orile, Osapa London, Oshodi, Palmgrove, Sangotedo, Satellite Town, Shomolu, Surulere, VGC, Victoria Island, Yaba';

const ABUJA_AREAS =
  'Apo, Area 1, Area 11, Asokoro, Central Business District, Dakibiyu, Dawaki, Dei-Dei, Durumi, Dutse Alhaji, Gaduwa, Galadimawa, Garki, Gudu, Guzape, Gwarinpa, Idu, Jabi, Jahi, Jikwoyi, Kabusa, Kado, Karmo, Karu, Katampe, Kaura, Kubwa, Life Camp, Lokogoma, Lugbe, Mabushi, Maitama, Mpape, Nyanya, Utako, Wuse, Wuse 2, Wuye, Zuba';

const DATA: Record<string, Row[]> = {
  Abia: [['Umuahia', 5.526, 7.4896, 'Ibeku, Ohiya, Isieke, World Bank'], ['Aba', 5.1066, 7.3667, 'Ariaria, Ogbor Hill, Eziukwu, Asa Road, Faulks Road, Abayi, Osisioma, Umungasi, Factory Road, Port Harcourt Road'], ['Ohafia', 5.6167, 7.8333], ['Arochukwu', 5.3833, 7.9167]],
  Adamawa: [['Yola', 9.2035, 12.4954, 'Jimeta, Karewa, Doubeli, Luggere, Nassarawo, Jambutu, Bye-pass'], ['Mubi', 10.2676, 13.2644], ['Numan', 9.4667, 12.0333], ['Ganye', 8.4333, 12.05]],
  'Akwa Ibom': [['Uyo', 5.0377, 7.9128, 'Ewet Housing, Shelter Afrique, Oron Road, Aka Road, Ikot Ekpene Road, Nwaniba Road, Itu Road, Use Offot, Abak Road'], ['Eket', 4.6423, 7.9244], ['Ikot Ekpene', 5.1817, 7.7146], ['Oron', 4.8271, 8.234]],
  Anambra: [['Awka', 6.2104, 7.0741, 'Amawbia, Ifite, Okpuno, Agu-Awka, Nkwelle, Arroma, Kwata'], ['Onitsha', 6.1413, 6.8029, 'GRA, Fegge, Odoakpu, Awada, Woliwo, Inland Town, 3-3, Main Market, Bridgehead, Omagba, Nkpor'], ['Nnewi', 6.0186, 6.917, 'Otolo, Uruagu, Umudim, Nnewichi'], ['Ekwulobia', 6.0333, 7.0833], ['Ihiala', 5.85, 6.85]],
  Bauchi: [['Bauchi', 10.3158, 9.8442, 'GRA, Yelwa, Fadaman Mada, Wunti, Gwallameji, Kobi'], ['Azare', 11.6765, 10.1948], ['Misau', 11.3136, 10.4656], ['Jama’are', 11.67, 9.93]],
  Bayelsa: [['Yenagoa', 4.9267, 6.2676, 'Amarata, Kpansia, Opolo, Ovom, Swali, Edepie, Okutukutu, Agudama, Akenfa'], ['Brass', 4.315, 6.241], ['Ogbia', 4.6833, 6.3167], ['Sagbama', 5.1667, 6.2]],
  Benue: [['Makurdi', 7.7337, 8.5214, 'High Level, Wurukum, North Bank, Wadata, Kanshio, Old GRA'], ['Gboko', 7.3239, 9.0043], ['Otukpo', 7.1904, 8.1301], ['Katsina-Ala', 7.1667, 9.2833]],
  Borno: [['Maiduguri', 11.8311, 13.151, 'GRA, Bulumkutu, Gwange, Old Maiduguri, London Ciki, Pompomari, Polo, Bolori'], ['Biu', 10.6129, 12.1946], ['Bama', 11.5221, 13.6856], ['Konduga', 11.65, 13.4167]],
  'Cross River': [['Calabar', 4.9757, 8.3417, 'Marian, State Housing, Ekorinim, Big Qua, Edim Otop, Atimbo, Diamond Hill, 8 Miles, Mayne Avenue, Satellite Town, Ikot Ansa, Akim'], ['Ikom', 5.9617, 8.7206], ['Ogoja', 6.6584, 8.7992], ['Obudu', 6.6667, 9.1667], ['Ugep', 5.8, 8.0833]],
  Delta: [['Asaba', 6.198, 6.731, 'Okpanam Road, GRA, Cable Point, Infant Jesus, Summit Road, Nnebisi Road, Ibusa Road, Anwai Road, DLA Road, Koka'], ['Warri', 5.5167, 5.75, 'GRA, Effurun, Airport Road, Jakpa Road, Okumagba, Enerhen, Ekpan, Ugborikoko, DSC Express, Udu, PTI Road, Ubeji'], ['Sapele', 5.8941, 5.6767], ['Ughelli', 5.4893, 6.0022], ['Agbor', 6.2541, 6.1946]],
  Ebonyi: [['Abakaliki', 6.3249, 8.1137, 'Kpirikpiri, Azugwu, Mile 50, Nkaliki, Presco, Udensi'], ['Afikpo', 5.8925, 7.9354], ['Onueke', 6.15, 8.0333]],
  Edo: [['Benin City', 6.335, 5.6037, 'GRA, Ugbowo, Ikpoba Hill, Sapele Road, Uselu, Ugbor, Aduwawa, Oregbeni, Ekenwan Road, Airport Road, Uwasota, Siluko Road, Ring Road, Upper Sakponba, Evbuotubu'], ['Auchi', 7.0667, 6.2667], ['Ekpoma', 6.75, 6.1333], ['Uromi', 6.7, 6.3333]],
  Ekiti: [['Ado-Ekiti', 7.6211, 5.2214, 'Ajilosun, Basiri, Oke-Ila, Adebayo, Fajuyi, Okeyinmi, Odo-Ado'], ['Ikere-Ekiti', 7.4991, 5.2319], ['Ikole', 7.7983, 5.5144], ['Ijero', 7.8167, 5.0667]],
  Enugu: [['Enugu', 6.4402, 7.4943, 'Independence Layout, New Haven, GRA, Trans-Ekulu, Abakpa Nike, Emene, Uwani, Achara Layout, Ogui, Coal Camp, Asata, Maryland, Thinkers Corner, Golf Estate, Agbani Road, Obiagu'], ['Nsukka', 6.8567, 7.3958], ['Oji River', 6.2637, 7.2744], ['Agbani', 6.3, 7.55]],
  FCT: [['Abuja', 9.0765, 7.3986, ABUJA_AREAS], ['Gwagwalada', 8.9431, 7.0833], ['Kuje', 8.8794, 7.2276], ['Bwari', 9.2833, 7.3833], ['Kwali', 8.8833, 7.0167], ['Abaji', 8.4667, 6.95]],
  Gombe: [['Gombe', 10.2897, 11.1673, 'Tudun Wada, Pantami, Jekadafari, Federal Lowcost, Bolari, Herwagana'], ['Kaltungo', 9.8167, 11.3167], ['Billiri', 9.865, 11.2253], ['Dukku', 10.8167, 10.7667]],
  Imo: [['Owerri', 5.4836, 7.0333, 'New Owerri, World Bank, Ikenegbu, Aladinma, Amakohia, Wetheral Road, Douglas Road, Orji, Egbu, Irete, Umuguma, Works Layout'], ['Orlu', 5.7957, 7.0351], ['Okigwe', 5.8292, 7.3502], ['Oguta', 5.7167, 6.8]],
  Jigawa: [['Dutse', 11.7562, 9.3388], ['Hadejia', 12.4498, 10.0442], ['Kazaure', 12.6519, 8.4117], ['Gumel', 12.6276, 9.3888]],
  Kaduna: [['Kaduna', 10.5105, 7.4165, 'Barnawa, Malali, Ungwan Rimi, Kawo, Sabon Tasha, Narayi, Kakuri, Tudun Wada, Ungwan Dosa, Television, Kabala Costain, Rigasa, Kurmin Mashi'], ['Zaria', 11.0855, 7.7199, 'Samaru, Sabon Gari, Tudun Wada, Kongo, GRA'], ['Kafanchan', 9.5833, 8.3], ['Kagoro', 9.6, 8.3833]],
  Kano: [['Kano', 12.0022, 8.592, 'Nassarawa, Sabon Gari, Fagge, Bompai, Tarauni, Gwale, Dala, Hotoro, Kofar Mata, Sharada, Gyadi-Gyadi, Kabuga, Zoo Road, Ungogo, Kumbotso, Rijiyar Zaki'], ['Wudil', 11.8093, 8.8389], ['Bichi', 12.2333, 8.2333], ['Rano', 11.55, 8.5833]],
  Katsina: [['Katsina', 12.9908, 7.6018, 'GRA, Kofar Kaura, Kofar Marusa, Shinkafi, Barhim, Kofar Sauri'], ['Funtua', 11.5233, 7.3081], ['Daura', 13.0333, 8.3167], ['Malumfashi', 11.7833, 7.6167]],
  Kebbi: [['Birnin Kebbi', 12.4539, 4.1975], ['Argungu', 12.7448, 4.5251], ['Yelwa', 10.8836, 4.7419], ['Zuru', 11.4333, 5.2333]],
  Kogi: [['Lokoja', 7.8023, 6.7333, 'Adankolo, Lokongoma, Ganaja, Felele, Zango, Otokiti, Kabawa'], ['Okene', 7.5512, 6.2359], ['Idah', 7.1104, 6.734], ['Kabba', 7.8333, 6.0667], ['Anyigba', 7.492, 7.173]],
  Kwara: [['Ilorin', 8.4966, 4.5426, 'GRA, Tanke, Fate, Taiwo, Adewole, Sango, Gaa Akanbi, Oke-Odo, Basin, Challenge, Offa Garage, Unity'], ['Offa', 8.1491, 4.7207], ['Omu-Aran', 8.1385, 5.1023], ['Jebba', 9.1333, 4.8333]],
  Lagos: [['Lagos', 6.5244, 3.3792, LAGOS_AREAS]],
  Nasarawa: [['Lafia', 8.4939, 8.5153, 'Bukan Sidi, Shinge, Tudun Gwandara'], ['Karu', 8.9944, 7.611, 'Mararaba, Masaka, New Karu, Ado, One Man Village, Auta Balefi'], ['Keffi', 8.8487, 7.8736], ['Akwanga', 8.9083, 8.406]],
  Niger: [['Minna', 9.6139, 6.5569, 'Bosso, Tunga, Chanchaga, Maitumbi, Kpakungu, Shango, Sauka Kahuta, Dutsen Kura, Barkin Sale'], ['Suleja', 9.1806, 7.1794, 'Madalla, Maje, Kwamba, Gauraka'], ['Bida', 9.08, 6.01], ['Kontagora', 10.4031, 5.4699]],
  Ogun: [['Abeokuta', 7.1475, 3.3619, 'Oke-Ilewo, Ibara, Kuto, Panseke, Adigbe, Lafenwa, Asero, Obantoko, Idi-Aba, Onikolobo, Sapon'], ['Ota', 6.6918, 3.2297, 'Sango, Ijoko, Atan, Iyana Iyesi, Canaanland, Owode'], ['Ijebu-Ode', 6.8194, 3.9173], ['Sagamu', 6.8322, 3.6319], ['Mowe & Ibafo', 6.8, 3.43, 'Mowe, Ibafo, Magboro, Arepo, Redemption Camp, Ofada'], ['Ilaro', 6.8892, 3.014]],
  Ondo: [['Akure', 7.2571, 5.2058, 'Alagbaka, Ijapo Estate, Oba-Ile, Oke-Aro, Oyemekun, Shagari Village, FUTA South Gate, Arakale, Isikan, Ijoka'], ['Ondo', 7.1, 4.8417], ['Owo', 7.1962, 5.5868], ['Okitipupa', 6.5034, 4.7803]],
  Osun: [['Osogbo', 7.7827, 4.5418, 'Oke-Fia, Ogo Oluwa, Alekuwodo, Oja-Oba, Isale Osun, Ota-Efun, Ayetoro, Dada Estate'], ['Ile-Ife', 7.4824, 4.5603], ['Ilesa', 7.629, 4.7416], ['Ede', 7.7369, 4.4357], ['Iwo', 7.6292, 4.1872]],
  Oyo: [['Ibadan', 7.3775, 3.947, 'Bodija, Ring Road, Agodi, Dugbe, Mokola, Challenge, Oluyole Estate, Akobo, Iwo Road, Sango, Ojoo, Apete, Moniya, Jericho, Iyaganku, Samonda, UI, Adamasingba, Felele, Agbowo, Oke-Ado, Elebu, Olodo'], ['Ogbomosho', 8.1338, 4.24], ['Oyo', 7.8526, 3.931], ['Iseyin', 7.9667, 3.6], ['Saki', 8.6676, 3.3939]],
  Plateau: [['Jos', 9.8965, 8.8583, 'Rayfield, Tudun Wada, Angwan Rukuba, Terminus, Rantya, Anglo Jos, Lamingo, Gada Biyu, Farin Gada, Bauchi Road, Jenta, Hwolshe'], ['Bukuru', 9.7943, 8.8732], ['Pankshin', 9.3253, 9.4369], ['Shendam', 8.8833, 9.5333]],
  Rivers: [['Port Harcourt', 4.8156, 7.0498, 'GRA Phase 1, GRA Phase 2, Old GRA, Rumuola, Trans-Amadi, D-Line, Diobu, Rumuokoro, Rumuigbo, Rumuibekwe, Woji, Elelenwo, Eliozu, Choba, Ada George, Borokiri, Rumuodara, Rumuomasi, Peter Odili Road, Rukpokwu, Eneka, Igwuruta'], ['Obio-Akpor', 4.8667, 7.0167], ['Eleme', 4.79, 7.12], ['Bonny', 4.4517, 7.17], ['Omoku', 5.3431, 6.6567], ['Ahoada', 5.0833, 6.65]],
  Sokoto: [['Sokoto', 13.0059, 5.2476, 'Gawon Nama, Arkilla, Runjin Sambo, Mabera, Tudun Wada, Old Airport, Gidan Haki'], ['Tambuwal', 12.4059, 4.6461], ['Gwadabawa', 13.3583, 5.2367], ['Wurno', 13.2903, 5.4247]],
  Taraba: [['Jalingo', 8.8833, 11.3667], ['Wukari', 7.8714, 9.7781], ['Bali', 7.8564, 10.9672], ['Takum', 7.2667, 9.9833]],
  Yobe: [['Damaturu', 11.747, 11.96], ['Potiskum', 11.7128, 11.078], ['Gashua', 12.8711, 11.0461], ['Nguru', 12.8791, 10.4526]],
  Zamfara: [['Gusau', 12.1628, 6.6614], ['Kaura Namoda', 12.5939, 6.5867], ['Talata Mafara', 12.5667, 6.0667], ['Anka', 12.1092, 5.9256]],
};

const split = (s?: string) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : []);

/** The 36 states and the FCT, alphabetical (FCT listed as “FCT (Abuja)”). */
export const STATES: string[] = Object.keys(DATA).sort((a, b) => a.localeCompare(b));

export const ALL_CITIES: CityInfo[] = STATES.flatMap((state) => DATA[state].map(([name, lat, lng, areas]) => ({ name, state, lat, lng, areas: split(areas) })));

const cityIndex = new Map(ALL_CITIES.map((c) => [c.name.toLowerCase(), c]));

export const stateLabel = (state: string) => (state === 'FCT' ? 'FCT (Abuja)' : state);

export function citiesIn(state: string): CityInfo[] {
  return ALL_CITIES.filter((c) => c.state === state);
}

export function cityInfo(city: string): CityInfo | undefined {
  return cityIndex.get(city.trim().toLowerCase());
}

export function stateOf(city: string): string {
  return cityInfo(city)?.state ?? 'Lagos';
}

export function areasIn(city: string): string[] {
  return cityInfo(city)?.areas ?? [];
}

/** Lagos and Abuja first (most jobs), then every other city A–Z. */
export const CITY_NAMES: string[] = ['Lagos', 'Abuja', ...ALL_CITIES.map((c) => c.name).filter((n) => n !== 'Lagos' && n !== 'Abuja').sort((a, b) => a.localeCompare(b))];

/** “Yaba, Lagos” / “Rumuola, Port Harcourt (Rivers)”. */
export function placeLabel(area: string, city: string): string {
  const st = stateOf(city);
  return st === city || city === 'Abuja' ? `${area}, ${city}` : `${area}, ${city} (${stateLabel(st)})`;
}
