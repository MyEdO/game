/**
 * VALEURS NEUVES DE L'ATELIER (#3059) : l'op neuve d'un type (`newOp`), la formule d'une forme
 * (`formulaForShape`, `shapeOf`), l'effet neuf d'un type (`newEffect`), la valeur neuve d'un nœud de schéma
 * (`valeurNeuveDe`) et celle de chaque variante d'une union (`variantesAChoisir`). Fonctions pures, au noyau parce
 * qu'elles lisent le moteur et le modèle du monde
 * (`terrainsElectifs`, `EFFECT_HANDLERS`) : tout hôte crée le même brouillon d'atelier.
 */
import type { Formula } from '../engine/ops/formules';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { noeudTestNeuf, testANommer } from '../data/valeursNeuves';
import { effetDurableSchema } from '../data/schemas/grammaire/valeurs/enums';
import { type FormuleAuPeche } from '../data/schemas/grammaire/valeurs/formules';
import { opPsy } from '../engine/psych/opsPsy';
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
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { OP_DEFS, triggeredEffectSchema } from '../data/schemas/grammaire/mecanique/opsRecursives';
import { testFixeDEquipageSchema } from '../data/schemas/grammaire/mecanique/tests';
import { classeDeProduit } from '../data/schemas/grammaire/produits';
import { declarationDEnfants, ouverts } from '../data/schemas/grammaire/descente';
import { declarationDeFeuilleDId } from '../data/schemas/grammaire/ref';
import { CONDITION_TOUJOURS, recastSousCatalogue } from '../data/schemas/catalogue/valeursNeuves';
import { estObjet } from '../lib/objet.mjs';
import type { Condition } from '../engine/flowCore';
import { terrainsElectifs } from './monde/terrain';
import { memoByRefDeps } from './monde/sceneMemo';
import { EFFECT_HANDLERS } from './effets/effets';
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
 *  (`GameOpEditor.formule-totale.test.tsx`). */
export type FormulaShape =
  | 'lit' | 'bonus' | 'char' | 'dice' | 'times' | 'rolled' | 'indice' | 'pions' | 'ecartAvantage'
  | 'blessuresInfligees' | 'degatsDuCoup' | 'niDuSort' | 'blessuresMax' | 'blessuresRestantes' | 'misHorsDeCombat' | 'tailleDuNavire' | 'valeurCargaison' | 'bareme' | 'dr' | 'tire' | 'regle' | 'minimum' | 'tranches' | 'somme' | 'peche'
  | 'corruption' | 'mutations' | 'dosesDuJour' | 'paPortes' | 'paDuBouclier' | 'mouvement' | 'cransDeTaille' | 'competence' | 'niveauDeTalent' | 'tailleDuLieu' | 'presents' | 'mise' | 'standing' | 'etat' | 'surLaCible' | 'reserve';

/** Forme d'une `Formula` objet, par la clé qui la porte. */
export const FORME_DE_CLE: Readonly<Record<string, FormulaShape>> = {
  bonusOf: 'bonus', charOf: 'char', dice: 'dice', times: 'times', rolled: 'rolled', indiceOf: 'indice',
  stacks: 'pions', engagedAdvantageGap: 'ecartAvantage', woundsDealt: 'blessuresInfligees', degatsDuCoup: 'degatsDuCoup', niDuSort: 'niDuSort', blessuresMax: 'blessuresMax', blessuresRestantes: 'blessuresRestantes', misHorsDeCombat: 'misHorsDeCombat',
  tailleDuNavire: 'tailleDuNavire', valeurCargaison: 'valeurCargaison', bareme: 'bareme', dr: 'dr', tire: 'tire',
  rule: 'regle', reserve: 'reserve', minimum: 'minimum', parTranche: 'tranches', sum: 'somme', sinPoints: 'peche', corruption: 'corruption', mutations: 'mutations', dosesDuJour: 'dosesDuJour', paPortes: 'paPortes', paDuBouclier: 'paDuBouclier', movement: 'mouvement', cransSousLaTaille: 'cransDeTaille', skillOf: 'competence', niveauDuTalent: 'niveauDeTalent', tailleDuLieu: 'tailleDuLieu', presents: 'presents', mise: 'mise', standing: 'standing', etat: 'etat', surLaCible: 'surLaCible',
};

/** Termes CONSTANTS : leur forme est leur valeur, sans champ à saisir. */
const TERME_CONSTANT: Partial<Record<FormulaShape, FormuleAuPeche>> = {
  rolled: { rolled: true }, indice: { indiceOf: true }, pions: { stacks: 'self' }, ecartAvantage: { engagedAdvantageGap: true },
  blessuresInfligees: { woundsDealt: true }, degatsDuCoup: { degatsDuCoup: true }, niDuSort: { niDuSort: true }, blessuresMax: { blessuresMax: true }, blessuresRestantes: { blessuresRestantes: true }, misHorsDeCombat: { misHorsDeCombat: true }, tailleDuNavire: { tailleDuNavire: true },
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

/** Le Test neuf qu'une op éprouve sur `quoi`. */
const testNeuf = (quoi: { skill: { id: string } } | { characteristic: string }) => ({ ...quoi, difficulty: 'intermediaire' });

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
    case 'wounds': return { op: 'wounds', amount: 5 };
    case 'heal': return { op: 'heal', amount: 3 };
    case 'healCaster': return { op: 'healCaster', amount: 1 };
    case 'condition': return { op: 'condition', id: { id: '' }, value: 1 };
    case 'removeCondition': return { op: 'removeCondition' };
    case 'endPsych': return opPsy.fin('');
    case 'beginPsych': return opPsy.pose('');
    case 'bonusMod': return { op: 'bonusMod', characteristic: 'force', amount: 1 };
    case 'castingNumberMod': return { op: 'castingNumberMod', modificateur: { delta: -1, min: 0, source: { book: '', page: 1 } } };
    case 'multiplieLesSorts': return { op: 'multiplieLesSorts', axe: 'portee', facteur: 2 };
    case 'magieSure': return { op: 'magieSure', contre: 'interruption' };
    case 'imparfaiteMineureIgnoree': return { op: 'imparfaiteMineureIgnoree' };
    case 'dissipeParForceMentale': return { op: 'dissipeParForceMentale' };
    case 'dissipationSansPortee': return { op: 'dissipationSansPortee' };
    case 'imposeLeDe': return { op: 'imposeLeDe', de: 1, test: 'dissipation' };
    case 'maladresseEvitable': return { op: 'maladresseEvitable' };
    case 'ventsSurLesSorts': return { op: 'ventsSurLesSorts', radiusM: 10 };
    case 'blessuresContreDR': return { op: 'blessuresContreDR', plafond: 1 };
    case 'incomingSpellDRMod': return { op: 'incomingSpellDRMod', amount: -1 };
    case 'charMod': return { op: 'charMod', characteristic: 'force', mod: -10 };
    case 'ap': return { op: 'ap', amount: 1 };
    case 'testMod': return { op: 'testMod', amount: -10 };
    case 'ignoreStatePenalties': return { op: 'ignoreStatePenalties' };
    case 'freeReroll': return { op: 'freeReroll' };
    case 'critTwice': return { op: 'critTwice' };
    case 'gainResource': return { op: 'gainResource', resource: 'fortune', amount: 1 };
    case 'corruption': return { op: 'corruption', amount: 1 };
    case 'testDActivite': return { op: 'testDActivite', activite: { id: '' }, test: testANommer() };
    case 'quitterLeGroupe': return { op: 'quitterLeGroupe' };
    case 'perilDuBateau': return { op: 'perilDuBateau', abord: 'heurte' };
    case 'retirerLIvresse': return { op: 'retirerLIvresse' };
    case 'consacrerLeCorps': return { op: 'consacrerLeCorps', domain: { id: '' } };
    case 'sinMod': return { op: 'sinMod', amount: 1 };
    case 'teinter': return { op: 'teinter', slot: 'cheveux', couleur: { id: '' } };
    case 'oublierLesCauchemars': return { op: 'oublierLesCauchemars' };
    case 'penitenceAchevee': return { op: 'penitenceAchevee' };
    case 'augmentationsPerdues': return { op: 'augmentationsPerdues', skill: { id: '' } };
    case 'difficulteEnversLesFideles': return { op: 'difficulteEnversLesFideles', difficulty: 'intermediaire' };
    case 'corruptionExposure': return { op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' };
    case 'castPenalty': return { op: 'castPenalty', mod: -10 };
    case 'money': return { op: 'money', montant: { brass: 1 } };
    case 'modificateurDuMarche': return { op: 'modificateurDuMarche', disponibiliteNonExotique: true };
    case 'payerEnObjets': return { op: 'payerEnObjets', objet: { id: objetSeme(cat) }, count: 1 };
    case 'apporterDuFret': return { op: 'apporterDuFret', cargo: { id: marchandiseSemee(cat) ?? '' }, enc: 1 };
    case 'etapes': return { op: 'etapes', n: 1 };
    case 'echangerDuRavitaillement': return { op: 'echangerDuRavitaillement', n: 1 };
    case 'detruireDesStructures': return { op: 'detruireDesStructures', n: 1, sortes: [sorteSemee(cat) ?? ''] };
    case 'ravitaillementEnPlus': return { op: 'ravitaillementEnPlus', sortes: [sorteSemee(cat) ?? ''] };
    case 'sinistreDesCoques': return { op: 'sinistreDesCoques', chance: 50 };
    case 'annoncerLaRuine': return { op: 'annoncerLaRuine' };
    case 'bloquerLePort': return { op: 'bloquerLePort' };
    case 'renforcerLeGuet': return { op: 'renforcerLeGuet' };
    case 'lotsIllicites': return { op: 'lotsIllicites', devenir: 'saisis' };
    case 'cederLaCargaison': return { op: 'cederLaCargaison' };
    case 'jungleQuiAvance': return { op: 'jungleQuiAvance', deforestations: 1 };
    case 'defricher': return { op: 'defricher' };
    case 'deplacerCompagnie': return { op: 'deplacerCompagnie', vers: { lieu: { id: '' } } };
    case 'financerUneExpedition': return { op: 'financerUneExpedition', table: { id: '' }, bornes: { min: 1, max: 20 } };
    case 'retarderLOuvrage': return { op: 'retarderLOuvrage', pct: 50 };
    case 'recommencerLOuvrage': return { op: 'recommencerLOuvrage' };
    case 'avancerLOuvrage': return { op: 'avancerLOuvrage', dr: 1 };
    case 'commanderUnOuvrage': return {
      op: 'commanderUnOuvrage', facteurDeDelai: 1, qualities: [{ id: '' }],
      artisans: { savant: { profil: { id: '' }, carriere: { id: '' }, niveau: 1 }, artisan: { profil: { id: '' }, carriere: { id: '' }, niveau: 1 } },
    };
    case 'tirageCommun': return { op: 'tirageCommun', table: { id: collectionDuCatalogue('effectTables', cat)[0]?.id ?? '' } };
    case 'confisquer': return { op: 'confisquer' };
    case 'ecouler': return { op: 'ecouler', pct: 50 };
    case 'dette': return { op: 'dette', montant: 240 };
    case 'refuserLePret': return { op: 'refuserLePret', refus: 'interet' };
    case 'identiteDEmprunt': return { op: 'identiteDEmprunt', pourLaProchaineAventure: 'pendant' };
    case 'delit': return { op: 'delit', gravite: 'mineur' };
    case 'delitSolde': return { op: 'delitSolde', issue: 'acquitte' };
    case 'horsLaLoi': return { op: 'horsLaLoi' };
    case 'etablirUnContact': return { op: 'etablirUnContact', sortes: [contactSeme(cat) ?? ''] };
    case 'accorderUneAmbition': return { op: 'accorderUneAmbition', sortes: [sorteDAmbitionSemee(cat) ?? ''] };
    case 'accomplirUneAmbition': return { op: 'accomplirUneAmbition', sortes: [sorteDAmbitionSemee(cat) ?? ''] };
    case 'contactEvolue': return { op: 'contactEvolue', relation: 1 };
    case 'liberer': return { op: 'liberer' };
    case 'mandat': return { op: 'mandat', vivant: { brass: 240 } };
    case 'pister': return { op: 'pister' };
    case 'alliePerdu': return { op: 'alliePerdu' };
    case 'rumeur': return { op: 'rumeur' };
    case 'jaugeDeCampagne': return { op: 'jaugeDeCampagne', jauge: { id: jaugeDeCampagneSemee(cat)?.id ?? '' }, delta: 1 };
    case 'leverDesCompagnies': return { op: 'leverDesCompagnies', faction: { id: collectionDuCatalogue('factions', cat)[0]?.id ?? '' }, count: 1 };
    case 'rangeeDeTable': return { op: 'rangeeDeTable', table: { id: '' }, value: 1 };
    case 'emprisonner': return { op: 'emprisonner', geole: 'poste' };
    case 'poserDesQualites': return { op: 'poserDesQualites', qualities: [{ id: '' }] };
    case 'revelerLeDefaut': return { op: 'revelerLeDefaut', issue: 'dissipee' };
    case 'scheduleRespawn': return { op: 'scheduleRespawn', creature: { id: '' }, delayDays: 1 };
    case 'taillerLObjet': return { op: 'taillerLObjet', pour: 'moyenne' };
    case 'statusMod': return { op: 'statusMod', amount: 1 };
    case 'grantReverseToken': return { op: 'grantReverseToken' };
    case 'castWard': return { op: 'castWard', radiusM: 5, mod: 0 };
    case 'aura': return { op: 'aura', rangeChar: 'force-mentale', passive: [] };
    case 'inapercu': return { op: 'inapercu', forme: 'invisible' };
    case 'regardDepuis': return { op: 'regardDepuis', corps: 'lanceur' };
    case 'sensDeLaMagie': return { op: 'sensDeLaMagie', champs: ['magie'], test: testNeuf({ characteristic: 'initiative' }) };
    case 'percer': return { op: 'percer', quoi: ['invisible'] };
    case 'tempsSuspendu': return { op: 'tempsSuspendu' };
    case 'revele': return { op: 'revele' };
    case 'feuDuDecor': return { op: 'feuDuDecor', geste: 'allumer' };
    case 'agrandirLeDecor': return { op: 'agrandirLeDecor', facteur: 2 };
    case 'porteDuDecor': return { op: 'porteDuDecor', geste: 'deverrouiller' };
    case 'retirerDuJeu': return { op: 'retirerDuJeu', jusqua: 'finDuTour' };
    case 'detournerLeSort': return { op: 'detournerLeSort', par: 'auteur' };
    case 'deplacerLaZone': return { op: 'deplacerLaZone' };
    case 'reveler': return { op: 'reveler', quoi: 'personne', champs: ['corruption'] };
    case 'prixFeint': return { op: 'prixFeint', facteur: 2 };
    case 'horsDuMonde': return { op: 'horsDuMonde' };
    case 'prendreEnMain': return { op: 'prendreEnMain', cibleObjet: { dans: 'possessions' } };
    case 'poserLEtatDeLObjet': return { op: 'poserLEtatDeLObjet', etat: { id: '' } };
    case 'transformerLObjet': return { op: 'transformerLObjet', en: { memeObjet: true }, count: 2 };
    case 'vent': return { op: 'vent', cran: 1 };
    case 'tantQue': return { op: 'tantQue', when: { kind: 'pleinAir' }, passive: [] };
    case 'arrowWard': return { op: 'arrowWard' };
    // L'Indice naît à 1 : le 6 du Dôme est la valeur RAW de CE sort (`LDB 47 l.408`), pas un défaut de
    // l'op — et le Trait `protection` déclare son Indice sans valeur (`traits.json`, `indice.label`).
    // Aucune zone : elle vient de la ligne « Cible » du sort (ZdE), pas de l'op.
    case 'domeWard': return { op: 'domeWard', trait: { id: '', value: 1 } };
    case 'inattaquable': return { op: 'inattaquable', groupes: [''] };
    case 'ignorerLesRegles': return { op: 'ignorerLesRegles', regles: [''] };
    case 'taireLesMaux': return { op: 'taireLesMaux', maux: ['symptoms'] };
    case 'attackWardFM': return { op: 'attackWardFM', difficulty: 'intermediaire' };
    case 'plafondDActivites': return { op: 'plafondDActivites', n: 1 };
    case 'remiseEnPx': return { op: 'remiseEnPx', pct: 50, spells: true };
    case 'avantageCompte': return { op: 'avantageCompte', amount: 1 };
    case 'paliersDeCharge': return { op: 'paliersDeCharge', mod: 1 };
    case 'actionSupplementaire': return { op: 'actionSupplementaire', round: 1 };
    case 'grantWeapon': return { op: 'grantWeapon', label: '', damage: { bonusOf: 'force-mentale' } };
    case 'grantNaturalWeapon': return { op: 'grantNaturalWeapon', label: '', damage: 3 };
    case 'grantFreeAttack': return { op: 'grantFreeAttack', weapon: 'held', when: 'immediate' };
    case 'grantTrait': return { op: 'grantTrait', trait: { id: '' } };
    case 'indiceMod': return { op: 'indiceMod', trait: { id: '' }, amount: 1, durationRounds: 1 };
    case 'removeTrait': return { op: 'removeTrait', trait: { id: '' } };
    case 'lierLaBete': return { op: 'lierLaBete', trait: { id: '' } };
    case 'naitreLeFamilier': return { op: 'naitreLeFamilier' };
    case 'desapprendreLeTrait': return { op: 'desapprendreLeTrait', trait: { id: '' } };
    case 'grantPsychTrait': return opPsy.octroi('');
    case 'removePsychTrait': return opPsy.retrait();
    case 'grantTalent': return { op: 'grantTalent', talent: { id: '' } };
    case 'effetsDeclenches': return { op: 'effetsDeclenches', effects: [sansReferenceElue(triggeredEffectSchema, valeurNeuveDe(triggeredEffectSchema, cat))] };
    case 'suppressTalents': return { op: 'suppressTalents', talents: [{ id: '' }], durationDays: 1 };
    case 'regainDeFortune': return { op: 'regainDeFortune', plafond: 0, jusqua: 'intermedeOuTrahison' };
    case 'fortuneCorruptrice': return { op: 'fortuneCorruptrice' };
    case 'oublierLeSort': return { op: 'oublierLeSort' };
    case 'retenirLeSort': return { op: 'retenirLeSort' };
    case 'incomingTestMod': return { op: 'incomingTestMod', skills: [{ id: '' }], amount: -10 };
    case 'sentinelle': return { op: 'sentinelle', skill: { id: '' }, value: 50, tailleMin: 'petite' };
    case 'sortDeLOccupant': return { op: 'sortDeLOccupant', value: 50, parmi: [{ spell: { id: '' }, target: 'adversaire' }] };
    case 'immunitePsy': return { op: 'immunitePsy', psychTypes: [''] };
    case 'peurInspiree': return { op: 'peurInspiree', indice: 1, creatures: [''] };
    case 'initiativeContre': return { op: 'initiativeContre', groupe: { id: '' }, amount: 10 };
    case 'tailleEnForceOpposee': return { op: 'tailleEnForceOpposee', crans: 1 };
    case 'deitySkillMod': return { op: 'deitySkillMod', pick: 'all', mod: -10, durationHours: 1 };
    case 'deityBan': return { op: 'deityBan', durationDays: 1 };
    case 'prayerForAction': return { op: 'prayerForAction', durationRounds: 1 };
    case 'grantCareerSkill': return { op: 'grantCareerSkill', skill: { id: '' } };
    case 'grantCareerTalent': return { op: 'grantCareerTalent', talent: { id: '' } };
    case 'ouvrirDesTalents': return { op: 'ouvrirDesTalents', talents: [{ id: '' }], pxParConnu: 100, inclus: 1 };
    case 'augmentWeapon': return { op: 'augmentWeapon' };
    case 'cureDisease': return { op: 'cureDisease', count: 1 };
    case 'reduceDiseaseDays': return { op: 'reduceDiseaseDays', jours: 1 };
    case 'diseaseTestMod': return { op: 'diseaseTestMod', amount: 10 };
    case 'suppressSymptom': return { op: 'suppressSymptom', symptom: { id: '' } };
    case 'remedeDeMaladie': return { op: 'remedeDeMaladie', disease: { id: '' }, evite: 'prolongation' };
    case 'muerLaMaladie': return { op: 'muerLaMaladie', disease: { id: '' }, into: { id: '' } };
    case 'suspendreLObjet': return { op: 'suspendreLObjet', origine: { id: '' } };
    case 'piecesMaintenues': return { op: 'piecesMaintenues', enc: 1 };
    case 'facteurDeTemps': return { op: 'facteurDeTemps', de: 'vivres', facteur: 2 };
    case 'sonEtouffe': return { op: 'sonEtouffe', sens: 'interieur' };
    case 'defenseParCaracteristique': return { op: 'defenseParCaracteristique', characteristic: 'force-mentale', contre: [{ id: '' }] };
    case 'amplifieLesLumieres': return { op: 'amplifieLesLumieres', radiusM: 10, plusM: 2 };
    case 'porteeDeVoix': return { op: 'porteeDeVoix', facteur: 2 };
    case 'porteeDuLien': return { op: 'porteeDuLien', metres: 10 };
    case 'sansVoix': return { op: 'sansVoix' };
    case 'etatRetenu': return { op: 'etatRetenu', etat: { id: '' } };
    case 'gesteOffert': return { op: 'gesteOffert', minutes: 10, flow: noeudTestNeuf() };
    case 'manoeuvreOfferte': return { op: 'manoeuvreOfferte', manoeuvre: { id: '' }, flow: noeudTestNeuf() };
    case 'prolongerLEffet': return { op: 'prolongerLEffet', origine: { id: '' }, heures: 1 };
    case 'gardeDesCommandements': return { op: 'gardeDesCommandements', flow: noeudTestNeuf() };
    case 'fermerLeGesteOffert': return { op: 'fermerLeGesteOffert' };
    case 'aggravateSymptom': return { op: 'aggravateSymptom', symptom: { id: '' }, gravite: 'grave' };
    case 'attenuateSymptom': return { op: 'attenuateSymptom', disease: { id: '' }, symptom: { id: '' } };
    case 'grantSymptom': return { op: 'grantSymptom', symptom: { id: '' } };
    case 'testDAgir': return { op: 'testDAgir', test: testANommer() };
    case 'delayed': return { op: 'delayed', afterHours: 1, ops: [] };
    case 'preventInfection': return { op: 'preventInfection' };
    case 'convalescenceAbregee': return { op: 'convalescenceAbregee', lesions: ['fracture'], jours: 1 };
    case 'guerisonDuJour': return { op: 'guerisonDuJour', repos: true };
    case 'aideMedicale': return { op: 'aideMedicale' };
    case 'toilette': return { op: 'toilette' };
    case 'nourrir': return { op: 'nourrir' };
    case 'blessureCritique': return { op: 'blessureCritique', lieu: 'jambe' };
    case 'fracturer': return { op: 'fracturer', gravite: 'mineur' };
    case 'ouvrageEnCours': return { op: 'ouvrageEnCours', rouvre: true };
    case 'abregerLaFracture': return { op: 'abregerLaFracture', dice: { n: 1, sides: 10 } };
    case 'dissiper': return { op: 'dissiper', spells: 'tous' };
    case 'phenomene': return { op: 'phenomene', pose: { id: '' } };
    case 'cureCriticalWound': return { op: 'cureCriticalWound', count: 1 };
    case 'poserLaSequelle': return { op: 'poserLaSequelle', trauma: { id: '' } };
    case 'amputer': return { op: 'amputer', sequels: [] };
    case 'suppressPsych': return { op: 'suppressPsych' };
    case 'suffocate': return { op: 'suffocate' };
    case 'noBreath': return { op: 'noBreath' };
    case 'noHunger': return { op: 'noHunger' };
    case 'subsisterAvecPeu': return { op: 'subsisterAvecPeu' };
    case 'nourriParLeFourrage': return { op: 'nourriParLeFourrage' };
    case 'competenceALaPlace': return { op: 'competenceALaPlace', skill: { id: '' }, tests: [{ skill: { id: '' } }] };
    case 'assistance': return { op: 'assistance', tests: [{ skill: { id: '' } }] };
    case 'nourrirLesSiens': return { op: 'nourrirLesSiens', autres: 1, milieux: [''], outils: [''] };
    case 'weatherWard': return { op: 'weatherWard' };
    case 'assiseFerme': return { op: 'assiseFerme' };
    case 'deathWard': return { op: 'deathWard' };
    case 'disponibiliteAuTroc': return { op: 'disponibiliteAuTroc', crans: -1 };
    case 'poserLEtatDuLieu': return { op: 'poserLEtatDuLieu', etatDuLieu: 'garantie', duration: { n: 1, unite: 'saisons' } };
    case 'concevoir': return { op: 'concevoir' };
    case 'reportDesBlessures': return { op: 'reportDesBlessures' };
    case 'aLAutreEnSelle': return { op: 'aLAutreEnSelle', who: 'cavalier', flow: { kind: 'sequence', etapes: [] } };
    case 'desarconner': return { op: 'desarconner' };
    case 'critiqueFatal': return { op: 'critiqueFatal' };
    case 'soulever': return { op: 'soulever', metres: 2 };
    case 'sansDefense': return { op: 'sansDefense' };
    case 'conditionWard': return { op: 'conditionWard', etats: [''] };
    case 'sequelleRefusee': return { op: 'sequelleRefusee', traumas: [''] };
    case 'caracteristiqueNulle': return { op: 'caracteristiqueNulle', characteristic: 'dexterite' };
    case 'coupsDetournes': return { op: 'coupsDetournes', de: 'corps', vers: 'tete' };
    case 'localisationAbsente': return { op: 'localisationAbsente', localisations: ['tete'] };
    case 'damageArmour': return { op: 'damageArmour', matiere: 'cuir' };
    case 'echecDExposition': return { op: 'echecDExposition', volet: 'froid' };
    case 'damageWornGear': return { op: 'damageWornGear' };
    case 'reduceToZero': return { op: 'reduceToZero' };
    case 'banish': return { op: 'banish' };
    case 'kill': return { op: 'kill' };
    case 'ranimer': return { op: 'ranimer', depuis: { minutes: 1 }, blessures: 1 };
    case 'martyr': return { op: 'martyr', ajoutAuBE: { bonusOf: 'endurance' } };
    case 'giveTrapping': return { op: 'giveTrapping' };
    case 'perRound': return { op: 'perRound', ops: [] };
    case 'oups': return { op: 'oups' };
    case 'incantationImparfaite': return { op: 'incantationImparfaite', gravite: 'mineure' };
    case 'donnerUnOrdre': return { op: 'donnerUnOrdre' };
    case 'summon': return { op: 'summon', creature: { id: '' }, count: 1, camp: 'lanceur' };
    case 'zone': return { op: 'zone', shape: 'disc', radiusM: { bonusOf: 'force-mentale' } };
    case 'avancerLaCoque': return { op: 'avancerLaCoque' };
    case 'conduire': return { op: 'conduire', virage: 90 };
    case 'subirUnProbleme': return { op: 'subirUnProbleme', tirage: true };
    case 'push': return { op: 'push', metres: { bonusOf: 'force-mentale' } };
    case 'teleport': return { op: 'teleport', metres: { bonusOf: 'force-mentale' } };
    case 'gainFocus': return { op: 'gainFocus', amount: 1 };
    case 'frappeEnDernier': return { op: 'frappeEnDernier', tantQue: { id: '' }, drAdverse: 1 };
    case 'chain': return { op: 'chain', when: { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '<=', value: 0 }, maxBounces: { bonusOf: 'force-mentale' }, hopM: { bonusOf: 'force-mentale' } };
    case 'polymorph': return { op: 'polymorph', creatures: [''], remplace: ['force', 'endurance', 'agilite', 'dexterite'] };
    case 'transform': return { op: 'transform', tag: 'forme', ops: [] };
    case 'endTransform': return { op: 'endTransform', tag: 'forme' };
    case 'lifeSteal': return { op: 'lifeSteal', num: 1, den: 2, round: 'floor' };
    case 'light': return { op: 'light', radiusM: 10 };
    case 'altitude': return { op: 'altitude', m: 2 };
    case 'visionNocturne': return { op: 'visionNocturne', rangeM: 20, extensionM: 20 };
    case 'visionLointaine': return { op: 'visionLointaine', rangeM: 2400 };
    case 'traverserLesObstacles': return { op: 'traverserLesObstacles' };
    case 'ralentitLAssaut': return { op: 'ralentitLAssaut', metres: 4 };
    case 'invisibleJusquAuTir': return { op: 'invisibleJusquAuTir' };
    case 'testInterdit': return { op: 'testInterdit', skill: { id: '' } };
    case 'demasquerLeFaux': return { op: 'demasquerLeFaux' };
    case 'serrureDuGraveur': return { op: 'serrureDuGraveur' };
    case 'chatieLesProfanateurs': return { op: 'chatieLesProfanateurs', etat: { id: '' }, domain: { id: '' } };
    case 'skillMod': return { op: 'skillMod', skill: { id: '' }, mod: -10 };
    case 'skillDRBonus': return { op: 'skillDRBonus', skill: { id: '' }, bonus: 1 };
    case 'charDRBonus': return { op: 'charDRBonus', characteristic: 'sociabilite', bonus: 1 };
    case 'crewTestMod': return { op: 'crewTestMod', mod: 10 };
    case 'fall': return { op: 'fall', hauteur: { table: { id: '' } } };
    case 'moveScale': return { op: 'moveScale', num: 1, den: 2 };
    case 'remonterEnSurface': return { op: 'remonterEnSurface' };
    case 'fuiteDeCargaison': return { op: 'fuiteDeCargaison', encParRound: 1 };
    case 'plafondDeVol': return { op: 'plafondDeVol', num: 1, den: 4 };
    case 'moveMod': return { op: 'moveMod', mod: -1 };
    case 'jaugeSurete': return { op: 'jaugeSurete', jauge: { id: '' }, amount: -1 };
    // Terrain d'ÉLECTION : le SENS de l'op est « hors de l'élément où l'on se meut », donc le premier
    // terrain NON franchissable à pied du registre — dérivé du dataset, jamais un id récité.
    case 'offTerrainMod': return { op: 'offTerrainMod', terrain: { id: terrainDElectionParDefaut(cat) }, mSet: 1, testDR: -2 };
    case 'etatTenace': return { op: 'etatTenace', etat: { id: '' } };
    case 'marcheSousEtat': return { op: 'marcheSousEtat', etat: { id: '' } };
    case 'esquiveInterdite': return { op: 'esquiveInterdite' };
    case 'competenceAuChoix': return { op: 'competenceAuChoix', skills: [''], effet: effetDurableSchema.options[0] };
    case 'statutDouble': return { op: 'statutDouble' };
    case 'disponibilite': return { op: 'disponibilite', mod: 10 };
    case 'reussiteDOffice': return { op: 'reussiteDOffice', skills: [''] };
    case 'decalageDeMeteo': return { op: 'decalageDeMeteo', mod: 1 };
    case 'decalageDeSite': return { op: 'decalageDeSite', mod: 10 };
    case 'determinationAuTestEtendu': return { op: 'determinationAuTestEtendu' };
    case 'statutAuxTests': return { op: 'statutAuxTests', skills: [''], echelons: 1 };
    case 'issueDeSeance': return { op: 'issueDeSeance', issues: ['reussite'], moment: 'avantLeJet', contexte: 'psych' };
    case 'traitSuspendu': return { op: 'traitSuspendu', trait: { id: '' } };
    case 'issueDuTest': return { op: 'issueDuTest', plancher: 0 };
    case 'deuxJets': return { op: 'deuxJets' };
    case 'severiteSubie': return { op: 'severiteSubie', amount: 10 };
    case 'psychDevient': return { op: 'psychDevient', de: { id: '' }, vers: { id: '' } };
    case 'fuiteSansRiposte': return { op: 'fuiteSansRiposte' };
    case 'retraitDiffere': return { op: 'retraitDiffere', etat: { id: '' } };
    case 'gainMultiplie': return { op: 'gainMultiplie', etat: { id: '' }, facteur: 2 };
    case 'relanceImposee': return { op: 'relanceImposee' };
    case 'reserveDeChance': return { op: 'reserveDeChance', partage: 'commune' };
    case 'reserveFermee': return { op: 'reserveFermee', reserve: 'fortune' };
    case 'restriction': return { op: 'restriction', gating: { movement: 'half' } };
    case 'tourImpose': return { op: 'tourImpose', geste: 'errer' };
    case 'allegeance': return { op: 'allegeance', conduite: 'lanceur' };
    case 'detourneDeLAuteur': return { op: 'detourneDeLAuteur' };
    case 'jetDeTraitDivise': return { op: 'jetDeTraitDivise', trait: { id: '' }, parTranche: 2 };
    case 'desertionALaRelache': return { op: 'desertionALaRelache', seuil: 1 };
    case 'refusDeServir': return { op: 'refusDeServir', postes: ['milice'] };
    case 'attrMod': return { op: 'attrMod', attr: 'fortune', mod: 1 };
    case 'maxWeaponHands': return { op: 'maxWeaponHands', hands: 1 };
    case 'detruireLObjet': return { op: 'detruireLObjet', vise: 'armeVisee' };
    case 'planterLeBouclier': return { op: 'planterLeBouclier', actions: 1, qualities: [{ id: '' }] };
    case 'disarm': return { op: 'disarm' };
    case 'handGate': return { op: 'handGate', tantQue: { id: '' } };
    case 'senseLoss': return { op: 'senseLoss', sense: 'vue' };
    case 'loseTurn': return { op: 'loseTurn' };
    case 'removeShipPoste': return { op: 'removeShipPoste', familles: ['canon'] };
    case 'weaponRollMod': return { op: 'weaponRollMod', phase: 'attaque', drMod: -1 };
    case 'weaponDamageMod': return { op: 'weaponDamageMod', mode: 'maxUnits' };
    case 'armourPierce': return { op: 'armourPierce', amount: 1 };
    case 'parerLesTirs': return { op: 'parerLesTirs' };
    case 'multiplieLesBlessures': return { op: 'multiplieLesBlessures', facteur: 2 };
    case 'confereDesQualites': return { op: 'confereDesQualites', qualities: [{ id: '' }] };
    case 'critOnRoll': return { op: 'critOnRoll', mod: 10, equals: 0 };
    case 'spendAdvantage': return { op: 'spendAdvantage', amount: 1 };
    case 'rollThreshold': return { op: 'rollThreshold', sides: 10, seuils: [] };
    case 'rollTable': return { op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [] }] };
    // L'op nomme la maladie qu'elle contracte.
    case 'contractDisease': return { op: 'contractDisease', disease: { id: '' } };
    case 'rollMutation': return { op: 'rollMutation', table: { id: '' } };
    case 'narrative': return { op: 'narrative', texte: '' };
    case 'jauge': return { op: 'jauge', jauge: { id: '' }, delta: { sign: 1, dice: { n: 1, sides: 10 } } };
    case 'shipCritical': return { op: 'shipCritical', localisation: 'aleatoire', count: 1 };
    case 'navireMod': return { op: 'navireMod', m: -1, jusqua: 'carenage' };
    case 'testEtenduDeChacun': return { op: 'testEtenduDeChacun', ...testNeuf({ characteristic: 'force' }), label: 'Test étendu', drCible: 10, stake: { key: { dataset: 'flux', kind: 'test-etendu' } }, maladresse: [{ op: 'wounds', amount: 1 }] };
    case 'testEtenduEnRoute': return { op: 'testEtenduEnRoute', ...testNeuf({ characteristic: 'force' }), label: 'Test étendu', drCible: 10, stake: { key: { dataset: 'flux', kind: 'test-etendu' } }, reussite: { kind: 'sequence', etapes: [] } };
    case 'enfoncerEnRoute': return { op: 'enfoncerEnRoute', label: 'Porte', doorBE: 3, doorB: 10, reussite: { kind: 'sequence', etapes: [] } };
    case 'cederUneBete': return { op: 'cederUneBete', taille: 'moyenne', sinon: { kind: 'sequence', etapes: [] } };
    case 'meteoImposee': return { op: 'meteoImposee', jours: { dice: { n: 1, sides: 10 } }, meteo: { vent: { id: 'calme-plat' } } };
    case 'cargaison': return { op: 'cargaison', enc: { dice: { n: 1, sides: 100 } } };
    case 'provisions': {
      const vivresDeCale = cat['sea-navigation.json']?.longsVoyages.vivresDeCale;
      return { op: 'provisions', jours: { dice: { n: 1, sides: 10 } }, vivre: { id: vivresDeCale?.[0]?.id ?? '' } };
    }
    case 'equipage': return { op: 'equipage', delta: 1 };
    case 'perilDeMer': return { op: 'perilDeMer', collision: { id: '' } };
    case 'navireHostile': return { op: 'navireHostile', navire: { id: '' }, crew: { id: '', count: 1 } };
    case 'commission': return { op: 'commission', montant: { brass: 48000 } };
    case 'constructeurDEscale': return { op: 'constructeurDEscale', value: 68, duration: { dice: { n: 1, sides: 10 } } };
    // L'op exige l'une de ses deux variations (`pct` ou `standing`) : la neuve naît par la première.
    case 'revenusDIntermede': return { op: 'revenusDIntermede', pct: -10 };
    case 'statutDeSource': return { op: 'statutDeSource', standing: 1, jusqua: 'cloture' };
    case 'suiteDEvenement': return { op: 'suiteDEvenement', rangee: rangeeSemee(cat) ?? '', moment: 'interludeSuivant' };
    case 'suiteLevee': return { op: 'suiteLevee', rangee: rangeeSemee(cat) ?? '' };
    case 'marquer': return { op: 'marquer', sorte: { id: marqueSemee(cat)?.sorte ?? '' }, marque: marqueSemee(cat)?.marque ?? '' };
    case 'demarquer': return { op: 'demarquer', sorte: { id: marqueSemee(cat)?.sorte ?? '' }, marques: [marqueSemee(cat)?.marque ?? ''] };
    case 'mettreAuTravail': return { op: 'mettreAuTravail', etablissement: { lieu: { id: '' } } };
    case 'rivalite': return { op: 'rivalite', geste: 'ouvrir' };
    case 'adherer': return { op: 'adherer', sorte: { id: sorteAQuotaSemee(cat) ?? '' } };
    case 'abandonnerLAmbition': return { op: 'abandonnerLAmbition', sorte: { id: '' } };
    case 'quotaAcquitte': return { op: 'quotaAcquitte', sorte: { id: sorteAQuotaSemee(cat) ?? '' } };
    // L'op exige l'un de ses effets : la neuve naît par le premier, `mod`.
    case 'modificateurDActivite': return { op: 'modificateurDActivite', activites: [''], mod: 10 };
    case 'coutDActivite': return { op: 'coutDActivite', activites: [''], delta: 1 };
    case 'activiteOfferte': return { op: 'activiteOfferte', activites: [''] };
    case 'tirageDeDivinite': return { op: 'tirageDeDivinite', dieux: [''], ops: [] };
    case 'parChance': return { op: 'parChance', chance: 10, ops: [] };
    case 'localisationVisee': return { op: 'localisationVisee', cibleDuSort: true };
    case 'relanceTenue': return { op: 'relanceTenue', jets: ['attaque'] };
    case 'fouleComptee': return { op: 'fouleComptee', isole: true };
    case 'drDeFocalisationDouble': return { op: 'drDeFocalisationDouble', domains: [''] };
    case 'partagerLesTraitsPsy': return { op: 'partagerLesTraitsPsy' };
    case 'perdreUnAcquis': return { op: 'perdreUnAcquis', parmi: ['talent'], auHasard: true };
    case 'copierCaracteristique': return { op: 'copierCaracteristique', characteristics: ['force'] };
    case 'entrerEnCarriere': return { op: 'entrerEnCarriere', carrieres: [''] };
    case 'ouvrirLePassage': return { op: 'ouvrirLePassage' };
    case 'reparerUnObjet': return { op: 'reparerUnObjet', quality: { id: '' } };
    case 'argentParEchelon': return { op: 'argentParEchelon', parEchelon: [{ echelon: 'bronze', montant: { brass: 1 } }] };
    case 'faveurAcquittee': return { op: 'faveurAcquittee', niveaux: ['majeure'] };
    case 'depotsRestreints': return { op: 'depotsRestreints', genres: ['planque'] };
    case 'rationsDEscale': return { op: 'rationsDEscale', montant: { brass: 3 } };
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
    default: {
      if (!Object.prototype.hasOwnProperty.call(OP_DEFS, op)) throw new Error(`newOp : op inconnue de OP_DEFS (${op})`);
      const payload = OP_DEFS[op];
      const brouillon = sansReferenceElue(payload, valeurNeuveDe(payload, cat));
      if (!estObjet(brouillon)) throw new Error(`newOp : l’op « ${op} » attend un brouillon objet.`);
      return brouillon;
    }
  }
}

/** Effet par défaut d'un type — délégué à la FABRIQUE du registre (`EFFECT_HANDLERS[t].make`). */
export function newEffect(type: Effect['type'], cat: Catalogue = catalogueDuProcessus()): Effect {
  return EFFECT_HANDLERS[type].make(cat);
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
