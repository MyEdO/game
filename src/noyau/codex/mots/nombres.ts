/** Les nombres du Codex en mots : formules, montants, valeurs au DR. */
import type { Formula, PerSL } from '../../../engine/ops/formules';
import { type Catalogue, entreeDe, regle } from '../../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import { deElide, pluriel, t } from '../../../i18n';
import { INDICE_TEMPLATE } from '../../../engine/indiceDeLInstance';
import { CHAR_LABELS } from '../../../engine/types';
import { estAuDR } from '../../../engine/formule';
import { formatDice } from '../../../engine/dice';
import { libelleDElan } from '../../../engine/elan';
import { refLabel } from '../../../data/schemas/catalogue/libelles';
import { libelleDeValeur } from '../../../data/schemas/grammaire/meta';
import { posteDeRecompenseSchema } from '../../../data/schemas/grammaire/valeurs/formules';
import type { GameOp } from '../../../data/schemas/grammaire/mecanique/typesDesOps';
import type { DimensionAuDR, FormuleParDR } from '../../../data/schemas/grammaire/mecanique/valeursDOp';
import { avecSigne } from '../../../lib/avecSigne';
import { formatMoney, fromBrass } from '../../../engine/money';
import { jaugeDuCatalogue, palierDeLaJauge } from '../../../engine/jauges';
import { sizeCategorySchema } from '../../../data/schemas/grammaire/valeurs/profil';

export function assertNever(x: never): never {
  throw new Error(`humanize: cas non couvert — ${JSON.stringify(x)}`);
}

// ---------------------------------------------------------------------------
// Formule
// ---------------------------------------------------------------------------

/** Quantité (`Formula`) en toutes lettres — « le Bonus de Force Mentale », « 1d10+2 », « le résultat du dé ».
 *  Une règle optionnelle NUMÉRIQUE (`kind: 'param'`) s'y lit à sa VALEUR courante, la règle nommée :
 *  le joueur lit une quantité, pas une indirection. */
export function humanizeFormula(f: Formula, cat: Catalogue = catalogueDuProcessus()): string {
  return formuleEnMots(f, null, cat);
}

/** « de » + une formule humanisée, AVEC la contraction française : `de le` → `du`, `de les` → `des`
 *  (`de la`/`de l'` restent). Une formule se NOMME (« le Bonus de Force Mentale », « la Sociabilité ») :
 *  la coller derrière un « de » nu rendait « dans un rayon de le Bonus… ». SITE UNIQUE de cette
 *  contraction — toute phrase qui pose une quantité derrière « de » passe par ici. PURE. */
export function deFormule(f: Formula, cat: Catalogue = catalogueDuProcessus()): string {
  const mots = humanizeFormula(f, cat);
  if (mots.startsWith('le ')) return t('codex.de.le', { reste: mots.slice(3) });
  if (mots.startsWith('les ')) return t('codex.de.les', { reste: mots.slice(4) });
  return t('codex.de', { mots });
}

/** Accord d'un compte, chiffré ou écrit en chiffres, par `pluriel` ; toute autre quantité (dé, bonus…) s'accorde au pluriel,
 *  jamais garantie « un » à l'affichage. */
export const plural = (n: unknown, singular: string, pluralForm: string): string => (Number.isNaN(Number(n)) || pluriel(Number(n)) ? pluralForm : singular);

/** La MÊME quantité, mais la note de règle SORTIE du nombre — pour les phrases où une UNITÉ suit le
 *  nombre (« 12 sou(s) de cuivre », « 5 minute(s) ») : la note se pose APRÈS l'unité, jamais entre. */
export function humanizeQuantite(f: Formula, cat: Catalogue = catalogueDuProcessus()): { valeur: string; note: string } {
  const regles: string[] = [];
  const valeur = formuleEnMots(f, regles, cat);
  const note = regles.length
    ? ` ${t(regles.length > 1 ? 'codex.note.regles' : 'codex.note.regle', { regles: regles.map((nom) => t('codex.guillemets', { nom })).join(', ') })}`
    : '';
  return { valeur, note };
}

/** Traversal UNIQUE des deux rendus. `regles` non nul = les règles numériques rencontrées y sont
 *  COLLECTÉES (le nombre s'imprime nu) ; nul = chacune se nomme sur place. PURE. */
function formuleEnMots(f: Formula, regles: string[] | null, cat: Catalogue): string {
  if (typeof f === 'number') return String(f);
  // Placeholder RUNTIME baké (`INDICE_TEMPLATE` — Redoutable ZI, substitué à l'attache) qui peut atteindre
  // l'affichage : jamais un objet Formula, donc gardé AVANT les `in` (mirroir de `resolveFormula`).
  if (typeof f !== 'object' || f === null) return String(f) === INDICE_TEMPLATE ? t('codex.f.indice') : String(f);
  if ('sinPoints' in f) return t('codex.miscast.sinPoints');
  if ('bonusOf' in f) return t('codex.f.bonusOf', { car: deElide(CHAR_LABELS[f.bonusOf]) });
  if ('charOf' in f) return t('codex.f.charOf', { car: CHAR_LABELS[f.charOf] });
  if ('dice' in f) return estAuDR(f.dice) ? t('codex.f.desAuDR', { faces: f.dice.sides }) : f.dice.relanceAuMax ? t('codex.f.deRelance', { de: formatDice(f.dice), max: f.dice.sides }) : formatDice(f.dice);
  if ('rolled' in f) return t('codex.f.rolled');
  if ('indiceOf' in f) return t('codex.f.indiceOf');
  if ('stacks' in f) return t('codex.f.stacks');
  if ('engagedAdvantageGap' in f) return libelleDElan('formuleEcartEngage', undefined, cat);
  if ('woundsDealt' in f) return t('codex.f.woundsDealt');
  if ('degatsDuCoup' in f) return t('codex.f.degatsDuCoup');
  if ('blessuresMax' in f) return t('codex.f.blessuresMax');
  if ('blessuresRestantes' in f) return t('codex.f.blessuresRestantes');
  if ('corruption' in f) return t('codex.f.corruption');
  if ('mutations' in f) return t('codex.f.mutations');
  if ('dosesDuJour' in f) return t('codex.f.dosesDuJour', { objet: refLabel('trappings', f.dosesDuJour, undefined, cat) });
  if ('paPortes' in f) return t('codex.f.paPortes');
  if ('paDuBouclier' in f) return t('codex.f.paDuBouclier');
  if ('movement' in f) return t('codex.f.mouvement');
  if ('cransSousLaTaille' in f) return t('codex.f.cransSousLaTaille', { taille: libelleDeValeur(sizeCategorySchema, f.cransSousLaTaille) });
  if ('skillOf' in f) return t('codex.f.skillOf', { nom: refLabel('skills', f.skillOf, undefined, cat) });
  if ('niveauDuTalent' in f) return t('codex.f.niveauDuTalent', { talent: refLabel('talents', f.niveauDuTalent, undefined, cat) });
  if ('tailleDuLieu' in f) return t('codex.f.tailleDuLieu');
  if ('presents' in f) return t('codex.f.presents', { rayon: formuleEnMots(f.presents.radiusM, regles, cat) });
  if ('mise' in f) return t('codex.f.mise');
  if ('reserve' in f) return t(`codex.f.reserve.${f.reserve}`);
  if ('standing' in f) return t('codex.f.standing');
  if ('etat' in f) return t('codex.f.condition', { etat: refLabel('etats', { id: f.etat }, undefined, cat) });
  if ('surLaCible' in f) return t('codex.f.surLaCible', { valeur: formuleEnMots(f.surLaCible, regles, cat) });
  if ('misHorsDeCombat' in f) return f.victime === undefined ? t('codex.f.misHorsDeCombat') : t('codex.f.misHorsDeCombat.victime', { victime: f.victime });
  if ('tailleDuNavire' in f) return t('codex.f.tailleDuNavire');
  if ('valeurCargaison' in f) return t(f.valeurCargaison === 'illicite' ? 'codex.f.valeurCargaison.illicite' : 'codex.f.valeurCargaison');
  if ('bareme' in f) {
    const poste = libelleDeValeur(posteDeRecompenseSchema, f.bareme);
    return f.value === undefined ? t('codex.f.bareme', { poste }) : t('codex.f.bareme.valeur', { poste, valeur: f.value });
  }
  if ('dr' in f) return t(f.dr === true ? 'codex.f.sl' : f.dr === 'auteur' ? 'codex.f.slAuteur' : f.dr === 'option' ? 'codex.f.slOption' : 'codex.f.slIncantation');
  if ('tire' in f) return f.de === undefined ? t('codex.f.tire', { nom: f.tire }) : t('codex.f.tire.de', { de: formuleEnMots(f.de, regles, cat), nom: f.tire });
  // Un brouillon peut porter un id inconnu. Seule une règle numérique a une valeur à afficher.
  if ('rule' in f) {
    const def = entreeDe('reglesOptionnelles', f.rule, cat);
    const valeur = def?.kind === 'param' ? regle(f.rule, cat) : undefined;
    if (def?.kind !== 'param' || typeof valeur !== 'number') return t('codex.f.regle', { regle: def?.label ?? f.rule });
    if (regles) {
      if (!regles.includes(def.label)) regles.push(def.label);
      return String(valeur);
    }
    return t('codex.f.regleValeur', { valeur, regle: def.label });
  }
  if ('minimum' in f) return t('codex.f.minimum', { valeur: formuleEnMots(f.of, regles, cat), min: f.minimum });
  if ('parTranche' in f) return t('codex.f.parTranche', { tranche: f.parTranche, valeur: formuleEnMots(f.of, regles, cat) });
  if ('sum' in f) return f.sum.map((t) => formuleEnMots(t, regles, cat)).join(' + ');
  // Le FACTEUR est une `Formula` comme le multiplicande (`formulaSchema`, grammaire/valeurs/formules.ts) :
  // il s'humanise, il ne s'interpole pas — sans quoi « × { dr: true } » s'imprime « × [object Object] ».
  if ('times' in f) return `${formuleEnMots(f.times.of, regles, cat)} × ${formuleEnMots(f.times.facteur, regles, cat)}`;
  return assertNever(f);
}

/** La quantité est-elle un DÉBIT ? Un littéral négatif, ou un produit dont le nombre de facteurs
 *  négatifs est impair. Sert aux ops à DOUBLE SENS (`money`) : le sens se DIT (« perd »), il ne
 *  s'imprime pas en « × -1 » à l'écran. PURE. */
export function estDebit(f: Formula): boolean {
  if (typeof f === 'number') return f < 0;
  if (typeof f !== 'object' || f === null) return false;
  if ('times' in f) return estDebit(f.times.of) !== estDebit(f.times.facteur);
  return false;
}

/** La MÊME quantité, privée de son signe et de ses facteurs unitaires — ce qu'on imprime une fois le
 *  sens dit par ailleurs (« perd LA RÈGLE … », jamais « perd LA RÈGLE … × -1 »). PURE. */
export function sansSigne(f: Formula): Formula {
  if (typeof f === 'number') return Math.abs(f);
  if (typeof f !== 'object' || f === null || !('times' in f)) return f;
  const { of, facteur: factor } = f.times;
  if (typeof factor === 'number' && Math.abs(factor) === 1) return sansSigne(of);
  if (typeof of === 'number' && Math.abs(of) === 1) return sansSigne(factor);
  return { times: { of: sansSigne(of), facteur: sansSigne(factor) } };
}

/** Le pas d'une échelle par DR : tous les `every` DR. */
const pasEnDR = (every: number): string => (every > 1 ? t('jet.compteDR', { n: every }) : t('jet.uniteDR'));

/** Libellé joueur de l'échelle `PerSL` avant la résolution du jet. LDB 21 l.54 */
export function humanizePerSL(p: Omit<PerSL, 'amount'> & { amount: Formula }, cat: Catalogue = catalogueDuProcessus()): string {
  const echelle = t(p.enCasDEchec ? 'codex.parDR.echec' : p.de ? `codex.parDR.${p.de}` : 'codex.parDR', { n: formuleSignee(p.amount, cat), pas: pasEnDR(p.every) });
  return p.max === undefined ? echelle : t('codex.parDR.max', { echelle, max: p.max });
}

/** Le compte que remet l'op `o`, vide d'un objet seul, et son échelle entre parenthèses : par DR (`parDR`), par tranche (`parTranche`). */
export function quantiteRemise(o: Extract<GameOp, { op: 'giveTrapping' }>, cat: Catalogue): { compte: string; echelle: string } {
  const echelle = [o.parDR && humanizePerSL(o.parDR), o.parTranche && t('codex.op.remiseDObjet.lot', { n: o.parTranche })].filter(Boolean).join(', ');
  return { compte: o.count === undefined || o.count === 1 ? '' : humanizeFormula(o.count, cat), echelle: echelle && ` (${echelle})` };
}

/** Une quantité par DR (`quantiteParDR`) après sa base : `n` met la formule signée à son unité. LDB 47 l.17 */
export function quantiteParDRDite(q: FormuleParDR, cat: Catalogue, n: (signee: string) => string = (signee) => signee): string {
  return t(q.de ? `codex.parDR.${q.de}` : 'codex.parDR', { n: n(formuleSignee(q.formule, cat)), pas: pasEnDR(q.every) });
}

/** Les mètres que l'op gagne par DR, en suffixe entre parenthèses ; vide sans eux. */
export const metresParDR = (q: FormuleParDR | undefined, cat: Catalogue): string => (q ? ` (${quantiteParDRDite(q, cat, (n) => `${n} m`)})` : '');

/** Une dimension, ce que les DR y ajoutent et son plus. */
export const dimensionDite = ({ metres, parDR, max }: DimensionAuDR, cat: Catalogue): string =>
  nombreEtParDR(metres, parDR, cat) + (max === undefined ? '' : t('codex.op.modificateurDeTrait.max', { max: humanizeFormula(max, cat) }));

/** Un nombre et ce que les DR y ajoutent : « 2, +1 par 2 DR ». */
export const nombreEtParDR = (nombre: Formula | undefined, q: FormuleParDR | undefined, cat: Catalogue): string =>
  [...(nombre === undefined ? [] : [humanizeFormula(nombre, cat)]), ...(q ? [quantiteParDRDite(q, cat)] : [])].join(', ');

/** Un montant gagné ou perdu : `perte` pour un débit (`estDebit`), `n` sa quantité sans signe. */
export function gainOuPerte(f: Formula, cat: Catalogue): { perte: boolean; n: string } {
  const perte = estDebit(f);
  return { perte, n: humanizeFormula(perte ? sansSigne(f) : f, cat) };
}

/** Une formule signée : « +2 », « -1 », « +Bonus de Force ». */
export function formuleSignee(f: Formula, cat: Catalogue = catalogueDuProcessus()): string {
  if (typeof f === 'number') return avecSigne(f);
  const { perte, n } = gainOuPerte(f, cat);
  return `${perte ? '-' : '+'}${n}`;
}

/** Un montant de sous de cuivre : la monnaie s'il est fixe, sa formule et ses règles sinon. */
export const montantEnMonnaie = (brass: Formula, cat: Catalogue): { valeur: string; note: string } => {
  if (typeof brass === 'number') return { valeur: formatMoney(fromBrass(brass)), note: '' };
  const { valeur, note } = humanizeQuantite(brass, cat);
  return { valeur: t('codex.op.argent.enSous', { valeur, s: plural(valeur, '', 's') }), note };
};
/** La valeur seule d'un montant (`montantEnMonnaie`). */
export const montantEnSous = (brass: Formula, cat: Catalogue): string => montantEnMonnaie(brass, cat).valeur;

/** Un nombre, ou le nom des Points de Péché du lanceur. MDG 50 l.55 */
export const nombreOuPeche = (v: number | object): string => (typeof v === 'number' ? String(v) : t('codex.miscast.sinPoints'));

/** Le libellé du palier de la jauge `jauge` au score `score`, sinon ce score. */
export const palierDuScore = (jauge: string, score: number, cat: Catalogue): string =>
  palierDeLaJauge(jaugeDuCatalogue(jauge, cat), score)?.label ?? String(score);
