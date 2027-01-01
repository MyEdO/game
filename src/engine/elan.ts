/**
 * L'ÉLAN d'un combattant (`Combatant.advantage`) : sa seule porte. LDB 14 l.191-217 ; AA 84.
 */
import type { Combatant, EffectSource } from './types';
import { entreeDeFait, type Applique, type FaitDAvantage } from './faits';
import { campOf } from './relations';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { coeurDeLaPartie, entreeDe, regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { estDistrait } from './effetsActifs';
import { afflictionsDe, isPsychAfflictionActive } from './psychology';
import { bonusDe } from './characteristics';
import type { Coeur } from './modeleDeProgression';
import { traitCapability } from './traits/dispatch';
import { t, type MsgKey } from '../i18n';
import type { PlayerText } from '../i18n/playerText';

declare const MARQUE_ELAN: unique symbol;

/** L'élan d'un porteur : un entier naturel au runtime, opaque au type. Seules les portes de ce module en fabriquent ;
 *  il se lit par `elanDe`. */
export interface Elan {
  readonly [MARQUE_ELAN]: true;
}

/** Le porteur d'un élan qu'une porte de ce module écrit. */
type Inscriptible = { advantage: Elan; elanDePoste?: number };

// eslint-disable-next-line murs/marques -- #6163 : l'unique cast de `Elan` — les portes de ce module (cf. JSDoc de `Elan`) le frappent ici.
const enElan = (n: number): Elan => n as unknown as Elan;
const valeur = (e: Elan | number): number => e as unknown as number;
/** `total` sous la forme de `avant` : au runtime, un élan est son nombre. */
const memeForme = <T extends Elan | number>(total: number): T => total as unknown as T;
const inscrire = (c: Inscriptible, n: number): void => {
  c.advantage = enElan(n);
  if (c.elanDePoste) c.elanDePoste = Math.min(c.elanDePoste, n);
};

/** Ce que la selle fait de l'élan d'un combattant : `prive`, la monture n'en a pas ; `partage`, le cavalier et la monture
 *  tiennent la même réserve, `autre` étant l'autre corps, absent quand le lu n'est qu'une copie. AA 67 l.41-44 */
export type ElanEnSelle = 'prive' | { partage: true; autre?: Combatant };
/** Le lecteur de la selle, posé par le noyau (`brancherLeJeu`) ; sans lui, chacun a son élan. */
let elanEnSelle: (c: Combatant) => ElanEnSelle | undefined = () => undefined;
/** Pose le lecteur de `ElanEnSelle` ; `undefined` rend à chacun son élan. */
export function poserLeLecteurDElanEnSelle(lire: ((c: Combatant) => ElanEnSelle | undefined) | undefined): void {
  elanEnSelle = lire ?? (() => undefined);
}

/** `c` est-il une monture que la selle prive d'élan ? AA 67 l.42 */
export const priveDElan = (c: Combatant): boolean => elanEnSelle(c) === 'prive';

/** L'autre corps du couple dont `c` partage la réserve d'élan. AA 67 l.44 */
export const partenaireDElan = (c: Combatant): Combatant | undefined => {
  const selle = elanEnSelle(c);
  return typeof selle === 'object' ? selle.autre : undefined;
};

/** `c` compte-t-il pour sa réserve d'élan : tout combattant, sauf la monture dont le cavalier tient la même. AA 67 l.44 */
export const porteLaReserve = (c: Combatant): boolean => !(c.riderId && partenaireDElan(c));

/** Inscrit `n` à `c`, et à l'autre corps de sa réserve ; rien à la monture privée d'élan. AA 67 l.41-44 */
const inscrireAuCouple = (c: Combatant, n: number): void => {
  const selle = elanEnSelle(c);
  inscrire(c, selle === 'prive' ? 0 : n);
  if (typeof selle === 'object' && selle.autre) inscrire(selle.autre, n);
};

/** Ce que `c` garde de l'élan que `auteur` lui fait perdre : le noyau le lit de ses voisins (`poserLeLecteurDElanGarde`) ;
 *  sans lui, rien. LDB 10 l.277 */
let elanGarde: (c: Combatant, auteur: string) => number = () => 0;
/** Pose le lecteur de l'élan gardé ; `undefined` n'en garde aucun. */
export function poserLeLecteurDElanGarde(lire: ((c: Combatant, auteur: string) => number) | undefined): void {
  elanGarde = lire ?? (() => 0);
}

/** L'élan de valeur zéro. */
export const ELAN_NUL: Elan = enElan(0);

/** L'élan que porte `c`. */
export const elanDe = (c: Pick<Combatant, 'advantage'>): number => valeur(c.advantage);

/** L'élan relu d'une sauvegarde ou d'un JSON chargé : un entier naturel, sinon nul. */
export const elanLu = (v: unknown): Elan => (Number.isInteger(v) && (v as number) >= 0 ? enElan(v as number) : ELAN_NUL);

/** Les règles de combat réglées par le cœur qui touchent l'élan : celles qui le font gagner, perdre ou valoir, celles qui
 *  le dépensent ou s'en ouvrent, et les cœurs sous lesquels chacune joue. */
const REGLES_DE_L_ELAN = {
  opposeDeMeleeGagne: ['4e', '5e'], // LDB 13 l.123 ; CRB 037 l.11
  opposeGagneParEsquive: ['4e'], // LDB 13 l.123 ; CRB 037 l.11
  defenseContreUnTir: ['5e'], // LDB 13 l.125 ; CRB 037 l.11
  toucheSansOpposition: ['4e'], // LDB 13 l.125 ; LDB 15 l.66 ; LDB 14 l.207
  victoire: ['4e'], // LDB 14 l.205 ; AA 84 l.23
  charge: ['4e', '5e'], // LDB 15 l.37 ; CRB 035 l.41
  fuiteAdverse: ['4e'], // LDB 15 l.63
  fuiteAdversesEngages: ['5e'], // CRB 035 l.57
  desengagementAdversesRate: ['5e'], // CRB 035 l.51
  sortDuMemeDomaine: ['4e'], // LDB 46 l.128
  testOpposeGagne: ['4e'], // LDB 14 l.206 ; LDB 15 l.49
  contenu: ['4e', '5e'], // CRB 116 l.15
  completeSansPlafond: ['4e'], // MDG 82 l.11
  opposeDeMeleePerdu: ['4e'], // LDB 14 l.217
  meleeRate: ['5e'], // CRB 037 l.17
  degats: ['4e', '5e'], // LDB 14 l.217 ; CRB 037 l.17
  etat: ['4e'], // LDB 16 l.7
  conditionGagnee: ['5e'], // CRB 037 l.17 ; CRB 042 l.7
  finDeRencontre: ['4e', '5e'], // LDB 14 l.217 ; CRB 037 l.17
  finDeRound: ['4e'], // LDB 14 l.217
  surnombre: ['4e'], // LDB 14 l.108
  pauseDuCombat: ['5e'], // CRB 037 l.17 ; CRB 035 l.31
  momentumAuCorpsACorps: ['5e'], // CRB 037 l.13
  uneAttaqueAcheteeParTour: ['5e'], // CRB 037 l.21
  secondeArmeParMomentum: ['5e'], // CRB 036 l.214
  desengagementParMomentum: ['5e'], // CRB 035 l.47
  desengagementParAvantageSuperieur: ['4e'], // LDB 15 l.47
  brisDEmpoignadeParAvantageSuperieur: ['4e'], // LDB 14 l.159 ; CRB 036 l.225
  priseDuTentaculeParLAction: ['4e'], // LDB 85 l.405 ; CRB 115 l.316
  desengagementParAcrobaties: ['5e'], // CRB 035 l.49
  fuiteDuLDB: ['4e'], // LDB 15 l.59-68
  fuiteDuCRB: ['5e'], // CRB 035 l.57
  commandementDuLDB: ['4e'], // LDB 09 l.124-128, l.273, l.287
  empriseDuLDB: ['4e'], // LDB 09 l.219
  commandementDuCRB: ['5e'], // CRB 037 l.23-37
  porteBouclierDegats: ['4e'], // AA 86 l.79
  porteBouclierApresOpposeGagne: ['5e'], // CRB 021 l.592
  porteBouclierPreteSesPa: ['5e'], // CRB 021 l.592
} as const satisfies Record<string, readonly Coeur[]>;

/** Une règle de combat réglée par le cœur qui touche l'élan (`REGLES_DE_L_ELAN`). */
export type RegleDElan = keyof typeof REGLES_DE_L_ELAN;

/** Les pertes de tout l'élan que cause un évènement néfaste. AA 67 l.44 */
const PERTES_NEFASTES: ReadonlySet<RegleDElan> = new Set(['opposeDeMeleePerdu', 'meleeRate', 'degats', 'etat', 'conditionGagnee']);

/** La règle `r` joue-t-elle sous le cœur de la partie de `cat`. */
export const regleDElanJoue = (r: RegleDElan, cat: Catalogue): boolean =>
  (REGLES_DE_L_ELAN[r] as readonly Coeur[]).includes(coeurDeLaPartie(cat));

/** L'unité de l'élan, par cœur : l'Avantage, ou le Momentum. LDB 14 l.191 ; CRB 037 l.11 */
export type UniteDElan = 'avantage' | 'momentum';
const UNITE_DU_COEUR = { '4e': 'avantage', '5e': 'momentum' } as const satisfies Record<Coeur, UniteDElan>;

/** L'unité de l'élan sous le cœur de la partie de `cat`. */
export const uniteDElan = (cat: Catalogue): UniteDElan => UNITE_DU_COEUR[coeurDeLaPartie(cat)];

/** Le fait d'élan de `c` : `valeur` signée, `total` après le fait, dans l'unité du cœur de `cat`. */
export const faitDElan = (c: Combatant, valeur: number, total: number, cat: Catalogue, complete?: true): FaitDAvantage =>
  ({ genre: 'avantage', cible: c.id, camp: campOf(c), unite: uniteDElan(cat), valeur, total, ...(complete ? { complete } : {}) });

/** L'entrée du journal du fait d'élan `f` de `c`, de l'entité `entite` s'il en vient ; aucune sans fait. */
export const direLElan = (c: Combatant, f: FaitDAvantage | null, entite?: EffectSource): Applique => (f ? [entreeDeFait(c, f, entite && { entite })] : []);

/** Les libellés qui nomment l'élan, par unité. */
const LIBELLES_DE_L_ELAN = {
  nom: { avantage: 'ecran.avantage', momentum: 'ecran.momentum' },
  aide: { avantage: 'ecran.avantage.aide', momentum: 'ecran.momentum.aide' },
  cout: { avantage: 'elan.cout.avantage', momentum: 'elan.cout.momentum' },
  coutEnToutesLettres: { avantage: 'elan.coutEnToutesLettres.avantage', momentum: 'elan.cout.momentum' },
  enTeteDeCout: { avantage: 'codex.fiche.coutAv', momentum: 'codex.fiche.coutMomentum' },
  depense: { avantage: 'codex.op.depenseDAvantage', momentum: 'codex.op.depenseDeMomentum' },
  depenseTotale: { avantage: 'codex.op.depenseDAvantage.tout', momentum: 'codex.op.depenseDeMomentum.tout' },
  gain: { avantage: 'codex.op.gainDAvantage', momentum: 'codex.op.gainDeMomentum' },
  aLaHauteur: { avantage: 'codex.op.avantagePlancher', momentum: 'codex.op.momentumPlancher' },
  subi: { avantage: 'codex.op.avantageSubi', momentum: 'codex.op.momentumSubi' },
  ecartEngage: { avantage: 'codex.c.engagedAdvantageGap', momentum: 'codex.c.engagedMomentumGap' },
  avanceEngagee: { avantage: 'codex.c.engagedAdvantageLead', momentum: 'codex.c.engagedMomentumLead' },
  formuleEcartEngage: { avantage: 'codex.f.engagedAdvantageGap', momentum: 'codex.f.engagedMomentumGap' },
  fragmentDeGain: { avantage: 'elan.gain.avantage', momentum: 'elan.gain.momentum' },
  testDeCompetence: { avantage: 'cs.skillAdvantageTest', momentum: 'cs.skillMomentumTest' },
  faitGain: { avantage: 'op.gainDAvantage', momentum: 'op.gainDeMomentum' },
  faitComplete: { avantage: 'op.avantageComplete', momentum: 'op.momentumComplete' },
  faitPerdu: { avantage: 'op.avantagePerdu', momentum: 'op.momentumPerdu' },
  faitToutPerdu: { avantage: 'op.avantageDepense', momentum: 'op.momentumDepense' },
  sacrifice: { avantage: 'opt.desengagement.sacrifier', momentum: 'opt.desengagement.sacrifierLElan' },
  reglageDeDepense: { avantage: 'reglage.cascade.avantage', momentum: 'elan.reglage.depense.momentum' },
} as const satisfies Record<string, Record<UniteDElan, MsgKey>>;

/** Une sorte de libellé de l'élan (`LIBELLES_DE_L_ELAN`). */
export type SorteDeLibelleDElan = keyof typeof LIBELLES_DE_L_ELAN;

/** Le libellé `sorte` de l'élan dans l'unité `unite`, que porte la donnée reçue (un fait, une issue, une projection). */
export const libelleDeLUnite = (sorte: SorteDeLibelleDElan, params: Parameters<typeof t>[1], unite: UniteDElan): PlayerText =>
  t(LIBELLES_DE_L_ELAN[sorte][unite], params);

/** Le libellé `sorte` de l'élan sous le cœur de la partie de `cat`. */
export const libelleDElan = (sorte: SorteDeLibelleDElan, params: Parameters<typeof t>[1], cat: Catalogue): PlayerText =>
  libelleDeLUnite(sorte, params, uniteDElan(cat));

/** Le plafond de l'élan sans règle de plafond offerte. CRB 037 l.11 */
const PLAFOND_SANS_REGLE = 1;

/** Le plafond d'élan de `c`, le plus haut des deux corps d'une réserve partagée en selle ; sans porteur à fiche, le plafond fixe. LDB 14 l.195-196 ; CRB 037 l.11 */
export function plafondDElan(c: Combatant | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  const corps = c && [c, partenaireDElan(c)].filter((x) => x !== undefined);
  return corps && regleActive('combat-plafond-avantage-bi', cat) ? Math.max(...corps.map((x) => bonusDe(x, 'initiative', undefined, cat))) : regleActive('combat-plafond-avantage', cat) ?? PLAFOND_SANS_REGLE;
}

/** `porteur` peut-il gagner de l'élan : ni privé de tout gain par une dépense (`Combatant.sansGainDElan`) ou un Trait, ni distrait, ni sous une Psychologie active qui le lui refuse ; un camp sans
 *  fiche (`undefined`) le peut. AA 67 l.42 ; AA 84 l.35, l.37 ; LDB 10 l.362 ; CRB 021 l.199 ; CRB 041 l.25 ; VDM 57 l.199 */
export function peutGagnerLElan(porteur: Combatant | undefined, cat: Catalogue): boolean {
  return !porteur || (!porteur.sansGainDElan && !priveDElan(porteur) && !estDistrait(porteur) && !traitCapability(porteur.traits, 'pasDeGainDElan', cat)
    && !afflictionsDe(porteur, cat).some((p) => isPsychAfflictionActive(p, cat) && entreeDe('psychologies', p.type, cat)?.pasDeGainDElan));
}

/** L'élan que gagne qui met `vaincu` hors de combat : 2 d'une némésis, 1 d'un PNJ important, aucun d'un autre.
 *  LDB 14 l.205 ; AA 84 l.23 */
export const gainDeLaVictoire = (vaincu: Pick<Combatant, 'important' | 'nemesis'>): number => (vaincu.nemesis ? 2 : vaincu.important ? 1 : 0);

/** L'élan `avant` de `porteur` après un gain de `n` par la règle `regle`, sous `plafond` ; `avant` si la règle ne joue
 *  pas ou si `porteur` ne peut le gagner (`peutGagnerLElan`). LDB 14 l.196 */
export function elanApresGain<T extends Elan | number>(avant: T, n: number, plafond: number, regle: RegleDElan, porteur: Combatant | undefined, cat: Catalogue = catalogueDuProcessus()): T {
  const de = valeur(avant);
  return memeForme(n > 0 && regleDElanJoue(regle, cat) && peutGagnerLElan(porteur, cat) ? Math.min(plafond, de + n) : de);
}

/** L'élan `avant` de `porteur` après une perte de `n`, ou de tout, par la règle `regle`, plancher 0 ; `avant` si la règle ne
 *  joue pas ; un camp sans fiche est `undefined`. `auteur` : qui la lui cause, dont le porteur garde sa part (`elanGarde`). La réserve partagée en selle garde sa moitié à l'évènement néfaste,
 *  arrondie à l'inférieur : `maison`, lacune (le livre ne dit pas l'arrondi), #6388. LDB 14 l.217 ; AA 67 l.44 ; LDB 10 l.277 */
export function elanApresPerte<T extends Elan | number>(avant: T, n: number | 'tout', regle: RegleDElan, porteur: Combatant | undefined, cat: Catalogue = catalogueDuProcessus(), auteur: string | null = null): T {
  const de = valeur(avant);
  if (!regleDElanJoue(regle, cat)) return avant;
  const moitie = n === 'tout' && PERTES_NEFASTES.has(regle) && !!porteur && typeof elanEnSelle(porteur) === 'object';
  const reste = moitie ? Math.floor(de / 2) : Math.max(0, de - (n === 'tout' ? de : n));
  return memeForme(Math.min(de, reste + (porteur && auteur !== null && reste < de ? elanGarde(porteur, auteur) : 0)));
}

/** Porte l'élan de `c` à `voulu` ; le fait de la variation RÉELLE, `null` sans elle. */
function porterLElanA(c: Combatant, voulu: Parameters<typeof inscrireAuCouple>[1], cat: Catalogue, complete?: true): FaitDAvantage | null {
  const avant = elanDe(c);
  inscrireAuCouple(c, voulu);
  const total = elanDe(c);
  return total === avant ? null : faitDElan(c, total - avant, total, cat, complete);
}

/** `c` gagne `n` d'élan par la règle `regle`, sous son plafond (`plafondDElan`) ; le fait du gain RÉEL, `null` sans gain. LDB 14 l.196 */
export function gagnerLElan(c: Combatant, n: number, regle: RegleDElan, cat: Catalogue = catalogueDuProcessus()): FaitDAvantage | null {
  return porterLElanA(c, elanApresGain(elanDe(c), n, plafondDElan(c, cat), regle, c, cat), cat);
}

/** `c` perd `n` d'élan, ou tout, par la règle `regle` et du fait d'`auteur` ; le fait de la perte RÉELLE, `null` sans perte. LDB 14 l.217 */
export function perdreLElan(c: Combatant, n: number | 'tout', regle: RegleDElan, cat: Catalogue = catalogueDuProcessus(), auteur: string | null = null): FaitDAvantage | null {
  return porterLElanA(c, elanApresPerte(elanDe(c), n, regle, c, cat, auteur), cat);
}

/** `c` perd ce qu'il garde de l'élan que lui donne la pièce qu'il sert (`elanDePoste`) ; le fait de la perte RÉELLE, `null` sans perte. DPG 34 l.407 */
export function perdreLElanDePoste(c: Combatant, cat: Catalogue = catalogueDuProcessus()): FaitDAvantage | null {
  const perte = c.elanDePoste ? perdreLElan(c, c.elanDePoste, 'contenu', cat) : null;
  delete c.elanDePoste;
  return perte;
}

/** `c` porte au moins `n` d'élan, s'il peut en gagner (`peutGagnerLElan`) : sans plafond si `completeSansPlafond` joue,
 *  sous son plafond (`plafondDElan`) sinon ; le fait du gain RÉEL, `null` sans gain. MDG 82 l.11 ; CRB 116 l.15 ; CRB 037 l.11 */
export function completerLElan(c: Combatant, n: number, cat: Catalogue = catalogueDuProcessus()): FaitDAvantage | null {
  if (!peutGagnerLElan(c, cat)) return null;
  const voulu = regleDElanJoue('completeSansPlafond', cat) ? n : Math.min(n, plafondDElan(c, cat));
  return elanDe(c) < voulu ? porterLElanA(c, voulu, cat, true) : null;
}

/** L'issue d'un Test opposé pour l'un de ses deux auteurs. */
export type IssueDOppose = 'gagne' | 'perdu' | 'egalite';

/** Le Test de Corps à corps est-il raté, pour la perte `meleeRate` : l'Opposé perdu, ou, hors Opposé (`null`), le jet
 *  échoué. CRB 024 l.81 ; CRB 037 l.11, l.17 ; #6163 (arbitrage 2026-12-07) */
export const testDeCorpsACorpsRate = (jetReussi: boolean, oppose: IssueDOppose | null): boolean => (oppose === null ? !jetReussi : oppose === 'perdu');

/** `c` porte l'élan `n`, déjà résolu : la projection d'une réserve de camp (`mirrorPools`), un fait d'Avantage appliqué,
 *  une simulation. AA 84 l.11-13 */
export function poserLElan(c: Combatant, n: number): void {
  inscrireAuCouple(c, n);
}

/** Le cavalier vient d'enfourcher la monture : leurs réserves se combinent sous leur plafond, ou la monture perd la sienne. AA 67 l.41-44 */
export function combinerLElan(cavalier: Combatant, monture: Combatant, cat: Catalogue): void {
  if (priveDElan(monture)) inscrire(monture, 0);
  else if (partenaireDElan(cavalier) === monture) inscrireAuCouple(cavalier, Math.min(plafondDElan(cavalier, cat), elanDe(cavalier) + elanDe(monture)));
}

/** La monture quitte la réserve que son cavalier garde : `maison`, lacune (le livre ne dit pas le partage à la descente), #6388. AA 67 l.44 */
export function quitterLaReserve(monture: Combatant): void {
  inscrire(monture, 0);
}
