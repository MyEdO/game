/**
 * LES CAPTIFS DE GUERRE, LUS (MyEdO/game#7707) : ceux que tient la partie, en fiche (`Detenu.captif`) ou en nombre à un lieu
 * (`EtatDesPostes.prisonniers`), qui les garde, qui les nourrit et touche leur rançon, et ce qu'ils valent.
 */
import type { CaptifARegler, Compagnie, Detenu, EtatDesPostes, Jeu, LotDePrisonniers } from './etat';
import type { Get, Set } from './flowTypes';
import type { IdDeCompagnie } from './designations';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Id } from '../data/schemas/grammaire/ref';
import type { Gouvernement } from '../data/schemas/grammaire/gouvernement';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { nombreDHommes, troupesDe } from '../engine/effectifs';
import { enPieces, fromBrass, gainDeStatut, priceToMoney, toBrass, type Status } from '../engine/money';
import { nomDe } from '../engine/nom';
import { actorStatus, statutTenu } from '../engine/social';
import { garanti } from '../lib/garanti';
import { payerLesGages, toucherPourLaCompagnie } from './bourseFlow';
import {
  compagnieParId,
  estDetention,
  estDUnJoueur,
  hommesDebout,
  avecLaCompagnie,
  partieDUneBande,
  seJoueAilleurs,
} from './compagnies';
import { estEnferme, lieuAffame } from './etatsDesLieux';
import { compteLesSiens, factionDuTenant, tenantEnPersonne } from './garde';
import { ecrireLaVille, gouvernementEnPlace, villeDe } from './villes';
import { placeById } from './worldMap';
import { t } from '../i18n';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** Où se tient un captif : le lieu, et la compagnie qui le garde, absente : les hommes du lieu. */
export interface Garde { readonly lieu: IdDeLieu; readonly gardien?: IdDeCompagnie | undefined }

/** Un captif de guerre, ou un lot de prisonniers : ce qu'en lisent sa garde, ses sorts et leur écran. */
export interface Captif extends Garde {
  readonly id: string;
  /** Son nom ; absent : un lot d'hommes. */
  readonly nom?: string;
  readonly nombre: number;
  readonly faction: Id<'faction'> | undefined;
  readonly depuis: number;
  readonly rancon: number | undefined;
  readonly essai: number | undefined;
  readonly detenu?: Detenu;
  readonly lot?: LotDePrisonniers;
}

/** Les captifs de la partie, ceux en fiche d'abord. PUR. */
export const captifsEnJeu = (s: Pick<Jeu, 'detenus' | 'postesDesLieux' | 'compagnies'>): Captif[] => [
  ...s.detenus.filter(estDetention).flatMap((detenu): Captif[] => (!detenu.captif ? [] : [{
    id: detenu.heros.id, nom: nomDe(detenu.heros), nombre: 1, lieu: detenu.lieu.lieu, gardien: detenu.captif.gardien, depuis: detenu.depuis,
    faction: compagnieParId(s, detenu.compagnie)?.faction, rancon: detenu.amende, essai: detenu.essai, detenu,
  }])),
  ...(Object.entries(s.postesDesLieux) as [keyof typeof s.postesDesLieux, EtatDesPostes][]).flatMap(([lieu, { prisonniers = [] }]) => prisonniers.map((lot): Captif => ({
    id: lot.id, ...(lot.chef ? { nom: lot.chef.nom } : {}), nombre: nombreDHommes(lot.hommes), lieu, faction: lot.faction.id, depuis: lot.depuis, rancon: lot.rancon, essai: lot.essai, lot,
  }))),
];

/** Ce que la faction `faction` fait de ses captifs (`factions.captifs`) ; `undefined` : elle n'en fait pas. PUR. */
export const conduiteEnvers = (s: Partial<CatalogueDeLaPartie>, faction: Id<'faction'> | undefined) => entreeDe('factions', faction, catalogueDu(s))?.captifs;

/** La compagnie `c` fait-elle des prisonniers, et se laisse-t-elle prendre : celle d'un joueur, ou d'une faction qui en a une conduite. PUR. */
export const connaitLesPrisonniers = (s: Partial<CatalogueDeLaPartie>, c: Compagnie): boolean => estDUnJoueur(c) || conduiteEnvers(s, c.faction) !== undefined;

/** La compagnie `c` sert-elle au lieu `lieu` qui le tient : c'est son tenant, ou elle en a la faction. PUR. */
const sertLeTenant = (s: EnJeu, lieu: IdDeLieu, c: Compagnie): boolean =>
  tenantEnPersonne(s, lieu, c) || (c.faction !== undefined && c.faction === factionDuTenant(s, lieu));

/** Les captifs que garde un homme. Valeur maison. */
export const CAPTIFS_PAR_GARDE = 5;

/** Les hommes qui gardent les captifs de `g` : ceux debout de la compagnie gardienne ; sinon la garnison et le Guet du lieu, et ceux des compagnies de
 *  son tenant qui s'y tiennent, hors de ceux qui gardent déjà les leurs. PUR. */
export function gardiensDe(s: EnJeu, { lieu, gardien }: Garde): number {
  if (gardien !== undefined) return hommesDebout(s, gardien);
  const effectif = placeById(s.worldMap!, lieu)?.effectif, captifs = captifsEnJeu(s);
  const occupes = (id: IdDeCompagnie) => Math.ceil(captifs.reduce((n, c) => n + (c.gardien === id ? c.nombre : 0), 0) / CAPTIFS_PAR_GARDE);
  return nombreDHommes(effectif, 'garnison') + nombreDHommes(effectif, 'guet')
    + s.compagnies.reduce((n, c) => n + (c.position?.lieu === lieu && sertLeTenant(s, lieu, c) ? Math.max(0, hommesDebout(s, c.id) - occupes(c.id)) : 0), 0);
}

/** Ce qu'on fait du captif `c` se joue-t-il hors de `s` : les siens, ou d'un lot le lieu qui le garde (`seJoueAilleurs`,
 *  `partieDUneBande`) ? PUR. MyEdO/game#5325 */
export const captifDAilleurs = (s: Pick<Jeu, 'compagnies'>, { detenu }: Captif): boolean => (detenu ? seJoueAilleurs(s, detenu.compagnie) : partieDUneBande(s));

/** Le captif `c`, gardé à un lieu, y est-il chez les siens. PUR. */
export function chezLesSiens(s: EnJeu, { lieu, gardien, faction, detenu }: Captif): boolean {
  if (gardien !== undefined) return false;
  const sienne = detenu && compagnieParId(s, detenu.compagnie);
  return (faction !== undefined && faction === factionDuTenant(s, lieu)) || (sienne !== undefined && tenantEnPersonne(s, lieu, sienne));
}

/** La bourse où puise et que remplit la garde `g` : la compagnie gardienne ; au lieu, la caisse de la ville, sinon la compagnie qui le tient ; `null` : une faction, hors de la partie. PUR. */
type Bourse = { compagnie: IdDeCompagnie } | { ville: IdDeLieu; g: Gouvernement } | null;
function bourseDe(s: EnJeu, { lieu, gardien }: Garde): Bourse {
  if (gardien !== undefined) return { compagnie: gardien };
  const g = gouvernementEnPlace(s, garanti(placeById(s.worldMap!, lieu), lieu, 'lieu des captifs'));
  if (g) return { ville: lieu, g };
  const c = s.compagnies.find((x) => tenantEnPersonne(s, lieu, x));
  return c ? { compagnie: c.id } : null;
}

/** La caisse de la ville `lieu` paie `montant` sous ; faux : elle ne le peut pas. */
export function puiserALaVille(get: Get, set: Set, lieu: IdDeLieu, g: Gouvernement, montant: number): boolean {
  if (villeDe(get(), lieu, g).caisse < montant) return false;
  ecrireLaVille(get, set, lieu, g, (v) => ({ ...v, caisse: v.caisse - montant }));
  return true;
}

/** Ce que mange un captif par jour. LDB 73 */
const NOURRITURE_D_UNE_JOURNEE = 'nourriture-courses-journee';
/** Son prix, en sous. PUR. */
const nourritureDuJour = (s: EnJeu): number => toBrass(priceToMoney(garanti(entreeDe('trappings', NOURRITURE_D_UNE_JOURNEE, catalogueDu(s)), NOURRITURE_D_UNE_JOURNEE, 'nourriture d’une journée').price));

/** Ce que coûte par jour à la garde `g` le pain de `nombre` captifs, en sous : rien à une faction, hors de la partie. PUR. */
export const vivresParJour = (s: EnJeu, g: Garde, nombre: number): number => (bourseDe(s, g) === null ? 0 : nombre * nourritureDuJour(s));

/** La garde `g` nourrit `nombre` captifs pendant `jours` jours ; faux : elle n'en a pas les moyens. Une compagnie de l'IA dont la faction compte des hommes
 *  à un lieu est ravitaillée par lui, comme sa solde ;
 *  un lieu enfermé les nourrit de ses vivres, tant qu'il en a (`estEnferme`, `lieuAffame`). */
export function nourrir(get: Get, set: Set, g: Garde, nombre: number, jours: number): boolean {
  const s = get();
  if (g.gardien === undefined && estEnferme(s, g.lieu)) return !lieuAffame(s, g.lieu);
  const cout = jours * vivresParJour(s, g, nombre);
  const bourse = bourseDe(s, g);
  if (cout === 0 || bourse === null) return true;
  if ('ville' in bourse) return puiserALaVille(get, set, bourse.ville, bourse.g, cout);
  const c = garanti(compagnieParId(s, bourse.compagnie), bourse.compagnie, 'compagnie gardienne');
  return (c.pilotage !== undefined && compteLesSiens(s, c.faction)) || payerLesGages(get, set, fromBrass(cout), { libelle: t('bourse.source.vivresDesCaptifs') }, bourse) === null;
}

/** La compagnie `compagnie` laisse `affaire` au monde, qui la règle au départ du tour (`reglerLesCaptifs`). */
export const laisserAuMonde = (set: Set, compagnie: IdDeCompagnie, affaire: CaptifARegler): void =>
  set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, compagnie, (c) => ({ ...c, captifsARegler: [...c.captifsARegler ?? [], affaire] })) }));

/** La garde `g` touche `montant` sous de rançon, au départ du tour si sa bourse se joue ailleurs : le groupe en garde la dette (`laisserAuMonde`). */
export function toucherLaRancon(get: Get, set: Set, g: Garde, montant: number): void {
  const s = get();
  const bourse = bourseDe(s, g);
  if (bourse === null) return;
  if ('ville' in bourse ? partieDUneBande(s) : seJoueAilleurs(s, bourse.compagnie)) {
    return laisserAuMonde(set, s.compagnieDuGroupe, { verse: montant, lieu: g.lieu, ...(g.gardien === undefined ? {} : { gardien: g.gardien }) });
  }
  if ('ville' in bourse) return ecrireLaVille(get, set, bourse.ville, bourse.g, (v) => ({ ...v, caisse: v.caisse + montant }));
  get().ecrireAuJournal(toucherPourLaCompagnie(get, set, bourse.compagnie, fromBrass(montant), { libelle: t('bourse.source.rancon') }), bourse.compagnie);
}

/** Les semaines de revenu que vaut un captif, selon l'Échelon de son Statut. Valeur maison. DSLF 086 l.11 */
const SEMAINES_DE_RANCON = { bronze: 4, argent: 4, or: 12 } as const satisfies Record<Status['tier'], number>;

/** Ce que vaut un homme du Statut `statut`, en sous : tant de semaines de son revenu moyen. PUR. LDB 08 l.115-119 */
function prixDuStatut({ tier, standing }: Status): number {
  const { de: { n, sides, plus = 0 }, unite } = gainDeStatut(tier, standing);
  return Math.max(1, Math.round(toBrass(enPieces(unite, 1)) * ((n * (sides + 1)) / 2 + plus) * SEMAINES_DE_RANCON[tier]));
}

/** Ce que vaut le captif `c`, en sous : le prix de sa rançon, et sa valeur à l'échange. PUR. */
export function prixDuCaptif(s: Partial<CatalogueDeLaPartie>, { detenu, lot }: Captif): number {
  const cat = catalogueDu(s);
  if (detenu) return prixDuStatut(actorStatus(detenu.heros, cat));
  return troupesDe(lot!.hommes).reduce((n, { id, nombre }) => {
    const carriere = entreeDe('creatures', id, cat)?.carriere;
    return n + nombre * prixDuStatut(statutTenu(carriere ? { career: carriere.id, careerLevel: carriere.niveau } : {}, cat));
  }, 0);
}
