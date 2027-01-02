/** Le navire de campagne pris et rendu : confié par le récit, armé à quai depuis le registre des possessions, désarmé pour
 *  y revenir. MyEdO/game#7899 */
import { nombreDInscrits } from './registresDuBord';
import { catalogueDu } from '../engine/catalogueDu';
import type { NavirePossede, Possession } from '../engine/possession';
import {
  entreeDeGeste,
  type EntreeDuJournal,
  type SourceDuFait,
} from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { garanti } from '../lib/garanti';
import { membreParId, positionDuGroupe, refusEnRoute } from './compagnies';
import { conditionCtxDe } from './bourseFlow';
import { nomDuNavire } from './carriers';
import type { CampaignVessel, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { rencontreEngagee } from './monde/combatants';
import { refusAQuai } from './portFlow';
import { lacherLesTraitsDuNavire, perdreLeNavireDeCampagne, refusDAcces, refusDeDetention } from './possessionsFlow';
import { refuserGeste } from './refusVisible';
import { quaiDuGroupe } from './worldMap';
import type { IdDePossession } from './designations';
import type { GestesDe } from './classesDesActions';

type Partie = Jeu & Partial<CatalogueDeLaPartie>;

/** La possession que redevient le navire `vessel`, laissée à son quai, au nom de son propriétaire s'il est encore du jeu, sinon du premier héros du groupe. PUR. */
export function desarme(s: Jeu, { titre, escale, ...navire }: CampaignVessel): NavirePossede {
  const ownerId = titre && membreParId(s, titre.ownerId) ? titre.ownerId : garanti(s.party[0], navire.uid, 'héros à qui revient le navire').id;
  const lieu = escale ?? positionDuGroupe(s)?.lieu;
  return { ...navire, items: [], ...titre, ownerId, nature: 'navire', location: lieu === undefined ? { kind: 'avec-son-proprietaire' } : { kind: 'au-lieu', ref: { lieu } } };
}

/** Le navire `navire` devient celui du groupe, à quai si le lieu lui en offre un (`quaiDuGroupe`). Celui qu'il remplace revient
 *  au registre quand il en sort (`CampaignVessel.titre`) ; confié par le récit, il s'en va. Porte UNIQUE d'un navire de campagne. */
export function prendreLaMer(get: Get, set: Set, navire: Omit<CampaignVessel, 'escale'>): void {
  const s = get();
  set({
    vessel: { ...navire, ...quaiDuGroupe(s, navire, conditionCtxDe(s), s.catalogue) },
    ...(s.vessel?.titre ? { possessions: [...s.possessions, desarme(s, s.vessel)] } : {}),
  });
}

/** Ce qui empêche de rendre le navire de campagne au registre : aucun, un combat, la route, loin de son quai, un équipage à bord. */
export function refusDeDesarmer(s: Partie): RaisonDuRefus | null {
  return refusDeLaManoeuvre(s) ?? refusAQuai(s) ?? (nombreDInscrits(s.vessel!) > 0 ? { motif: 'equipageABord' } : null);
}

const refusDeLaManoeuvre = (s: Partie): RaisonDuRefus | null => (rencontreEngagee(s) ? { motif: 'batailleEnCours' } : refusEnRoute(s));

const navireDuRegistre = (s: Jeu, uid: string): Possession | undefined => s.possessions.find((p) => p.uid === uid && p.nature === 'navire');

/** Ce qui empêche de prendre la mer sur le navire possédé `uid` : un tour de campagne, où il part sur l'ordre de sa compagnie
 *  (`bateauxDeLaRoute`) ; il n'est pas au groupe ni là où il est, aucun quai ne le reçoit au lieu
 *  du groupe, ou celui qu'on quitte ne se désarme pas (`refusDeDesarmer`). PUR. */
export function refusDArmer(s: Partie, uid: string): RaisonDuRefus | null {
  if (s.tourDeCampagne) return { motif: 'deplacementParOrdre' };
  const p = navireDuRegistre(s, uid);
  const refus = refusDeDetention(s, p) ?? refusDeLaManoeuvre(s) ?? refusDAcces(s, p);
  if (refus) return refus;
  const sansQuai = positionDuGroupe(s) !== null && quaiDuGroupe(s, p as NavirePossede, conditionCtxDe(s), catalogueDu(s)).escale === undefined;
  return sansQuai ? { motif: 'pasAQuai' } : s.vessel ? refusDeDesarmer(s) : null;
}

/** Le groupe prend la mer sur le navire possédé `uid` ; celui qu'il avait reste à quai, au registre. Ce qui y était embarqué suit
 *  son propriétaire. */
export function armerLeNavire(get: Get, set: Set, uid: string): void {
  const refus = refusDArmer(get(), uid);
  if (refus) return void refuserGeste(get, set, refus);
  if (get().vessel) rendreAuRegistre(get, set);
  const { nature: _nature, location: _location, destroyed: _destroyed, ownerId, items, bien, qualities, prise, ...corps } = navireDuRegistre(get(), uid) as NavirePossede;
  set((s) => ({ possessions: s.possessions.filter((p) => p.uid !== uid).map((p) => (p.location.kind === 'embarquee' && p.location.hostUid === uid ? { ...p, location: { kind: 'avec-son-proprietaire' as const } } : p)) }));
  prendreLaMer(get, set, { ...corps, titre: { ownerId, items, ...(bien ? { bien } : {}), ...(qualities ? { qualities } : {}), ...(prise ? { prise } : {}) } });
  get().ecrireAuJournal(entreeDeGeste(null, { verbe: 'prendreLeNavire', navire: { id: uid, nom: nomDuNavire(corps, get().catalogue) } }));
}

/** Le navire de campagne revient au registre, les bêtes qui le tiraient lâchent ses traits. */
export function rendreAuRegistre(get: Get, set: Set): void {
  set((s) => ({ vessel: null, possessions: [...s.possessions, desarme(s, garanti(s.vessel, 'vessel', 'navire à désarmer'))] }));
  lacherLesTraitsDuNavire(get, set);
}

/** Le groupe laisse son navire à quai, au registre des possessions. */
export function desarmerLeNavire(get: Get, set: Set): void {
  const refus = refusDeDesarmer(get());
  if (refus) return void refuserGeste(get, set, refus);
  const navire = garanti(get().vessel, 'vessel', 'navire désarmé');
  rendreAuRegistre(get, set);
  get().ecrireAuJournal(entreeDeGeste(null, { verbe: 'laisserLeNavire', navire: { id: navire.uid, nom: nomDuNavire(navire, get().catalogue) } }));
}

/** Le récit ôte au groupe son navire de campagne, l'équipage débarqué : `perdu` avec sa cale, ou laissé `a-quai`, au registre ;
 *  rend ce qui s'en dit. MSR 83 l.23-47 */
export function quitterLeNavire(get: Get, set: Set, devenir: 'perdu' | 'a-quai', source: SourceDuFait): EntreeDuJournal[] {
  const { crew: _crew, recueillisSansSolde: _recueillis, ...navire } = garanti(get().vessel, 'vessel', 'navire quitté');
  const designe = { id: navire.uid, nom: nomDuNavire(navire, get().catalogue) };
  set({ vessel: navire });
  if (devenir === 'perdu') {
    const pertes = perdreLeNavireDeCampagne(get, set, navire, source);
    lacherLesTraitsDuNavire(get, set);
    return [...pertes, entreeDeGeste(null, { verbe: 'perdreLeNavire', navire: designe })];
  }
  rendreAuRegistre(get, set);
  return [entreeDeGeste(null, { verbe: 'laisserLeNavire', navire: designe })];
}

/** Les actions que `creerActionsDuNavireDeCampagne` joue. */
export interface ActionsDuNavireDeCampagne {
  /** Le groupe prend la mer sur le navire possédé ; le sien reste à quai, au registre des possessions. MyEdO/game#7899 */
  armerLeNavire: (possessionUid: IdDePossession) => void;
  /** Laisse le navire de campagne à quai, au registre des possessions. MyEdO/game#7899 */
  desarmerLeNavire: () => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  armerLeNavire: { classe: 'monde', sujets: [] },
  desarmerLeNavire: { classe: 'monde', sujets: [] },
} as const satisfies GestesDe<ActionsDuNavireDeCampagne>;

export function creerActionsDuNavireDeCampagne(get: Get, set: Set) {
  return {
    armerLeNavire: (possessionUid) => armerLeNavire(get, set, possessionUid),
    desarmerLeNavire: () => desarmerLeNavire(get, set),
  } satisfies FabriqueDuNoyau;
}
