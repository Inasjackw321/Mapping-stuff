// Place names that show up in the channel's reports, with approximate
// coordinates. Reports name towns, bases and coastlines, never coordinates,
// so everything on the map is only as precise as this list.
//
// rank: 1 = specific site (base, beach, neighbourhood), 2 = village/district,
//       3 = town/city/island, 4 = province/region, 5 = country.
// region: used to pick between places that share a name (e.g. "Sardasht").
// approx: true where the exact spot is uncertain (placed near the parent town).

export const PLACES = [
  // ── Hormozgan ─────────────────────────────────────────────────────────
  { name: 'Jask', aliases: ['Jask', 'Bandar-e Jask'], lat: 25.644, lon: 57.774, rank: 3, region: 'Hormozgan' },
  { name: 'Hara Forest, Jask', aliases: ['Hara Forest', 'Hara Fores', 'Hara mangrove forest', 'Hara mangroves', 'Hara'], lat: 25.675, lon: 57.83, rank: 1, region: 'Hormozgan', approx: true },
  { name: 'Bam-e Jask', aliases: ['Bam-e Jask', 'Bam e Jask'], lat: 25.665, lon: 57.80, rank: 1, region: 'Hormozgan', approx: true },
  { name: 'Siah Sefid Tower, Jask', aliases: ['Siah Sefid Tower', 'Siyah Sefid Tower', 'Siah Sefid'], lat: 25.652, lon: 57.785, rank: 1, region: 'Hormozgan', approx: true },
  { name: 'Jask east coast', aliases: ["Jask's eastern coast", 'eastern coast of Jask', 'Eastern beach of Jask', 'eastern beach of Jask'], lat: 25.66, lon: 57.86, rank: 1, region: 'Hormozgan', approx: true },
  { name: 'Kuhestak', aliases: ['Kuhestak', 'Kouhestak', 'Kuhestak coast'], lat: 26.80, lon: 57.03, rank: 2, region: 'Hormozgan' },
  { name: 'Sirik', aliases: ['Sirik', 'Sirik coast'], lat: 26.52, lon: 57.105, rank: 3, region: 'Hormozgan' },
  { name: 'Taherui, Sirik', aliases: ['Taherui', 'Taheruyi', 'Taheruie'], lat: 26.36, lon: 57.12, rank: 2, region: 'Hormozgan', approx: true },
  { name: 'Sarkhor, Sirik', aliases: ['Sarkhor'], lat: 26.58, lon: 57.14, rank: 2, region: 'Hormozgan', approx: true },
  { name: 'Qeshm', aliases: ['Qeshm', 'Qeshm city'], lat: 26.955, lon: 56.27, rank: 3, region: 'Hormozgan' },
  { name: 'Qeshm Island', aliases: ['Qeshm Island', 'Qeshm coastline', 'south of Qeshm Island'], lat: 26.80, lon: 55.90, rank: 4, region: 'Hormozgan' },
  { name: 'Nariman, Qeshm', aliases: ['Nariman'], lat: 26.74, lon: 55.86, rank: 2, region: 'Hormozgan', approx: true },
  { name: 'Ramkan, Qeshm', aliases: ['Ramkan'], lat: 26.88, lon: 56.03, rank: 2, region: 'Hormozgan', approx: true },
  { name: 'Zeytoon Beach Park, Qeshm', aliases: ['Zeytoon Beach Park', 'Zeytoon Beach'], lat: 26.945, lon: 56.255, rank: 1, region: 'Hormozgan', approx: true },
  { name: 'Bandar Abbas', aliases: ['Bandar Abbas', 'Bandar-e Abbas', 'Bandar Abas'], lat: 27.183, lon: 56.267, rank: 3, region: 'Hormozgan' },
  { name: 'Abshurak, Bandar Abbas', aliases: ['Abshurak'], lat: 27.17, lon: 56.20, rank: 2, region: 'Hormozgan', approx: true },
  { name: 'Sarkhun, Bandar Abbas', aliases: ['Sarkhun'], lat: 27.39, lon: 56.43, rank: 2, region: 'Hormozgan', approx: true },
  { name: 'Kolqan, Bandar Abbas', aliases: ['Kolqan'], lat: 27.21, lon: 56.33, rank: 2, region: 'Hormozgan', approx: true },
  { name: 'South Golshahr, Bandar Abbas', aliases: ['South Golshahr', 'Golshahr'], lat: 27.20, lon: 56.30, rank: 1, region: 'Hormozgan', approx: true },
  { name: 'Qaleh Qazi', aliases: ['Qaleh Qazi'], lat: 27.43, lon: 56.62, rank: 2, region: 'Hormozgan', approx: true },
  { name: 'Hormuz Island', aliases: ['Hormuz Island', 'Hormoz Island'], lat: 27.06, lon: 56.46, rank: 3, region: 'Hormozgan' },
  { name: 'Larak Island', aliases: ['Larak Island', 'Larak'], lat: 26.86, lon: 56.36, rank: 3, region: 'Hormozgan' },
  { name: 'Hengam Island', aliases: ['Hengam Island', 'Hengam'], lat: 26.64, lon: 55.89, rank: 3, region: 'Hormozgan' },
  { name: 'Minab', aliases: ['Minab'], lat: 27.15, lon: 57.08, rank: 3, region: 'Hormozgan' },
  { name: 'Bandar Lengeh', aliases: ['Bandar Lengeh', 'Lengeh'], lat: 26.56, lon: 54.88, rank: 3, region: 'Hormozgan' },
  { name: 'Bandar Khamir', aliases: ['Bandar Khamir', 'Khamir'], lat: 26.95, lon: 55.59, rank: 3, region: 'Hormozgan' },
  { name: 'Kish Island', aliases: ['Kish Island', 'Kish'], lat: 26.53, lon: 53.98, rank: 3, region: 'Hormozgan' },
  { name: 'Abu Musa', aliases: ['Abu Musa'], lat: 25.87, lon: 55.03, rank: 3, region: 'Hormozgan' },
  { name: 'Greater Tunb', aliases: ['Greater Tunb', 'Tunb'], lat: 26.26, lon: 55.31, rank: 3, region: 'Hormozgan' },
  { name: 'Hormozgan Province', aliases: ['Hormozgan Province', 'Hormoz Province', 'Hormozgan'], lat: 27.0, lon: 56.6, rank: 4, region: 'Hormozgan', approx: true },

  // ── Sistan & Baluchestan ──────────────────────────────────────────────
  { name: 'Chabahar', aliases: ['Chabahar'], lat: 25.29, lon: 60.64, rank: 3, region: 'Sistan' },
  { name: 'Konarak', aliases: ['Konarak'], lat: 25.36, lon: 60.39, rank: 3, region: 'Sistan' },
  { name: 'Saravan', aliases: ['Saravan'], lat: 27.37, lon: 62.33, rank: 3, region: 'Sistan' },
  { name: 'Zahedan', aliases: ['Zahedan'], lat: 29.50, lon: 60.86, rank: 3, region: 'Sistan' },
  { name: 'Iranshahr', aliases: ['Iranshahr'], lat: 27.20, lon: 60.69, rank: 3, region: 'Sistan' },
  { name: 'Sistan and Baluchestan', aliases: ['Sistan and Baluchestan Province', 'Sistan and Baluchestan', 'Sistan-Baluchestan', 'Baluchestan'], lat: 27.5, lon: 60.5, rank: 4, region: 'Sistan', approx: true },

  // ── Bushehr ───────────────────────────────────────────────────────────
  { name: 'Bushehr', aliases: ['Bushehr'], lat: 28.97, lon: 50.84, rank: 3, region: 'Bushehr' },
  { name: 'Asaluyeh', aliases: ['Asaluyeh', 'Assaluyeh'], lat: 27.47, lon: 52.61, rank: 3, region: 'Bushehr' },
  { name: 'Kangan', aliases: ['Kangan'], lat: 27.84, lon: 52.06, rank: 3, region: 'Bushehr' },
  { name: 'Kharg Island', aliases: ['Kharg Island', 'Kharg'], lat: 29.25, lon: 50.32, rank: 3, region: 'Bushehr' },
  { name: 'Genaveh', aliases: ['Genaveh', 'Bandar Ganaveh'], lat: 29.58, lon: 50.52, rank: 3, region: 'Bushehr' },
  { name: 'Bushehr Province', aliases: ['Bushehr Province'], lat: 28.8, lon: 51.2, rank: 4, region: 'Bushehr', approx: true },

  // ── Khuzestan ─────────────────────────────────────────────────────────
  { name: 'Omidiyeh', aliases: ['Omidiyeh', 'Omidieh', 'Omidiye'], lat: 30.745, lon: 49.705, rank: 3, region: 'Khuzestan' },
  { name: 'Omidiyeh 5th Air Base', aliases: ['5th Air Base', '5th Fighter Air Base', '5th Fighter Base', '5th Tactical Fighter Base', 'Fifth Air Base', 'Fifth Fighter Base', 'Omidiyeh Air Base'], lat: 30.835, lon: 49.535, rank: 1, region: 'Khuzestan' },
  { name: 'Miankuh', aliases: ['Miankuh'], lat: 30.80, lon: 49.80, rank: 2, region: 'Khuzestan', approx: true },
  { name: 'Aghajari', aliases: ['Aghajari', 'Aghajary'], lat: 30.70, lon: 49.83, rank: 3, region: 'Khuzestan' },
  { name: 'Behbahan', aliases: ['Behbahan'], lat: 30.596, lon: 50.241, rank: 3, region: 'Khuzestan' },
  { name: 'Imam Hassan Brigade base, Behbahan', aliases: ['15th Imam Hassan Brigade', 'Imam Hassan Brigade', 'Imam Hasan Brigade', 'Imam Hassan Base', 'Imam Hasan Base', 'Imam Hassan Garrison', 'Imam Hasan Garrison'], lat: 30.62, lon: 50.22, rank: 1, region: 'Khuzestan', approx: true },
  { name: 'Imam Hasan Garrison, Kermanshah', aliases: ['Imam Hassan Garrison', 'Imam Hasan Garrison', 'Imam Hassan Base', 'Imam Hasan Base'], lat: 34.35, lon: 47.10, rank: 1, region: 'Kermanshah', approx: true },
  { name: 'Sardasht (Behbahan)', aliases: ['Sardasht'], lat: 30.65, lon: 50.30, rank: 2, region: 'Khuzestan', approx: true },
  { name: 'Sardasht (West Azerbaijan)', aliases: ['Sardasht'], lat: 36.155, lon: 45.479, rank: 3, region: 'West Azerbaijan' },
  { name: 'Ahvaz', aliases: ['Ahvaz', 'Ahwaz'], lat: 31.318, lon: 48.671, rank: 3, region: 'Khuzestan' },
  { name: 'Kut Abdollah, Ahvaz', aliases: ['Kut Abdollah', 'Kut-e Abdollah'], lat: 31.24, lon: 48.65, rank: 2, region: 'Khuzestan' },
  { name: 'Kuy-e Ramezan, Ahvaz', aliases: ['Kuy-e Ramezan', 'Kuye Ramezan'], lat: 31.30, lon: 48.70, rank: 1, region: 'Khuzestan', approx: true },
  { name: 'Ahvaz Armored Division', aliases: ['Ahvaz Armored Division', '92nd Armored Division'], lat: 31.33, lon: 48.62, rank: 1, region: 'Khuzestan', approx: true },
  { name: 'Ramhormoz', aliases: ['Ramhormoz', 'Ramhormuz'], lat: 31.28, lon: 49.60, rank: 3, region: 'Khuzestan' },
  { name: 'Fajr Township, Ramhormoz', aliases: ['Fajr Township'], lat: 31.27, lon: 49.62, rank: 1, region: 'Khuzestan', approx: true },
  { name: 'Quds Garrison, Ramhormoz', aliases: ['Quds Garrison'], lat: 31.20, lon: 49.65, rank: 1, region: 'Khuzestan', approx: true },
  { name: 'Haftkel', aliases: ['Haftkel', 'Haftkal', 'Haft Kel'], lat: 31.448, lon: 49.531, rank: 3, region: 'Khuzestan' },
  { name: 'Hendijan', aliases: ['Hendijan'], lat: 30.235, lon: 49.712, rank: 3, region: 'Khuzestan' },
  { name: 'Sarbandar', aliases: ['Sarbandar'], lat: 30.43, lon: 49.08, rank: 3, region: 'Khuzestan' },
  { name: 'Bandar Imam Khomeini', aliases: ['Bandar Imam Khomeini', 'Bandar-e Emam Khomeyni'], lat: 30.43, lon: 49.08, rank: 3, region: 'Khuzestan' },
  { name: 'Mahshahr', aliases: ['Bandar Mahshahr', 'Mahshahr'], lat: 30.56, lon: 49.19, rank: 3, region: 'Khuzestan' },
  { name: 'Abadan', aliases: ['Abadan'], lat: 30.347, lon: 48.293, rank: 3, region: 'Khuzestan' },
  { name: 'Khorramshahr', aliases: ['Khorramshahr'], lat: 30.44, lon: 48.18, rank: 3, region: 'Khuzestan' },
  { name: 'Andimeshk', aliases: ['Andimeshk'], lat: 32.46, lon: 48.36, rank: 3, region: 'Khuzestan' },
  { name: 'Dokuheh Base, Andimeshk', aliases: ['Dokuheh Base', 'Dokuheh', 'Dokoohe'], lat: 32.42, lon: 48.35, rank: 1, region: 'Khuzestan', approx: true },
  { name: 'Qaleh Qasem Base, Andimeshk', aliases: ['Qaleh Qasem Base', 'Qaleh Qasem'], lat: 32.49, lon: 48.40, rank: 1, region: 'Khuzestan', approx: true },
  { name: 'Dezful', aliases: ['Dezful'], lat: 32.38, lon: 48.40, rank: 3, region: 'Khuzestan' },
  { name: 'Vahdati Air Base, Dezful', aliases: ['Vahdati Air Base', 'Vahdati'], lat: 32.43, lon: 48.40, rank: 1, region: 'Khuzestan' },
  { name: 'Shushtar', aliases: ['Shushtar'], lat: 32.05, lon: 48.85, rank: 3, region: 'Khuzestan' },
  { name: 'Shush', aliases: ['Shush'], lat: 32.19, lon: 48.25, rank: 3, region: 'Khuzestan' },
  { name: 'Ramshir', aliases: ['Ramshir'], lat: 30.89, lon: 49.41, rank: 3, region: 'Khuzestan' },
  { name: 'Izeh', aliases: ['Izeh'], lat: 31.83, lon: 49.87, rank: 3, region: 'Khuzestan' },
  { name: 'Masjed Soleyman', aliases: ['Masjed Soleyman', 'Masjed-e Soleyman', 'Masjed Soleiman'], lat: 31.94, lon: 49.30, rank: 3, region: 'Khuzestan' },
  { name: 'Khuzestan Province', aliases: ['Khuzestan Province', 'Khuzestan'], lat: 31.3, lon: 49.0, rank: 4, region: 'Khuzestan', approx: true },

  // ── West: Kermanshah, Kurdistan, Azerbaijan, Ilam, Lorestan ──────────
  { name: 'Kermanshah', aliases: ['Kermanshah'], lat: 34.314, lon: 47.065, rank: 3, region: 'Kermanshah' },
  { name: 'Tang-e Kenesht, Kermanshah', aliases: ['Tang-e Kenesht', 'Tang-e Konesht', 'Tange Kenesht', 'Kenesht Canyon', 'Konesht Canyon', 'Kenesht'], lat: 34.43, lon: 46.98, rank: 1, region: 'Kermanshah', approx: true },
  { name: 'Mount Paraw, Kermanshah', aliases: ['Mount Paraw', 'Paraw', 'Mount Parau'], lat: 34.42, lon: 47.15, rank: 1, region: 'Kermanshah', approx: true },
  { name: 'Bisotun', aliases: ['Bisotun', 'Behistun'], lat: 34.39, lon: 47.44, rank: 2, region: 'Kermanshah' },
  { name: 'Islamabad-e Gharb', aliases: ['Islamabad-e Gharb', 'Eslamabad-e Gharb'], lat: 34.11, lon: 46.53, rank: 3, region: 'Kermanshah' },
  { name: 'Sarpol-e Zahab', aliases: ['Sarpol-e Zahab', 'Sarpol Zahab'], lat: 34.46, lon: 45.86, rank: 3, region: 'Kermanshah' },
  { name: 'Kermanshah Province', aliases: ['Kermanshah Province'], lat: 34.3, lon: 46.9, rank: 4, region: 'Kermanshah', approx: true },
  { name: 'Marivan', aliases: ['Marivan'], lat: 35.52, lon: 46.18, rank: 3, region: 'Kurdistan' },
  { name: 'Saqqez', aliases: ['Saqqez', 'Saqez'], lat: 36.25, lon: 46.27, rank: 3, region: 'Kurdistan' },
  { name: 'Sanandaj', aliases: ['Sanandaj'], lat: 35.31, lon: 46.99, rank: 3, region: 'Kurdistan' },
  { name: 'Sanandaj Airport', aliases: ['Sanandaj Airport'], lat: 35.245, lon: 47.009, rank: 1, region: 'Kurdistan' },
  { name: 'Qorveh', aliases: ['Qorveh'], lat: 35.17, lon: 47.80, rank: 3, region: 'Kurdistan' },
  { name: 'Baneh', aliases: ['Baneh'], lat: 35.99, lon: 45.89, rank: 3, region: 'Kurdistan' },
  { name: 'Kurdistan Province', aliases: ['Kurdistan Province'], lat: 35.7, lon: 47.0, rank: 4, region: 'Kurdistan', approx: true },
  { name: 'Urmia', aliases: ['Urmia', 'Orumiyeh'], lat: 37.55, lon: 45.07, rank: 3, region: 'West Azerbaijan' },
  { name: 'Mahabad', aliases: ['Mahabad'], lat: 36.76, lon: 45.72, rank: 3, region: 'West Azerbaijan' },
  { name: 'Piranshahr', aliases: ['Piranshahr'], lat: 36.70, lon: 45.14, rank: 3, region: 'West Azerbaijan' },
  { name: 'Silvaneh', aliases: ['Silvaneh', 'Silvana'], lat: 37.42, lon: 44.85, rank: 2, region: 'West Azerbaijan' },
  { name: 'Bukan', aliases: ['Bukan'], lat: 36.52, lon: 46.21, rank: 3, region: 'West Azerbaijan' },
  { name: 'Miandoab', aliases: ['Miandoab'], lat: 36.97, lon: 46.10, rank: 3, region: 'West Azerbaijan' },
  { name: 'Oshnavieh', aliases: ['Oshnavieh', 'Oshnaviyeh'], lat: 37.04, lon: 45.10, rank: 3, region: 'West Azerbaijan' },
  { name: 'Khoy', aliases: ['Khoy'], lat: 38.55, lon: 44.95, rank: 3, region: 'West Azerbaijan' },
  { name: 'West Azerbaijan Province', aliases: ['West Azerbaijan Province', 'West Azerbaijan'], lat: 37.4, lon: 45.3, rank: 4, region: 'West Azerbaijan', approx: true },
  { name: 'Tabriz', aliases: ['Tabriz'], lat: 38.08, lon: 46.29, rank: 3, region: 'East Azerbaijan' },
  { name: 'Jazireh Eslami', aliases: ['Jazireh Eslami', 'Eslami Island', 'Islami Island'], lat: 37.80, lon: 45.48, rank: 2, region: 'East Azerbaijan' },
  { name: 'Hadishahr', aliases: ['Hadishahr'], lat: 38.84, lon: 45.66, rank: 3, region: 'East Azerbaijan' },
  { name: 'East Azerbaijan Province', aliases: ['East Azerbaijan Province', 'East Azerbaijan'], lat: 38.0, lon: 46.5, rank: 4, region: 'East Azerbaijan', approx: true },
  { name: 'Ilam', aliases: ['Ilam'], lat: 33.64, lon: 46.42, rank: 3, region: 'Ilam' },
  { name: 'Ilam Province', aliases: ['Ilam Province'], lat: 33.3, lon: 46.8, rank: 4, region: 'Ilam', approx: true },
  { name: 'Aligudarz', aliases: ['Aligudarz'], lat: 33.40, lon: 49.69, rank: 3, region: 'Lorestan' },
  { name: 'Khorramabad', aliases: ['Khorramabad', 'Khorram Abad'], lat: 33.49, lon: 48.36, rank: 3, region: 'Lorestan' },
  { name: 'Lorestan Province', aliases: ['Lorestan Province', 'Lorestan'], lat: 33.6, lon: 48.5, rank: 4, region: 'Lorestan', approx: true },
  { name: 'Hamadan', aliases: ['Hamadan'], lat: 34.80, lon: 48.51, rank: 3, region: 'Hamadan' },
  { name: 'Nojeh Air Base, Hamadan', aliases: ['Nojeh Air Base', 'Nojeh', 'Shahrokhi Air Base'], lat: 35.21, lon: 48.65, rank: 1, region: 'Hamadan' },

  // ── Centre, north and east ────────────────────────────────────────────
  { name: 'Isfahan', aliases: ['Isfahan', 'Esfahan'], lat: 32.654, lon: 51.668, rank: 3, region: 'Isfahan' },
  { name: 'Northern Isfahan', aliases: ['northern Isfahan', 'north Isfahan'], lat: 32.76, lon: 51.67, rank: 2, region: 'Isfahan', approx: true },
  { name: 'Meymeh', aliases: ['Meymeh'], lat: 33.44, lon: 51.17, rank: 3, region: 'Isfahan' },
  { name: 'Najafabad', aliases: ['Najafabad'], lat: 32.63, lon: 51.37, rank: 3, region: 'Isfahan' },
  { name: 'Shahreza', aliases: ['Shahreza'], lat: 32.01, lon: 51.87, rank: 3, region: 'Isfahan' },
  { name: 'Kashan', aliases: ['Kashan'], lat: 33.98, lon: 51.44, rank: 3, region: 'Isfahan' },
  { name: 'Natanz', aliases: ['Natanz'], lat: 33.51, lon: 51.92, rank: 3, region: 'Isfahan' },
  { name: 'Baharestan, Isfahan', aliases: ['Baharestan'], lat: 32.48, lon: 51.77, rank: 3, region: 'Isfahan' },
  { name: '15 Khordad Garrison, Isfahan', aliases: ['15 Khordad Garrison', '15th Khordad Garrison', 'Panzdah-e Khordad Garrison', 'Panzdah-e Khordad'], lat: 32.50, lon: 51.75, rank: 1, region: 'Isfahan', approx: true },
  { name: 'Isfahan Province', aliases: ['Isfahan Province'], lat: 32.7, lon: 51.9, rank: 4, region: 'Isfahan', approx: true },
  { name: 'Tehran', aliases: ['Tehran', 'eastern Tehran', 'western Tehran'], lat: 35.689, lon: 51.389, rank: 3, region: 'Tehran' },
  { name: 'Narmak, Tehran', aliases: ['Narmak'], lat: 35.74, lon: 51.50, rank: 1, region: 'Tehran' },
  { name: 'Mehrabad Airport', aliases: ['Mehrabad Airport', 'Mehrabad'], lat: 35.689, lon: 51.313, rank: 1, region: 'Tehran' },
  { name: 'Tharallah Headquarters, Tehran', aliases: ['Tharallah Headquarters', 'Sarallah Headquarters'], lat: 35.70, lon: 51.42, rank: 1, region: 'Tehran', approx: true },
  { name: 'Varamin', aliases: ['Varamin'], lat: 35.32, lon: 51.65, rank: 3, region: 'Tehran' },
  { name: 'Robat Karim', aliases: ['Robat Karim', 'Robat-e Karim'], lat: 35.48, lon: 51.08, rank: 3, region: 'Tehran' },
  { name: 'Ahmadabad-e Mostowfi', aliases: ['Ahmadabad-e Mostowfi', 'Ahmadabad Mostowfi'], lat: 35.46, lon: 51.13, rank: 2, region: 'Tehran', approx: true },
  { name: 'Parchin', aliases: ['Parchin Complex', 'Parchin'], lat: 35.52, lon: 51.77, rank: 1, region: 'Tehran' },
  { name: 'Tehran Province', aliases: ['Tehran Province'], lat: 35.6, lon: 51.4, rank: 4, region: 'Tehran', approx: true },
  { name: 'Qom', aliases: ['Qom'], lat: 34.64, lon: 50.88, rank: 3, region: 'Qom' },
  { name: 'Fordow', aliases: ['Fordow', 'Fordo'], lat: 34.885, lon: 50.995, rank: 1, region: 'Qom' },
  { name: 'Qom Province', aliases: ['Qom Province'], lat: 34.7, lon: 50.9, rank: 4, region: 'Qom', approx: true },
  { name: 'Arak', aliases: ['Arak'], lat: 34.09, lon: 49.69, rank: 3, region: 'Markazi' },
  { name: 'Shiraz', aliases: ['Shiraz'], lat: 29.59, lon: 52.58, rank: 3, region: 'Fars' },
  { name: 'Marvdasht', aliases: ['Marvdasht'], lat: 29.87, lon: 52.80, rank: 3, region: 'Fars' },
  { name: 'Fars Province', aliases: ['Fars Province'], lat: 29.5, lon: 53.0, rank: 4, region: 'Fars', approx: true },
  { name: 'Kerman', aliases: ['Kerman'], lat: 30.28, lon: 57.08, rank: 3, region: 'Kerman' },
  { name: 'Yazd', aliases: ['Yazd'], lat: 31.90, lon: 54.37, rank: 3, region: 'Yazd' },
  { name: 'Semnan', aliases: ['Semnan'], lat: 35.58, lon: 53.39, rank: 3, region: 'Semnan' },
  { name: 'Shahroud', aliases: ['Shahroud', 'Shahrud'], lat: 36.42, lon: 54.98, rank: 3, region: 'Semnan' },
  { name: 'Mashhad', aliases: ['Mashhad'], lat: 36.30, lon: 59.60, rank: 3, region: 'Khorasan' },
  { name: 'Razavi Khorasan Province', aliases: ['Razavi Khorasan Province', 'Razavi Khorasan'], lat: 35.9, lon: 59.3, rank: 4, region: 'Khorasan', approx: true },
  { name: 'Gorgan', aliases: ['Gorgan'], lat: 36.84, lon: 54.44, rank: 3, region: 'Golestan' },
  { name: 'Golestan Province', aliases: ['Golestan Province'], lat: 37.2, lon: 55.0, rank: 4, region: 'Golestan', approx: true },
  { name: 'Rasht', aliases: ['Rasht'], lat: 37.28, lon: 49.58, rank: 3, region: 'Gilan' },
  { name: 'Sari', aliases: ['Sari'], lat: 36.56, lon: 53.06, rank: 3, region: 'Mazandaran' },
  { name: 'Qazvin', aliases: ['Qazvin'], lat: 36.27, lon: 50.00, rank: 3, region: 'Qazvin' },
  { name: 'Zanjan', aliases: ['Zanjan'], lat: 36.68, lon: 48.48, rank: 3, region: 'Zanjan' },

  // ── Region ────────────────────────────────────────────────────────────
  { name: 'Riyadh', aliases: ['Riyadh region', 'Riyadh'], lat: 24.713, lon: 46.675, rank: 3, region: 'Saudi Arabia' },
  { name: 'Dhahran', aliases: ['Dhahran'], lat: 26.29, lon: 50.11, rank: 3, region: 'Saudi Arabia' },
  { name: 'Ras Tanura', aliases: ['Ras Tanura'], lat: 26.64, lon: 50.16, rank: 3, region: 'Saudi Arabia' },
  { name: 'Abqaiq', aliases: ['Abqaiq'], lat: 25.94, lon: 49.68, rank: 3, region: 'Saudi Arabia' },
  { name: 'Jeddah', aliases: ['Jeddah'], lat: 21.54, lon: 39.17, rank: 3, region: 'Saudi Arabia' },
  { name: 'Dumat al-Jandal', aliases: ['Dumat al-Jandal', 'Dumat Al Jandal'], lat: 29.81, lon: 39.87, rank: 3, region: 'Saudi Arabia' },
  { name: 'Prince Sultan Air Base', aliases: ['Prince Sultan Air Base', 'Prince Sultan AB'], lat: 24.06, lon: 47.58, rank: 1, region: 'Saudi Arabia' },
  { name: 'Saudi Arabia', aliases: ['Saudi Arabia'], lat: 24.0, lon: 45.0, rank: 5, region: 'Saudi Arabia', approx: true },
  { name: 'Abu Dhabi', aliases: ['Abu Dhabi'], lat: 24.45, lon: 54.38, rank: 3, region: 'UAE' },
  { name: 'Dubai', aliases: ['Dubai'], lat: 25.20, lon: 55.27, rank: 3, region: 'UAE' },
  { name: 'Sharjah', aliases: ['Sharjah'], lat: 25.35, lon: 55.40, rank: 3, region: 'UAE' },
  { name: 'Ras Al Khaimah', aliases: ['Ras Al Khaimah', 'Ras al-Khaimah'], lat: 25.79, lon: 55.94, rank: 3, region: 'UAE' },
  { name: 'Fujairah', aliases: ['Fujairah'], lat: 25.13, lon: 56.33, rank: 3, region: 'UAE' },
  { name: 'Al Dhafra Air Base', aliases: ['Al Dhafra Air Base', 'Al Dhafra', 'Al-Dhafra'], lat: 24.25, lon: 54.55, rank: 1, region: 'UAE' },
  { name: 'UAE', aliases: ['United Arab Emirates', 'UAE', 'Emirates'], lat: 24.0, lon: 54.0, rank: 5, region: 'UAE', approx: true },
  { name: 'Doha', aliases: ['Doha'], lat: 25.29, lon: 51.53, rank: 3, region: 'Qatar' },
  { name: 'Al Udeid Air Base', aliases: ['Al Udeid Air Base', 'Al-Udeid Airbase', 'Al Udeid Airbase', 'Al-Udeid', 'Al Udeid'], lat: 25.117, lon: 51.315, rank: 1, region: 'Qatar' },
  { name: 'Qatar', aliases: ['Qatar'], lat: 25.3, lon: 51.2, rank: 5, region: 'Qatar', approx: true },
  { name: 'Bahrain', aliases: ['Bahrain', 'Manama'], lat: 26.22, lon: 50.59, rank: 3, region: 'Bahrain' },
  { name: 'Kuwait', aliases: ['Kuwait City', 'Kuwait'], lat: 29.37, lon: 47.98, rank: 3, region: 'Kuwait' },
  { name: 'Camp Arifjan', aliases: ['Camp Arifjan', 'Arifjan'], lat: 28.93, lon: 48.10, rank: 1, region: 'Kuwait' },
  { name: 'Ali Al Salem Air Base', aliases: ['Ali Al Salem', 'Ali Al-Salem'], lat: 29.35, lon: 47.52, rank: 1, region: 'Kuwait' },
  { name: 'Muscat', aliases: ['Muscat'], lat: 23.59, lon: 58.41, rank: 3, region: 'Oman' },
  { name: 'Khasab', aliases: ['Khasab'], lat: 26.18, lon: 56.25, rank: 3, region: 'Oman' },
  { name: 'Musandam', aliases: ['Musandam'], lat: 26.2, lon: 56.3, rank: 4, region: 'Oman' },
  { name: 'Sohar', aliases: ['Sohar'], lat: 24.35, lon: 56.75, rank: 3, region: 'Oman' },
  { name: 'Duqm', aliases: ['Duqm'], lat: 19.66, lon: 57.70, rank: 3, region: 'Oman' },
  { name: 'Oman', aliases: ['Oman'], lat: 21.5, lon: 57.0, rank: 5, region: 'Oman', approx: true },
  { name: 'Baghdad', aliases: ['Baghdad'], lat: 33.31, lon: 44.37, rank: 3, region: 'Iraq' },
  { name: 'Tahrir Square, Baghdad', aliases: ['Tahrir Square'], lat: 33.333, lon: 44.402, rank: 1, region: 'Iraq' },
  { name: 'Erbil', aliases: ['Erbil', 'Irbil'], lat: 36.19, lon: 44.01, rank: 3, region: 'Iraq' },
  { name: 'Sulaymaniyah', aliases: ['Sulaymaniyah', 'Sulaimani'], lat: 35.56, lon: 45.44, rank: 3, region: 'Iraq' },
  { name: 'Basra', aliases: ['Basra', 'Basrah'], lat: 30.51, lon: 47.81, rank: 3, region: 'Iraq' },
  { name: 'Ain al-Asad Air Base', aliases: ['Ain al-Asad', 'Ain al Asad', 'Al Asad Air Base'], lat: 33.80, lon: 42.44, rank: 1, region: 'Iraq' },
  { name: 'Iraq', aliases: ['Iraq'], lat: 33.0, lon: 44.0, rank: 5, region: 'Iraq', approx: true },
  { name: 'Tel Aviv', aliases: ['Tel Aviv'], lat: 32.085, lon: 34.782, rank: 3, region: 'Israel' },
  { name: 'Haifa', aliases: ['Haifa'], lat: 32.79, lon: 34.99, rank: 3, region: 'Israel' },
  { name: 'Jerusalem', aliases: ['Jerusalem'], lat: 31.77, lon: 35.21, rank: 3, region: 'Israel' },
  { name: 'Beersheba', aliases: ['Beersheba', "Be'er Sheva", 'Beer Sheva'], lat: 31.25, lon: 34.79, rank: 3, region: 'Israel' },
  { name: 'Nevatim Air Base', aliases: ['Nevatim Air Base', 'Nevatim'], lat: 31.21, lon: 35.01, rank: 1, region: 'Israel' },
  { name: 'Dimona', aliases: ['Dimona'], lat: 31.07, lon: 35.03, rank: 3, region: 'Israel' },
  { name: 'Eilat', aliases: ['Eilat'], lat: 29.56, lon: 34.95, rank: 3, region: 'Israel' },
  { name: 'Israel', aliases: ['Israel'], lat: 31.5, lon: 34.9, rank: 5, region: 'Israel', approx: true },
  { name: 'Gaza', aliases: ['Gaza Strip', 'Gaza'], lat: 31.50, lon: 34.47, rank: 3, region: 'Gaza' },
  { name: 'Khan Younis', aliases: ['Khan Younis', 'Khan Yunis'], lat: 31.34, lon: 34.31, rank: 3, region: 'Gaza' },
  { name: 'Nuseirat', aliases: ['Nuseirat'], lat: 31.45, lon: 34.39, rank: 3, region: 'Gaza' },
  { name: 'Beirut', aliases: ['Beirut'], lat: 33.89, lon: 35.50, rank: 3, region: 'Lebanon' },
  { name: 'Janta', aliases: ['Janta'], lat: 33.87, lon: 36.13, rank: 2, region: 'Lebanon', approx: true },
  { name: 'Lebanon', aliases: ['Lebanon'], lat: 33.85, lon: 35.86, rank: 5, region: 'Lebanon', approx: true },
  { name: 'Damascus', aliases: ['Damascus'], lat: 33.51, lon: 36.29, rank: 3, region: 'Syria' },
  { name: 'Syria', aliases: ['Syria'], lat: 35.0, lon: 38.5, rank: 5, region: 'Syria', approx: true },
  { name: 'Amman', aliases: ['Amman'], lat: 31.95, lon: 35.93, rank: 3, region: 'Jordan' },
  { name: 'Sanaa', aliases: ['Sanaa', "Sana'a"], lat: 15.37, lon: 44.19, rank: 3, region: 'Yemen' },
  { name: 'Marib', aliases: ['Marib'], lat: 15.46, lon: 45.33, rank: 3, region: 'Yemen' },
  { name: 'Hodeidah', aliases: ['Hodeidah', 'Hudaydah'], lat: 14.80, lon: 42.95, rank: 3, region: 'Yemen' },
  { name: 'Yemen', aliases: ['Yemen'], lat: 15.5, lon: 47.5, rank: 5, region: 'Yemen', approx: true },
  { name: 'Gwadar', aliases: ['Gwadar'], lat: 25.13, lon: 62.32, rank: 3, region: 'Pakistan' },
];

// Bodies of water. When a report says a missile went "toward" one of these,
// the map draws a direction arrow pointing at it rather than a line ending on it.
export const WATERS = [
  { name: 'Eastern Strait of Hormuz', aliases: ['eastern Strait of Hormuz', 'east of the Strait of Hormuz'], lat: 26.35, lon: 56.75 },
  { name: 'Strait of Hormuz', aliases: ['Strait of Hormuz', 'Strait of Hormoz', 'Hormuz Strait', 'SoH', 'the strait', 'Hormuz'], lat: 26.57, lon: 56.30 },
  // aimNearest: big seas, so an arrow toward one heads for the nearest open
  // water (from SEA_POINTS) rather than the middle of the sea.
  { name: 'Persian Gulf', aliases: ['Persian Gulf', 'Arabian Gulf'], lat: 27.0, lon: 51.5, aimNearest: true },
  { name: 'Gulf of Oman', aliases: ['Gulf of Oman', 'Sea of Oman', 'Oman Sea', 'Makran Sea'], lat: 24.7, lon: 58.6, aimNearest: true },
  { name: 'Arabian Sea', aliases: ['Arabian Sea'], lat: 18.0, lon: 63.0 },
  { name: 'Red Sea', aliases: ['Red Sea'], lat: 20.0, lon: 38.5 },
  { name: 'Bab el-Mandeb', aliases: ['Bab el-Mandeb', 'Bab al-Mandab'], lat: 12.6, lon: 43.4 },
  { name: 'Caspian Sea', aliases: ['Caspian Sea', 'Caspian'], lat: 41.0, lon: 51.0 },
];

// Offshore points used to work out which sea "toward the sea" means for a
// given launch site: the nearest point wins, and the arrow ends there. They
// sit well out to sea (about 65 km from Iran in the Gulf of Oman, 50 km in the
// Persian Gulf, 12+ km from any land), checked against the Natural Earth
// coastline by test/gazetteer.test.js. The Strait points stay in the strait.
export const SEA_POINTS = [
  { lat: 25.04, lon: 57.74, water: 'Gulf of Oman' }, // 65 km from Iran, 65 km from any land
  { lat: 24.99, lon: 58.42, water: 'Gulf of Oman' }, // 65 km from Iran, 65 km from any land
  { lat: 24.81, lon: 59.25, water: 'Gulf of Oman' }, // 65 km from Iran, 65 km from any land
  { lat: 24.75, lon: 60.01, water: 'Gulf of Oman' }, // 65 km from Iran, 65 km from any land
  { lat: 24.66, lon: 60.71, water: 'Gulf of Oman' }, // 65 km from Iran, 65 km from any land
  { lat: 24.50, lon: 61.62, water: 'Gulf of Oman' }, // 65 km from Iran, 58 km from any land
  { lat: 25.63, lon: 56.68, water: 'Gulf of Oman' }, // 65 km from Iran, 33 km from any land
  { lat: 26.75, lon: 56.82, water: 'Strait of Hormuz' },
  { lat: 26.38, lon: 56.88, water: 'Strait of Hormuz' },
  { lat: 26.60, lon: 56.45, water: 'Strait of Hormuz' },
  { lat: 26.92, lon: 56.56, water: 'Strait of Hormuz' },
  { lat: 26.16, lon: 55.69, water: 'Persian Gulf' }, // 52 km from Iran, 40 km from any land
  { lat: 26.10, lon: 55.51, water: 'Persian Gulf' }, // 52 km from Iran, 52 km from any land
  { lat: 26.22, lon: 53.51, water: 'Persian Gulf' }, // 50 km from Iran, 50 km from any land
  { lat: 26.85, lon: 52.54, water: 'Persian Gulf' }, // 51 km from Iran, 51 km from any land
  { lat: 27.37, lon: 51.81, water: 'Persian Gulf' }, // 51 km from Iran, 51 km from any land
  { lat: 28.50, lon: 50.52, water: 'Persian Gulf' }, // 51 km from Iran, 51 km from any land
  { lat: 29.45, lon: 49.80, water: 'Persian Gulf' }, // 51 km from Iran, 51 km from any land
  { lat: 29.63, lon: 49.26, water: 'Persian Gulf' }, // 50 km from Iran, 50 km from any land
  { lat: 29.56, lon: 48.90, water: 'Persian Gulf' }, // 51 km from Iran, 51 km from any land
];

// Who is launching, when a report names an actor instead of a launch site.
export const ACTORS = [
  { pattern: /\bhouthis?\b|\bansar ?allah\b/i, place: { name: 'Yemen (Houthis)', lat: 15.37, lon: 44.19 } },
  { pattern: /\bhezbollah\b/i, place: { name: 'Lebanon (Hezbollah)', lat: 33.27, lon: 35.40 } },
  { pattern: /\b(?:islamic resistance in iraq|iraqi militias?|kataib)\b/i, place: { name: 'Iraq (militias)', lat: 33.0, lon: 44.0 } },
  { pattern: /\b(?:iran|iranian|irgc)\b/i, place: { name: 'Iran', lat: 32.4, lon: 53.7 } },
];
