/**
 * L'ENTRÉE dans une aura, le porteur fût-il celui qui bouge : les effets `onEntreeDansLAura` qu'elle projette, et la veille
 * qui signale l'intrus (op `sentinelle` sans Test). DPG 34 l.271, l.295, l.331
 */
import { catalogueDu } from '../../engine/catalogueDu';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { entreeDeSansObjet, type EntreeDuJournal } from '../../engine/journal';
import { nomDe } from '../../engine/nom';
import type { OpsCtx } from '../../engine/ops/contexte';
import type { PassiveMod } from '../../engine/ops/passifs';
import { SIZE_ORDER, tailleCourante } from '../../engine/size';
import { passifsRecus } from '../../engine/suspension';
import { passivePartLine } from '../../engine/trauma';
import { dataLabel } from '../../data/schemas/dataLabel';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Combatant } from '../../engine/types';
import { sonParvient } from '../../engine/voix';
import type { PlayerText } from '../../i18n/playerText';
import { drainPendingLog } from '../effets/journal';
import { emitCombatEvent } from '../combatEvents';
import { ev, prolonger } from '../combatLog';
import type { Get, Set as SetFn } from '../flowTypes';
import { aurasDuCombat, objetsPoses, passifsDesZones } from '../monde/auras';
import { zonesEnJeu } from '../monde/zones';
import { inBattleId, porteurParId } from '../monde/combatants';
import type { Pt } from '../monde/path';
import { applyTriggeredEffects } from '../declenchement';
import { effetsDuPassif } from '../triggeredEffects';
import { reveiller } from './reveil';

/** Le crochet d'`applyOps` qui JOUE l'op `bruit` (`OpsCtx.onBruit`). LDB 48 l.217 */
export function crochetDuBruit(get: Get, set: SetFn): Required<Pick<OpsCtx, 'onBruit'>> {
  return { onBruit: (emetteur) => {
    const entrees: EntreeDuJournal[] = [];
    effrayerDuBruit(get, set, emetteur, (entree) => entrees.push(entree));
    return entrees;
  } };
}

/** Un bruit fort de `emetteur`, lu par ses propres effets (`onBruit`), effraie chaque combattant en état à qui il parvient (`sonParvient`) : son `onStartled`, cause `noise` ; il
 *  réveille les dormeurs (`reveiller`). LDB 85 l.249 ; CRB 115 l.274 ; LDB 47 l.275 */
export function effrayerDuBruit(get: Get, set: SetFn, emetteur: Parameters<typeof sonParvient>[0] | Combatant, sink: (entree: EntreeDuJournal, id: string) => void): void {
  const { battle, catalogue } = get();
  if ('id' in emetteur) emitCombatEvent('onBruit', { get, set, battle, self: emetteur, sink: (entree) => sink(entree, emetteur.id) });
  for (const c of battle?.combatants ?? []) {
    if (!sonParvient(emetteur, c)) continue;
    if (!isOutOfAction(c, catalogue)) emitCombatEvent('onStartled', { get, set, battle, self: c, sink: (entree) => sink(entree, c.id), triggerCtx: { startleCause: 'noise' } });
    else for (const entree of reveiller(get, set, c, { par: 'bruit' })) sink(entree, c.id);
  }
}

/** L'alerte qu'un objet donne d'une présence : sous grand bruit, avec la phrase que ses runes retiennent, et jusqu'à leurs graveurs ;
 *  `nombre` : combien ils sont, quand la veille les compte ; `porteur` : le combattant qui porte l'objet, d'où part le bruit. DPG 34 l.271, l.295 */
interface Alerte { objet: PlayerText; bruyante: boolean; nombre?: number; porteur?: string; phrase?: PlayerText; graveurs: readonly string[] }

/** Les alertes que les passifs `mods` donnent de la présence de `c`, une par veille sans Test qu'atteint sa Taille, hors celle qui cherche une matière (`signalerLesMatieres`) : les
 *  exemplaires d'une même rune (`rune.message`) lui font dire sa phrase et prévenir son graveur. DPG 34 l.271, l.295 */
function alertesDe(c: Combatant, mods: readonly PassiveMod[], cat: Catalogue): Alerte[] {
  const veilles = new Map<string, PassiveMod[]>();
  for (const m of mods) {
    if (m.op.op !== 'sentinelle' || m.op.skill || m.op.metalOuGemme || SIZE_ORDER[tailleCourante(c)] < SIZE_ORDER[m.op.tailleMin]) continue;
    const { ref, label } = passivePartLine(m, 0, cat);
    const cle = ref ? `${ref.category}/${ref.id}` : label;
    veilles.set(cle, [...(veilles.get(cle) ?? []), m]);
  }
  return [...veilles.values()].map((donnees) => {
    const { src } = donnees[0];
    const message = src?.category === 'qualities' ? entreeDe('qualities', src.id, cat)?.rune?.message : undefined;
    const gravures = donnees.flatMap((m) => m.gravure ?? []);
    const phrase = message && donnees.length >= message.phrase ? gravures.find((g) => g.phrase)?.phrase : undefined;
    return {
      objet: dataLabel(passivePartLine(donnees[0], 0, cat).label), bruyante: donnees.some(({ op }) => op.op === 'sentinelle' && op.bruyante), ...(donnees.some(({ op }) => op.op === 'sentinelle' && op.denombre) ? { nombre: 1 } : {}), ...(donnees[0].de === undefined ? {} : { porteur: donnees[0].de }), ...(phrase ? { phrase: dataLabel(phrase) } : {}),
      graveurs: message && donnees.length >= message.graveur ? [...new Set(gravures.map((g) => g.par))] : [],
    };
  });
}

/** La première alerte que la veille donne de l'un des `rodeurs`, déjà dans son aura ou sa zone, et leur nombre quand elle compte. DPG 34 l.271, l.295 */
export function signalDUnRodeur(rodeurs: readonly Combatant[], cat: Catalogue): Alerte | undefined {
  const signaux = rodeurs.flatMap((c) => alertesDe(c, passifsRecus(c), cat));
  const donne = signaux.find((s) => s.bruyante) ?? signaux[0];
  return donne && (donne.nombre === undefined ? donne : { ...donne, nombre: signaux.filter((s) => s.nombre !== undefined && s.objet === donne.objet).length });
}

/** L'alerte atteint chaque graveur vivant de ses runes, où qu'il soit : une entrée du journal à son nom. DPG 34 l.271 */
export function prevenirLesGraveurs(get: Get, { objet, phrase, graveurs }: Alerte): void {
  for (const id of graveurs) {
    const graveur = porteurParId(get(), id);
    if (graveur && !graveur.dead) get().ecrireAuJournal(entreeDeSansObjet(nomDe(graveur), { motif: 'graveurPrevenu', objet, ...(phrase === undefined ? {} : { phrase }) }), id);
  }
}

/** Le grand bruit d'une alerte, depuis le porteur de l'objet, ou depuis l'objet posé. DPG 34 l.271, l.295 */
export function sonnerLAlerte(get: Get, set: SetFn, { bruyante, porteur }: Alerte, sink: Parameters<typeof effrayerDuBruit>[3]): void {
  const { battle } = get();
  if (bruyante) effrayerDuBruit(get, set, (battle && porteur !== undefined && inBattleId(battle, porteur)) || {}, sink);
}

/** Joue ce que `mover`, passé de `depart` aux cases de `path`, fait entrer dans une aura ou une zone : lui dans celles des autres, et les
 *  autres dans la sienne ; chacune une fois par déplacement. DPG 34 l.271, l.295, l.331 */
export function franchirLesAuras(get: Get, set: SetFn, mover: Combatant, depart: Pt, path: readonly Pt[]): void {
  const { battle, scene, objetsAuSol, possessions } = get();
  if (!battle) return;
  const cat = catalogueDu(get());
  const poses = objetsPoses(scene, objetsAuSol, cat);
  const zones = zonesEnJeu({ battle }, cat);
  const recues = (pos: Pt): Map<string, Map<string, PassiveMod[]>> => {
    const corps = battle.combatants.map((c) => (c.id === mover.id ? { ...c, pos } : c));
    const desZones = passifsDesZones(scene, corps, zones, cat), desAuras = aurasDuCombat(scene, corps, possessions, poses, cat);
    return new Map(corps.map(({ id }) => {
      const mods = [...(desAuras.get(id) ?? []), ...(desZones.get(id) ?? [])];
      const parCle = new Map<string, PassiveMod[]>();
      for (const m of mods) if (m.op.op === 'sentinelle' || m.op.op === 'effetsDeclenches') parCle.set(JSON.stringify(m), [...(parCle.get(JSON.stringify(m)) ?? []), m]);
      return [id, parCle];
    }));
  };
  const entrees = new Map<string, Map<string, PassiveMod[]>>();
  let avant = recues(depart);
  for (const pos of path) {
    const apres = recues(pos);
    for (const [id, mods] of apres) for (const [cle, portes] of mods) {
      const neufs = portes.slice(avant.get(id)?.get(cle)?.length ?? 0);
      const deja = entrees.get(id) ?? new Map<string, PassiveMod[]>();
      if (neufs.length > (deja.get(cle)?.length ?? 0)) entrees.set(id, deja.set(cle, neufs));
    }
    avant = apres;
  }
  for (const [id, mods] of entrees) {
    const c = inBattleId(battle, id);
    if (!c) continue;
    const auJournal = (entree: EntreeDuJournal, qui = id): void => { battle.log = prolonger(get(), battle.log, [ev('etat', entree, qui)]); };
    const passifs = [...mods.values()].flat();
    const effets = passifs.flatMap(effetsDuPassif);
    for (const entree of applyTriggeredEffects(get, c, effets, 'onEntreeDansLAura', { set })) auJournal(entree);
    for (const alerte of alertesDe(c, passifs, cat)) {
      const { objet, phrase } = alerte;
      auJournal(entreeDeSansObjet(nomDe(c), { motif: 'intrusSignale', objet, ...(phrase === undefined ? {} : { phrase }) }));
      prevenirLesGraveurs(get, alerte);
      sonnerLAlerte(get, set, alerte, auJournal);
    }
    battle.log = prolonger(get(), battle.log, drainPendingLog(get, set));
  }
}
