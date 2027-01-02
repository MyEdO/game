import { placeDuHeros, estDetenu, compagnieDeLaPlace, compagnieTenante } from '../compagnies';
import { savoirsDuLieu } from '../worldMap';
import { ligneDuHeros, niveauVise } from '../../data/schemas/catalogue/porteurs';
import { niveauAcheve, niveauNeuf, passageOuvert } from '../../engine/advancement';
import { campDe, passeLeTourAuCamp } from '../camps';
import { entreeDe, regle } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import { refusDAccesDuPreneur } from '../interactionsDExploration';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { Combatant } from '../../engine/types';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { refusDeChangerDeCarriere } from '../depenseDePx';
import { dataLabel } from '../../data/schemas/dataLabel';
import { nomDe } from '../../engine/nom';
import { activiteDuChangement } from './accueil';
import { refusDActivite } from './revenus';
import { coutDeLActivite } from './offre';

/** L'état que lit le verdict d'un changement de carrière : la dépense de PX, l'interlude, et `horsPartie`, la progression
 *  simulée hors d'une partie (création au niveau N), où aucune Activité ne se dépense. CRB 045 l.66 */
export type EtatDeChangement = Partial<CatalogueDeLaPartie>
  & ((Jeu & { readonly horsPartie?: undefined }) | (Pick<Jeu, 'battle'> & { readonly horsPartie: true }));

/** Les Savoirs des régions où se tient `heroId`, aucun hors d'une partie. CRB 021 l.566 */
export function savoirsDuHeros(s: EtatDeChangement, heroId: string): string[] {
  if (s.horsPartie) return [];
  const place = placeDuHeros(s, heroId);
  return place ? savoirsDuLieu(s, compagnieDeLaPlace(s, place)) : [];
}

/** Refus d'un changement admis (`refusDeChangerDeCarriere`) de `hero` vers un niveau `newLevel` supérieur au sien, que
 *  seule sa carrière courante ouvre (`validateCareerChange`), quand elle porte l'ascension (`CareerData.ascension`), sous
 *  la règle `ascension-vers-le-pouvoir`, sans l'offrande de son niveau courant (`Combatant.offrandeAuNiveau`).
 *  MSRC 61 l.177 */
function refusDOffrande(s: EtatDeChangement, hero: Combatant, newCareer: string, newLevel: number): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const exigee = newLevel > (hero.careerLevel ?? 1) && !hero.offrandeAuNiveau
    && regle('ascension-vers-le-pouvoir', cat) && entreeDe('careers', newCareer, cat)?.ascension === true;
  return exigee ? { motif: 'careerRefused', qui: nomDe(hero), raison: { motif: 'offrandeExigee' } } : null;
}

/** Refus de l'entrée visée (`niveauVise`) au niveau `newLevel` de `newCareer`, d'accès réservé (`careerLevels.json`, `when`), jugé
 *  sur `hero` seul : toute montée dans sa carrière, et l'entrée qu'il n'a jamais prise, niveau neuf (`niveauNeuf`) ou hors de sa
 *  ligne (`ligneDuHeros`). DSLF 099 l.43 ; DSLF 100 l.5 ; #7492 */
function refusDuNiveauReserve(s: Jeu & Partial<CatalogueDeLaPartie>, hero: Combatant, newCareer: string, newLevel: number, alternatif?: string): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const entree = niveauVise(newCareer, newLevel, alternatif, cat);
  const prise = !niveauNeuf(hero, newCareer, newLevel) && ligneDuHeros(hero, newCareer, cat).some((l) => l.id === entree?.id);
  const monte = newCareer === hero.career && newLevel > (hero.careerLevel ?? 1);
  return entree && (monte || !prise) ? refusDAccesDuPreneur(s, entree, hero) : null;
}

/** Refus de changer de carrière (`refusDeChangerDeCarriere`), puis, en partie, de l'offrande d'une carrière d'ascension
 *  (`refusDOffrande`) et de l'accès réservé du niveau (`refusDuNiveauReserve`) : ce que ni le lieu ni le temps ne changent. */
const refusDuNiveauVise = (s: EtatDeChangement, hero: Combatant, newCareer: string, newLevel: number, completed: boolean, alternatif?: string, parActivite = false): RaisonDuRefus | null =>
  refusDeChangerDeCarriere(s, hero, newCareer, newLevel, completed, alternatif, parActivite) ?? (s.horsPartie ? null : refusDOffrande(s, hero, newCareer, newLevel) ?? refusDuNiveauReserve(s, hero, newCareer, newLevel, alternatif));

/** `hero` n'attend-il plus que l'Activité de son passage au niveau suivant de sa carrière (`activiteDuChangement`) : le sien achevé, ses PX en main. PUR. CRB 048 l.45, l.72 */
export function pretAPasserDeNiveau(s: Extract<EtatDeChangement, Jeu>, hero: Combatant): boolean {
  const cat = catalogueDu(s), { career, careerLevel: niveau = 1 } = hero;
  return !!career && !hero.dead && niveauAcheve(hero, career, niveau, cat) && activiteDuChangement(hero, career, niveau + 1, cat) !== undefined
    && refusDuNiveauVise(s, hero, career, niveau + 1, true) === null;
}

/** Refus du niveau visé (`refusDuNiveauVise`), à un détenu d'une carrière qui ne se pratique pas en geôle (`enGeole`), du niveau que rien n'a ouvert en jeu (`passageOuvert`) sous la règle `avancement-reconnu-en-jeu`, sinon de l'Activité qui porte le changement (`activiteDuChangement`) : hors de l'interlude, ou faute
 *  d'Activité restante à son coût ; une compagnie sans siège (`compagnieTenante`), qui n'a pas d'interlude, l'entreprend à son tour, d'un camp quand elle y passe le tour (`passeLeTourAuCamp`, MyEdO/game#5215). Verdict UNIQUE du geste `changerDeCarriere` et de la vue d'avancement. CRB 045 l.66 ;
 *  CRB 048 l.45, l.72 ; MSRC 61 l.177 ; DSLF 099 l.43 */
export function refusDuChangementDeCarriere(s: EtatDeChangement, hero: Combatant, newCareer: string, newLevel: number, completed: boolean, alternatif?: string, parActivite = false): RaisonDuRefus | null {
  const refus = refusDuNiveauVise(s, hero, newCareer, newLevel, completed, alternatif, parActivite);
  if (refus || s.horsPartie) return refus;
  const reconnu = regle('avancement-reconnu-en-jeu', catalogueDu(s));
  const activite = reconnu ? undefined : activiteDuChangement(hero, newCareer, newLevel, catalogueDu(s), parActivite);
  if (estDetenu(s, hero.id) && !entreeDe('careers', newCareer, catalogueDu(s))?.enGeole && (activite || newCareer !== hero.career)) return { motif: 'carriereHorsDeLaGeole', qui: nomDe(hero) };
  if (reconnu && !passageOuvert(hero, newCareer, newLevel)) return { motif: 'passageFerme', qui: nomDe(hero) };
  const tenante = compagnieTenante(s, hero.id);
  if (!activite || (tenante && (campDe(s, tenante) === undefined || passeLeTourAuCamp(s, tenante)))) return null;
  return s.interlude?.perHero[hero.id]
    ? refusDActivite(s, hero.id, activite.id, coutDeLActivite(s, hero.id, activite))
    : { motif: 'changementALIntermede', qui: nomDe(hero), activite: dataLabel(activite.label) };
}
