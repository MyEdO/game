import type { EtatDesParticipants } from '../compagnies';
import { detentionDe } from '../compagnies';
import { activitesDeLaBete } from '../../engine/traits/dispatch';
import { cleDeProgression } from '../../engine/modeleDeProgression';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, offertASonEdition as offertSousLeCatalogue, regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue, EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { Combatant, Difficulty } from '../../engine/types';
import { modeleDe } from '../../engine/modeleDeProgression';
import { effetDeLActivite, joue, prendLesRevenus } from '../../engine/effetsDActivite';
import type { ActivityDef } from '../../engine/equipageDEtape';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { rangDeGravite } from '../../engine/justice';
import { garanti } from '../../lib/garanti';
import { dataLabel } from '../../data/schemas/dataLabel';
import { nomDe } from '../../engine/nom';
import type { EtatDInterlude } from './etat';
import { interludeDrawPending, nomDuHeros } from './etat';
import { commandeDOuvrage } from './objetCompose';

/** Refus de l'Activité `def`, ou d'un geste qui n'en joue aucune, à un détenu quand elle ne s'ouvre pas en geôle ; d'une
 *  Activité des seuls détenus, à un héros libre, ou à un détenu d'un délit plus grave qu'elle n'en admet. DSLF 092 l.9 ;
 *  DSLF 094 l.5 ; DSLF 095 l.5 */
export function refusDeLaGeole(s: EtatDesParticipants, heroId: string, def?: Pick<ActivityDef, 'label' | 'enGeole' | 'refus'>): RaisonDuRefus | null {
  const detenu = detentionDe(s, heroId);
  if (!detenu) return def?.enGeole?.seulement ? { motif: 'reserveeAuxDetenus', activite: dataLabel(def.label) } : null;
  if (!def?.enGeole) return { motif: 'fermeAuxDetenus', qui: nomDe(detenu.heros) };
  const { graviteMax } = def.enGeole;
  return graviteMax && rangDeGravite(detenu.gravite) > rangDeGravite(graviteMax) ? { motif: 'accesReserve', texte: dataLabel(garanti(def.refus, 'refus', 'gravité en geôle').texte) } : null;
}

/** Refus d'un geste de la phase des Activités avant son ouverture. LDB 22 l.5 ; LDB 23 l.15 ; CRB 044 l.23-24 */
export function refusAvantLesActivites(s: EtatDInterlude, heroId: string): RaisonDuRefus | null {
  if (interludeDrawPending(s)) return { motif: 'drawPending', qui: nomDuHeros(s, heroId) };
  return s.interlude?.phase === 'achats' ? { motif: 'achatsOuverts' } : null;
}

/** Refus au héros `heroId` de l'Activité `activiteId` que ne lui permet pas le lieu de l'intermède, qui ne l'accueille pas
 *  (`InterludeHeroState.activitesPermises`) ; un geste sans Activité du catalogue n'est jamais permis. LSS 40 l.9 */
export function refusDAccueil(s: EtatDInterlude, heroId: string, activiteId: string | undefined): RaisonDuRefus | null {
  const permises = s.interlude?.perHero[heroId]?.activitesPermises;
  return !permises || permises.some((id) => id === activiteId) ? null : { motif: 'activiteHorsAccueil', qui: nomDuHeros(s, heroId) };
}

/** Refus à `h`, sans Carrière, d'un geste hors des seules Activités que son Trait lui laisse (`activitesDeLaBete`).
 *  LDB 85 l.59, l.142, l.335 ; MyEdO/game#7875 */
export function refusDeLaBete(s: Partial<CatalogueDeLaPartie>, h: Combatant | undefined, activiteId: string | undefined): RaisonDuRefus | null {
  const ouvertes = h && activitesDeLaBete(h, catalogueDu(s));
  return !ouvertes || ouvertes.some((id) => id === activiteId) ? null : { motif: 'activiteDUneBete', qui: nomDe(h!) };
}

/** L'Activité du catalogue de l'édition de `h` (`offertASonEdition`) qui remplit `qui` : celle que joue un verbe hors du
 *  catalogue, ou `undefined` : sans elle, le verbe ne dépense que ce que sa propre règle dit. CRB 048 l.45, l.72, l.82,
 *  l.202-204 */
export const activiteDuVerbe = (h: Pick<Combatant, 'progression'>, qui: (def: ActivityDef) => boolean, cat: Catalogue = catalogueDuProcessus()): ActivityDef | undefined =>
  collectionDuCatalogue('activities', cat).find((a) => qui(a) && !a.blocked && offertSousLeCatalogue(a, cleDeProgression(h), cat));

/** Le héros `h` a-t-il ses Revenus à l'interlude, que la composition du jeu peut fermer. PUR. LDB 21 l.108-110 ; CRB 048 l.19 */
export const revenusOuverts = (h: Pick<Combatant, 'progression'>, cat: Catalogue): boolean =>
  activiteDuVerbe(h, prendLesRevenus, cat)?.contexts.includes('interlude') === true;

/** L'Activité de l'édition de `h` que chaque édition porte (`activiteDuVerbe`). LDB 23 l.137-149, l.176-182,
 *  l.186 ; CRB 048 l.78-84, l.139, l.196-206, l.214 */
export const activiteDeLEdition = (h: Pick<Combatant, 'progression'>, genre: 'passerCommande' | 'acquitterLaFaveur' | 'revenus' | 'sEntrainer', cat: Catalogue = catalogueDuProcessus()): ActivityDef =>
  garanti(activiteDuVerbe(h, genre === 'revenus' ? prendLesRevenus : joue(genre), cat), genre, 'Activité de l’édition du héros');

/** L'Activité de l'édition de `h` qui commande un artefact à un artisan (`commandeDOuvrage`), `undefined` sans. ADE II 21 l.79-85 */
export const activiteDOuvrage = (h: Pick<Combatant, 'progression'>, cat: Catalogue): (ActivityDef & { flow: NonNullable<ActivityDef['flow']> }) | undefined =>
  collectionDuCatalogue('activities', cat).find((a): a is EntreeDuDataset<'activities'> & { flow: NonNullable<ActivityDef['flow']> } => commandeDOuvrage(a) !== undefined && offertSousLeCatalogue(a, cleDeProgression(h), cat));

/** L'Activité change-t-elle de Carrière, par opposition au passage de niveau ? LDB 23 l.106 ; CRB 048 l.72 */
export const changeDeCarriere = (a: ActivityDef): boolean => effetDeLActivite(a, 'changerDeCarriere')?.porte === 'carriere';

/** L'Activité que joue le passage de `hero` vers le niveau `newLevel` de `newCareer` : celle du passage au niveau suivant de
 *  sa carrière, ou à une autre entrée de son niveau (`changerDeCarriere`, `niveau`), sinon celle du changement (`carriere`) ; `undefined` quand le catalogue de
 *  son édition n'en porte pas (`activiteDuVerbe`), ou sous la règle `interlude-avancement-par-endeavour` éteinte. Celle que son modèle
 *  rend facultative ne joue que demandée (`parActivite`). LDB 23 l.106 ; CRB 048 l.45, l.72 ; #7492 */
export function activiteDuChangement(hero: Combatant, newCareer: string, newLevel: number, cat: Catalogue = catalogueDuProcessus(), parActivite = false): ActivityDef | undefined {
  const facultative = modeleDe(hero).changement.parActivite !== undefined;
  if (facultative !== parActivite || regle(facultative ? 'avancement-reconnu-en-jeu' : 'interlude-avancement-par-endeavour', cat) === facultative) return undefined;
  const niveau = hero.careerLevel ?? 1;
  const passage = newCareer === (hero.career ?? '') && (newLevel === niveau || newLevel === niveau + 1);
  return activiteDuVerbe(hero, (a) => effetDeLActivite(a, 'changerDeCarriere')?.porte === (passage ? 'niveau' : 'carriere'), cat);
}

/** Ce qu'il en coûte de sortir le détenu `heroId` de sa geôle par l'Activité `def` : la Difficulté et le total de DR que la
 *  prison lui oppose à la gravité de son délit (`sEvader`), en tant de Rounds ; aux cellules d'un poste, le Test
 *  de l'évasion, une fois. `undefined` : l'Activité n'est pas une évasion, ou nul ne le garde. DSLF 095 l.7-15 */
export function tarifDeLEvasion(s: Pick<Jeu, 'detenus'>, heroId: string, def: ActivityDef): { difficulty?: Difficulty; drCible: number; tentativesMax: number } | undefined {
  const detenu = detentionDe(s, heroId);
  const evasion = effetDeLActivite(def, 'sEvader');
  if (!evasion || !detenu) return undefined;
  if (detenu.geole === 'poste') return { drCible: 0, tentativesMax: 1 };
  const { difficulties: difficultes, drCible: cibles, tentativesMax } = evasion;
  return { difficulty: difficultes[detenu.gravite], drCible: cibles[detenu.gravite], tentativesMax };
}
