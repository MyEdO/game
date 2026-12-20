/* Socle du combat, images d'intention (#3935) : grille isométrique et gabarits de l'écran de combat (le système,
   les mesures) montés sur les pièces de `../gestes.js`, sans décor. La page de rendu des maquettes (`../rendu.js`) y pose la
   cour, `../voyage/navale.js` la mer du combat naval. Se charge après `../gestes.js`. Maquette hors du jeu. */
grad('gauche', [[0, '#000', .62], [1, '#000', 0]], { x1: 0, y1: 0, x2: 1, y2: 0 });
/* la grille isométrique */
const A = 46, B = 23, OX = 394, OY = -114;
const P = (i, j) => [OX + (i - j) * A, OY + (i + j) * B];
const losange = (x, y, a = A, b = B) => `M${x},${y - b}L${x + a},${y}L${x},${y + b}L${x - a},${y}Z`;

/* ───────── les gabarits de l'écran ───────── */
/* la pièce fixe : le système */
const SYSTEME = `<div id="systeme" data-piece="systeme">${Kit.rond(dessin('systeme'), 'Système', '', 'moyen')}</div>`;
const mesure = (nom, valeur, teinte = 'cire') => { const [a, b] = valeur.split(' / '); return Kit.ligne({ libelle: nom, valeur, variante: 'mesure', format: 'nombre', dessous: Kit.jauge(a / b, { teinte, taille: 'forte' }) }); };
// Partagé avec les scripts de page chargés après celui-ci.
Object.assign(globalThis, { P, losange, SYSTEME, mesure });
