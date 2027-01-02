/**
 * L'OCCUPANT D'UN OBJET (ops `empriseDeLOccupant`, `sortDeLOccupant`) : une créature enfermée dans l'objet, jamais un
 * combattant, qui en prend la main (`ItemInstance.emprise`) et essaie ses Sorts depuis son porteur. ADE II 21 l.177
 */
import { dataLabel } from '../../data/schemas/dataLabel';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { effectiveChar } from '../../engine/characteristics';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { campDuJet, entreeDeDonnee, type EntreeDuJournal } from '../../engine/journal';
import {
  applyFullPower,
  entreeDIncantation,
  evaluateCasting,
  incantationCritique,
  issueDuJetDIncantation,
  sousLeNi,
  spellSLFor,
} from '../../engine/testDeMagie';
import { castInfo } from '../../engine/canauxDeMagie';
import type { OpDeLOccupant } from '../../engine/ops/contexte';
import { qualitesQuiServent } from '../../engine/pieceDArmure';
import { effectivelyHostile } from '../../engine/relations';
import { CHAR_KEYS, DIFFICULTE_PAR_DEFAUT, effectRef, type Combatant, type ItemInstance } from '../../engine/types';
import { sourceDeSaQualite } from '../../engine/qualities/dispatch';
import { libelleDeLEntite } from '../codex/mots/noms';
import type { NomDeDonnee } from '../../i18n/playerText';
import { tableTotale } from '../../lib/tableTotale';
import { garanti } from '../../lib/garanti';
import { pushStep } from '../cascade';
import { journaliser } from '../combatLog';
import { touchActors } from '../combatOrParty';
import { actorIn } from '../monde/combatants';
import type { IncantationDue } from '../pendings/incantation';
import { castTargetBlock, etapeDIncantation } from './incantation';
import { resultatGaranti } from './lancement';
import { adversaireDuSortAcquis } from './sortDetourne';
import { jouerLeSortLance } from './imparfaite';
import type { Get, Set } from '../flowTypes';
import { distanceDeCombat } from '../monde/lineOfSight';
import { jetSansPorteur } from '../testSansFenetre';

type SortDeLOccupant = Extract<OpDeLOccupant, { op: 'sortDeLOccupant' }>;

/** L'occupant tel que ses Sorts lisent leur lanceur : la place et les Caractéristiques de `porteur`, sous son nom et sa Force
 *  Mentale. Un opérande, jamais posé au plateau. */
const occupantEnLanceur = (porteur: Combatant, label: string, valeur: number, cat: Catalogue): Combatant => ({
  ...porteur, label, characteristics: tableTotale(CHAR_KEYS, (k) => (k === 'force-mentale' ? valeur : effectiveChar(porteur, k, cat))),
  items: [], traits: [], talents: [], activeEffects: [], conditions: [],
});

/** Le premier Sort de `parmi` qui a une cible, et cette cible : l'adversaire admis le plus blessé, à défaut le plus proche. */
function sortEtCible(get: Get, lanceur: Combatant, parmi: SortDeLOccupant['parmi'], cat: Catalogue): { sort: EntreeDuDataset<'spells'>; cible: Combatant } | undefined {
  const { battle, scene } = get();
  for (const { spell: { id }, target: genre } of parmi) {
    const sort = entreeDe('spells', id, cat);
    if (!sort) continue;
    const manque = (c: Combatant): number => c.wounds.max - c.wounds.current;
    const [cible] = (battle?.combatants ?? []).filter((c) => effectivelyHostile(lanceur, c) && !isOutOfAction(c, cat)
      && (genre === 'adversaire' || manque(c) > 0)
      && !c.activeEffects?.some((e) => e.sourceSpellId === id) && castTargetBlock(get, lanceur, sort, c) === null)
      .sort((a, b) => manque(b) - manque(a) || distanceDeCombat(scene, lanceur, a, cat) - distanceDeCombat(scene, lanceur, b, cat));
    if (cible) return { sort, cible };
  }
  return undefined;
}

/** L'occupant de `it` tente de prendre la main à la minute `now`. */
function tenterLEmprise(get: Get, it: ItemInstance, qualite: string, nom: NomDeDonnee, op: Extract<OpDeLOccupant, { op: 'empriseDeLOccupant' }>, now: number): EntreeDuJournal[] {
  const teste = { skill: { id: op.skill.id } };
  const jet = jetSansPorteur(get, teste, op.value, op.difficulty);
  if (jet.success) it.emprise = { jusquA: now + op.heures * 60, sorts: op.spells };
  else if (it.emprise && it.emprise.jusquA <= now) delete it.emprise;
  return [
    { sorte: 'jet', camp: campDuJet(nom, { teste, difficulte: op.difficulty }, jet, get().catalogue), reussi: jet.success },
    ...(jet.success ? [entreeDeDonnee(effectRef({ source: sourceDeSaQualite(it, qualite, get().catalogue) })!, { nature: 'occupantEnMain', bruit: op.bruit })] : []),
  ];
}

/** L'occupant de `it` essaie un Sort s'il a la main et une cible ; le Sort essayé est dépensé, réussi ou non. */
function essayerUnSort(get: Get, set: Set, porteur: Combatant, it: ItemInstance, nom: NomDeDonnee, op: SortDeLOccupant, now: number, cat: Catalogue): EntreeDuJournal[] {
  const { emprise } = it;
  if (!emprise || emprise.jusquA <= now) return [];
  const lanceur = occupantEnLanceur(porteur, nom, op.value, cat);
  const choisi = sortEtCible(get, lanceur, op.parmi, cat);
  if (!choisi) return [];
  if (emprise.sorts > 1) emprise.sorts -= 1;
  else delete it.emprise;
  const { sort, cible } = choisi;
  const jet = jetSansPorteur(get, { skill: castInfo(sort).skill }, op.value, DIFFICULTE_PAR_DEFAUT);
  const res = { ...evaluateCasting(lanceur, sort, jet, false, {}, [], cat), base: op.value };
  const partir = (dr: number): EntreeDuJournal[] => {
    const sl = spellSLFor(dr, cible, undefined, cat);
    if (!adversaireDuSortAcquis(get(), {}, porteur, sort)) return jouerLeSortLance(get, set, lanceur, cible, sort, sl);
    pushStep(set, etapeDIncantation(get, porteur, {
      casterId: porteur.id, targetId: cible.id, spellId: sort.id, missile: false, result: resultatGaranti(sl, res.niRequired), garanti: true, counterspellRouted: true, occupant: { nom, valeur: op.value },
    }), 'combat');
    return [];
  };
  if (!res.cast && incantationCritique(res, sort, cat)) return [entreeDIncantation(lanceur, sort, { genre: 'puissanceTotale' }), ...partir(applyFullPower(res).sl)];
  const resiste = res.cast ? sousLeNi(res, cible, undefined, cat) : null;
  return [
    entreeDIncantation(lanceur, sort, resiste ? { genre: 'sousLeNi', ...resiste } : issueDuJetDIncantation(sort, res, undefined, cat)),
    ...(res.cast && !resiste ? partir(res.sl) : []),
  ];
}

/** Le Sort acquis de l'occupant part de son porteur, à moins qu'un adversaire ne l'ait pris ou perdu (`crochetDuSortDetourne`). ADE II 21 l.177 ; VDM 96 l.101 */
export function jouerLeSortDeLOccupant(get: Get, set: Set, pc: IncantationDue): void {
  const s = get(), cat = s.catalogue;
  const { nom, valeur } = garanti(pc.occupant, pc.casterId, 'occupant');
  const porteur = actorIn(s, pc.casterId), cible = actorIn(s, pc.targetId), sort = entreeDe('spells', pc.spellId, cat);
  if (!pc.result?.cast || !porteur || !cible || !sort) return;
  journaliser(get, set, jouerLeSortLance(get, set, occupantEnLanceur(porteur, nom, valeur, cat), cible, sort, pc.result.sl), 'sort', { actorId: porteur.id });
  set(touchActors(get()));
}

/** Joue `op` pour l'occupant de chaque objet de `porteur` dont la Qualité `qualite` agit sur lui (`qualitesQuiServent`), à la minute `now`. */
export function jouerLOccupant(get: Get, set: Set, porteur: Combatant, op: OpDeLOccupant, qualite: string, now: number): EntreeDuJournal[] {
  const cat = get().catalogue;
  return (porteur.items ?? []).flatMap((it) => {
    if (!qualitesQuiServent(porteur, it, cat).some((q) => q.id === qualite)) return [];
    const nom = dataLabel(libelleDeLEntite(sourceDeSaQualite(it, qualite, cat), cat));
    return op.op === 'empriseDeLOccupant' ? tenterLEmprise(get, it, qualite, nom, op, now) : essayerUnSort(get, set, porteur, it, nom, op, now, cat);
  });
}
