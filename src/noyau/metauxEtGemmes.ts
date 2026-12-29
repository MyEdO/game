/** Le métal ou la gemme qu'une rune cherche autour d'elle (op `sentinelle`, `metalOuGemme`) : ce qui en entre dans son aura se signale, qu'un autre
 *  camp le porte, qu'il gise au sol ou qu'un décor le garde. DPG 34 l.289 */
import { dataLabel } from '../data/schemas/dataLabel';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { metalOuGemmeSchema, type MetalOuGemme } from '../data/schemas/grammaire/valeurs/armure';
import { distanceEntre, porteeEnCases } from '../engine/grid';
import { estUneVraieArme } from '../engine/items/armesDuPorteur';
import { metauxEtGemmesDe } from '../engine/items/usure';
import { entreeDeSansObjet } from '../engine/journal';
import { campOf } from '../engine/relations';
import type { Combatant } from '../engine/types';
import { objetSourceDeLArme } from '../engine/weaponLoad';
import { echelleDe } from '../geometry/grid';
import { journaliser } from './combatLog';
import type { Get, Set as SetFn } from './flowTypes';
import type { PlayerText } from '../i18n/playerText';
import { objetsPoses, sourcesDesAuras } from './monde/auras';
import { meneurDuMonde } from './monde/combatants';
import type { Pt } from './monde/path';
import { objetsAutour } from './revelation';
import { caseDuRegard } from './visionState';

type Etat = ReturnType<Get>;

/** Les possessions de `c` et ses armes sans objet. */
const possessionsDe = (c: Combatant): (Parameters<typeof metauxEtGemmesDe>[0] & { uid: string; label: string })[] => [
  ...(c.items ?? []).filter((it) => !it.destroyed && !it.horsDuMonde),
  ...c.weapons.flatMap((w) => (w.uid !== undefined && estUneVraieArme(w) && !objetSourceDeLArme(c, w) ? [{ ...w, uid: w.uid }] : [])),
];

/** Une rune qui cherche `matiere` à `metres` de `centre`, pour le camp de `porteur`. */
interface Chercheuse { rune: PlayerText; matiere: MetalOuGemme; metres: number; centre: Pt; porteur: Combatant }

/** Les runes chercheuses en jeu dans l'état `s` : portées au combat ou dans le groupe, ou posées, pour le meneur. */
function chercheusesDe(s: Etat): Chercheuse[] {
  const cat = s.catalogue, meneur = meneurDuMonde(s);
  return sourcesDesAuras(s.battle?.combatants ?? s.party, objetsPoses(s.scene, s.objetsAuSol, cat), cat).flatMap(({ de, porteur: sien, auras, objets }) => {
    const porteur = sien ?? meneur, centre = sien && de === sien ? caseDuRegard(s, sien) : de.pos;
    return !porteur || !centre ? [] : [...auras, ...objets.flat()].flatMap(({ aura, src, rangeM }) => aura.passive.flatMap((op) => (op.op === 'sentinelle' && op.metalOuGemme && src
      ? [{ rune: refLabel(src.category, { id: src.id }, undefined, cat), matiere: metalOuGemmeSchema.parse(op.metalOuGemme), metres: rangeM, centre, porteur }] : [])));
  });
}

/** Ce qui contient la matière que cherche `r` à sa portée, hors ce que porte son camp : objets portés, au sol ou gardés, et décors. */
function trouveesPar(s: Etat, { matiere, metres, centre, porteur }: Chercheuse): string[] {
  const { scene, catalogue: cat } = s;
  if (!scene) return [];
  const contient = (o: Parameters<typeof metauxEtGemmesDe>[0]): boolean => metauxEtGemmesDe(o, cat).includes(matiere);
  const duCamp = new Set((s.battle?.combatants ?? s.party).flatMap((c) => (campOf(c) === campOf(porteur) ? possessionsDe(c).map((o) => o.uid) : [])));
  const objets = objetsAutour(s, porteur, metres, (c) => possessionsDe(c).filter((o) => !duCamp.has(o.uid) && contient(o)).map(({ uid, label }) => ({ uid, label: dataLabel(label) })), centre);
  const montres = new Set(objetsPoses(scene, {}, cat).flatMap(({ objet }) => (contient(objet) ? [objet.uid] : [])));
  const echelle = echelleDe(scene);
  const decors = scene.entities.filter((e) => e.kind === 'prop' && distanceEntre(echelle, centre, e.pos) <= porteeEnCases(metres, echelle)
    && (montres.has(e.id) || !!entreeDe('props', e.decor?.id, cat)?.metauxEtGemmes?.includes(matiere)));
  return [...objets, ...decors].map(({ id }) => id);
}

/** Signale chaque matière que le déplacement de `mobile`, du groupe hors combat, fait entrer dans l'aura d'une rune qui la cherche, une fois par rune et par
 *  matière ; sans déplacement, tout ce que ses runes trouvent où le groupe arrive. DPG 34 l.289 */
export function signalerLesMatieres(get: Get, set: SetFn, trajet?: { mobile: string; depart: Pt; chemin: readonly Pt[] }): void {
  const s = get();
  if (!chercheusesDe(s).length) return;
  const signaux = (pos?: Pt): Map<string, Chercheuse> => {
    const etat = !pos ? s : s.battle ? { ...s, battle: { ...s.battle, combatants: s.battle.combatants.map((c) => (c.id === trajet?.mobile ? { ...c, pos } : c)) } } : { ...s, partyPos: pos };
    return new Map(chercheusesDe(etat).flatMap((r) => trouveesPar(etat, r).map((id) => [JSON.stringify([r.rune, r.matiere, id]), r] as const)));
  };
  const neufs = new Map<string, Chercheuse>();
  let avant = trajet ? signaux(trajet.depart) : new Map<string, Chercheuse>();
  for (const pos of trajet?.chemin ?? [undefined]) {
    const apres = signaux(pos);
    for (const [cle, r] of apres) if (!avant.has(cle)) neufs.set(JSON.stringify([r.rune, r.matiere]), r);
    avant = apres;
  }
  journaliser(get, set, [...neufs.values()].map(({ rune, matiere }) => entreeDeSansObjet(dataLabel(libelleDeValeur(metalOuGemmeSchema, matiere)), { motif: 'intrusSignale', objet: rune })), 'etat');
}
