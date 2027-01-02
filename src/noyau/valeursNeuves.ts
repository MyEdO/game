/**
 * VALEURS NEUVES DE L'ATELIER (#3059) : l'op neuve d'un type (`newOp`), la formule d'une forme
 * (`formulaForShape`, `shapeOf`), la valeur neuve d'un nœud de schéma
 * (`valeurNeuveDe`) et celle de chaque variante d'une union (`variantesAChoisir`). Fonctions pures, au noyau parce
 * qu'elles lisent le moteur et le modèle du monde
 * (`terrainsElectifs`, `EFFECT_HANDLERS`) : tout hôte crée le même brouillon d'atelier.
 */
import type { Formula } from '../engine/ops/formules';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { type FormuleAuPeche } from '../data/schemas/grammaire/valeurs/formules';
import {
  contactSeme,
  jaugeDeCampagneSemee,
  marchandiseSemee,
  marqueSemee,
  objetSeme,
  rangeeSemee,
  sorteAQuotaSemee,
  sorteDAmbitionSemee,
  sorteSemee,
} from '../data/schemas/catalogue/semences';
import { memoParIdentite } from '../lib/memoParIdentite';
import { tableTotale } from '../lib/tableTotale';
import { OP_DEFS } from '../data/schemas/grammaire/mecanique/opsRecursives';
import { triggeredEffectSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { testFixeDEquipageSchema } from '../data/schemas/grammaire/mecanique/tests';
import { classeDeProduit } from '../data/schemas/grammaire/produits';
import { declarationDEnfants, ouverts } from '../data/schemas/grammaire/descente';
import { declarationDeFeuilleDId } from '../data/schemas/grammaire/ref';
import { CONDITION_TOUJOURS, recastSousCatalogue } from '../data/schemas/catalogue/valeursNeuves';
import { estObjet } from '../lib/objet.mjs';
import type { Condition } from '../engine/flowCore';
import { terrainsElectifs } from './monde/terrain';
import { memoByRefDeps } from './monde/sceneMemo';
import {
  admetUneListe,
  ariteDuNoeud,
  champsDeclares,
  choixDuNoeud,
  elementDuNoeud,
  kindDuNoeud,
  neuveDuChamp,
  noeudDuChampAuPoint,
  nombreNeufDuNoeud,
  recordDuNoeud,
  unionDuNoeud,
  varianteCourante,
  videDuNoeud,
  type UnionDuNoeud,
  type VarianteDuNoeud,
} from './codex/editFields';

/** Règles optionnelles NUMÉRIQUES (`kind: 'param'`) — seules éligibles au terme `{rule}` d'une Formula
 *  (une règle-interrupteur ou un mode n'a pas de valeur à résoudre). Dérivée du registre, jamais listée. */
const parametresDuCatalogue = memoParIdentite((cat: Catalogue) => collectionDuCatalogue('reglesOptionnelles', cat).filter((r) => r.kind === 'param'));
export const paramsDeRegle = (cat: Catalogue = catalogueDuProcessus()) => parametresDuCatalogue(cat);

/** Forme de CHAQUE option de la grammaire (`formulaSchema`, `formulaSinSchema` —
 *  `grammaire/valeurs/formules.ts`). La totalité se vérifie par énumération du schéma
 * . */
export type FormulaShape =
  | 'lit' | 'bonus' | 'char' | 'dice' | 'times' | 'rolled' | 'indice' | 'pions' | 'ecartAvantage'
  | 'blessuresInfligees' | 'degatsDuCoup' | 'blessuresMax' | 'blessuresRestantes' | 'misHorsDeCombat' | 'tailleDuNavire' | 'valeurCargaison' | 'bareme' | 'dr' | 'tire' | 'regle' | 'minimum' | 'tranches' | 'somme' | 'peche'
  | 'corruption' | 'mutations' | 'dosesDuJour' | 'paPortes' | 'paDuBouclier' | 'mouvement' | 'cransDeTaille' | 'competence' | 'niveauDeTalent' | 'tailleDuLieu' | 'presents' | 'mise' | 'standing' | 'etat' | 'surLaCible' | 'reserve';

/** Forme d'une `Formula` objet, par la clé qui la porte. */
export const FORME_DE_CLE: Readonly<Record<string, FormulaShape>> = {
  bonusOf: 'bonus', charOf: 'char', dice: 'dice', times: 'times', rolled: 'rolled', indiceOf: 'indice',
  stacks: 'pions', engagedAdvantageGap: 'ecartAvantage', woundsDealt: 'blessuresInfligees', degatsDuCoup: 'degatsDuCoup', blessuresMax: 'blessuresMax', blessuresRestantes: 'blessuresRestantes', misHorsDeCombat: 'misHorsDeCombat',
  tailleDuNavire: 'tailleDuNavire', valeurCargaison: 'valeurCargaison', bareme: 'bareme', dr: 'dr', tire: 'tire',
  rule: 'regle', reserve: 'reserve', minimum: 'minimum', parTranche: 'tranches', sum: 'somme', sinPoints: 'peche', corruption: 'corruption', mutations: 'mutations', dosesDuJour: 'dosesDuJour', paPortes: 'paPortes', paDuBouclier: 'paDuBouclier', movement: 'mouvement', cransSousLaTaille: 'cransDeTaille', skillOf: 'competence', niveauDuTalent: 'niveauDeTalent', tailleDuLieu: 'tailleDuLieu', presents: 'presents', mise: 'mise', standing: 'standing', etat: 'etat', surLaCible: 'surLaCible',
};

/** Termes CONSTANTS : leur forme est leur valeur, sans champ à saisir. */
const TERME_CONSTANT: Partial<Record<FormulaShape, FormuleAuPeche>> = {
  rolled: { rolled: true }, indice: { indiceOf: true }, pions: { stacks: 'self' }, ecartAvantage: { engagedAdvantageGap: true },
  blessuresInfligees: { woundsDealt: true }, degatsDuCoup: { degatsDuCoup: true }, blessuresMax: { blessuresMax: true }, blessuresRestantes: { blessuresRestantes: true }, misHorsDeCombat: { misHorsDeCombat: true }, tailleDuNavire: { tailleDuNavire: true },
  valeurCargaison: { valeurCargaison: true }, dr: { dr: true }, reserve: { reserve: 'score' }, peche: { sinPoints: true }, corruption: { corruption: true }, mutations: { mutations: true }, paPortes: { paPortes: true }, paDuBouclier: { paDuBouclier: true }, mouvement: { movement: true }, tailleDuLieu: { tailleDuLieu: true }, mise: { mise: true }, standing: { standing: true },
};

export const shapeOf = (f: FormuleAuPeche | undefined): FormulaShape => {
  if (typeof f === 'number' || f == null) return 'lit';
  const forme = Object.keys(f).map((k) => FORME_DE_CLE[k]).find((s) => s !== undefined);
  if (forme === undefined) throw new Error(`shapeOf : terme de Formula hors grammaire (${JSON.stringify(f)})`);
  return forme;
};

export const contientLePeche = (f: FormuleAuPeche): boolean =>
  typeof f === 'object' && ('sinPoints' in f || ('sum' in f && f.sum.some(contientLePeche)));

/** Formule par défaut d'une forme — utilisée au CHANGEMENT de forme. Préserve le littéral courant
 *  quand on bascule vers « Nombre » ; ne touche JAMAIS une formule dont la forme est déjà la bonne. */
export function formulaForShape(s: FormulaShape, current: FormuleAuPeche | undefined, cat: Catalogue = catalogueDuProcessus()): FormuleAuPeche {
  if (current != null && s === shapeOf(current)) return current; // déjà la bonne forme → inchangée (pas de clobber)
  // QUITTER la borne basse rend la formule qu'elle enveloppait — symétrique de l'enveloppement
  // ci-dessous : l'aller-retour Minimum → autre forme ne jette pas la quantité éditée.
  if (current != null && typeof current === 'object' && ('minimum' in current || 'parTranche' in current)) return formulaForShape(s, current.of, cat);
  if (current != null && typeof current === 'object' && 'surLaCible' in current) return formulaForShape(s, current.surLaCible, cat);
  const constant = TERME_CONSTANT[s];
  if (constant !== undefined) return constant;
  // Le terme de Péché n'entre dans aucune composition de `formulaSinSchema` hors de sa somme de tête :
  // une composition neuve part alors d'un dé.
  const enveloppe: Formula = current == null || contientLePeche(current) ? { dice: { n: 1, sides: 10 } } : current as Formula;
  switch (s) {
    case 'lit': return typeof current === 'number' ? current : 1;
    case 'bonus': return { bonusOf: 'force' };
    case 'char': return { charOf: 'force' };
    case 'dice': return { dice: { n: 1, sides: 10 } };
    case 'times': return { times: { of: { dice: { n: 1, sides: 10 } }, facteur: 10 } }; // « 1d10 × 10 » (LDB 71)
    case 'regle': return { rule: paramsDeRegle(cat)[0]?.id ?? '' };
    case 'bareme': return { bareme: 'survie' };
    case 'dosesDuJour': return { dosesDuJour: { id: collectionDuCatalogue('trappings', cat)[0]?.id ?? '' } };
    case 'presents': return { presents: { radiusM: 10 } };
    case 'cransDeTaille': return { cransSousLaTaille: 'monstrueuse' };
    case 'competence': return { skillOf: { id: collectionDuCatalogue('skills', cat)[0]?.id ?? '' } };
    case 'niveauDeTalent': return { niveauDuTalent: { id: collectionDuCatalogue('talents', cat)[0]?.id ?? '' } };
    // La valeur liée DÉFINIE tire la formule courante (« Vous perdez 2d10 membres d'équipage », MDG 79 l.164).
    case 'tire': return { tire: 'valeur', de: enveloppe };
    // Le minimum ENVELOPPE la formule courante (« 1d10 – (Bonus d'Endurance) Rounds (minimum de 1) »,
    // AA 46 l.45) : la quantité éditée n'est pas perdue au changement de forme.
    case 'minimum': return { minimum: 1, of: enveloppe };
    // Les tranches ENVELOPPENT la formule courante (« pour chaque tranche de 5 Blessures subies », LDB 85 l.324).
    case 'tranches': return { parTranche: 5, of: enveloppe };
    // Le sujet ENVELOPPE la formule courante, lue sur la cible (« 6 + leur Bonus de Force », VDM 57 l.101).
    case 'surLaCible': return { surLaCible: enveloppe };
    // Une SOMME neuve part du terme courant + un second terme à éditer (« 1d10 + … », LDB 16 l.84).
    case 'somme': return { sum: [enveloppe, 0] };
    default: throw new Error(`formulaForShape : forme sans terme (${s})`);
  }
}

/**
 * Terrain d'ÉLECTION proposé par défaut à une op `offTerrainMod` : le PREMIER terrain non franchissable
 * à pied parmi les ÉLECTIFS (`noyau/monde/terrain › terrainsElectifs`), dans l'ordre authoré. Un défaut
 * d'éditeur se DÉRIVE de la donnée — le sens de l'op est « la créature se meut dans un élément que le
 * marcheur ne foule pas » ; l'auteur choisit ensuite dans la MÊME liste que celle du `<select>`.
 */
function terrainDElectionParDefaut(cat: Catalogue): string {
  return terrainsElectifs(cat).find((t) => !t.walkable)?.id ?? '';
}

/** La valeur `valeur` du nœud `noeud`, chaque référence de catalogue (`idDe`) vidée : une op neuve n'élit aucune entrée
 *  à la place de l'auteur. */
function sansReferenceElue(noeud: unknown, valeur: unknown): unknown {
  if (ouverts([noeud]).some((n) => declarationDeFeuilleDId(n) !== undefined)) return '';
  const champs = champsDeclares(noeud);
  if (!champs || valeur === null || typeof valeur !== 'object') return valeur;
  return Object.fromEntries(Object.entries(valeur).map(([cle, v]) => {
    const n = champs.find(([c]) => c === cle)?.[1];
    return [cle, n === undefined ? v : sansReferenceElue(n, v)];
  }));
}

/** Brouillon d'une op authorée : les références dont l'auteur doit choisir l'id restent vides. */
export function newOp(op: string, cat: Catalogue = catalogueDuProcessus()): Record<string, unknown> {
  switch (op) {
    case 'payerEnObjets': return { op: 'payerEnObjets', objet: { id: objetSeme(cat) }, count: 1 };
    case 'apporterDuFret': return { op: 'apporterDuFret', cargo: { id: marchandiseSemee(cat) ?? '' }, enc: 1 };
    case 'changerUnHabitant': return { op: 'changerUnHabitant', habitant: 'habitant', fin: 'depart' };
    case 'detruireDesStructures': return { op: 'detruireDesStructures', n: 1, sortes: [sorteSemee(cat) ?? ''] };
    case 'ravitaillementEnPlus': return { op: 'ravitaillementEnPlus', sortes: [sorteSemee(cat) ?? ''] };
    case 'tirageCommun': return { op: 'tirageCommun', table: { id: collectionDuCatalogue('effectTables', cat)[0]?.id ?? '' } };
    case 'etablirUnContact': return { op: 'etablirUnContact', sortes: [contactSeme(cat) ?? ''] };
    case 'accorderUneAmbition': return { op: 'accorderUneAmbition', sortes: [sorteDAmbitionSemee(cat) ?? ''] };
    case 'accomplirUneAmbition': return { op: 'accomplirUneAmbition', sortes: [sorteDAmbitionSemee(cat) ?? ''] };
    case 'jaugeDeCampagne': return { op: 'jaugeDeCampagne', jauge: { id: jaugeDeCampagneSemee(cat)?.id ?? '' }, delta: 1 };
    case 'leverDesCompagnies': return { op: 'leverDesCompagnies', faction: { id: collectionDuCatalogue('factions', cat)[0]?.id ?? '' }, count: 1 };
    case 'grantWeapon': return { op: 'grantWeapon', label: '', damage: { bonusOf: 'force-mentale' } };
    case 'effetsDeclenches': return { op: 'effetsDeclenches', effects: [sansReferenceElue(triggeredEffectSchema, valeurNeuveDe(triggeredEffectSchema, cat))] };
    case 'suppressTalents': return { op: 'suppressTalents', talents: [{ id: '' }], durationDays: 1 };
    case 'deitySkillMod': return { op: 'deitySkillMod', pick: 'all', mod: -10, durationHours: 1 };
    case 'skillDRBonus': return { op: 'skillDRBonus', skill: { id: '' }, bonus: 1 };
    case 'offTerrainMod': return { op: 'offTerrainMod', terrain: { id: terrainDElectionParDefaut(cat) }, mSet: 1, testDR: -2 };
    case 'issueDeSeance': return { op: 'issueDeSeance', issues: ['reussite'], moment: 'avantLeJet', contexte: 'psych' };
    case 'tourImpose': return { op: 'tourImpose', geste: 'errer' };
    case 'attrMod': return { op: 'attrMod', attr: 'fortune', mod: 1 };
    case 'rollTable': return { op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [] }] };
    case 'jauge': return { op: 'jauge', jauge: { id: '' }, delta: { sign: 1, dice: { n: 1, sides: 10 } } };
    case 'cargaison': return { op: 'cargaison', enc: { dice: { n: 1, sides: 100 } } };
    case 'provisions': {
      const vivresDeCale = cat['sea-navigation.json']?.longsVoyages.vivresDeCale;
      return { op: 'provisions', jours: { dice: { n: 1, sides: 10 } }, vivre: { id: vivresDeCale?.[0]?.id ?? '' } };
    }
    case 'equipage': return { op: 'equipage', delta: 1 };
    case 'perilDeMer': return { op: 'perilDeMer', collision: { id: '' } };
    case 'suiteDEvenement': return { op: 'suiteDEvenement', rangee: rangeeSemee(cat) ?? '', moment: 'interludeSuivant' };
    case 'suiteLevee': return { op: 'suiteLevee', rangee: rangeeSemee(cat) ?? '' };
    case 'marquer': return { op: 'marquer', sorte: { id: marqueSemee(cat)?.sorte ?? '' }, marque: marqueSemee(cat)?.marque ?? '' };
    case 'demarquer': return { op: 'demarquer', sorte: { id: marqueSemee(cat)?.sorte ?? '' }, marques: [marqueSemee(cat)?.marque ?? ''] };
    case 'adherer': return { op: 'adherer', sorte: { id: sorteAQuotaSemee(cat) ?? '' } };
    case 'quotaAcquitte': return { op: 'quotaAcquitte', sorte: { id: sorteAQuotaSemee(cat) ?? '' } };
    case 'infestation': {
      const test = sansReferenceElue(testFixeDEquipageSchema, valeurNeuveDe(testFixeDEquipageSchema, cat));
      if (!estObjet(test)) throw new Error('Le Test fixe d’équipage attend un brouillon objet.');
      return {
        op: 'infestation',
        test: { ...test, difficulty: 'intermediaire' },
        drCible: 10,
        chaqueNuit: { kind: 'sequence', etapes: [] },
      };
    }
    default: break;
  }
  if (!Object.prototype.hasOwnProperty.call(OP_DEFS, op)) throw new Error(`newOp : op inconnue de OP_DEFS (${op})`);
  const payload = OP_DEFS[op];
  const brouillon = sansReferenceElue(payload, valeurNeuveDe(payload, cat));
  if (!estObjet(brouillon)) throw new Error(`newOp : l’op « ${op} » attend un brouillon objet.`);
  return { ...brouillon, ...Object.fromEntries((champsDeclares(payload) ?? []).flatMap(([cle]) => {
    const neuve = neuveDuChamp(payload, cle);
    return neuve === undefined ? [] : [[cle, neuve]];
  })) };
}

/** La valeur NEUVE du nœud de schéma `noeud` : d'un champ à choix, sa première valeur (`choixDuNoeud`) ; d'un objet,
 *  ses seuls champs dont le nœud n'admet pas le retrait (`videDuNoeud`), chacun à la valeur de départ que sa méta déclare
 *  (`neuveDuChamp`), sinon à sa valeur neuve, au point de ceux qui le précèdent (`noeudDuChampAuPoint`) ; d'une union, celle
 *  de sa première variante (`neuveDeLaVariante`) ; d'un record, chaque clé que son schéma exige
 *  (`recordDuNoeud`), à sa valeur neuve ; d'un tuple, la valeur neuve de chacune de ses positions
 *  (`ariteDuNoeud`) ; d'un nombre, `nombreNeufDuNoeud` ; d'un texte, '' ; d'une liste, [] ; `undefined` pour tout autre nœud, qu'un objet neuf ne porte pas. */
export function valeurNeuveDe(noeud: unknown, cat: Catalogue = catalogueDuProcessus()): unknown {
  const choix = choixDuNoeud(noeud, cat);
  if (choix) return choix[0]?.valeur;
  const champs = champsDeclares(noeud);
  if (champs) return champs.reduce<Record<string, unknown>>((objet, [cle, n]) => {
    const neuve = videDuNoeud(n) === undefined ? undefined : neuveDuChamp(noeud, cle) ?? valeurNeuveDe(noeudDuChampAuPoint(noeud, objet, cle, n, cat), cat);
    return neuve === undefined ? objet : { ...objet, [cle]: neuve };
  }, {});
  const u = unionDuNoeud(noeud, cat);
  if (u) return u.variantes.length ? neuveDeLaVariante(u, u.variantes[0], undefined, cat) : undefined;
  const record = recordDuNoeud(noeud);
  if (record) return tableTotale(record.exigees, () => valeurNeuveDe(record.valeur, cat));
  const arite = ariteDuNoeud(noeud);
  if (arite !== undefined) return Array.from({ length: arite }, (_, rang) => valeurNeuveDe(elementDuNoeud(noeud, rang), cat));
  const nombre = nombreNeufDuNoeud(noeud);
  if (nombre !== undefined) return nombre;
  const kind = kindDuNoeud('', noeud);
  if (kind === 'text' || kind === 'textarea') return '';
  return admetUneListe(noeud) ? [] : undefined;
}

/** La valeur NEUVE de la variante `v` de l'union `u`, depuis la valeur `actuelle` : d'une op, celle de sa fabrique
 *  (`newOp`) réduite aux champs que déclare la variante (la forme passive d'une op en a moins que l'exécutée) ; d'une Condition, union dont une variante est le produit de la Condition de sa clé, celle de `recast`,
 *  qui enveloppe l'actuelle sous ET, OU, NON ; de toute autre branche, sa valeur neuve, ce qui désigne sa variante
 *  posé : son discriminant, sauf pour la variante qui ne le porte pas (clé vide), et, d'une union sans discriminant,
 *  le premier de ses champs déclarés qui la fait lire comme elle (`distinguee`). */
function neuveDeLaVariante(u: UnionDuNoeud, v: VarianteDuNoeud, actuelle: unknown, cat: Catalogue): unknown {
  if (declarationDEnfants(u.noeud)) {
    const op = newOp(v.cle, cat);
    const champs = champsDeclares(v.noeud)?.map(([cle]) => cle);
    return champs ? Object.fromEntries(Object.entries(op).filter(([cle]) => champs.includes(cle))) : op;
  }
  if (recastee(u)) return recastSousCatalogue((actuelle as Condition | undefined) ?? CONDITION_TOUJOURS, v.cle as Condition['kind'], cat);
  const neuve = valeurNeuveDe(v.noeud, cat);
  if (u.discriminant === '') return distinguee(u, v, neuve, cat);
  return v.cle === '' ? neuve : { ...(neuve as object), [u.discriminant]: v.cle };
}

/** La valeur `neuve` de la variante `v` de l'union sans discriminant `u`, telle que `varianteCourante` la lise comme
 *  `v` : elle-même si c'est déjà le cas ; sinon, d'un objet, complétée du premier champ déclaré de `v` qu'elle ne porte
 *  pas, à sa valeur neuve, qui la fait lire comme `v` ; elle-même sans un tel champ. */
function distinguee(u: UnionDuNoeud, v: VarianteDuNoeud, neuve: unknown, cat: Catalogue): unknown {
  if (varianteCourante(u, neuve) === v || typeof neuve !== 'object' || neuve === null) return neuve;
  for (const [cle, n] of champsDeclares(v.noeud) ?? []) {
    const champ = cle in neuve ? undefined : valeurNeuveDe(n, cat);
    const complete = champ === undefined ? undefined : { ...neuve, [cle]: champ };
    if (complete && varianteCourante(u, complete) === v) return complete;
  }
  return neuve;
}

/** Une valeur du choix de la variante d'une union : la clé et le libellé de la variante, la valeur qu'elle pose, et si
 *  elle est la courante. */
export interface ValeurDeVariante { cle: string; libelle: string; valeur: unknown; courante: boolean }

/** Les variantes à choisir de l'union du nœud (`unionDuNoeud`), de valeur actuelle `actuelle` : la courante
 *  (`varianteCourante`) posant l'actuelle, toute autre sa valeur neuve (`neuveDeLaVariante`) ; `undefined` hors d'une
 *  union dont chaque variante est nommée. */
export function variantesAChoisir(noeud: unknown, actuelle: unknown, cat: Catalogue = catalogueDuProcessus()): ValeurDeVariante[] | undefined {
  const u = unionDuNoeud(noeud, cat);
  if (!u) return undefined;
  const courante = varianteCourante(u, actuelle);
  const conditions = recastee(u);
  const neuves = conditions ? undefined : neuvesDeLUnion(u.noeud as object, [cat], () => u.variantes.map((v) => neuveDeLaVariante(u, v, undefined, cat)));
  return u.variantes.flatMap((v, rang) => {
    const valeur = v === courante ? actuelle : neuves ? neuves[rang] : neuveDeLaVariante(u, v, actuelle, cat);
    return conditions && valeur === undefined ? [] : [{ cle: v.cle, libelle: v.libelle, valeur, courante: v === courante }];
  });
}

/** L'union `u` est-elle celle d'une Condition, dont la valeur neuve de chaque variante enveloppe l'actuelle (`recast`) ? */
const recastee = (u: UnionDuNoeud): boolean => u.variantes.some((w) => classeDeProduit(w.noeud)?.role === `condition.${w.cle}`);

/** La valeur neuve de chaque variante, par rang, de l'union de nœud `noeud` hors d'une Condition (`recastee`), qui ne
 *  dépend pas de l'actuelle (`neuveDeLaVariante`), retenue par nœud et par catalogue. */
const neuvesDeLUnion = memoByRefDeps<object, unknown[]>();
