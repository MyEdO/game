/**
 * Les TÉNÈBRES du lieu (`regles.json › tenebres`), que désigne la règle de la scène (`Scene.integrite`) : courir sans voir,
 * et porter la seule lumière. LSS 38 l.47, l.76
 */
import type { PassiveMod } from '../engine/ops';
import { catalogueDu } from '../engine/catalogueDu';
import type { Combatant } from '../engine/types';
import { entreeDe, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { sceneMetresPerTile } from '../geometry/grid';
import { battleRng } from './battleRng';
import { routeTriggeredTest } from './combat/triggeredTest';
import { drainPendingLog } from './combatEffects';
import { journaliser } from './combatLog';
import type { EtatDeJeu, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { ambientScalar, combatantLights, mapLights } from './monde/vision';
import { caseDuRegard, eclairagePourLePorteur } from './visionState';

type RegleDeTenebres = EntreeDuDataset<'regles'> & { tenebres: NonNullable<EntreeDuDataset<'regles'>['tenebres']> };
const regleDesTenebres = (s: Pick<Jeu, 'scene'> & Partial<CatalogueDeLaPartie>): RegleDeTenebres | undefined => {
  const regle = entreeDe('regles', s.scene?.integrite?.regle.id, catalogueDu(s));
  return regle?.tenebres && { ...regle, tenebres: regle.tenebres };
};

/** `coureur`, au terme d'une Course ou d'une Charge à pied, fait le Test de sa règle s'il ne voit pas la case où il arrive ;
 *  rend `true` s'il le fait. LSS 38 l.47 */
export function courirDansLeNoir(get: Get, set: Set, coureur: Combatant): boolean {
  const s = get();
  const regle = regleDesTenebres(s);
  if (!regle || !coureur.pos || coureur.mountId || eclairagePourLePorteur(s, coureur, coureur.pos, coureur.pos, s.catalogue) !== 'noir') return false;
  routeTriggeredTest(get, set, coureur, coureur, structuredClone(regle.tenebres.course), {
    idNeuf: s.forgerUnId, rng: battleRng(), auteurId: null, label: dataLabel(regle.label), source: { kind: 'regle', id: regle.id },
  });
  journaliser(get, set, [], 'information', { extra: drainPendingLog(get, set) });
  return true;
}

/** Les passifs du porteur de la seule lumière d'une scène sans clarté, par id ; aucun sous une lumière dirigée. LSS 38 l.76 */
export function passifsDuSeulPorteur(s: EtatDeJeu & Partial<CatalogueDeLaPartie>): Map<string, PassiveMod[]> {
  const { scene } = s;
  const regle = regleDesTenebres(s);
  const cat = catalogueDu(s);
  if (!scene || !regle || ambientScalar(scene, s.gameTime, s.lightLevel, cat) > 0 || mapLights(scene, cat).length) return new Map();
  const portees = (s.battle?.combatants ?? s.party).flatMap((c) =>
    combatantLights({ ...c, pos: caseDuRegard(s, c) }, sceneMetresPerTile(scene)).map((source) => ({ source, id: c.id })));
  const [seule] = portees;
  if (portees.length !== 1 || seule.source.dirigee) return new Map();
  return new Map([[seule.id, structuredClone(regle.tenebres.seulPorteur).map((op) => ({ op, src: { category: 'regles', id: regle.id }, label: regle.label }))]]);
}
