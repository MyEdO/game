/* La carte de Bögenhafen, à l'encre sur le parchemin, et ses lieux : l'emplacement de chacun sur la carte (844 × 572),
   son pictogramme. `dessinerLaVille(svg, epingles)` nomme les quartiers du `Kit.planDeVille()` et y plante une épingle par lieu, rouge pour le
   lieu choisi. Posé par `../rendu.js` (écran `interlude`). */
// un lieu par rang de 65 unités de haut (45 px dans le cadre), son étiquette ouverte vers l'intérieur, à gauche et à
// droite en alternance : deux étiquettes voisines ne se touchent pas, et les noms de la carte tiennent dans l'autre moitié
const LIEUX_DE_LA_VILLE = {
  camp: { x: 57, y: 80, icone: 'epee' }, forge: { x: 673, y: 145, icone: 'enclume' }, temple: { x: 171, y: 210, icone: 'livre' },
  caserne: { x: 673, y: 275, icone: 'bouclier' }, taverne: { x: 171, y: 340, icone: 'chope' }, comptoir: { x: 673, y: 405, icone: 'pieces' },
  quais: { x: 171, y: 470, icone: 'ancre' }, armes: { x: 673, y: 535, icone: 'epee' },
};
const dessinerLaVille = (M, epingles) => {
  const encre = '#3a2a18';
  const rose = M.lastElementChild;
  const nom = (x, y, t, o = {}) => el(M, 'text', { x, y, 'text-anchor': 'middle', 'font-family': 'Fell', 'font-style': 'italic', 'font-size': 15, fill: encre, opacity: .85, ...o }, t);
  // les noms, dans la moitié de chaque rang que l'étiquette du lieu laisse libre (`LIEUX_DE_LA_VILLE`)
  nom(148, 105, 'la Fosse'); nom(694, 171, 'Quartier des artisans'); nom(148, 236, 'Altstadt'); nom(640, 301, 'Göttenplatz'); nom(200, 366, 'Teuerberg'); nom(148, 496, 'Dreieckeplatz'); nom(650, 431, 'Adel Ring');
  nom(790, 431, 'la Bögen', { 'font-size': 12, fill: '#3f5a60', transform: 'rotate(-22 790 431)' });
  const petit = (x, y, t) => el(M, 'text', { x, y, 'text-anchor': 'middle', 'font-family': 'Fell SC', 'font-size': 10.5, 'letter-spacing': 1, fill: encre, opacity: .8 }, t);
  petit(55, 366, 'Porte Ouest'); petit(694, 40, 'Porte de l’Eau'); petit(790, 301, 'Porte Est'); petit(422, 556, 'La Poterne');
  M.append(rose);
  // les épingles des lieux
  for (const l of epingles) el(M, 'circle', { cx: l.x, cy: l.y, r: 6.5, fill: l.choisi ? '#c8452c' : '#2a1d12', stroke: '#e6d5ad', 'stroke-width': 1.6 });
};
Object.assign(globalThis, { LIEUX_DE_LA_VILLE, dessinerLaVille });
