/**
 * LA BOURSE D'UN LIEU (MyEdO/game#6075) : SEULE réponse à « qui paie, qui touche ici ». Une compagnie de la sienne, une ville gouvernée de sa caisse, et, sous la
 * règle optionnelle `regie-des-lieux`, une faction de son trésor (`EtatDeJeu.tresors`), que remplit ce que ses lieux rapportent. Sans cette règle, une faction est hors de la
 * partie : rien ne lui coûte, rien ne lui vient. EDOC 05 l.236-242 ; EERC 109 l.5-9 ; ADE II 08 l.56
 */
import type { Compagnie, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { IdDeCompagnie } from './designations';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { ConditionCtx } from '../engine/flowCore';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Id } from '../data/schemas/grammaire/ref';
import { regle } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { joursParSemaine } from '../engine/clock';
import { tenantDe } from '../engine/factions';
import { fromBrass } from '../engine/money';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import { conditionCtxDe, payerLesGages, refusDuMontant, toucherPourLaCompagnie } from './bourseFlow';
import { effetsDesConstructions, laRegie } from './constructionsDuLieu';
import { estEnferme } from './etatsDesLieux';
import { compteLesSiens, factionDuTenant, tenantEnPersonne } from './garde';
import { paysDuLieu } from './paysDuLieu';
import { ecrireLaVille, gouvernementEnPlace, impotLeve, SEMAINES_D_AVANCE, villeDe } from './villes';
import { placeById, richesseDuLieu, tailleDuLieu, type MapPlace } from './worldMap';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** Une bourse de la partie : celle d'une compagnie, la caisse d'une ville gouvernée, ou le trésor d'une faction. */
export type Bourse = { readonly compagnie: IdDeCompagnie } | { readonly ville: IdDeLieu } | { readonly faction: Id<'faction'> };

/** Ce que les constructions du lieu `place` rapportent par jour, en sous de cuivre, à la part de ses habitants restée (`paysDuLieu`) ; négatif : elles coûtent. PUR. */
export const revenuDesConstructions = (s: EnJeu, place: MapPlace): number =>
  Math.round((effetsDesConstructions(s, place, 'revenu') * paysDuLieu(s, place.id).habitants) / 100);

/** Ce que le lieu habité `place` rapporte par jour à qui le tient, en sous de cuivre, sous la règle : ses loyers, ses marchés et sa justice, à sa Taille et à sa Richesse en jeu
 *  (`revenu-du-lieu-sous`) ; et, où nul conseil ne les garde en caisse, son impôt et ce que font ses constructions. Rien tant qu'un siège l'enferme. PUR. Valeur maison. EDOC 05 l.236-242 */
export function revenuDuLieu(s: EnJeu, place: MapPlace, ctx: ConditionCtx = conditionCtxDe(s)): number {
  if (!laRegie(s) || !place.habitants || estEnferme(s, place.id)) return 0;
  const rentes = regle('revenu-du-lieu-sous', catalogueDu(s)) * (tailleDuLieu(place, ctx) ?? 0) * (richesseDuLieu(place, ctx) ?? 0);
  return Math.max(0, rentes + (gouvernementEnPlace(s, place) ? 0 : impotLeve(s, place.id, 'ordinaire', 1) + revenuDesConstructions(s, place)));
}

/** Les lieux que tient la faction `faction`. PUR. */
export const lieuxDeLaFaction = (s: EnJeu, faction: Id<'faction'>): MapPlace[] =>
  (s.worldMap?.places ?? []).filter((p) => factionDuTenant(s, p.id) === faction);

/** Ce que tient au plus le trésor de la faction `faction` : `SEMAINES_D_AVANCE` semaines de ce que ses lieux rapportent, le reste allant à sa cour et à ses armées. PUR. EDOC 05 l.238 */
export function plafondDuTresor(s: EnJeu, faction: Id<'faction'>): number {
  const ctx = conditionCtxDe(s);
  return lieuxDeLaFaction(s, faction).reduce((n, p) => n + revenuDuLieu(s, p, ctx), 0) * joursParSemaine(catalogueDu(s)) * SEMAINES_D_AVANCE;
}

/** Le trésor de la faction `faction`, en sous de cuivre : celui de la partie, sinon son plein. PUR. */
export const tresorDe = (s: EnJeu, faction: Id<'faction'>): number => s.tresors[faction] ?? plafondDuTresor(s, faction);

/** Écrit le trésor de la faction `faction` : SEUL écrivain de `EtatDeJeu.tresors`. */
export const ecrireLeTresor = (set: Set, faction: Id<'faction'>, montant: number): void =>
  set((s: Jeu) => ({ tresors: { ...s.tresors, [faction]: montant } }));

/** La bourse de qui tient le lieu `lieu` en seigneur : la compagnie qui le tient en propre, sinon le trésor de sa faction sous la règle ; `null` : personne, ou une faction hors de la partie. PUR. */
export function bourseDuSeigneur(s: EnJeu, lieu: IdDeLieu): Bourse | null {
  const tenant = tenantDe(s, { lieu });
  if (tenant && 'faction' in tenant) return laRegie(s) ? { faction: tenant.faction.id } : null;
  const c = s.compagnies.find((x) => tenantEnPersonne(s, lieu, x));
  return c ? { compagnie: c.id } : null;
}

/** La bourse du lieu `lieu` : la caisse de la ville, sinon celle de son seigneur. PUR. */
export const bourseDuLieu = (s: EnJeu, lieu: IdDeLieu): Bourse | null =>
  (gouvernementEnPlace(s, garanti(placeById(s.worldMap!, lieu), lieu, 'lieu de la bourse')) ? { ville: lieu } : bourseDuSeigneur(s, lieu));

/** Qui paie pour la compagnie `c`, dans l'ordre : elle-même ; de l'IA, sa faction qui compte des hommes à un lieu (`compteLesSiens`), de son trésor, puis elle ; vide : sa faction, hors
 *  de la partie, et rien ne lui coûte. PUR. */
export const payeursDeLaCompagnie = (s: EnJeu, c: Compagnie): Bourse[] =>
  (c.pilotage && c.faction !== undefined && compteLesSiens(s, c.faction) ? (laRegie(s) ? [{ faction: c.faction }, { compagnie: c.id }] : []) : [{ compagnie: c.id }]);

/** Ce qu'a une bourse que ne porte aucune compagnie. PUR. */
const avoirDe = (s: EnJeu, bourse: Exclude<Bourse, { compagnie: unknown }>): number => ('ville' in bourse ? villeDe(s, bourse.ville).caisse : tresorDe(s, bourse.faction));

/** La bourse `bourse` a-t-elle `montant` sous de cuivre. PUR. */
export const peutPayer = (s: EnJeu, bourse: Bourse, montant: number): boolean =>
  ('compagnie' in bourse ? refusDuMontant(s, fromBrass(montant), bourse) === null : avoirDe(s, bourse) >= montant);

/** La bourse `bourse` paie `montant` sous de cuivre, dits `libelle` au journal d'une compagnie ; faux : elle ne le peut pas, et rien n'est pris. */
export function puiser(get: Get, set: Set, bourse: Bourse, montant: number, libelle: PlayerText): boolean {
  if (montant <= 0) return true;
  if ('compagnie' in bourse) return payerLesGages(get, set, fromBrass(montant), { libelle }, bourse) === null;
  if (!peutPayer(get(), bourse, montant)) return false;
  if ('ville' in bourse) ecrireLaVille(get, set, bourse.ville, (v) => ({ ...v, caisse: v.caisse - montant }));
  else ecrireLeTresor(set, bourse.faction, tresorDe(get(), bourse.faction) - montant);
  return true;
}

/** La bourse `bourse` touche `montant` sous de cuivre, dits `libelle` au journal d'une compagnie. */
export function verser(get: Get, set: Set, bourse: Bourse, montant: number, libelle: PlayerText): void {
  if (montant <= 0) return;
  if ('compagnie' in bourse) get().ecrireAuJournal(toucherPourLaCompagnie(get, set, bourse.compagnie, fromBrass(montant), { libelle }), bourse.compagnie);
  else if ('ville' in bourse) ecrireLaVille(get, set, bourse.ville, (v) => ({ ...v, caisse: v.caisse + montant }));
  else ecrireLeTresor(set, bourse.faction, tresorDe(get(), bourse.faction) + montant);
}
