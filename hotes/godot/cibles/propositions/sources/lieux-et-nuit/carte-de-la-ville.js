/* Les noms de Bögenhafen, à l'encre sur le plan du kit (`Kit.planDeVille()`), dans la moitié de chaque rang que
   l'enseigne d'un lieu laisse libre. Posés par `../rendu.js` (écran `interlude`). */
const nommerLaVille = (M) => {
  const encre = '#3a2a18';
  // la rose des vents et les épingles restent au-dessus des noms
  const dessus = [...M.children].slice(-2);
  const nom = (x, y, t, o = {}) => el(M, 'text', { x, y, 'text-anchor': 'middle', 'font-family': 'Fell', 'font-style': 'italic', 'font-size': 15, fill: encre, opacity: .85, ...o }, t);
  nom(148, 105, 'la Fosse'); nom(694, 171, 'Quartier des artisans'); nom(148, 236, 'Altstadt'); nom(640, 301, 'Göttenplatz'); nom(200, 366, 'Teuerberg'); nom(148, 496, 'Dreieckeplatz'); nom(650, 431, 'Adel Ring');
  nom(790, 431, 'la Bögen', { 'font-size': 12, fill: '#3f5a60', transform: 'rotate(-22 790 431)' });
  const petit = (x, y, t) => el(M, 'text', { x, y, 'text-anchor': 'middle', 'font-family': 'Fell SC', 'font-size': 10.5, 'letter-spacing': 1, fill: encre, opacity: .8 }, t);
  petit(55, 366, 'Porte Ouest'); petit(694, 40, 'Porte de l’Eau'); petit(790, 301, 'Porte Est'); petit(422, 556, 'La Poterne');
  M.append(...dessus);
};
Object.assign(globalThis, { nommerLaVille });
