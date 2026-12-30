/** Le plan d'un bourg à l'encre sur parchemin, avant les noms et les épingles de ses lieux. MyEdO/game#5236 */
import { hasard } from '../kit/peinture';

const ENCRE = '#3a2a18';
const MUR = [[150, 196], [352, 92], [500, 74], [652, 78], [772, 152], [802, 332], [742, 492], [542, 550], [300, 534], [148, 384]];
const REMPART = 'M' + MUR.map((p) => p.join(',')).join('L') + 'Z';
const PORTES = [[148, 300], [802, 300], [500, 74], [420, 542]];
const CHEMINS = ['M0,300C50,296 100,300 148,300', 'M802,300C820,296 834,300 844,296', 'M500,74C502,50 498,24 502,0', 'M420,542C424,556 420,566 424,572'];
const QUARTIERS = ['M352,92C360,180 330,260 300,360', 'M500,74C520,160 560,220 600,270', 'M150,300C240,330 300,340 330,372', 'M430,340C470,420 440,480 420,542', 'M560,286C600,380 660,440 742,492'];

function dansLesMurs(x: number, y: number): boolean {
  let dedans = false;
  for (let i = 0, j = MUR.length - 1; i < MUR.length; j = i++) {
    const [xi, yi] = MUR[i], [xj, yj] = MUR[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) dedans = !dedans;
  }
  return dedans;
}

const riviere = (x: number) => 512 - x * .41 + 14 * Math.sin(x / 90);

function dessinerLeBourg(): string {
  const r = hasard(14);
  const dessin: string[] = [`<g stroke="${ENCRE}" stroke-width="1" fill="none" opacity="0.55">`];
  for (let n = 0; n < 70; n++) {
    const x = r() * 844, y = r() * 572;
    if (dansLesMurs(x, y) || Math.abs(y - riviere(x)) < 40) continue;
    dessin.push(`<path d="M${x - 6},${y + 6}L${x},${y - 7}L${x + 6},${y + 6}ZM${x},${y + 6}v4"/>`);
  }
  dessin.push('</g>');
  for (const d of CHEMINS) dessin.push(`<path d="${d}" stroke="${ENCRE}" stroke-width="1.4" stroke-dasharray="6 5" fill="none" opacity="0.7"/>`);

  let lit = '';
  for (let x = -10; x <= 860; x += 20) lit += `${x < 0 ? 'M' : 'L'}${x},${riviere(x)}`;
  dessin.push(`<path d="${lit}" stroke="#5f7a80" stroke-width="40" fill="none" opacity="0.9"/>`,
    `<path d="${lit}" stroke="#a9bdbd" stroke-width="35" fill="none"/>`);
  for (let x = 30; x < 840; x += 74) dessin.push(`<path d="M${x},${riviere(x) + 4}q6,-4 12,0t12,0" stroke="#5f7a80" stroke-width="1" fill="none"/>`);

  dessin.push(`<g stroke="${ENCRE}" stroke-width="0.9" fill="rgba(90,60,30,.18)" opacity="0.8">`);
  for (let n = 0; n < 520; n++) {
    const x = 150 + r() * 660, y = 70 + r() * 490;
    if (!dansLesMurs(x, y) || Math.abs(y - riviere(x)) < 30) continue;
    const w = 9 + r() * 10, h = 6 + r() * 6;
    dessin.push(`<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" transform="translate(${x},${y}) rotate(${-22 + r() * 30})"/>`);
  }
  dessin.push('</g>');
  for (const d of QUARTIERS) dessin.push(`<path d="${d}" stroke="${ENCRE}" stroke-width="1.1" stroke-dasharray="4 5" fill="none" opacity="0.65"/>`);

  dessin.push(`<path d="${REMPART}" stroke="${ENCRE}" stroke-width="5" fill="none" stroke-linejoin="round"/>`,
    `<path d="${REMPART}" stroke="#d8c49a" stroke-width="2" fill="none" stroke-linejoin="round"/>`);
  for (const [x, y] of MUR) dessin.push(`<rect x="${x - 6}" y="${y - 6}" width="12" height="12" fill="#e6d5ad" stroke="${ENCRE}" stroke-width="1.8"/>`);
  for (const [x, y] of PORTES) dessin.push(`<path d="M${x - 8},${y + 7}v-12h4v-4h8v4h4v12z" fill="${ENCRE}"/>`);
  const pont = `M452,${riviere(452) - 24}L470,${riviere(470) + 24}`;
  dessin.push(`<path d="${pont}" stroke="#e6d5ad" stroke-width="11"/>`,
    `<path d="${pont}M441,${riviere(452) - 20}L459,${riviere(470) + 28}M463,${riviere(452) - 28}L481,${riviere(470) + 20}" stroke="${ENCRE}" stroke-width="1.6"/>`);
  dessin.push(`<g transform="translate(70,500)" stroke="${ENCRE}" fill="none" stroke-width="1" opacity="0.7"><circle r="16"/><path d="M0,-26L5,0L0,26L-5,0ZM-26,0L0,-5L26,0L0,5Z"/></g>`);
  return dessin.join('');
}

let dessinDuBourg: string | undefined;

/** Le plan du bourg, ses `epingles` (cercles SVG dans son repère, 844 × 572) plantées par-dessus ; son dessin est commun à
 *  toutes les sélections et tous les écrans. */
export function planDeVille(epingles = ''): string {
  dessinDuBourg ??= dessinerLeBourg();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 844 572" preserveAspectRatio="none" data-primitive="planDeVille" aria-hidden="true">${dessinDuBourg}<g class="epingles">${epingles}</g></svg>`;
}
