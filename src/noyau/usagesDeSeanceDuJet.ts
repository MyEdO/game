/**
 * Les capacités à usage par séance qu'un porteur engage sur un jet avant son dé : la levée des modificateurs négatifs et la
 * réussite d'office. Lues par la fabrique des flux de jet, par la fenêtre qui les annonce, et par la porte
 * des jets pour un porteur qu'aucun siège humain ne tient (`usageDeLIA`). CRB 021 l.514, l.652
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { featuresOf } from '../engine/combatFeatures/talents';
import { issuesOffertes, type SourceDUsage } from '../engine/issueDeSeance';
import { reussiteDOfficeDe, testValueParts } from '../engine/skills';
import { soldeDuTest } from '../engine/reverseToken';
import { cibleDuTest, type Cible, type JetDeTest, type MalusDuJet } from '../engine/tests';
import type { Combatant, LigneDeSource } from '../engine/types';
import type { EntreeDuJournal } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { prendreLUsageDeSeance, usagesDeSeancePris } from '../engine/usagesDeSeance';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { journaliser } from './combatLog';
import { ecrireActeur, porteurParId } from './monde/combatants';
import { apportsDuPorteur, type PartieLue } from './soldeDuJet';
import { tenuParUnHumain } from './sieges';
import { getTestPolicy } from '../engine/testPolicy';

/** Le Talent par lequel `c` joue un Test sans modificateur négatif, `pris` quand son usage de la séance l'est ; `null` sans
 *  lui. CRB 021 l.652 */
export function levierSansMalus(c: Combatant, cat: Catalogue): { id: string; pris: boolean } | null {
  const id = featuresOf(c, cat).find(({ def }) => def.sansMalusParSeance)?.ctx.source.id;
  return id === undefined ? null : { id, pris: usagesDeSeancePris(c, { id }) > 0 };
}

/** Les modificateurs négatifs du jet `jet` contre `cible` : ceux que sa ligne nomme (`JetDeTest.malus`), à défaut les
 *  négatifs de la valeur testée et la part négative du DR de la cible. */
const malusDe = (c: Combatant, jet: JetDeTest & { teste: SujetDuJet }, cible: Cible, cat: Catalogue): Required<Omit<MalusDuJet, 'difficulte'>> => ({
  valeur: (jet.malus?.valeur ?? testValueParts(c, jet.teste, undefined, cat).reduce((n, l) => n + Math.min(0, l.value), 0)) + (jet.malus?.difficulte ?? 0),
  dr: jet.malus?.dr ?? Math.min(0, cible.dr),
  apresLeDe: jet.malus?.apresLeDe ?? 0,
});

/** La source qui joue le jet `jet` de `c` contre `cible` sans modificateur négatif : ceux que porte la cible s'y lèvent
 *  (`leve`), ceux qui se comptent ensuite s'y taisent (`drCompte`). `null` sans le Talent. CRB 021 l.652 */
export function leveeDuJet(c: Combatant, jet: JetDeTest, cible: Cible, cat: Catalogue): LigneDeSource | null {
  const { teste } = jet;
  const id = levierSansMalus(c, cat)?.id;
  if (id === undefined || 'puissance' in teste) return null;
  const { valeur, dr } = malusDe(c, { ...jet, teste }, cible, cat);
  const ref = { category: 'talents' as const, id };
  return { label: refLabel('talents', { id }, undefined, cat), famille: 'jet', ref, sens: 'sansMalus', cause: `talents/${id}/sansMalus`, leve: { valeur, dr } };
}

/** Le jet `jet` de `c` contre `cible` subit-il un modificateur négatif que la levée ôterait : de sa valeur, de son DR,
 *  compté après le dé, apporté par son porteur, ou d'un Désavantage en trop ? CRB 021 l.652 ; CRB 024 l.54, l.58-63 */
export function subitUnMalus(s: PartieLue, c: Combatant, jet: JetDeTest, cible: Cible | null): boolean {
  const { teste } = jet;
  if ('puissance' in teste) return false;
  const cat = catalogueDu(s);
  const contre = cible ?? cibleDuTest(0, undefined, 0, getTestPolicy(cat));
  const m = malusDe(c, { ...jet, teste }, contre, cat);
  if (m.valeur < 0 || m.dr < 0 || m.apresLeDe < 0) return true;
  const a = apportsDuPorteur(s, { ...jet, teste }, c, contre);
  return a.malus < 0 || soldeDuTest(c, a.q, a.cible, cat).net < -1;
}

/** Compte l'usage de séance de l'entité `de` au porteur `id` qui l'engage de lui-même, et le dit au journal. */
export function engagerLUsage(get: Get, set: Set, id: string, de: SourceDUsage): void {
  const porteur = porteurParId(get(), id);
  if (!porteur) return;
  set(ecrireActeur(get(), id, (x) => {
    const suivant = structuredClone(x);
    prendreLUsageDeSeance(suivant, de);
    return suivant;
  }));
  journaliser(get, set, [entreeDUsage(porteur, de)], 'information', { actorId: id });
}

/** L'entrée de journal de l'usage de séance de l'entité `de` par `c`. */
export const entreeDUsage = (c: Combatant, source: SourceDUsage): EntreeDuJournal => ({ sorte: 'usageDeSeance', nom: nomDe(c), source });

/** Ce qu'un porteur qu'aucun siège humain ne tient engage sur son jet neuf : la réussite d'office sans compte, sinon celle qui se prend avant le jet,
 *  au premier Test qu'elle vise ; sinon la levée des modificateurs négatifs, au premier Test qui en subit un ; rien
 *  sur un Test qu'un Trait réussit d'office (`reussiteDOfficeDe`). Politique maison. CRB 021 l.514, l.652 */
export function usageDeLIA(s: Jeu & Partial<CatalogueDeLaPartie>, c: Combatant, jet: JetDeTest, cible: Cible): { reussite: { de: SourceDUsage | null; sl: number } } | { levee: LigneDeSource; id: string } | null {
  if (tenuParUnHumain(s, c.id)) return null;
  const cat = catalogueDu(s);
  if (reussiteDOfficeDe(c, jet.teste, cat) !== null) return null;
  const reussites = issuesOffertes(c, { ...jet, attaque: jet.attaque?.mode, ...('puissance' in jet.teste ? {} : { skill: jet.teste.skill }) }, cat).filter((o) => o.issue === 'reussite' && (o.avantLeJet || o.de === null));
  const reussite = reussites.find((o) => o.de === null) ?? reussites[0];
  if (reussite) return { reussite: { de: reussite.de, sl: reussite.dr ?? 0 } };
  const levier = levierSansMalus(c, cat);
  if (!levier || levier.pris || !subitUnMalus(s, c, jet, cible)) return null;
  const levee = leveeDuJet(c, jet, cible, cat);
  return levee && { levee, id: levier.id };
}
