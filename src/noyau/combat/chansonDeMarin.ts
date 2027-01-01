/**
 * LA CHANSON DE MARIN en étape de la cascade : le Test du chanteur, la chanson réglée avant le dé (`cascade.chanson`), son
 * effet sur l'équipage. MDG 39 l.32-40
 */
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { Applique } from '../../engine/faits';
import { catalogueDu } from '../../engine/catalogueDu';
import type { Combatant } from '../../engine/types';
import { t as tr } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { bus, EVT } from '../bus';
import { poserLaCourante } from '../jetDeLEtape';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { entiteDAction } from '../combatLog';
import type { Jeu } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import { inBattleId } from '../monde/combatants';
import type { CascadeRoll, CascadeStep } from '../pendings/cascade';
import { gesteDuReglage, type ChoixNomme } from '../reglages';
import { libelleDuReglage } from '../libelles';
import { idDansLaSequence, monoStep, ouvrirLEtape } from '../rollSeam';
import { CHANSON_KIND, chansonsConnues, chansonsDuChanteur, etapeDeLaChanson } from '../conseilDeBord';
import { TEST_DE_CHANSON, applyShantyToCrew, chanteurDuNavire, quartChante, quartIndex } from '../shipCrew';
import type { BuiltCascadeStep } from '../stepBrand';
import { gacherLaVisee } from '../visee';

/** L'étape du Test de `chanteur` qui entonne `chanson` à bord de `ship`. MDG 39 l.34-38 */
function etapeDeChanson(get: Get, ship: string, chanteur: Combatant, chanson: string, id = idDansLaSequence(get, CHANSON_KIND)): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  return monoStep({
    id, kind: CHANSON_KIND, label: dataLabel(garanti(entreeDe('seaShanties', chanson, cat), chanson, 'chanson de marin').label), actor: chanteur,
    ligne: { test: TEST_DE_CHANSON }, difficulty: 'intermediaire',
    stake: stakeRef('flux', 'chanson-de-marin-test', { entryId: chanson }, cat),
    meta: { navire: ship, chanson, source: entiteDAction('chanson-de-marin') },
    annulable: {},
  }, cat);
}

/** Ouvre le Test de la chanson de `ship` (`etapeDeChanson`) : `chanson`, à défaut la première que connaît son chanteur
 *  (`chanteurDuNavire`). Rien quand le quart a eu la sienne. MDG 39 l.32-40 */
export function ouvrirLaChanson(get: Get, set: SetFn, ship: Combatant, chanson?: string): void {
  const { battle, catalogue, gameTime } = get();
  const chanteur = battle && !quartChante(ship, gameTime, catalogue) ? chanteurDuNavire(ship, battle, catalogue) : undefined;
  const entonnee = chanteur && (chanson ?? chansonsConnues(chanteur, catalogue)[0]);
  const step = entonnee ? etapeDeChanson(get, ship.id, chanteur, entonnee) : undefined;
  if (!battle || !step) return;
  set({ battle: { ...battle, action: null, preview: null } });
  ouvrirLEtape(get, set, step, tr('fenetre.chansonDeMarin'));
}

/** L'étape courante de la chanson se refait pour `chanson`, à son id (`chansonsDuChanteur`). MDG 39 l.32-36 */
export function poserLaChanson(get: Get, set: SetFn, chanson: string): void {
  const etape = etapeDeLaChanson(get());
  const chanteur = inBattleId(get().battle, etape?.actorId ?? '');
  const refaite = etape && chanteur ? etapeDeChanson(get, garanti(etape.meta?.navire, etape.id, 'navire de la chanson'), chanteur, chanson, etape.id) : undefined;
  if (refaite) poserLaCourante(get, set, refaite);
}

/** Les chansons au choix de l'étape courante, celle qu'elle entonne retenue ; `null` : le chanteur n'en connaît pas deux.
 *  MDG 39 l.32-36 */
export function fenetreDeLaChanson(s: Jeu & Partial<CatalogueDeLaPartie>): { chanson: ChoixNomme } | null {
  const chansons = chansonsDuChanteur(s);
  if (chansons.length < 2) return null;
  const cat = catalogueDu(s);
  const etape = garanti(etapeDeLaChanson(s), CHANSON_KIND, 'étape de la chanson');
  return {
    chanson: {
      geste: gesteDuReglage('cascade', 'chanson'), libelle: libelleDuReglage('cascade', 'chanson', cat), choisie: garanti(etape.meta?.chanson, etape.id, 'chanson choisie'),
      options: chansons.map((id) => ({ valeur: id, libelle: dataLabel(garanti(entreeDe('seaShanties', id, cat), id, 'chanson de marin').label) })),
    },
  };
}

/** Applique le Test de la chanson jeté `step` : son effet sur l'équipage (`applyShantyToCrew`), à défaut le quart consommé.
 *  MDG 39 l.36-40 ; CRB 036 l.175 */
export function appliquerLaChanson(get: Get, set: SetFn, step: CascadeStep & { result: CascadeRoll }): Applique {
  const battle = garanti(get().battle, step.id, 'combat de la chanson');
  const ship = garanti(inBattleId(battle, step.meta?.navire), step.id, 'navire de la chanson');
  const chanteur = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'chanteur');
  gacherLaVisee(battle, chanteur, 'autre', get().catalogue);
  const lignes = step.result.success ? applyShantyToCrew(get, ship, chanteur, garanti(step.meta?.chanson, step.id, 'chanson choisie'), step.result.sl) : [];
  ship.lastShantyQuart = quartIndex(get().gameTime, get().catalogue);
  set({ battle: { ...get().battle! } });
  bus.emit(EVT.SCENE_DIRTY);
  return lignes;
}
