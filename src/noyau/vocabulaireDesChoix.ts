/** Les mots d’un choix de fenêtre : ce qu’une valeur nomme, coûte et borne. */
import { prixDuBrassage } from './verdictsDInterlude/brassage';
import { brasse, potionsABrasser } from '../engine/brassage';
import { creanceDuHeros } from './creances';
import { coutDesMateriaux } from './opsDIntermede';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { t, type MsgKey } from '../i18n';
import { garanti } from '../lib/garanti';
import { nomEnVue } from './visionDuGroupe';
import { refusDeLuiDestinerLeButin, tientSaBourse } from './lieutenants';
import { piloteIAAgit } from './netOwnership';
import { effectifDeLaCompagnie, membreParId } from './compagnies';
import { porteursDeLaCotisation, conditionCtxDe } from './bourseFlow';
import { porteurParId, possessionEnJeu } from './monde/combatants';
import { facteursDuConstat, jaugeDuMoral, payChoiceCostBrass, recommendedPayChoiceId, type PayChoice } from '../engine/crewMorale';
import { facteurDeLaJauge } from '../engine/jauges';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { libelleDuChoix, libelleDuLitteral } from './libelles';
import type { ReglageAJuger, ValeurAJuger, ValeurDuReglage } from './reglages';
import { constatDeLaRelache, refusDeChoixDePaie, semainesDuConseil } from './conseilDeBord';
import { seuilDeDesertion } from './shipCrew';
import { activityById, craftCatalog, porteUnSort } from '../engine/activities';
import { type ActivityDef } from '../engine/equipageDEtape';
import { possessionLabel } from '../engine/possession';
import type { SpellData } from '../data';
import { formatMoney, fromBrass, type Money, toBrass } from '../engine/money';
import type { FavorLevel } from '../engine/favor';
import { interludeCatalog } from './interlude/catalogue';
import { seCommandeEnArtefact, refusDeLaValeur, type AxeDuBrouillon, type CompositionDActivite, ouvrageCompose } from './verdictsDInterlude/composition';
import { chantierVise, creeUnArtefact, objetDuChantier, sortDeLOuvrage, demandeUnePhrase, groupesDeLaComposition } from './verdictsDInterlude/ouvrages';
import { commandeDOuvrage, prixDeLArtefactCommande, objetAComposer, objetCompose, objetsAuNoir } from './verdictsDInterlude/objetCompose';
import { materiauxOfferts } from './verdictsDInterlude/metier';
import { objetASpecialiser } from './verdictsDInterlude/specialisations';
import { fabriqueDuCatalogue, ouvrageDePoseDe } from '../engine/ouvrages';
import type { IdDeHeros } from './designations';
import { catalogEntryOf } from '../engine/articles';
import { unitesDeLEtal } from './merchantFlow';
import { type MerchantState, type ModeDeMarche } from './etalDuMarchand';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dormeurDuRepos } from './ouvertureDuRepos';
import { itemLabel } from '../engine/items/don';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { formatEffetSigne } from '../engine/dice';
import { type Combatant, type ItemInstance } from '../engine/types';
import type { Camp } from '../engine/relations';
import { VERBE_DE_CHOIX, type AxeDe, type AxeDuChoix, type FenetreAChoix } from './choixDesFenetres';
import { bourseOf } from '../engine/bourse';
import { entrepriseDuHeros, sourcesARelever, sourcesDeLEntreprise } from './entreprises';
import { activiteDeLEdition } from './verdictsDInterlude/accueil';
import { sortesABatir } from './verdictsDInterlude/contacts';
import { developpeLEntreprise, niveauAFinancer } from './verdictsDInterlude/entreprises';
import { travailDeMer } from '../engine/resolutionDActivite';
import { seJoueParUnVerbe } from './verdictsDInterlude/ouverture';
import { joue } from '../engine/effetsDActivite';
import { fermeALaFaction } from '../engine/flowCore';

/** Le réglage de l'axe `axe` de la fenêtre `fenetre`, sur le héros `pid` d'un choix de rangée : ses valeurs `valeurs`,
 *  chacune avec la raison qui la ferme, et sa valeur `courant`. */
export function reglage<F extends FenetreAChoix>(fenetre: F, axe: AxeDe<F>, valeurs: (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue) => readonly ValeurAJuger[], courant: (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue) => ValeurDuReglage['valeur'] = () => null) {
  return (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue): ReglageAJuger => ({
  geste: { verbe: VERBE_DE_CHOIX, fenetre, axe: axe as AxeDuChoix },
  libelle: libelleDuChoix(fenetre, axe),
  courant: courant(s, pid, cat),
  valeurs: valeurs(s, pid, cat),
  bornes: null,
  note: null,
});
}

/** Le réglage `lire`, dont la saisie nomme la valeur attendue par la clé `cle` plutôt que par le geste qui la prend. */
export function nommeSaValeur(cle: MsgKey, lire: (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue) => ReglageAJuger) {
  return (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue): ReglageAJuger => ({ ...lire(s, pid, cat), libelle: t(cle) });
}

/** Le réglage de l'axe numérique `axe` de la fenêtre `fenetre`, sur le héros `pid` d'un choix de rangée : de la borne
 *  `min` à la borne `max` de `bornes` (`null` : l'axe n'est pas ouvert), et sa valeur `courant` ; hors de toute rangée,
 *  fermé : seule une rangée le borne. */
export function quantite<F extends FenetreAChoix>(fenetre: F, axe: AxeDe<F>, bornes: (s: Jeu, pid: IdDeHeros, cat: Catalogue) => { min: number; max: number } | null, courant: (s: Jeu, pid: IdDeHeros, cat: Catalogue) => number) {
  return (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue): ReglageAJuger => {
  const base = { geste: { verbe: VERBE_DE_CHOIX, fenetre, axe: axe as AxeDuChoix }, libelle: libelleDuChoix(fenetre, axe), note: null };
  if (pid === undefined) return { ...base, courant: null, valeurs: [], bornes: null };
  const b = bornes(s, pid, cat);
  return b === null
    ? { ...base, courant: null, valeurs: [], bornes: null }
    : { ...base, courant: courant(s, pid, cat), valeurs: null, bornes: { ...b, pas: 1 } };
};
}

/** Le paramètre du verbe qui désigne le héros d'un choix de rangée. */
export const PARAMETRE_DE_RANGEE = 'pid';

/** Une valeur ouverte, nommée `libelle`, que ferme `refus` (`null` : ouverte). */
export const ouverte = (valeur: ValeurDuReglage['valeur'], libelle: string, refus: RaisonDuRefus | null = null): ValeurDuReglage => ({ valeur, libelle, refus });
/** Une valeur nommée `libelle`, que ferme ce que rendra `refus`. */
export const aJuger = (valeur: ValeurDuReglage['valeur'], libelle: string, refus: () => RaisonDuRefus | null): ValeurAJuger => ({ valeur, libelle, refus });
/** La valeur `v`, son refus jugé. */
export const jugee = (v: ValeurAJuger): ValeurDuReglage => ({ ...v, refus: typeof v.refus === 'function' ? v.refus() : v.refus });
/** Oui, puis non, tant que `ouvert` (sur le héros `pid` d'un choix de rangée) ; chacune fermée par la raison de `refus`. */
export function ouiNon(ouvert: (s: Jeu, pid: IdDeHeros | undefined) => boolean, refus: (s: Jeu, v: boolean, cat: Catalogue, pid: IdDeHeros | undefined) => RaisonDuRefus | null = () => null) {
  return (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue): ValeurDuReglage[] =>
  (ouvert(s, pid) ? [true, false].map((v) => ouverte(v, garanti(libelleDuLitteral(v), String(v), 'libellé du booléen'), refus(s, v, cat, pid))) : []);
}

/** Accorder ou refuser la relâche à terre, et ce qu'elle engage : le Moral du prochain recalcul, la désertion de la bande
 *  de Moral quand elle est accordée. MDG 74 l.29, l.37, l.53-71 */
export function deLaRelache(s: Jeu, accordee: boolean, cat: Catalogue): ValeurDuReglage {
  const libelle = t(accordee ? 'relache.accorder' : 'relache.refuser');
  if (!s.vessel) return ouverte(accordee, libelle);
  const seuil = accordee ? seuilDeDesertion(s.vessel, cat) : 0, jauge = jaugeDuMoral(cat);
  const moral = facteursDuConstat((fait) => fait === constatDeLaRelache(accordee), cat).map((id) => t('relache.moral', { effet: formatEffetSigne(facteurDeLaJauge(jauge, id).effet) }));
  return { ...ouverte(accordee, libelle), detail: [...moral, ...(seuil ? [t('relache.desertion', { seuil })] : [])].join(t('ecran.separateur')) };
}

/** Un choix de paie du Conseil de bord, et ce qu'il engage : le Moral du prochain recalcul, la solde de tout le bloc ;
 *  recommandé si la donnée le désigne (`recommendedPayChoiceId`). MDG 74 l.21-47 */
export function deLaPaie(s: Jeu, { factorId }: PayChoice, cat: Catalogue): ValeurDuReglage {
  const { label, effet: effect } = facteurDeLaJauge(jaugeDuMoral(cat), factorId);
  const solde = semainesDuConseil(s) * payChoiceCostBrass(s.pendingCouncil?.wageBrass ?? 0, factorId, cat);
  return { ...ouverte(factorId, label, refusDeChoixDePaie(s, factorId)), ...(factorId === recommendedPayChoiceId(cat) ? { recommandee: true } : {}), detail: [t('relache.moral', { effet: formatEffetSigne(effect) }), ...(solde ? [formatMoney(fromBrass(solde))] : [])].join(t('ecran.separateur')) };
}
/** Le choix du héros `pid` pour la semaine en mer, et l'Activité qu'il a choisie. */
export const choixDuHeros = (s: Jeu, pid: IdDeHeros | undefined) => (pid === undefined ? undefined : s.pendingSeaActivities?.picks[pid] ?? undefined);
const activiteChoisie = (s: Jeu, pid: IdDeHeros, cat: Catalogue) => {
  const id = choixDuHeros(s, pid)?.activityId;
  return id === undefined ? undefined : activityById(id, cat);
};

/** Le travail de mer de l'Activité que `pid` a choisie. MDG 80 */
export const travailChoisi = (s: Jeu, pid: IdDeHeros, cat: Catalogue) => {
  const def = activiteChoisie(s, pid, cat);
  return def && travailDeMer(def)?.type;
};

/** L'article `id` du stock du marchand, nommé par son catalogue. */
export const article = (id: string, cat: Catalogue): ValeurDuReglage => ouverte(id, garanti(catalogEntryOf(id, cat), id, 'article du marchand').label);
/** La seule valeur d'un geste qui vide (`axe`) tant que `plein` : `true`. */
export function vider(axe: 'viderLePanier' | 'viderLaVente', plein: (m: MerchantState) => boolean) {
  return reglage('marchand', axe, (s) => (s.merchant && plein(s.merchant) ? [ouverte(true, libelleDuChoix('marchand', axe))] : []));
}
/** Chaque objet d'un membre de la compagnie de l'échoppe ouverte (MyEdO/game#5251 ; MyEdO/game#5214) que `retenu` garde, fermé par la raison de `refus` ; et chaque unité que son étal reprend, au lot ou hors de lui selon `unitesAuLot`. */
export function objetsALEchoppe(axe: AxeDe<'marchand'>, retenu: (it: ItemInstance, m: MerchantState, resolveTrapping: TrappingResolver, cat: Catalogue) => boolean, refus: (it: ItemInstance, resolveTrapping: TrappingResolver, visite: { s: Jeu; m: MerchantState }, cat: Catalogue) => RaisonDuRefus | null = () => null, unitesAuLot?: boolean) {
  return reglage('marchand', axe, (s, _pid, cat) => {
  const m = s.merchant;
  if (!m) return [];
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
  const unites = unitesAuLot === undefined ? [] : unitesDeLEtal(s, m, cat).filter(({ bien }) => enVente(m, bien.uid) === unitesAuLot);
  return [...effectifDeLaCompagnie(s, m.compagnie).flatMap((h) => (h.items ?? [])
    .filter((it) => retenu(it, m, resolveTrapping, cat))
    .map((it) => ouverte(it.uid, itemLabel(it, cat), refus(it, resolveTrapping, { s, m }, cat)))),
  ...unites.map(({ bien, refus: raison }) => ouverte(bien.uid, possessionLabel(bien, cat), unitesAuLot ? null : raison && { motif: 'sellRefused', raison }))];
});
}
/** Les valeurs du choix `axe` de l'échoppe ouverte `m` (`valeurs`), et sa valeur courante. */
export function aLEchoppe(axe: AxeDe<'marchand'>, valeurs: (s: Jeu, m: MerchantState, cat: Catalogue) => readonly ValeurDuReglage[], courant?: (s: Jeu) => ValeurDuReglage['valeur']) {
  return reglage('marchand', axe, (s, _pid, cat) => (s.merchant ? valeurs(s, s.merchant, cat) : []), courant);
}
/** Le côté `mode` d'un marché, fermé par `refus`. */
export const duMarche = (mode: ModeDeMarche, refus: RaisonDuRefus | null): ValeurDuReglage => ouverte(mode, garanti(libelleDuLitteral(mode), mode, 'côté du marché'), refus);
export const baissesDe = (m: MerchantState, it: ItemInstance): number => m.sellHalvings?.[it.uid] ?? 0;
export const enVente = (m: MerchantState, uid: string): boolean => (m.sellCart ?? []).some((c) => c.uid === uid);
/** Le héros `pid` d'une rangée, hors de toute rangée tout héros : un héros du groupe. */
export const duGroupe = (s: Jeu, pid: IdDeHeros | undefined): boolean => pid === undefined || s.party.some((h) => h.id === pid);
/** Ce qui empêche de remettre une ligne de butin au héros `pid` de la rangée (`refusDeLuiDestinerLeButin`) ; `null` : rien. */
export const refusDuButin = (s: Jeu, pid: IdDeHeros | undefined): RaisonDuRefus | null => {
  const heros = pid === undefined ? undefined : membreParId(s, pid);
  return heros ? refusDeLuiDestinerLeButin(s, heros) : null;
};
/** Qui peut payer seul le panier de l'échoppe `m` : les porteurs de sa compagnie, et le membre à gages qui achète pour lui
 *  (`tientSaBourse`, `piloteIAAgit`). MyEdO/game#7875 */
export const payeursDuPanier = (s: Jeu, m: MerchantState): Combatant[] => [
  ...porteursDeLaCotisation(s, { compagnie: m.compagnie }),
  ...effectifDeLaCompagnie(s, m.compagnie).filter((h) => piloteIAAgit(h.id) && tientSaBourse(s, h)),
];
/** Le héros `pid` est-il d'un camp que la bataille finie donne vainqueur : du groupe à sa victoire, ou l'un de ses combattants. */
export function estDesVainqueurs(s: Jeu, pid: IdDeHeros | undefined): boolean {
  const { over, combatants = [] } = s.battle ?? {};
  const gagne = (camp: Camp): boolean => camp !== 'neutre' && (over ? over[camp] === 'victoire' : camp === 'groupe');
  return (gagne('groupe') && duGroupe(s, pid)) || combatants.some((c) => c.id === pid && gagne(c.camp));
}
/** La nuit à régler, au dormeur `pid` (hors de toute rangée, la troupe). */
export const nuitDuDormeur = (s: Jeu, pid: IdDeHeros | undefined) => {
  const p = s.pendingRest;
  return p?.phase === 'setup' && (pid === undefined || dormeurDuRepos(s, pid)) ? { p, dormeur: dormeurDuRepos(s, pid) } : null;
};
/** Une valeur du repos, nommée par son axe (`couchage`, `pitance`). */
export const duRepos = (v: string, axe: 'couchage' | 'pitance'): ValeurDuReglage => ouverte(v, garanti(libelleDuLitteral(v, axe), v, 'valeur du repos'));

/** Le nom du porteur `id` tel que le groupe le connaît (`nomEnVue`, #4017). */
export const nomDuPorteur = (s: Jeu, id: string): string => garanti(nomEnVue(s, id), id, 'porteur du réglage');

/** Le combattant `id` de la bataille, nommé. */
export const combattant = (s: Jeu, id: string): ValeurDuReglage => ouverte(id, nomDuPorteur(s, id));

/** Les Activités que compose le héros `h` de l'interlude : celles de son catalogue en ce lieu (`interludeCatalog`), hors
 *  de la préparation de bataille (`menerLActionDeBataille`), de ce qu'un verbe joue (`seJoueParUnVerbe`) et de ce qui est fermé à sa faction (`fermeALaFaction`) ; d'une bête, celles de son espèce (`activitesDuFamilier`). LDB 23 l.5 ;
 *  VDM 13 l.19-26 */
export const activitesComposables = (
  s: Jeu & Partial<CatalogueDeLaPartie>, h: Combatant, cat: Catalogue = catalogueDu(s),
): ActivityDef[] => (possessionEnJeu(s, h.id)
  ? (entreeDe('species', h.species, cat)?.activitesDuFamilier ?? []).map((id) => garanti(activityById(id, cat), id, 'Activité de l’espèce'))
  : interludeCatalog({ ...s, catalogue: cat }, h))
  .filter((d) => !d.contexts.includes('bataille') && !seJoueParUnVerbe(d) && !fermeALaFaction(d, conditionCtxDe(s)));

/** Ce que lit une cible de la composition pour retenir l'Activité composée `def` : elle-même (son Flow),
 *  le héros `h`, la composition `c`, et les ouvrages en cours de l'état `s`. */
export type LueDeLaComposition = (def: ActivityDef, h: Combatant, cat: Catalogue, c: CompositionDActivite, s: Jeu) => boolean;
/** Le héros `pid` de l'interlude ouvert, l'Activité qu'il compose et sa composition, quand `lue` la retient. */
export const composee = (s: Jeu, pid: IdDeHeros | undefined, lue: LueDeLaComposition, cat: Catalogue) => {
  const c = pid === undefined ? undefined : s.interlude?.perHero[pid]?.composition;
  const h = c && pid !== undefined ? porteurParId({ ...s, catalogue: cat }, pid) : undefined;
  const def = c && activityById(c.activite, cat);
  return h && c && def && lue(def, h, cat, c, s) ? { h, c, def } : null;
};
/** Une Activité du catalogue, hors de ce que l'Artisanat, l'Apprentissage et l'Entraînement composent à part. */
export function duCatalogue(d: ActivityDef): boolean {
  return !fabriqueDuCatalogue(d) && !brasse(d) && !ouvrageDePoseDe(d) && !joue('apprendreLeTalent')(d) && !joue('sEntrainer')(d);
}
/** L'ouvrage que poursuit la composition `c` (`chantierVise`). */
export const chantierDe = (s: Jeu, d: ActivityDef, h: Combatant, cat: Catalogue, c: CompositionDActivite) => chantierVise({ ...s, catalogue: cat }, h, d, c.cibles);
/** L'ouvrage d'Artisanat à engager, la composition n'en poursuivant aucun. LDB 23 l.74 */
export function aEngager(d: ActivityDef, h: Combatant, cat: Catalogue, c: CompositionDActivite, s: Jeu): boolean {
  return fabriqueDuCatalogue(d) && !chantierDe(s, d, h, cat, c);
}
/** La potion à brasser, la composition n'en poursuivant aucune. VDM 75 l.234 */
export const aBrasser: LueDeLaComposition = (d, h, cat, c, s) => brasse(d) && !chantierDe(s, d, h, cat, c);
/** La Qualité à poser, gravure ou retouche à engager. DPG 33 l.7 ; LSS 42 l.95 */
export function aPoser(d: ActivityDef, h: Combatant, cat: Catalogue, c: CompositionDActivite, s: Jeu): boolean {
  return !!ouvrageDePoseDe(d) && !chantierDe(s, d, h, cat, c);
}
/** L'artefact que compose ou poursuit l'Artisanat du héros (`creeUnArtefact`). ADE II 21 l.98 */
export const enCreation: LueDeLaComposition = (d, h, cat, c, s) => {
  const chantier = fabriqueDuCatalogue(d) ? chantierDe(s, d, h, cat, c) : undefined;
  return fabriqueDuCatalogue(d) && !chantier?.ouvrage.objet?.aConstruire && creeUnArtefact(objetDuChantier(chantier, c), cat);
};
/** L'artefact à commander à des artisans (`commandeDOuvrage`). ADE II 21 l.83 */
export function aCommander(d: ActivityDef): boolean {
  return commandeDOuvrage(d) !== undefined;
}
/** L'ouvrage à engager ou à commander qui porte un Sort (`porteUnSort`). ADE II 21 l.398 */
export function aLier(d: ActivityDef, h: Combatant, cat: Catalogue, c: CompositionDActivite, s: Jeu): boolean {
  return (aEngager(d, h, cat, c, s) || aCommander(d)) && porteUnSort(entreeDe('trappings', c.ouvrage, cat));
}
/** L'ouvrage à engager, à graver ou à commander qui demande un Groupe (`groupesDeLaComposition`). ADE II 21 l.466 ; DPG 34 l.53 */
export function aViser(d: ActivityDef, h: Combatant, cat: Catalogue, c: CompositionDActivite, s: Jeu): boolean {
  return (aEngager(d, h, cat, c, s) || aPoser(d, h, cat, c, s) || aCommander(d)) && groupesDeLaComposition(h, d, c, cat).length > 0;
}
/** La rune à graver qui retient une phrase (`demandeUnePhrase`). DPG 34 l.271 */
export const aDicter: LueDeLaComposition = (d, h, cat, c, s) => aPoser(d, h, cat, c, s) && demandeUnePhrase(d, c, cat);
/** L'artefact en cours du héros, à qui l'Artisanat donne une séance. ADE II 21 l.98 */
export const poursuitUnArtefact: LueDeLaComposition = (...lu) => enCreation(...lu) && !aEngager(...lu);
/** L'objet que donne le Flow de l'Activité, à spécialiser (`objetASpecialiser`). VDM 75 l.255 */
export function aSpecialiser(d: ActivityDef, _h: Combatant, cat: Catalogue): boolean {
  return d.flow !== undefined && objetASpecialiser(d.flow, cat) !== undefined;
}
/** L'objet que donne le Flow de l'Activité, à composer avec ses Atouts (`objetAComposer`). AA 85 l.54 */
export const aComposer: LueDeLaComposition = (d) => objetAComposer(d) !== undefined;
/** Celui-là se compose sous un plafond, avec ses Atouts. AA 85 l.54 */
export function sousPlafond(d: ActivityDef): boolean {
  return 'plafond' in (objetAComposer(d) ?? {});
}
/** Une cible de l'Activité composée : l'Activité que `lue` retient, chacune de `liste` sur son héros, sa valeur et son nom. */
export interface CibleDeLaComposition<T> {
  lue: LueDeLaComposition;
  liste: (h: Combatant, def: ActivityDef, s: Jeu, c: CompositionDActivite, cat: Catalogue) => readonly T[];
  valeur: (x: T) => string;
  libelle: (x: T, cat: Catalogue, s: Jeu) => string;
}
/** Les valeurs du choix `axe` de la cible `c`, au héros `pid` qui compose l'Activité qu'elle vise, chacune fermée par son
 *  refus (`refusDeLaValeur`). */
export function valeursDeLaCible<T>(axe: AxeDuBrouillon, c: CibleDeLaComposition<T>) {
  return (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue): ValeurAJuger[] => {
  const lu = composee(s, pid, c.lue, cat);
  if (!lu) return [];
  const etat = { ...s, catalogue: cat };
  return c.liste(lu.h, lu.def, s, lu.c, cat).map((x) => {
    const valeur = c.valeur(x);
    return aJuger(valeur, c.libelle(x, cat, s), () => refusDeLaValeur(etat, lu.h.id, lu.c, axe, valeur));
  });
};
}
/** Le choix de la cible `cle` de l'Activité composée que retient `lue`, du catalogue par défaut (`duCatalogue`). */
export function cibleDuCatalogue<T>(axe: 'objet' | 'traitPsychologique' | 'discipline', cle: keyof CompositionDActivite['cibles'], c: Omit<CibleDeLaComposition<T>, 'lue'>, lue: LueDeLaComposition = duCatalogue) {
  return reglage('interlude', axe, valeursDeLaCible(axe, { ...c, lue }), (s, pid, cat) => composee(s, pid, lue, cat)?.c.cibles[cle] ?? null);
}

/** Le Rituel choisi de l'Activité composée qui en accomplit un. VDM 13 l.13 */
export const rituelCompose = (def: ActivityDef, c: CompositionDActivite, cat: Catalogue): SpellData | undefined =>
  (joue('accomplirLeRituel')(def) && c.cibles.spellId !== undefined ? entreeDe('spells', c.cibles.spellId, cat) : undefined);

/** Ce que coûte une valeur : des PX, un prix, une Faveur due, ou des points d'Encombrement de la marchandise nommée. */
export type CoutDeLaValeur = { px: number } | { prix: Money } | { faveur: FavorLevel } | { fret: { nom: string; enc: number } };
/** Une cible de l'Activité composée dont une valeur peut coûter : ce que coûte chacune. */
export interface CibleACout<T> extends CibleDeLaComposition<T> { cout: (x: T, cat: Catalogue) => CoutDeLaValeur | null }
export function aCout<T>(c: CibleACout<T>): CibleACout<T> {
  return c;
}
/** LDB 23 l.72-76 ; ADE3 11 l.19 */
export const OUVRAGE = aCout({ lue: aEngager, liste: (h, activite, s, c, cat) => craftCatalog(cat, h.size, { ...c, sort: sortDeLOuvrage(c, cat) }, (id) => materiauxOfferts({ ...s, catalogue: cat }, h, activite, id)).map((o) => ({ ...o, materialsBrass: o.materialsBrass && coutDesMateriaux(s, o.materialsBrass) })), valeur: (o) => o.id, libelle: (o) => o.label, cout: (o) => (o.materialsBrass === null ? null : { prix: fromBrass(o.materialsBrass) }) });
/** Les Possessions qu'un genre d'artefact couvre, au prix de leur commande, aucun tant qu'il y manque un Sort. ADE II 21 l.25-36, l.79 */
export const COMMANDE = aCout({
  lue: aCommander,
  liste: (h, def, _s, c, cat) => craftCatalog(cat, h.size).flatMap(({ id, label }) => {
    const t = garanti(entreeDe('trappings', id, cat), id, 'ouvrage');
    if (!seCommandeEnArtefact(t, cat)) return [];
    const prix = prixDeLArtefactCommande(h, def, ouvrageCompose(t, c, cat), cat);
    return prix === undefined && !porteUnSort(t) ? [] : [{ id, label, prix }];
  }),
  valeur: (o) => o.id, libelle: (o) => o.label, cout: (o) => (o.prix === undefined ? null : { prix: fromBrass(o.prix) }),
});
/** DSLF 040 l.11 */
export const OBJET_AU_NOIR = aCout({
  lue: aComposer, liste: (_h, def, _s, _c, cat) => objetsAuNoir(objetAComposer(def), cat), valeur: (o) => o.id, libelle: (o) => o.label, cout: (o) => ({ prix: fromBrass(o.prix) }),
});
/** AA 85 l.54 */
export const OBJET_COMPOSE = aCout({
  lue: sousPlafond, liste: (h, _activite, _s, c, cat) => craftCatalog(cat, h.size).flatMap((o) => { const compose = objetCompose(h, o.id, c.atouts, cat); return compose ? [{ ...o, compose }] : []; }),
  valeur: (o) => o.id, libelle: (o) => o.label, cout: (o) => ({ prix: { gold: o.compose.prix, silver: 0, brass: 0 } }),
});
/** Les potions qui se brassent, au prix de leurs ingrédients. VDM 75 l.253, l.288 */
export const POTION = aCout({
  lue: aBrasser, liste: (h, def, s, c, cat) => potionsABrasser(cat).map(({ id, label }) => ({ id, label, prix: prixDuBrassage({ ...s, catalogue: cat }, h, def, c, id) })),
  valeur: (o) => o.id, libelle: (o) => o.label, cout: (o) => (o.prix ? { prix: fromBrass(o.prix) } : null),
});

/** Le héros `pid` qui compose une Activité qui finance un niveau à crédit (`niveauAFinancer`), et ce niveau. ADE3 06 l.24 ;
 *  ADE3 08 l.7 */
export function financee(s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue) {
  const lu = composee(s, pid, (d) => sortesABatir(d).length > 0 || developpeLEntreprise(d), cat);
  const niveau = lu && niveauAFinancer({ ...s, catalogue: cat }, lu.h.id, lu.def, lu.c);
  return lu && niveau ? { ...lu, niveau } : null;
}

/** L'associé dont la composition du héros `pid` règle l'apport : celui qu'elle choisit, sinon le preneur. */
export function associeDe(c: CompositionDActivite, pid: IdDeHeros): IdDeHeros {
  return c.associe ?? pid;
}

/** Les bornes de l'apport de l'associé de la composition du héros `pid` : de 0 au plus que couvrent sa bourse et le coût
 *  du niveau qu'elle finance. ADE3 06 l.24 */
export function bornesDeLApport(s: Jeu, pid: IdDeHeros, cat: Catalogue) {
  const lu = financee(s, pid, cat);
  const associe = lu && s.party.find((h) => h.id === associeDe(lu.c, pid));
  return lu && associe ? { min: 0, max: Math.min(lu.niveau.cout, toBrass(bourseOf(associe))) } : null;
}

/** Les Sources de revenu qu'offre la composition du héros `pid` : à ses Revenus (`activiteDeLEdition`), celles de l'Entreprise
 *  qu'il gère, sa carrière en tête (`carriere`) ; quand elle développe son Entreprise, celles dont le niveau suivant relève
 *  une au choix (`sourcesARelever`). ADE3 06 l.40, l.46 ; ADE3 09 l.47 */
export function sourcesDeLaComposition(s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue) {
  const lu = composee(s, pid, () => true, cat);
  const etat = { ...s, catalogue: cat };
  const ref = lu && entrepriseDuHeros(etat, lu.h.id);
  if (!lu || !ref) return null;
  if (lu.def.id === activiteDeLEdition(lu.h, 'revenus', cat).id) {
    const sources = sourcesDeLEntreprise(etat, ref);
    return sources.length ? { ...lu, sources, carriere: true } : null;
  }
  const aRelever = developpeLEntreprise(lu.def) ? sourcesARelever(etat, ref) : undefined;
  return aRelever ? { ...lu, sources: aRelever.sources, carriere: false } : null;
}

/** Ce que doit le héros `pid` de l'interlude (`creanceDuHeros`). ADE3 07 l.23 */
export const creanceAReglerPar = (s: Jeu, pid: IdDeHeros | undefined) => (pid === undefined || !s.interlude?.perHero[pid] ? undefined : creanceDuHeros(s, pid));
