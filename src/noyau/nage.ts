/** Le sauvetage de qui se noie : le Calme de la victime, puis la nage de son sauveteur. CRB 032 l.49 */
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { estEauProfonde, regleDeNage, seNoie } from '../engine/nage';
import { nomDe } from '../engine/nom';
import { peutTenter } from '../engine/skills';
import { estJete } from '../engine/tests';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { bus, EVT } from './bus';
import { pushStep } from './cascade';
import { desarconner } from './combat/desarconnement';
import { rollFrozenOpposedAttacker } from './combat/jetDuTestDeclenche';
import { issueDeLEtape } from './combat/triggeredTest';
import { markActed } from './combat/tourPilote';
import { entiteDAction, evDuGeste, journaliser } from './combatLog';
import { rayonDe } from './combatPlacement';
import type { BattleState } from './etat';
import type { Get, Set } from './flowTypes';
import { campAuContact, corpsEnPlace, moveEnv, placesEnCercles, premiereCaseEnAnneaux } from './monde/combatGeometry';
import { designeGaranti } from './ligneDeJet';
import { sujetDuGesteEnSelle } from './mount';
import { inBattleId } from './monde/combatants';
import { auContact } from './monde/footprint';
import { footFits, pointDeCase, type Pt } from './monde/path';
import type { Scene } from './monde/scene';
import { positionPosee } from './monde/poseDuCorps';
import { placerLeCouple, terrainSousLeCorps } from './monde/spawn';
import { idDansLaSequence, monoStep, ouvrirLEtape } from './rollSeam';
import { conditionsTenues } from './soldeDuJet';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['calmeDuNoye', 'sauvetageDuNoye'] as const;

/** Les alliés au contact de `actif` qui se noient (`seNoie`), sous une règle de nage qui a son sauvetage. CRB 032 l.49 */
export const noyesASecourir = (scene: Scene | null, battle: BattleState, actif: Combatant, cat: Catalogue): Combatant[] =>
  (regleDeNage(cat)?.sauvetage ? campAuContact(scene, battle, actif).filter((c) => c.id !== actif.id && !c.dead && seNoie(c, cat)) : []);

/** La place hors de l'eau au contact de `sauveteur` où `noye` tient. CRB 032 l.49 */
function riveAuContact(scene: Scene, battle: BattleState, sauveteur: Combatant, noye: Combatant, cat: Catalogue): Pt | undefined {
  const centre = garanti(sauveteur.pos, sauveteur.id, 'place du sauveteur');
  const z = centre.z ?? 0;
  const auSec = (p: Pt) => !estEauProfonde(noye, terrainSousLeCorps(scene, p, cat), cat)
    && auContact(scene, sauveteur, { ...noye, pos: positionPosee(scene, p, cat) }, cat);
  if (scene.deplacement === 'libre')
    return placesEnCercles(scene, centre, [rayonDe(scene, noye, cat)], corpsEnPlace(scene, battle.combatants, noye.altitude, (c) => c.id !== noye.id, cat), cat).find(auSec);
  const env = moveEnv(scene, battle, noye, cat);
  const p = premiereCaseEnAnneaux(centre, 1, 1, (x, y) => footFits(scene, x, y, z, env, cat) && auSec(pointDeCase(x, y, z)));
  return p && pointDeCase(p.x, p.y, z);
}

/** La règle du sauvetage. CRB 032 l.49 */
const regleDuSauvetage = (cat: Catalogue) => garanti(regleDeNage(cat)?.sauvetage, 'nage', 'règle du sauvetage');

/** Le Test de nage de `sauveteur`, en selle celui de `sujetDuGesteEnSelle`, opposé à la Force de `noye` quand il se débat.
 *  CRB 032 l.49, l.53 */
function etapeDuSauvetage(get: Get, sauveteur: Combatant, noye: Combatant, seDebat: boolean): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const { sauver, resister } = regleDuSauvetage(cat);
  const { difficulty, ...aPied } = sauver.test;
  const sujet = sujetDuGesteEnSelle(garanti(get().battle, sauveteur.id, 'combat du sauvetage'), sauveteur, aPied, cat);
  const whenHolds = conditionsTenues(get());
  const { difficulty: difficulteDuNoye, ...force } = resister.test;
  return monoStep({
    id: idDansLaSequence(get, 'sauvetageDuNoye'), kind: 'sauvetageDuNoye', label: t('fenetre.sauvetageDuNoye'), actor: sauveteur,
    ligne: { test: sujet, whenHolds }, difficulty, stake: stakeRef('combat', 'noyade-sauvetage', undefined, cat),
    meta: {
      source: entiteDAction('sauvetage-d-un-noye'), adversaire: noye.id,
      ...(seDebat ? { opposed: { aT: rollFrozenOpposedAttacker(noye, force, difficulteDuNoye, whenHolds, cat), attackerId: noye.id, attackerName: nomDe(noye), test: designeGaranti(force, 'nage'), difficulty: difficulteDuNoye, issueDuFige: true } } : {}),
    },
  }, cat);
}

/** L'Action de `sauveteur` pour `noye` : le Calme de la victime si elle peut le tenter, puis le sauvetage. CRB 032 l.49 */
export function secourirLeNoye(get: Get, set: Set, sauveteur: Combatant, noye: Combatant): void {
  const cat = get().catalogue;
  const { difficulty, ...sujet } = regleDuSauvetage(cat).calme.test;
  const titre = t('fenetre.sauvetageDuNoye');
  set({ battle: { ...markActed(get, set), action: null } });
  journaliser(get, set, [], 'information', { extra: [evDuGeste('information', { id: sauveteur.id, nom: nomDe(sauveteur) },
    { verbe: 'joue', entite: { kind: 'action', id: 'sauvetage-d-un-noye' }, cible: { id: noye.id, nom: nomDe(noye) } })] });
  const etape = peutTenter(noye, sujet, cat)
    ? monoStep({
        id: idDansLaSequence(get, 'calmeDuNoye'), kind: 'calmeDuNoye', label: titre, actor: noye,
        ligne: { test: sujet, whenHolds: conditionsTenues(get()) }, difficulty, stake: stakeRef('combat', 'noyade-calme', undefined, cat),
        meta: { source: entiteDAction('sauvetage-d-un-noye'), adversaire: sauveteur.id },
      }, cat)
    : etapeDuSauvetage(get, sauveteur, noye, false);
  if (etape) ouvrirLEtape(get, set, etape, titre);
  bus.emit(EVT.SCENE_DIRTY);
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    calmeDuNoye: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const battle = garanti(get().battle, step.id, 'combat du sauvetage');
      const noye = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'victime du sauvetage');
      const sauveteur = garanti(inBattleId(battle, String(step.meta?.adversaire)), step.id, 'sauveteur');
      const { success } = step.result;
      pushStep(set, () => etapeDuSauvetage(get, sauveteur, noye, !success), 'test');
      return {};
    },
    sauvetageDuNoye: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const { scene, catalogue: cat } = get();
      const battle = garanti(get().battle, step.id, 'combat du sauvetage');
      const sauveteur = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'sauveteur');
      const noye = garanti(inBattleId(battle, String(step.meta?.adversaire)), step.id, 'victime du sauvetage');
      if (!issueDeLEtape(step, step.result, cat).reussi) {
        desarconner(get, set, sauveteur, 'cavalier'); // CRB 032 l.53
        return {};
      }
      const rive = scene && riveAuContact(scene, battle, sauveteur, noye, cat);
      if (rive) placerLeCouple(battle, scene, noye, rive, cat);
      else noye.wateredThisRound = true;
      set({ battle: { ...battle } });
      bus.emit(EVT.SCENE_DIRTY);
      return {};
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
