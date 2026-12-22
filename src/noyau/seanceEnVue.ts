/** La fin de séance ouverte, lue pour l'écran. LDB 05 l.793-841 ; LDB 17 l.81 ; CRB 017 l.23-25, l.70 ; MyEdO/game#5295 */
import { careerLabelFor } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { pxDuBareme, type AxeDuGroupe, type AxeDuHerosDeLaSeance, type ChampDHistorique } from '../engine/modeleDeProgression';
import { nomDe } from '../engine/nom';
import { champDHistoriqueOuvert, recompenseDeLaSeance } from '../engine/session';
import { determinationDe, resolveMax } from '../engine/talentEffects';
import type { Combatant } from '../engine/types';
import type { GesteDuNoyau } from './actionsDuNoyau';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { gainsDeLaSeance, herosDeLaSeance } from './partyFlow';
import { garanti } from '../lib/garanti';

/** Les cases que chaque champ d'historique du héros montre, l'accomplie en dernier. */
const CASES_DU_CHAMP: Readonly<Record<ChampDHistorique, readonly AxeDuHerosDeLaSeance[]>> = {
  motivation: ['motivation'],
  ambitionShort: ['ambitionPersonnelleCourte'],
  ambitionLong: ['ambitionPersonnelleProgres', 'ambitionPersonnelleLongue'],
};
const CASES_DU_GROUPE: readonly AxeDuGroupe[] = ['ambitionCourte', 'ambitionLongue'];

/** Ce que la case `axe` rapporte à `h` : des PX, des Points de Destin ou de Détermination. */
function gainDeLaCase(h: Combatant, axe: AxeDuGroupe | AxeDuHerosDeLaSeance): { genre: 'px' | 'destin' | 'determination'; n: number } | null {
  const r = recompenseDeLaSeance(h, axe);
  if (!r) return null;
  if ('bareme' in r) return { genre: 'px', n: pxDuBareme(h, r) };
  return 'destin' in r ? { genre: 'destin', n: r.destin } : { genre: 'determination', n: r.determination };
}

/** La fin de séance ouverte (`null` : aucune) : chaque héros, ce qu'elle lui vaut (`gainsDeLaSeance`), chaque champ
 *  d'historique que son modèle lui ouvre, ce qu'il y a écrit, ses cases et, son Ambition accomplie, le geste qui écrit la
 *  suivante ; les cases du groupe. Chaque case se coche ou se décoche par son `geste`, fermé par `refus`. */
export function seanceEnVue(s: Jeu & Partial<CatalogueDeLaPartie>) {
  if (!s.finDeSeance) return null;
  const cat = catalogueDu(s);
  const seance = herosDeLaSeance(s);
  const caseEnVue = (axe: AxeDuGroupe | AxeDuHerosDeLaSeance, pid?: string) => {
    const porteur = pid === undefined ? seance.find((h) => recompenseDeLaSeance(h, axe) !== null) : seance.find((h) => h.id === pid);
    const gain = porteur ? gainDeLaCase(porteur, axe) : null;
    if (!gain) return [];
    const { libelle, courant, valeurs } = reglageDuChoixDeFenetre(s, 'finDeSeance', axe, pid, cat);
    const cochee = courant === true;
    const geste: GesteDuNoyau = { verbe: 'fenetreChoisir', args: ['finDeSeance', axe, !cochee, ...(pid === undefined ? [] : [pid])] };
    return [{ axe, libelle: garanti(libelle, axe, 'libellé de la case'), cochee, gain, geste, refus: valeurs?.find((v) => v.valeur === !cochee)?.refus ?? null }];
  };
  return {
    heros: seance.map((h) => ({
      id: h.id, nom: nomDe(h), carriere: h.career ? careerLabelFor(h, cat) : null, gains: gainsDeLaSeance(s, h.id),
      determination: { courant: determinationDe(h), max: resolveMax(h, cat) },
      champs: (Object.keys(CASES_DU_CHAMP) as ChampDHistorique[]).filter((champ) => champDHistoriqueOuvert(h, champ)).map((champ) => {
        const cases = CASES_DU_CHAMP[champ].flatMap((axe) => caseEnVue(axe, h.id));
        return {
          champ, ecrit: (champ === 'motivation' ? h.motivation : h.details?.[champ]) || null, cases,
          suivante: champ !== 'motivation' && cases[cases.length - 1]?.cochee ? { verbe: 'ecrireLHistorique', args: [h.id] } satisfies GesteDuNoyau : null,
        };
      }),
    })),
    groupe: CASES_DU_GROUPE.flatMap((axe) => caseEnVue(axe)),
  };
}
