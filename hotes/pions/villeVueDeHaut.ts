/**
 * LA VILLE VUE DE HAUT (MyEdO/game#7456) : le sol d'un combat sans cases, la ville 3D d'un terrain libre regardée à la verticale, et ses calques sous les pions.
 */
import type { TerrainEnVue } from '../../src/hote/formesDeLaProjection';
import type { ImmersionMontee } from '../immersion/immersion';
import type { Boite } from '../kit/effets';
import { poserLeDessin } from '../kit/pose';
import { ECHELLE_DES_FIGURINES } from './piecesDuPlateau';
import { PIXELS_D_UN_METRE, RAYON_DU_SOCLE, VOILE_DE_L_EXPLORE, type PlaceEnVue, type SolDuCombat, type SolSansCase } from './plateau';

/** Ce que la fenêtre de la ville déborde les pions qu'elle vient de cadrer, et l'écart au bord qu'elle leur garde ensuite. */
const ABORDS = 12 * PIXELS_D_UN_METRE;
const BORD_GARDE = 4 * PIXELS_D_UN_METRE;

/** Le recul de la ville : 720 pixels de haut y montrent 20 m à l'ouverture, 36 au plus loin. */
const RECUL_DE_LA_VILLE = { ouverture: 0.55, auPlusLoin: 0.3 };

/** Les zones des portées du tour (`porteesDuTour`), de celle du dessous à celle du dessus. */
const ORDRE_DES_ZONES = ['course', 'marche', 'intention'];
/** L'épaisseur du trait (unités du plan) qui joint deux parts voisines d'une portée. */
const JOINT_DES_PARTS = 0.04;
/** Ce que le voile déborde le cadrage : plus que la fenêtre n'en montre au plus loin. */
const DEBORD_DU_VOILE = 100 * PIXELS_D_UN_METRE;
/** Les calques du sol d'un combat sans cases, sous les pions : le voile, les nappes et les portées, puis la visée du curseur ; ses mots au-dessus d'eux. */
export const CALQUES_DU_SOL = '<svg class="sol-libre" aria-hidden="true"><defs><clipPath id="sol-eclaire"><path/></clipPath><mask id="sol-vu" maskUnits="userSpaceOnUse"><rect class="fenetre" fill="#fff"/><path class="vu"/><path class="vu-eclaire" clip-path="url(#sol-eclaire)"/></mask></defs><rect class="voile fenetre" mask="url(#sol-vu)" visibility="hidden"/><g class="nappes"/><g class="portees"/></svg><svg class="visee-au-sol" aria-hidden="true"/><div class="mots-de-la-visee" role="status"></div>';

/** La ville 3D d'un terrain libre (`TerrainEnVue.libre`), vue à la verticale et coupée à l'étage de l'actif, à la rue avant
 *  qu'aucun ne soit en vue. MyEdO/game#7456 */
export function villeVueDeHaut(terrain: TerrainEnVue): SolDuCombat {
  const k = terrain.metresParCase * PIXELS_D_UN_METRE;
  let coupe: PlaceEnVue | null = null;
  let vue: Boite | null = null;
  let racine: HTMLElement | null = null;
  let immersion: ImmersionMontee | null = null;
  const regarder = () => {
    if (!immersion || !vue) return;
    const centre = { x: (vue.x + vue.largeur / 2) / k, y: (vue.y + vue.hauteur / 2) / k };
    const [x, y, z] = coupe ?? [centre.x, centre.y, 0];
    immersion.plonger(centre, vue.hauteur / PIXELS_D_UN_METRE, { x, y, z });
  };
  const auPlan = (z: number) => Math.abs(z - (coupe?.[2] ?? 0)) < 1;
  const trace = (points: readonly { x: number; y: number }[], clos = false) => (points.length ? `M${points.map((p) => `${+(p.x * k).toFixed(1)} ${+(p.y * k).toFixed(1)}`).join('L')}${clos ? 'Z' : ''}` : '');
  const surface = (contours: readonly (readonly { x: number; y: number }[])[]) => contours.map((c) => trace(c, true)).join('');
  const fenetre = () => {
    const { x, y, largeur, hauteur } = sol.cadrage;
    return { x: x - DEBORD_DU_VOILE, y: y - DEBORD_DU_VOILE, width: largeur + 2 * DEBORD_DU_VOILE, height: hauteur + 2 * DEBORD_DU_VOILE };
  };
  /** Le voile dessiné : ce que le groupe voit, et à quel étage. */
  let voile: { sol: TerrainEnVue['sol']; z: number } | null = null;
  const libre: SolSansCase = {
    point: (px, py) => ({ x: px / k, y: py / k }),
    coupe: () => ({ x: coupe?.[0] ?? 0, y: coupe?.[1] ?? 0, z: Math.round(coupe?.[2] ?? 0) }),
    * peindre(calques) {
      const dessin = calques.querySelector('.sol-libre')!, vu = sol.terrain.sol!, { z } = libre.coupe();
      poserLeDessin(dessin.querySelector('.nappes')!, vu.nappes.filter((n) => auPlan(n.z)).map((n) => `<path class="${n.couleur ? 'nappe' : 'nappe menace'}" d="${trace(n.contour, true)}"${n.couleur ? ` style="color:${n.couleur}"` : ''}/>`).join(''));
      for (const rect of dessin.querySelectorAll('.fenetre')) for (const [nom, valeur] of Object.entries(fenetre())) rect.setAttribute(nom, String(valeur));
      if (voile?.sol === vu && voile.z === z) return;
      let [plein, eclaire, lumieres] = ['', '', ''];
      for (const part of vu.vu(z)) {
        if (!part.eclaire) plein += trace(part.contour, true);
        else {
          eclaire += trace(part.contour, true);
          lumieres = surface(part.eclaire);
        }
        yield;
      }
      dessin.querySelector('.vu')!.setAttribute('d', plein);
      dessin.querySelector('.vu-eclaire')!.setAttribute('d', eclaire);
      dessin.querySelector('#sol-eclaire > path')!.setAttribute('d', lumieres);
      const ombre = dessin.querySelector('.voile')!;
      ombre.setAttribute('fill', sol.terrain.horsCarte.penombre);
      ombre.setAttribute('fill-opacity', (1 - VOILE_DE_L_EXPLORE).toFixed(2));
      ombre.removeAttribute('visibility');
      voile = { sol: vu, z };
    },
    * porter(calques, tour) {
      const portees = calques.querySelector('.portees')!;
      portees.replaceChildren();
      if (!tour) return;
      const zones = new Map<string, string>(), joint = JOINT_DES_PARTS * k;
      const boite = Object.entries(fenetre()).map(([nom, valeur]) => `${nom}="${valeur}"`).join(' ');
      const poser = () => {
        poserLeDessin(portees, `<defs>${[...zones].map(([zone, d]) => `<mask id="hors-de-${zone}" maskUnits="userSpaceOnUse" ${boite}><rect ${boite} fill="#fff"/><path d="${d}" stroke="#000" stroke-width="${joint}"/></mask>`).join('')}</defs>`
          + `<g class="aires">${ORDRE_DES_ZONES.flatMap((zone) => (zones.has(zone) ? [`<path class="zone-${zone}" d="${zones.get(zone)}" stroke-width="${joint}"/>`] : [])).join('')}</g>`
          + [...zones].map(([zone, d]) => `<path class="bord zone-${zone}" d="${d}" style="--joint:${joint}px" mask="url(#hors-de-${zone})"/>`).join(''));
      };
      let [enTrain, d] = ['', ''];
      const clore = () => {
        if (!d) return;
        zones.set(enTrain, d);
        poser();
      };
      for (const { zone, contour } of tour.portees(libre.coupe())) {
        if (enTrain !== zone) {
          clore();
          [enTrain, d] = [zone, ''];
        }
        d += trace(contour, true);
        yield;
      }
      clore();
    },
    viser(calques, visee) {
      const dessin = calques.querySelector('.visee-au-sol')!, texte = calques.querySelector<HTMLElement>('.mots-de-la-visee')!;
      texte.textContent = visee?.genre === 'chemin' ? visee.mots : '';
      if (!visee) return void dessin.replaceChildren();
      if (visee.genre === 'zone') return poserLeDessin(dessin, `<path class="zone-visee${visee.valide ? '' : ' invalide'}" d="${surface(visee.contours)}"/>`);
      const { couru, reste, allure, arret } = visee, chemin = [...couru, ...reste], bout = chemin[chemin.length - 1];
      const ligne = (points: typeof couru, classe: string) => points.slice(1).map((p, i) => `<path class="${classe}${auPlan(((p.z ?? 0) + (points[i].z ?? 0)) / 2) ? '' : ' hors-plan'}" d="${trace([points[i], p])}"/>`).join('');
      poserLeDessin(dessin, `<g class="chemin ${allure ?? 'hors-de-portee'}">${ligne(couru, 'lisere')}${ligne(couru, 'couru')}${ligne(reste, 'reste')}`
        + (arret ? `<circle class="arret" cx="${arret.x * k}" cy="${arret.y * k}" r="${RAYON_DU_SOCLE * ECHELLE_DES_FIGURINES}"/>` : '')
        + '</g>');
      Object.assign(texte.style, { left: `${bout.x * k}px`, top: `${bout.y * k}px` });
    },
  };
  const sol: SolDuCombat = {
    terrain, recul: RECUL_DE_LA_VILLE, libre, auPlan,
    cadrage: { x: 0, y: 0, largeur: 0, hauteur: 0 },
    centre: (x, y) => [x * k, y * k],
    pied: (x, y) => [x * k, y * k],
    async monter(champ, avancer) {
      racine = document.createElement('div');
      racine.className = 'ville-du-combat';
      champ.before(racine);
      const { ouvrirLaVilleDuCombat } = await import('./immersion');
      const montee = await ouvrirLaVilleDuCombat(racine, terrain.libre!, { x: coupe?.[0] ?? 0, y: coupe?.[1] ?? 0 }, avancer);
      if (!racine) return montee.demonter();
      immersion = montee;
      montee.accorderLesPortes({ flags: sol.terrain.drapeaux! });
      regarder();
      montee.dessiner();
    },
    montrer(fenetre) {
      vue = fenetre;
      regarder();
    },
    suivre(places, actif) {
      if (actif) coupe = actif;
      regarder();
      const { x, y, largeur, hauteur } = sol.cadrage;
      if (places.every(([px, py]) => Math.min(px * k - x, x + largeur - px * k, py * k - y, y + hauteur - py * k) >= BORD_GARDE)) return;
      const bords = largeur ? [[x, y], [x + largeur, y + hauteur]] : [];
      const xs = [...places.flatMap((p) => [p[0] * k - ABORDS, p[0] * k + ABORDS]), ...bords.map((b) => b[0])];
      const ys = [...places.flatMap((p) => [p[1] * k - ABORDS, p[1] * k + ABORDS]), ...bords.map((b) => b[1])];
      const [gauche, haut] = [Math.min(...xs), Math.min(...ys)];
      sol.cadrage = { x: gauche, y: haut, largeur: Math.max(...xs) - gauche, hauteur: Math.max(...ys) - haut };
    },
    reprendre(suivant) {
      if (suivant.libre !== terrain.libre) return false;
      sol.terrain = suivant;
      immersion?.accorderLesPortes({ flags: suivant.drapeaux! });
      return true;
    },
    demonter() {
      immersion?.demonter();
      racine?.remove();
      immersion = racine = null;
    },
  };
  return sol;
}
