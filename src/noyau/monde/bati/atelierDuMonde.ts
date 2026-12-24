import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { EYE_H } from '../relief';
import type { Scene } from '../scene';
import { contoursDesDecors, departsDeFumee, type DecorsDuBati } from '../volume/partsDesCases';
import { altitudeDeLaScene } from '../altitude';
import { atelierDeBati, flush, fondreLesLots, porteeDe, type UsureDuBati } from './atelier';
import { leverLesPieces } from './etager';
import { morceauxDuBati, type MorceauDeBati } from './morceaux';
import { merchantHouse } from './maison';
import { lotDe } from './lot';
import { devantures } from './devantures';
import { porteAPoser } from './modelesDePorte';
import { house } from './maisonDeLieu';
import { roofscape } from './toiture';
import { emprisesDuBati, reglerLesAngles } from './angles';
import { poserLesCroisees } from './fenetresPeintes';
import { portesDuBati } from './portesDuBati';
import { coteDuPalier, escaliersDuBati, HAUTEUR_RAMPE } from './escaliersDuBati';
import { ouvrirLeBati } from './ouvertures';
import { tracerRondes } from './ronde';
import { poserOuvragesFluviaux } from './ouvragesFluviaux';
import { hersesDesPassages } from './archesFluviales';
import { bouchesDesTourelles, poserLesTourelles, toitureDuLogis } from './tourelles';
import { poserLesCheminees, releverLesVitres } from './cheminees';
import { silhouettesDe } from './silhouette';
import { portailsDesClotures, poserClotures } from './clotures';
import { batirLeDedans, portesDuDedans } from '../batiment/batir';
import { dedansDesMaisons, dedansDesTours } from '../batiment/corps';

/** Les décors du sol que lit `atelierDuMonde`. */
export const decorsDuBati = (scene: Scene, cat: Catalogue): DecorsDuBati => ({ auSol: contoursDesDecors(scene, cat, 0, EYE_H), foyers: departsDeFumee(scene, cat) });

type Batisseur = NonNullable<NonNullable<Scene['emprises']>[number]['batisseur']>;
/** Ce que bâtit `atelierDuMonde` ; les autres emprises vont au volume et aux toits. */
const PORTES_PAR_L_ATELIER: ReadonlySet<Batisseur['type']> = new Set(['maisonMarchande', 'maisonDeLieu', 'cloture']);

/** La scène sans ce que bâtit `atelierDuMonde`, pour le volume et les toits. */
export function sceneDuVolume(scene: Scene): Scene {
  const emprises = scene.emprises?.filter((e) => !e.batisseur || !PORTES_PAR_L_ATELIER.has(e.batisseur.type));
  return emprises?.length === scene.emprises?.length ? scene : { ...scene, emprises };
}

const PART_D_USURE = { legere: 0.4, forte: 1 };
/** L'usure du dehors d'une maison marchande, si elle en porte une. */
function usureDe({ batisseur: b }: NonNullable<Scene['emprises']>[number]): UsureDuBati | undefined {
  if (b?.type !== 'maisonMarchande' || !(b.suie || b.mousse)) return undefined;
  return { suie: b.suie ? PART_D_USURE[b.suie] : 0, mousse: b.mousse ? PART_D_USURE[b.mousse] : 0, h: b.h };
}

/** Les étapes d'`atelierDuMorceau`, dont `avancer` reçoit la part faite. */
const ETAPES = 10;

/** Les lots des maisons, leurs portes et leurs escaliers, chaque morceau de `scene` bâti à son tour. */
export function atelierDuMonde(scene: Scene, decors: DecorsDuBati) {
  return reunirLeBati(morceauxDuBati(scene, decors).map((morceau) => atelierDuMorceau(morceau)));
}

/** Le bâti de tous les `morceaux` d'une scène. */
export function reunirLeBati(morceaux: readonly BatiDUnMorceau[]): BatiDUnMorceau {
  if (morceaux.length === 1) return morceaux[0];
  const tout = <C extends keyof BatiDUnMorceau>(champ: C) => morceaux.flatMap((m) => m[champ] as (BatiDUnMorceau[C] & readonly unknown[])[number][]);
  return {
    lots: fondreLesLots(tout('lots')), cheminees: tout('cheminees'), portes: tout('portes'), escaliers: tout('escaliers'), conduits: tout('conduits'),
    solsFluviaux: tout('solsFluviaux'), courtines: tout('courtines'), batiments: tout('batiments'), plans: tout('plans'), sansAcces: tout('sansAcces'),
    vitres: new Map(morceaux.flatMap((m) => [...m.vitres])),
  };
}
export type BatiDUnMorceau = ReturnType<typeof atelierDuMorceau>;

/** Le bâti d'un morceau. Ni catalogue en entrée ni fonction en sortie : il se calcule dans un fil de fond
 *  (`hotes/immersion/batiEnFond.ts`) et passe d'un fil à l'autre. */
export function atelierDuMorceau([scene, decors]: MorceauDeBati, avancer?: (part: number) => void) {
  const marchandes = (scene.emprises ?? []).filter((e) => e.batisseur?.type === 'maisonMarchande');
  const deLieu = (scene.emprises ?? []).filter((e) => e.batisseur?.type === 'maisonDeLieu');
  const clotures = (scene.emprises ?? []).filter((e) => e.batisseur?.type === 'cloture');
  let faites = 0;
  const etape = <T>(resultat: T): T => {
    avancer?.(++faites / ETAPES);
    return resultat;
  };

  const atelier = atelierDeBati();
  const toiture = roofscape(atelier);
  const devanture = devantures(atelier);
  for (const e of marchandes) {
    merchantHouse(e, scene, atelier, toitureDuLogis(e, scene, toiture));
    if (e.batisseur?.type === 'maisonMarchande' && e.batisseur.visExterieure) {
      const { ring, repere } = lotDe(e, scene);
      for (const p of e.ajouts ?? []) {
        if (p.type !== 'porteDeFacade' || p.cote === undefined) continue;
        const [u, v] = ring[p.cote], [U, V] = ring[(p.cote + 1) % ring.length];
        atelier.rattacher(e.id, p.cote, 'habillage');
        atelier.base(repere.x, repere.z, repere.a);
        const [x, , z] = atelier.pt((u + U) / 2, 0, (v + V) / 2);
        atelier.base(x, z, repere.a + Math.atan2(v - V, u - U));
        devanture.menuiserie.porteDeFacade(p.modele, porteAPoser(p));
      }
      continue;
    }
    devanture.dressLanes(e, scene);
    devanture.habillerAiles(e, scene);
  }
  for (const e of deLieu) house(e, atelier, toiture, devanture.menuiserie, devanture);
  etape(null);
  // `masonry` (`city.js`)
  const angles = etape(reglerLesAngles(atelier.pieces, scene));
  const portes = etape(portesDuBati(scene, angles.pieces, decors.auSol));
  const croisees = etape(poserLesCroisees(angles.pieces, scene, atelier, devanture.menuiserie, portes));
  const dehors = atelierDeBati();
  poserClotures(dehors, scene, clotures);
  const vis = etape(escaliersDuBati(scene, portes, dehors));
  const vitres = releverLesVitres(croisees.pieces, emprisesDuBati(scene));
  const { batiments, plans, tourelles, sansAcces } = etape(dedansDesMaisons(scene, portes, { vitres, souches: toiture.souches }));
  const escaliers = [...vis, ...tourelles];
  const debutDuDedans = dehors.pieces.length;
  plans.forEach((plan, i) => batirLeDedans(dehors, plan, batiments[i].emprises[0]));
  for (const p of dehors.pieces.slice(debutDuDedans)) p.dedans = true;
  const paliers = tourelles.map((tour) => ({ tour, sol: coteDuPalier(tour, 1), hauteurRampe: HAUTEUR_RAMPE }));
  const exterieur = etape(poserLesTourelles(scene, croisees.pieces, atelier, devanture.menuiserie, paliers));
  const usures = new Map(marchandes.map((e) => [e.id, usureDe(e)]));
  for (const p of exterieur) p.usure = usures.get(p.emprise);
  const ronde = tracerRondes(scene, vis), tours = dedansDesTours(scene, vis, portes, ronde);
  const pieces = etape(ouvrirLeBati(scene, exterieur, portes, vis, tourelles, ronde.baies, plans));
  const { solsFluviaux, courtines } = poserOuvragesFluviaux(dehors, scene, ronde);
  const portails = portailsDesClotures(scene, dehors);
  for (const p of dehors.pieces) pieces.push(p);
  const { conduits, cheminees: sorties } = etape(poserLesCheminees(scene, decors, toiture.souches, pieces, portes, escaliers, plans));
  const silhouettes = silhouettesDe(scene, conduits);
  const cheminees = [...sorties.map((c) => silhouettes.point(c.emprise, c.bouche)), ...marchandes.flatMap((e) => bouchesDesTourelles(e, scene))];
  portes.push(...portails, ...hersesDesPassages(ronde), ...plans.flatMap((plan, i) => portesDuDedans(plan, batiments[i].emprises[0])));
  const origine = scene.origineDuReleve ?? { x: 0, z: 0 };
  const altitude = altitudeDeLaScene(scene, portes);
  const pliees = pieces.map(silhouettes.piece);
  const lots = etape(flush(altitude ? leverLesPieces(pliees, altitude, scene) : pliees, origine, porteeDe));
  return { lots, cheminees, portes, escaliers, conduits, solsFluviaux, courtines, batiments, plans: [...plans, ...tours], sansAcces, vitres };
}
