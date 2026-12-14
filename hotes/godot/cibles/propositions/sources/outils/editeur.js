/* Le dessin de l'éditeur de campagne (#3935, #4411) (`../rendu.js`, écran `editeur-de-scene`) : la scène vue de dessus,
   une esquisse quadrillée de la cour de La Diligence et non le relevé de la scène du projet, sous le plan de travail
   du kit. Maquette hors du jeu. */
/* ───────── la scène vue de dessus ───────── */
const C = 30; // côté d'une case, en px
/* `porte`, la porte de la cuisine choisie ; `personnage`, le nom du personnage choisi ; `pinceau`, le côté du pinceau
   sous le pointeur, et les cases déjà peintes */
const planDeScene = ({ porte: porteChoisie = false, personnage = null, pinceau = null } = {}) => {
  const r = alea(11), o = [];
  const caseR = (x, y, w, h, fill, extra = '') => `<rect x="${x * C}" y="${y * C}" width="${w * C}" height="${h * C}" fill="${fill}" ${extra}/>`;
  const mur = (x1, y1, x2, y2, c = '#1a100a', l = 7) => `<path d="M${x1 * C},${y1 * C}L${x2 * C},${y2 * C}" stroke="${c}" stroke-width="${l}" stroke-linecap="square"/>`;
  const porte = (x1, y1, x2, y2, choisie = false) => `<path d="M${x1 * C},${y1 * C}L${x2 * C},${y2 * C}" stroke="${choisie ? '#f3dc93' : '#b8843f'}" stroke-width="${choisie ? 7 : 5}"/>${choisie ? `<path d="M${x1 * C},${y1 * C}L${x2 * C},${y2 * C}" stroke="#fff3c8" stroke-width="13" opacity=".28"/><rect x="${x1 * C - 5}" y="${y1 * C - 5}" width="10" height="10" fill="#f3dc93" stroke="#2a1a08"/><rect x="${x2 * C - 5}" y="${y2 * C - 5}" width="10" height="10" fill="#f3dc93" stroke="#2a1a08"/>` : ''}`;
  const tableRonde = (x, y) => `<circle cx="${x * C}" cy="${y * C}" r="17" fill="#4a2f18" stroke="#1a100a" stroke-width="1.500"/>${[[-25, 0], [25, 0], [0, -25], [0, 25]].map(([a, b]) => `<circle cx="${x * C + a}" cy="${y * C + b}" r="6" fill="#3a2414" stroke="#1a100a"/>`).join('')}`;
  const fut = (x, y) => `<circle cx="${(x + .5) * C}" cy="${(y + .5) * C}" r="11" fill="#5d3d22" stroke="#1a100a" stroke-width="1.500"/><circle cx="${(x + .5) * C}" cy="${(y + .5) * C}" r="6" fill="none" stroke="#2a180b"/>`;
  const pion = (x, y, choisi = false) => `${choisi ? `<circle cx="${(x + .5) * C}" cy="${(y + .5) * C}" r="19" fill="#fff3c8" opacity=".3"/><circle cx="${(x + .5) * C}" cy="${(y + .5) * C}" r="15" fill="none" stroke="#f3dc93" stroke-width="2.500"/>` : ''}<circle cx="${(x + .5) * C}" cy="${(y + .5) * C}" r="11" fill="#8f8672" stroke="#14100c" stroke-width="2"/><path d="M${(x + .5) * C - 5},${(y + .5) * C + 6}c0,-5 2,-7 5,-7s5,2 5,7zM${(x + .5) * C - 3},${(y + .5) * C - 4}a3 3 0 1 0 6 0a3 3 0 1 0 -6 0" fill="#14100c"/>`;
  o.push(`<rect width="1053" height="622" fill="#2f3a26"/>`);
  for (let i = 0; i < 90; i++) o.push(`<circle cx="${r() * 1053}" cy="${r() * 622}" r="${1 + r() * 2}" fill="#3d4a30"/>`);
  o.push(caseR(2, 3, 31, 16, '#5c4c38'));                       // la cour
  for (let i = 0; i < 160; i++) o.push(`<circle cx="${60 + r() * 930}" cy="${90 + r() * 480}" r="${1 + r() * 2.5}" fill="${r() > .5 ? '#6b5a44' : '#4e4030'}"/>`);
  if (pinceau) o.push(caseR(15, 14, 5, 5, '#77706a'), caseR(12, 15, 3, 3, '#77706a'), ...[[15, 14], [17, 14], [16, 15], [18, 15], [15, 16], [12, 16], [13, 15], [17, 17], [19, 18]].map(([x, y]) => caseR(x + .08, y + .1, .84, .8, '#8a837b'))); // les pavés déjà peints
  o.push(caseR(4, 5, 15, 8, '#7a5a38'));                        // l'auberge
  for (let y = 5; y < 13; y++) o.push(`<path d="M${4 * C},${y * C}H${19 * C}" stroke="#5f4428" stroke-width="1"/>`);
  o.push(caseR(15, 5, 4, 8, '#6d6458'));                        // la cuisine, dallée
  o.push(caseR(23, 5, 9, 5, '#8a7440'));                        // l'écurie
  for (let x = 24; x < 32; x += 2) o.push(mur(x, 5, x, 8.4, '#3a2414', 4));
  o.push(`<path d="M${5 * C},${6.5 * C}H${11 * C}v${C * .8}H${5 * C}z" fill="#4a2f18" stroke="#1a100a" stroke-width="1.500"/>`); // le comptoir
  o.push(tableRonde(7, 10), tableRonde(11, 10.500), tableRonde(13, 7.500));
  o.push(fut(16, 5), fut(17, 5), fut(18, 6), fut(4, 5));
  o.push(`<rect x="${16.200 * C}" y="${10 * C}" width="${2.600 * C}" height="${1.500 * C}" fill="#2a2420" stroke="#14100c" stroke-width="1.500"/><circle cx="${17.500 * C}" cy="${10.750 * C}" r="9" fill="#c8452c" opacity=".8"/>`); // l'âtre
  o.push(`<circle cx="${21 * C}" cy="${14 * C}" r="20" fill="#6d6458" stroke="#1a100a" stroke-width="2"/><circle cx="${21 * C}" cy="${14 * C}" r="11" fill="#1c2a34"/>`); // le puits
  o.push(`<g transform="translate(${25 * C} ${13 * C})"><rect x="0" y="0" width="${3.400 * C}" height="${1.800 * C}" rx="5" fill="#2a180b" stroke="#14100c" stroke-width="2"/><rect x="8" y="7" width="${3.400 * C - 16}" height="${1.800 * C - 14}" fill="#7c1f14"/><rect x="-10" y="-5" width="16" height="9" fill="#14100c"/><rect x="-10" y="${1.800 * C - 4}" width="16" height="9" fill="#14100c"/><rect x="${3.400 * C - 12}" y="-5" width="16" height="9" fill="#14100c"/><rect x="${3.400 * C - 12}" y="${1.800 * C - 4}" width="16" height="9" fill="#14100c"/><path d="M${3.400 * C},${.9 * C}h46" stroke="#14100c" stroke-width="4"/></g>`); // la diligence
  // grille
  for (let x = 0; x <= 35; x++) o.push(`<path d="M${x * C},0V622" stroke="#000" stroke-opacity="${x % 5 ? .16 : .32}" stroke-width="1"/>`);
  for (let y = 0; y <= 21; y++) o.push(`<path d="M0,${y * C}H1053" stroke="#000" stroke-opacity="${y % 5 ? .16 : .32}" stroke-width="1"/>`);
  // l'enceinte et son portail
  o.push(mur(2, 3, 33, 3, '#4a463e', 9), mur(2, 3, 2, 19, '#4a463e', 9), mur(33, 3, 33, 19, '#4a463e', 9), mur(2, 19, 15, 19, '#4a463e', 9), mur(19, 19, 33, 19, '#4a463e', 9));
  o.push(porte(15, 19, 19, 19));
  // les murs de l'auberge, ses portes
  o.push(mur(4, 5, 19, 5), mur(4, 5, 4, 13), mur(19, 5, 19, 13), mur(4, 13, 9, 13), mur(10, 13, 19, 13), mur(15, 5, 15, 8), mur(15, 9, 15, 13));
  o.push(porte(9, 13, 10, 13), porte(15, 8, 15, 9, porteChoisie));
  o.push(mur(23, 5, 32, 5, '#3a2414'), mur(23, 5, 23, 10, '#3a2414'), mur(32, 5, 32, 10, '#3a2414'));
  // les personnages, le départ, l'entrée
  o.push(pion(7, 5.300), pion(24, 10.500), pion(27, 10.800), pion(29, 14.200), pion(12, 8.500, !!personnage));
  o.push(`<g transform="translate(${16 * C} ${16 * C})"><rect width="${2 * C}" height="${2 * C}" fill="#e2c06a" opacity=".22" stroke="#e2c06a" stroke-dasharray="5 4"/>${[[.5, .5], [1.5, .5], [.5, 1.5], [1.5, 1.5]].map(([a, b]) => `<circle cx="${a * C}" cy="${b * C}" r="9" fill="#e2c06a" stroke="#2a1a08" stroke-width="2"/>`).join('')}</g>`);
  o.push(`<path d="M${17 * C},${20.600 * C}v-34M${17 * C},${19.400 * C}l-8,10M${17 * C},${19.400 * C}l8,10" stroke="#f3dc93" stroke-width="3" fill="none" stroke-linecap="round"/>`);
  const etiquette = (x, y, t) => `<g transform="translate(${x * C} ${y * C})"><rect x="0" y="-13" width="${t.length * 7.200 + 16}" height="20" rx="2" fill="#150c07" stroke="#8a6a26" opacity=".92"/><text x="8" y="2" font-family="Fell SC" font-size="13" letter-spacing=".8" fill="#f0e2c2">${t}</text></g>`;
  o.push(etiquette(18.300, 17.200, 'Départ des héros'), etiquette(17.700, 20.300, 'Entrée'), personnage ? etiquette(13.200, 9.100, personnage) : porteChoisie ? etiquette(15.500, 8.200, 'Porte') : '');
  if (pinceau) o.push(`<rect x="${9 * C}" y="${15 * C}" width="${pinceau * C}" height="${pinceau * C}" fill="#77706a" opacity=".55" stroke="#f3dc93" stroke-width="2.500"/><path d="${Array.from({ length: pinceau - 1 }, (_, k) => `M${(10 + k) * C},${15 * C}v${pinceau * C}M${9 * C},${(16 + k) * C}h${pinceau * C}`).join('')}" stroke="#f3dc93" stroke-opacity=".5"/>`); // le pinceau sous le pointeur
  // règles de coordonnées
  for (let x = 5; x < 35; x += 5) o.push(`<text x="${x * C + 4}" y="${21 * C - 12}" font-family="DejaVu Sans,Arial" font-size="10" fill="#e9dcc0" opacity=".65">${x}</text>`);
  for (let y = 5; y < 21; y += 5) o.push(`<text x="5" y="${y * C + 13}" font-family="DejaVu Sans,Arial" font-size="10" fill="#e9dcc0" opacity=".65">${y}</text>`);
  return `<svg viewBox="0 0 1053 622" preserveAspectRatio="xMidYMid slice">${o.join('')}</svg>`;
};

// Partagé avec la page de rendu.
Object.assign(globalThis, { planDeScene });
