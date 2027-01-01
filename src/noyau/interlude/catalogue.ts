import { estDetenu, positionDuGroupe } from '../compagnies';
import type { EtatDesParticipants } from '../compagnies';
import { activitesDeLaBete } from '../../engine/traits/dispatch';
import { porteurParId } from '../monde/combatants';
import type { Jeu } from '../etat';
import { garanti } from '../../lib/garanti';
import { chantierVise } from '../verdictsDInterlude/ouvrages';
import { preJetDeLOuvrage } from '../verdictsDInterlude/voiesDuTest';
import { refusDeLaGeole } from '../verdictsDInterlude/accueil';
import type { CiblesChoisies } from '../verdictsDInterlude/cibles';
import { battlePrepEntries } from '../massBattleFlow';
import { activitiesFor, activityAvailableAt } from '../../engine/activities';
import type { ActivityDef } from '../../engine/equipageDEtape';
import { nomDeLOuvrage, objetDeLOuvrageEnCours, seJoueDUnTest } from '../../engine/ouvrages';
import { offertASonEdition } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import type { Combatant} from '../../engine/types';
import { cleDeProgression } from '../../engine/modeleDeProgression';
import type { Get, Set } from '../flowTypes';
import { dataLabel } from '../../data/schemas/dataLabel';
import { derivedStake, stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { idDansLaSequence, monoStep } from '../rollSeam';
import { stepDetail } from '../libellesDeJet';
import { pushStep } from '../cascade';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { ACTIVITE_KIND} from './activite';
import { INTERLUDE_PURPOSE } from './budget';

// ── Catalogue d'Activités data-driven (`activities.json`, contexte 'interlude') ────────────────

/** Activités du catalogue proposables ICI au héros `hero` (contexte 'interlude', gate géographique `where`, livre de
 *  l'édition du héros `offertASonEdition`, geôle `refusDeLaGeole`, celles d'une bête `activitesDeLaBete`). Quand une bataille de masse est en attente de préparation
 *  (`massBattle.phase === 'prep'`), les Activités de PRÉPARATION (contexte 'bataille' + Discours) sont AJOUTÉES au
 *  catalogue : « Interlude c'est interlude », la préparation de bataille se joue DANS le menu d'Activités, pas sur un
 *  écran à part (ADE II 28 l.9 : budget d'Activités UNIQUE). Le rendu gate les prérequis (Infiltration ⇐ Planification,
 *  Sabotage ⇐ Repérage) et l'anti-répétition — cf. `battlePrepEntries`. Sans bataille pendante, catalogue inchangé.
 *  CRB 116 l.3-35 */
export function interludeCatalog(s: Pick<Jeu, 'compagnies' | 'massBattle'> & EtatDesParticipants & Partial<CatalogueDeLaPartie>, hero: Pick<Combatant, 'id' | 'progression' | 'career' | 'traits'>): ActivityDef[] {
  const cat = catalogueDu(s);
  const ouvertes = activitesDeLaBete(hero, cat);
  const place = positionDuGroupe(s)?.lieu ?? null;
  const edition = cleDeProgression(hero);
  const base = activitiesFor('interlude', cat).filter((d) => activityAvailableAt(d, place) && offertASonEdition(d, edition, cat) && refusDeLaGeole(s, hero.id, d) === null && (!ouvertes || ouvertes.includes(d.id)));
  if (s.massBattle?.phase !== 'prep' || estDetenu(s, hero.id) || ouvertes) return base;
  return [...base, ...battlePrepEntries(s.massBattle, cat).map((e) => e.def)];
}

/** Ouvre le Test de l'ouvrage que `def` engage ou poursuit et que le verdict `refusDOuvertureDActivite` ouvre : une étape de
 *  l'interlude, jetée par `heroId` au pré-jet de l'ouvrage (`preJetDeLOuvrage`), et qui porte ce que son application lit
 *  (`ActiviteEnCours`) et le cumul du Test étendu. LDB 23 l.74-100 ; LSS 42 l.17, l.50 */
export function ouvrirLeTestDeLOuvrage(get: Get, set: Set, heroId: string, def: ActivityDef, cibles: CiblesChoisies): void {
  const cat = get().catalogue;
  const h = garanti(porteurParId(get(), heroId), heroId, 'participant de l’interlude');
  const { proprietaire, ouvrage } = garanti(chantierVise(get(), h, def, cibles), def.id, 'ouvrage poursuivi');
  const preJet = preJetDeLOuvrage(get(), heroId, def, cibles);
  if (!preJet || 'refus' in preJet) throw new Error(`Ouvrage de « ${def.id} » ouvert par refusDOuvertureDActivite sans Test à jeter.`);
  const concoction = ouvrage.objet?.concoction;
  const label = dataLabel(def.label);
  const etape = monoStep({
    id: idDansLaSequence(get, ACTIVITE_KIND, INTERLUDE_PURPOSE), kind: ACTIVITE_KIND, ...(def.icon ? { icon: def.icon } : {}),
    label: objetDeLOuvrageEnCours(ouvrage, cat) === undefined ? label : stepDetail(label, dataLabel(nomDeLOuvrage(ouvrage, cat))),
    ...preJet,
    ...(seJoueDUnTest(ouvrage) ? {} : { extendedDrDone: ouvrage.fait, extendedDrTarget: ouvrage.cible }),
    stake: def.stake ? stakeRef('activite', def.id, undefined, cat) : derivedStake({ kind: 'activite', id: def.id }, cat),
    meta: {
      source: { kind: 'activite', id: def.id },
      activiteEnCours: { heroId, activityId: def.id, label: def.label, chantier: { heroId: proprietaire.id, uid: ouvrage.uid }, ...(concoction === undefined ? {} : { concoction }) },
    },
    annulable: {},
  }, cat);
  if (etape) pushStep(set, etape, INTERLUDE_PURPOSE);
}
