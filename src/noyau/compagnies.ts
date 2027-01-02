/**
 * LES COMPAGNIES (MyEdO/game#5251, design D1 de #5199) : une compagnie tient une réserve de héros hors du groupe
 * engagé (`party`). L'effectif d'une compagnie est sa réserve, plus `party` pour la compagnie du groupe
 * (`compagnieDuGroupe`). Un héros n'a qu'une place : `party`, une réserve ou une geôle (`placeDuHeros`).
 */
import type { Combatant } from '../engine/types';
import { sansMaterielDeCamp } from '../engine/exposure';
import type { Designe } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Possession } from '../engine/possession';
import type { Compagnie, Jeu, EtatObserve } from './etat';
import type { Detenu, MembreDeLaReserve } from './etatDesCompagnies';
import type { Objective, PorteurDObjectif } from './etatDeBataille';
import type { Set } from './flowTypes';
import type { IdDeCompagnie, IdDeHerosPlace } from './designations';
import { PARTICIPANT_LOCAL, type IdParticipantDeCampagne } from './participantsDeCampagne';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Id } from '../data/schemas/grammaire/ref';
import type { TrappingRef } from '../data/schemas/grammaire/reference';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { TailleDeMenace } from './profilsDeCompagnie';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { isNamed } from '../data/schemas/catalogue/porteurs';
import { lieuDeLaFaction, noeudDe, relationsDe, tenantDe } from '../engine/factions';
import { nombreDHommes } from '../engine/effectifs';
import type { Tenant } from '../data/schemas/grammaire/faction';
import { isOutOfAction } from '../engine/poseDesEtats';
import { refusDeRecuperation } from '../engine/rest';
import { catalogueDu } from '../engine/catalogueDu';
import { conscienceDe } from '../engine/gages';
import { dayIndex } from '../engine/clock';
import { graineDerivee } from '../engine/dice';
import { auxDesDe } from './battleRng';
import { passifsPosesSur } from '../engine/suspension';
import { passifsAvecLesTraits } from '../engine/trauma';
import { actorIn } from './monde/combatants';
import { marquesDuMonde } from './monde/usable';
import { caracDuCombattant, nombreDeMisHorsDeCombat, type Referent } from '../engine/formule';
import { dataLabel } from '../data/schemas/dataLabel';
import { memoParIdentiteEtDeps } from '../lib/memoParIdentite';

/** L'id de la compagnie du groupe, née avec l'état (`etatInitialDuJeu`) ; hors de la forme des ids forgés
 *  (`forgerUnId`). MyEdO/game#5474 */
export const ID_DE_LA_COMPAGNIE_DU_GROUPE: IdDeCompagnie = 'compagnie-du-groupe';

/** L'id de la compagnie du groupe d'un joueur sans bande (`groupeSansBande`), hors de la forme des ids forgés.
 *  MyEdO/game#5325 */
export const ID_DE_LA_COMPAGNIE_SANS_BANDE: IdDeCompagnie = 'compagnie-sans-bande';

/** Le joueur du groupe de `s` n'a-t-il plus de bande : il tient le monde des autres. PUR. MyEdO/game#5325 */
export const groupeSansBande = (s: Pick<Jeu, 'compagnieDuGroupe'>): boolean => s.compagnieDuGroupe === ID_DE_LA_COMPAGNIE_SANS_BANDE;

/** Ce qu'une lecture des compagnies lit de l'état. */
export type EtatDesCompagnies = Pick<Jeu, 'party' | 'compagnies' | 'compagnieDuGroupe'>;

/** Une compagnie engagée dans un camp d'une rencontre à `adversaire` (`lancerLeCombat`), et ceux de sa réserve qu'elle y
 *  engage. #5252, D3 de #5199 */
export interface AdversaireDuCombat {
  compagnie: IdDeCompagnie;
  membres: readonly IdDeHerosPlace[];
}

/** Les camps de compagnies d'une rencontre à `adversaire` (`lancerLeCombat`) : `groupe`, les compagnies du camp du groupe,
 *  absent quand ce camp est le groupe engagé (`party`) ; `adverses`, celles de chaque camp adverse, au rang de son nom (`CAMPS_ADVERSES`).
 *  MyEdO/game#5753 ; MyEdO/game#5210 */
export interface CampsDeLaRencontre {
  groupe?: readonly AdversaireDuCombat[];
  adverses: readonly (readonly AdversaireDuCombat[])[];
}

/** La compagnie d'id `id` de `s`. */
export const compagnieParId = (s: Pick<Jeu, 'compagnies'>, id: IdDeCompagnie): Compagnie | undefined =>
  s.compagnies.find((c) => c.id === id);

/** Joue `corps`, l'affaire `affaire` de la compagnie `id` : sous un tour de campagne, celle d'une compagnie pilotée se joue à ses dés, tirés de la
 *  compagnie, de l'affaire et de sa date (`graineDerivee`), que rien de ce que fait un joueur ne décale. MyEdO/game#7989, MyEdO/game#8184 */
export function auxDesDeLaCompagnie(s: Pick<Jeu, 'compagnies' | 'tourDeCampagne'>, id: IdDeCompagnie | undefined, affaire: string, date: number, corps: () => void): void {
  if (s.tourDeCampagne && id !== undefined && compagnieParId(s, id)?.pilotage) auxDesDe(graineDerivee(s.tourDeCampagne.graine, affaire, id, date), corps);
  else corps();
}

/** Le sac de couchage qu'apporte la recrue `h` d'une compagnie de l'IA, au cœur où qui dort dehors sans rien s'épuise
 *  (`campSchema`) : aucun sous un autre cœur, ni à qui a déjà son couchage. Valeur maison MyEdO/game#6362. CRB 030 l.31 */
export const couchageDeLaRecrue = (s: Pick<Jeu, 'compagnies'>, id: IdDeCompagnie, h: Combatant, cat: Catalogue): TrappingRef[] =>
  (compagnieParId(s, id)?.pilotage !== undefined && entreeDe('regles', 'camper', cat)?.camp?.materielCompense && sansMaterielDeCamp([h]).length ? [{ id: 'sac-de-couchage' }] : []);

/** Ce qui retient tout geste au tour de campagne : un combat, ou une rencontre révélée ; `null` : rien. PUR. */
export const refusDuTourRetenu = (s: Pick<Jeu, 'battle' | 'tourDeCampagne'>): RaisonDuRefus | null =>
  (s.battle ? { motif: 'tourApresLeCombat' } : s.tourDeCampagne?.rencontres.length ? { motif: 'tourRevele' } : null);

/** La compagnie `id`, libre d'un geste hors de son ordre de tour, ou ce qui le lui refuse : un combat, une rencontre révélée, ou elle est inconnue. PUR. */
export function compagnieQuiAgit(s: Pick<Jeu, 'battle' | 'tourDeCampagne' | 'compagnies'>, id: IdDeCompagnie): { c: Compagnie; refus?: undefined } | { refus: RaisonDuRefus } {
  const retenu = refusDuTourRetenu(s);
  if (retenu) return { refus: retenu };
  const c = compagnieParId(s, id);
  return c ? { c } : { refus: { motif: 'compagnieHorsDeLaPartie' } };
}

/** La compagnie `id`, libre d'un geste (`compagnieQuiAgit`) au lieu de la carte où elle se tient, ou ce qui le lui refuse. PUR. */
export function compagnieAuLieu(s: Pick<Jeu, 'battle' | 'tourDeCampagne' | 'compagnies' | 'worldMap'>, id: IdDeCompagnie): { c: Compagnie; lieu: IdDeLieu; carte: NonNullable<Jeu['worldMap']>; refus?: undefined } | { refus: RaisonDuRefus } {
  const agit = compagnieQuiAgit(s, id);
  if (agit.refus) return agit;
  const { c } = agit;
  return c.position && s.worldMap ? { c, lieu: c.position.lieu, carte: s.worldMap } : { refus: { motif: 'compagnieHorsCarte', compagnie: dataLabel(c.label) } };
}

/** La compagnie `c` est-elle celle d'un joueur : ni pilotée, ni la garde d'un lieu. PUR. */
export const estDUnJoueur = (c: Pick<Compagnie, 'pilotage' | 'garde'>): boolean => !c.pilotage && !c.garde;

/** La première affaire en attente du tour est-elle une rixe (`RencontreDuTour.rixe`). PUR. LDB 18 l.30 ; MyEdO/game#7194 */
export const rixeEnCours = (s: Pick<Jeu, 'tourDeCampagne'>): boolean => {
  const r = s.tourDeCampagne?.rencontres[0];
  return r !== undefined && 'lieu' in r && 'camps' in r && r.rixe === true;
};

/** La compagnie `id` désignée au journal : son id, son libellé (son id, absente de `s`). */
export const designeLaCompagnie = (s: Pick<Jeu, 'compagnies'>, id: IdDeCompagnie): Designe => ({ id, nom: compagnieParId(s, id)?.label ?? id });

/** Les héros de la réserve de la compagnie `c`. */
export const herosDeLaReserve = (c: Compagnie): Combatant[] => c.reserve.map((m) => m.heros);

/** L'effectif de la compagnie `id` : sa réserve, précédée du groupe engagé pour la compagnie du groupe. */
export function effectifDeLaCompagnie(s: EtatDesCompagnies, id: IdDeCompagnie): Combatant[] {
  const c = compagnieParId(s, id);
  const reserve = c ? herosDeLaReserve(c) : [];
  return id === s.compagnieDuGroupe ? [...s.party, ...reserve] : reserve;
}

/** Le participant qui tient la compagnie `id` de `s` : le sien (`Compagnie.participant`), sinon le participant local. PUR. */
export const participantDeLaCompagnie = (s: Pick<Jeu, 'compagnies'>, id: IdDeCompagnie): IdParticipantDeCampagne =>
  compagnieParId(s, id)?.participant ?? PARTICIPANT_LOCAL;

/** Les compagnies que tient le participant `participant` (`participantDeLaCompagnie`), hors de celles qu'aucun siège ne mène
 *  (`compagnieTenante`) et de celle d'un groupe sans bande (`groupeSansBande`). PUR. MyEdO/game#5325 */
export const compagniesDuParticipant = (s: Pick<Jeu, 'compagnies'>, participant: IdParticipantDeCampagne): Compagnie[] =>
  s.compagnies.filter((c) => !c.pilotage && !c.candidats && !groupeSansBande({ compagnieDuGroupe: c.id }) && participantDeLaCompagnie(s, c.id) === participant);

/** Les compagnies du participant `participant` ont-elles des membres, détenus compris, et aucun qui survive : morts, ou damnés ? PUR.
 *  LDB 19 l.89 ; MyEdO/game#5325 ; MyEdO/game#7658 */
export function sansSurvivant(s: EtatDesCompagnies & Pick<Jeu, 'detenus'>, participant: IdParticipantDeCampagne): boolean {
  const siens = compagniesDuParticipant(s, participant).flatMap((c) => [...effectifDeLaCompagnie(s, c.id), ...s.detenus.flatMap((d) => (d.compagnie === c.id ? [d.heros] : []))]);
  return siens.length > 0 && siens.every((h) => h.dead || h.damned);
}

/** L'état tel que le lit la compagnie `id` quand elle agit : ses membres vivants y sont le groupe engagé, sans navire de
 *  campagne ; celui du groupe, l'état lui-même. PUR. MyEdO/game#7625 */
export const vueDeLaCompagnie = <S extends EtatDesCompagnies & Pick<Jeu, 'vessel'>>(s: S, id: IdDeCompagnie): S => (id === s.compagnieDuGroupe ? s : {
  ...s, party: effectifDeLaCompagnie(s, id).filter((h) => !h.dead), compagnieDuGroupe: id, vessel: null,
  compagnies: s.compagnies.map((c) => (c.id === id ? { ...c, reserve: [] } : c)),
});

/** Les membres vivants de la compagnie `id` de `s` détachés d'une autre (`Combatant.gages`) : ceux qu'elle emploie. Lus
 *  par les sièges d'une affaire (`siegesDeLaRencontre`) et la tenue d'une compagnie de l'IA (`tientAuMonde`). PUR.
 *  MyEdO/game#7015 ; MyEdO/game#7022 */
export const detachesDeLaCompagnie = (s: EtatDesCompagnies, id: IdDeCompagnie): Combatant[] =>
  effectifDeLaCompagnie(s, id).filter((h) => !h.dead && h.gages?.detacheDe !== undefined);

/** Les héros vivants du groupe de `s` que la compagnie `id` emploie. PUR. */
export const herosDuGroupeEmployes = (s: EtatDesCompagnies, id: IdDeCompagnie): Combatant[] =>
  detachesDeLaCompagnie(s, id).filter((h) => h.gages?.detacheDe === s.compagnieDuGroupe);

/** La compagnie qui emploie le groupe de `s`, sans héros vivant engagé : la première qui emploie l'un des siens ; `undefined` :
 *  le groupe mène sa propre compagnie. PUR. */
export const employeurDuGroupe = (s: EtatDesCompagnies): Compagnie | undefined =>
  (s.party.some((h) => !h.dead) ? undefined : s.compagnies.find((c) => herosDuGroupeEmployes(s, c.id).length > 0));

/** Les voyageurs d'un trajet : le groupe, ou une compagnie du tour de campagne. */
export type VoyageursDuTrajet = 'groupe' | { compagnie: IdDeCompagnie };

/** Les membres logés de `c` (`MembreDeLaReserve.lieu`) qui le restent quand elle part : aucun pour une compagnie pilotée,
 *  dont le départ clôt chaque logement (`quitterLeLogement`, `tourDeCampagne/`). MyEdO/game#5906, MyEdO/game#7127 */
export const logesQuiRestent = (c: Compagnie): ReadonlySet<string> =>
  new Set(c.pilotage ? [] : c.reserve.flatMap((m) => (m.lieu ? [m.heros.id] : [])));

/** L'effectif des `voyageurs` : le groupe (`party`), ou l'effectif de la compagnie (`effectifDeLaCompagnie`) sans ses
 *  membres logés qui restent à leur lieu (`logesQuiRestent`). MyEdO/game#7127 */
export function effectifDesVoyageurs(s: EtatDesCompagnies, voyageurs: VoyageursDuTrajet): Combatant[] {
  if (voyageurs === 'groupe') return s.party;
  const c = compagnieParId(s, voyageurs.compagnie);
  const loges = c ? logesQuiRestent(c) : new Set<string>();
  return effectifDeLaCompagnie(s, voyageurs.compagnie).filter((h) => !loges.has(h.id));
}

/** Ce que les vivants de `voyageurs` ajoutent à chaque dé de météo de leur route (op passive `decalageDuDe`). HEPG 46 l.73 */
export const decalageDeMeteoDesVoyageurs = (s: EtatDesCompagnies, voyageurs: VoyageursDuTrajet): number =>
  effectifDesVoyageurs(s, voyageurs).filter((h) => !h.dead).flatMap(passifsPosesSur).reduce((n, o) => (o.op === 'decalageDuDe' && o.table === 'meteo' ? n + o.mod : n), 0);

type EtatDuDepart = EtatDesCompagnies & { readonly catalogue?: Catalogue; readonly reglageDuTour?: Jeu['reglageDuTour'] };

/** Les vivants des `voyageurs` de `s` que leur Conscience professionnelle retient chez eux (`conscienceDe`, `sedentaire`) ;
 *  aucun quand personne d'autre ne part, ni sur une carte d'une seule région (`ReglageDuTour.trajets`). PUR. AA 74 l.197 */
export function sedentairesParmi(s: EtatDuDepart, voyageurs: VoyageursDuTrajet): Combatant[] {
  if (s.reglageDuTour?.trajets === 'locaux') return [];
  const vivants = effectifDesVoyageurs(s, voyageurs).filter((h) => !h.dead);
  const restent = vivants.filter((h) => conscienceDe(h.conscience, catalogueDu(s))?.sedentaire);
  return restent.length < vivants.length ? restent : [];
}

/** `s` tel que les `voyageurs` y prennent la route : sans leurs sédentaires (`sedentairesParmi`). PUR. AA 74 l.197 */
export function enPartance<S extends EtatDuDepart>(s: S, voyageurs: VoyageursDuTrajet): S {
  const restent = new Set(sedentairesParmi(s, voyageurs).map((h) => h.id));
  if (!restent.size) return s;
  return {
    ...s, party: s.party.filter((h) => !restent.has(h.id)),
    compagnies: s.compagnies.map((c) => ({ ...c, reserve: c.reserve.filter((m) => !restent.has(m.heros.id)) })),
  };
}

/** Le héros `heros` est-il loin de la compagnie `id`, parti en éclaireur (`Compagnie.eclaireur`) ? PUR. MyEdO/game#7875 */
export const auLoinEnEclaireur = (s: Pick<Jeu, 'compagnies'>, id: IdDeCompagnie, heros: string): boolean => compagnieParId(s, id)?.eclaireur?.membre === heros;

/** Les membres debout de la compagnie `id` : son effectif (`effectifDeLaCompagnie`) sans ceux qui sont hors de combat
 *  (`isOutOfAction`), morts compris, ni son éclaireur au loin (`auLoinEnEclaireur`), sous le catalogue de `s`. Ceux par qui la compagnie agit sur la carte : rencontres,
 *  menaces, prise et seuil de repli du tour de campagne, et les combattants qu'elle y engage. MyEdO/game#6081 */
export const membresDebout = (s: EtatDesCompagnies & { readonly catalogue?: Catalogue }, id: IdDeCompagnie): Combatant[] =>
  effectifDeLaCompagnie(s, id).filter((h) => !isOutOfAction(h, catalogueDu(s)) && !auLoinEnEclaireur(s, id, h.id));

/** Les ops passives `nom` que tiennent les membres debout de la compagnie `id` (`membresDebout`), une même source comptée une fois par table qu'elle vise, quel que
 *  soit le nombre de ses porteurs. PUR. Salzenmund 65 l.44 ; MyEdO/game#5215 */
export function passifsDeLaBande<N extends OpPassive['op']>(s: EtatDesCompagnies & { readonly catalogue?: Catalogue }, id: IdDeCompagnie, nom: N): Extract<OpPassive, { op: N }>[] {
  const parSource = new Map<string, Extract<OpPassive, { op: N }>>();
  for (const { op, src, label } of membresDebout(s, id).flatMap((h) => passifsAvecLesTraits(h, catalogueDu(s))))
    if (op.op === nom) parSource.set(`${src ? `${src.category}/${src.id}` : label}/${op.op === 'decalageDuDe' ? op.table : ''}`, op as Extract<OpPassive, { op: N }>);
  return [...parSource.values()];
}

/** Le nombre d'hommes par qui la compagnie `id` se bat : ses membres debout (`membresDebout`) et ses hommes en nombre
 *  (`Compagnie.effectif`). MyEdO/game#7672 */
export const hommesDebout = (s: EtatDesCompagnies & { readonly catalogue?: Catalogue }, id: IdDeCompagnie): number =>
  membresDebout(s, id).length + nombreDHommes(compagnieParId(s, id)?.effectif);

/** La compagnie `c` est-elle en lice : un homme debout (`hommesDebout`), ni vaincue à son lieu (`Compagnie.vaincue`), ni
 *  cachée (`Compagnie.cachee`) ; elle prend part aux rencontres, menace, prend un lieu. MyEdO/game#6081 ;
 *  MyEdO/game#7467 */
export const enLice = (s: Jeu, c: Compagnie): boolean => !c.vaincue && !c.cachee && hommesDebout(s, c.id) > 0;

/** Le jeu compte-t-il déjà toutes les compagnies pilotées que son réglage admet (`ReglageDuTour.compagniesAuPlus`) :
 *  nulle autre ne se lève. PUR. MyEdO/game#8005 */
export const compagniesAuComplet = (s: Jeu): boolean =>
  s.compagnies.filter((c) => c.pilotage).length >= (s.reglageDuTour?.compagniesAuPlus ?? Infinity);

/** La faction `faction`, qui a une levée au réglage, ne lève-t-elle plus personne : le jeu est au complet
 *  (`compagniesAuComplet`), ou elle compte déjà toutes les compagnies que sa levée admet
 *  (`LeveeDeFaction.plafond`), hors des compagnies franches qu'elle paie. MyEdO/game#5959 */
export function leveeAuPlafond(s: Jeu, faction: Id<'faction'>): boolean {
  const levee = s.reglageDuTour?.levees?.[faction];
  return levee !== undefined && (compagniesAuComplet(s) || s.compagnies.filter((c) => c.faction === faction && !c.franche).length >= levee.plafond);
}

/** Les membres à refaire de la compagnie `id` : son effectif vivant (`effectifDeLaCompagnie`) hors de combat
 *  (`isOutOfAction`) que le repos refuse de soigner pour privation (`refusDeRecuperation`), sous le catalogue de `s`.
 *  Lu par le repli du tour de campagne. LDB 18 l.336 ; MyEdO/game#6112 */
export const membresARefaire = (s: EtatDesCompagnies & { readonly catalogue?: Catalogue }, id: IdDeCompagnie): Combatant[] =>
  effectifDeLaCompagnie(s, id).filter((h) => !h.dead && isOutOfAction(h, catalogueDu(s)) && refusDeRecuperation(h, catalogueDu(s)) === 'prive');

/** La taille de la menace qu'est la compagnie `c` (`ProfilDeCompagnie.menace`), `undefined` : elle n'en est pas une. PUR. MyEdO/game#5215 */
export const menaceDe = (s: Pick<Jeu, 'profilsDeCompagnie'>, c: Compagnie | undefined): TailleDeMenace | undefined =>
  (c?.pilotage ? s.profilsDeCompagnie[c.pilotage.profil]?.menace : undefined);

/** La compagnie `id` a-t-elle un des siens prisonnier de guerre : elle l'attend. PUR. MyEdO/game#7707 */
export const aDesCaptifs = (s: Pick<Jeu, 'detenus'>, id: IdDeCompagnie): boolean => s.detenus.some((d) => estDetention(d) && d.captif !== undefined && d.compagnie === id && !d.heros.dead);

/** La compagnie `id` est-elle vidée par la mort : des membres (`effectifDeLaCompagnie`), tous morts, et nul détenu vivant qui
 *  lui reviendra au terme de sa détention ou son amende payée, ni prisonnier de guerre ; une compagnie vide qui vient de naître ne l'est pas. Lu par le recrutement du pilote et la dissolution du tour. MyEdO/game#5959 */
export function videeParLaMort(s: EtatDesCompagnies & Pick<Jeu, 'detenus'>, id: IdDeCompagnie): boolean {
  const membres = effectifDeLaCompagnie(s, id);
  return membres.length > 0 && membres.every((h) => h.dead)
    && !s.detenus.some((d) => d.compagnie === id && !d.heros.dead && rendraSonHeros(d));
}

/** MyEdO/game#5302 */
export const reserveDuGroupe = (s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe'>): readonly MembreDeLaReserve[] =>
  compagnieParId(s, s.compagnieDuGroupe)?.reserve ?? [];

/** Le lieu de la carte où se tient le groupe : la position de la compagnie du groupe ; `null` en route ou hors carte.
 *  MyEdO/game#5474 */
export const positionDuGroupe = (s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe'>): RefDeLieu | null =>
  compagnieParId(s, s.compagnieDuGroupe)?.position ?? null;

/** Le navire de campagne est à quai (`vessel.escale`) à un lieu où le groupe n'est pas. MSRC 30 l.5-7 */
export const navireAmarreAilleurs = (s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe'> & { vessel?: Jeu['vessel'] }): boolean =>
  s.vessel?.escale !== undefined && s.vessel.escale !== positionDuGroupe(s)?.lieu;

/** Le refus d'un geste sur la position ou la composition de la compagnie du groupe tant qu'elle est en route
 *  (`travelPlan`), ou `null`. MyEdO/game#5474 */
export const refusEnRoute = (s: Pick<Jeu, 'travelPlan'>): RaisonDuRefus | null => (s.travelPlan ? { motif: 'enRoute' } : null);

/** Le refus d'un geste entre la compagnie `de` et la compagnie `vers` qui ne se tiennent pas au même lieu de la carte
 *  (`position.lieu` ; deux compagnies hors de la carte se tiennent ensemble), ou dont l'une se cache (`Compagnie.cachee`),
 *  ou `null`. MyEdO/game#5474 ; MyEdO/game#7467 */
export function refusAutreLieu(s: Pick<Jeu, 'compagnies'>, de: IdDeCompagnie, vers: IdDeCompagnie): RaisonDuRefus | null {
  const [une, autre] = [de, vers].map((id) => compagnieParId(s, id));
  return !une?.cachee && !autre?.cachee && une?.position?.lieu === autre?.position?.lieu ? null : { motif: 'compagnieAilleurs', qui: dataLabel(autre?.label, vers) };
}

/** Les compagnies de `compagnies`, celle d'id `id` passée par `changer`, les autres intactes. MyEdO/game#5474 */
export const avecLaCompagnie = (compagnies: readonly Compagnie[], id: IdDeCompagnie, changer: (c: Compagnie) => Compagnie): Compagnie[] =>
  compagnies.map((c) => (c.id === id ? changer(c) : c));

/** La compagnie `id` de la partie devient `changer` d'elle-même (`avecLaCompagnie`). */
export function changerLaCompagnie(set: Set, id: IdDeCompagnie, changer: (c: Compagnie) => Compagnie): void {
  set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, id, changer) }));
}

/** Les drapeaux de la partie (`EtatDeJeu.flags`) et les compagnies de `s` quand `compagnie` y devient celle du groupe :
 *  l'ancienne reprend ceux de la partie (`Compagnie.flags`), `compagnie` y porte les siens et les marques d'épuisement du
 *  monde (`marquesDuMonde`), communes à toutes. PUR. MyEdO/game#7122 ; MyEdO/game#5325 */
export function drapeauxALaBascule(s: Pick<Jeu, 'flags' | 'compagnies' | 'compagnieDuGroupe'>, compagnie: IdDeCompagnie): Pick<Jeu, 'flags' | 'compagnies'> {
  const compagnies = avecLaCompagnie(s.compagnies, s.compagnieDuGroupe, (c) => ({ ...c, flags: s.flags }));
  return {
    flags: { ...compagnieParId({ compagnies }, compagnie)?.flags, ...marquesDuMonde(s.flags) },
    compagnies: avecLaCompagnie(compagnies, compagnie, ({ flags: _flags, ...c }) => c),
  };
}

/** La compagnie `c`, les drapeaux `flags` déjà posés de la partie joints aux siens, qui l'emportent. MyEdO/game#5325 */
export const avecLesDrapeauxDeLaPartie = (c: Compagnie, flags: Jeu['flags']): Compagnie => ({ ...c, flags: { ...flags, ...c.flags } });

/** Les équipes du repaire `ref` (`Compagnie.pilotage.equipe`) qui ont un homme vivant et libre, dans l'ordre des compagnies. PUR. */
export const equipesDe = (s: Pick<Jeu, 'compagnies'>, ref: RefDeLieu): Compagnie[] =>
  s.compagnies.filter(({ pilotage, reserve }) => pilotage?.equipe && cleDuNoeud(pilotage.equipe) === cleDuNoeud(ref) && reserve.some((m) => !m.heros.dead));

/** Le nombre d'hommes vivants du poste `poste` du repaire `ref` que tiennent ses équipes. PUR. */
export const enEquipe = (s: Pick<Jeu, 'compagnies'>, ref: RefDeLieu, poste: string): number =>
  equipesDe(s, ref).filter((c) => c.pilotage?.equipe?.poste === poste).reduce((n, c) => n + c.reserve.filter((m) => !m.heros.dead).length, 0);

/** Le retenu `d` sera-t-il rendu aux siens : hors du jeu, en geôle sous un terme ou une amende, ou prisonnier de guerre ? DSLF 090 ; MyEdO/game#7707 */
const rendraSonHeros = (d: Jeu['detenus'][number]): boolean => !estDetention(d) || d.terme !== undefined || d.amende !== undefined || d.captif !== undefined;

/** Le nombre d'hommes du poste `poste` du repaire `ref` qu'une geôle rendra à leur équipe : un terme, une amende ou
 *  la fin de la guerre les en sort (`Detenu`). PUR. DSLF 090 */
export const enGeole = (s: Pick<Jeu, 'compagnies' | 'detenus'>, ref: RefDeLieu, poste: string): number =>
  s.detenus.filter((d) => {
    const { heros, compagnie } = d;
    const equipe = compagnieParId(s, compagnie)?.pilotage?.equipe;
    return equipe?.poste === poste && cleDuNoeud(equipe) === cleDuNoeud(ref) && !heros.dead && rendraSonHeros(d);
  }).length;

/** Les compagnies de `compagnies`, la réserve de `id` passée par `changer`. */
export const avecLaReserve = (compagnies: readonly Compagnie[], id: IdDeCompagnie, changer: (reserve: readonly MembreDeLaReserve[]) => readonly MembreDeLaReserve[]): Compagnie[] =>
  avecLaCompagnie(compagnies, id, (c) => ({ ...c, reserve: changer(c.reserve) }));

/** Le patch qui pose `position` à la compagnie `compagnie`, par défaut celle du groupe, seule changée, sa défaite
 *  (`Compagnie.vaincue`), sa cachette (`Compagnie.cachee`), son siège (`Compagnie.assiege`) et son offre de service (`Compagnie.disponible`) retirés : l'écriture unique de la position d'une compagnie ; son travail se quitte avant
 *  (`quitterLeTravail`). MyEdO/game#5474 ; MyEdO/game#5753 ; MyEdO/game#5906 ; MyEdO/game#7147 */
export const avecLaPosition = (s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe'>, position: RefDeLieu | null, compagnie: IdDeCompagnie = s.compagnieDuGroupe): Pick<Jeu, 'compagnies'> =>
  ({ compagnies: avecLaCompagnie(s.compagnies, compagnie, ({ vaincue: _vaincue, cachee: _cachee, assiege: _assiege, disponible: _disponible, ...c }) => ({ ...c, position })) });

/** Le patch où la compagnie `compagnie` garde la route `route` qu'elle vient de finir à la minute `fin`
 *  (`Compagnie.routesFinies`), et au tour ses heures à pied du jour, sans celles dont l'entretien a jugé le jour
 *  (`EtatDeJeu.lastUpkeepDay`) : l'écriture unique des routes finies, que passent l'arrivée du groupe et celle d'une
 *  compagnie du tour. LDB 10 l.860 */
export const avecLaRouteFinie = (s: Pick<Jeu, 'compagnies' | 'lastUpkeepDay'>, compagnie: IdDeCompagnie, route: string, fin: number, heures?: number): Pick<Jeu, 'compagnies'> =>
  ({ compagnies: avecLaCompagnie(s.compagnies, compagnie, (c) => ({
    ...c, routesFinies: [...(c.routesFinies ?? []).filter(({ jour }) => jour >= s.lastUpkeepDay), { route, jour: dayIndex(fin - 1), ...(heures === undefined ? {} : { heures }) }],
  })) });

/** La compagnie que désigne une op du monde (`deplacerCompagnie`, `changerDeFaction`) : la sienne, ou celle du groupe.
 *  MyEdO/game#5753 */
export const compagnieDeLOp = (o: { compagnie?: { id: IdDeCompagnie } }, s: Pick<Jeu, 'compagnieDuGroupe'>): IdDeCompagnie =>
  o.compagnie?.id ?? s.compagnieDuGroupe;

/** Le refus d'une op du monde qui désigne la compagnie `id`, que la partie n'a pas ; `null` : elle l'a. MyEdO/game#5753 */
export const refusDeLaCompagnieDeLOp = (s: Pick<Jeu, 'compagnies'>, id: IdDeCompagnie): RaisonDuRefus | null =>
  (compagnieParId(s, id) ? null : { motif: 'compagnieInconnue', id });

/** MyEdO/game#5251 */
export function reserveDuHeros(s: Pick<Jeu, 'compagnies'>, id: string): { compagnie: IdDeCompagnie; membre: MembreDeLaReserve } | undefined {
  for (const { id: compagnie, reserve } of s.compagnies) {
    const membre = reserve.find((m) => m.heros.id === id);
    if (membre) return { compagnie, membre };
  }
  return undefined;
}

/** La compagnie `c` se tient-elle au monde : posée (`position`), en route sur un trajet du tour (`TourDeCampagne.trajets`), ou,
 *  celle du groupe, sur le sien hors tour (`travelPlan`) ? Plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3.15, § 3.17 ;
 *  MyEdO/game#5585, MyEdO/game#5859 */
export const compagnieAuMonde = (s: Pick<EtatObserve, 'tourDeCampagne' | 'travelPlan' | 'compagnieDuGroupe'>, c: Compagnie): boolean =>
  c.position !== null || !!s.tourDeCampagne?.trajets[c.id] || (c.id === s.compagnieDuGroupe && s.travelPlan !== null);

/** La bande de la compagnie `c` est-elle chez son joueur (`Compagnie.sortie`) ? PUR. MyEdO/game#5325 */
export const bandeSortie = (c: Compagnie): boolean => c.sortie !== undefined;

/** `s` est-elle la partie d'une bande chez son joueur (`envoyerLaBande`), et non le monde dont elle part ? PUR. MyEdO/game#5325 */
export const partieDUneBande = (s: Pick<Jeu, 'compagnies'>): boolean => compagniesDuParticipant(s, PARTICIPANT_LOCAL).some(bandeSortie);

/** La compagnie `id` se joue-t-elle hors de `s` : au monde quand `s` est la partie d'une autre bande, chez son joueur sinon ?
 *  PUR. MyEdO/game#5325 */
export const seJoueAilleurs = (s: Pick<Jeu, 'compagnies'>, id: IdDeCompagnie): boolean => {
  const c = compagnieParId(s, id);
  return c !== undefined && (partieDUneBande(s) ? !compagniesDuParticipant(s, PARTICIPANT_LOCAL).includes(c) : bandeSortie(c));
};

/** Le lieu `lieu` est-il joué hors du monde : une bande en est partie chez son joueur (`bandeSortie`), d'un autre participant
 *  que `participant` ? PUR. MyEdO/game#5325 */
export const lieuJoueAilleurs = (s: Pick<Jeu, 'compagnies'>, lieu: IdDeLieu | undefined, participant: IdParticipantDeCampagne): boolean =>
  lieu !== undefined && s.compagnies.some((c) => bandeSortie(c) && c.position?.lieu === lieu && participantDeLaCompagnie(s, c.id) !== participant);

/** Refus de ce que la compagnie `compagnie` changerait à son lieu, offres, échoppes, site, candidats et scènes, tant que la
 *  bande d'un autre joueur le joue (`lieuJoueAilleurs`). PUR. MyEdO/game#5325 */
export const refusDuLieuOccupe = (s: Pick<Jeu, 'compagnies'>, compagnie: IdDeCompagnie): RaisonDuRefus | null =>
  (lieuJoueAilleurs(s, compagnieParId(s, compagnie)?.position?.lieu, participantDeLaCompagnie(s, compagnie)) ? { motif: 'lieuOccupe' } : null);

/** LDB 18 l.294 ; LDB 18 l.336-340 ; LDB 66 l.12-16 ; MyEdO/game#5585 */
export function reserveSoumiseALEntretien(s: Pick<EtatObserve, 'compagnies' | 'compagnieDuGroupe' | 'tourDeCampagne' | 'travelPlan'>): MembreDeLaReserve[] {
  return [
    ...reserveDuGroupe(s),
    ...s.compagnies.flatMap((c) => (c.id === s.compagnieDuGroupe ? []
      : compagnieAuMonde(s, c) ? c.reserve : c.reserve.filter((m) => m.lieu || m.sejoursPasses?.length))),
  ];
}

/** L'index par id de héros de la réserve soumise à l'entretien (`reserveSoumiseALEntretien`), le premier membre gagnant,
 *  mémoïsé par l'identité de ses trois sources. MyEdO/game#5982 */
const indexDeLaReserveSoumise = memoParIdentiteEtDeps<readonly Compagnie[], ReadonlyMap<string, MembreDeLaReserve>>();

/** Le membre de la réserve soumise à l'entretien dont le héros a l'id `id`, `undefined` si aucun. MyEdO/game#5982 */
export function membreSoumisALEntretien(s: Pick<EtatObserve, 'compagnies' | 'compagnieDuGroupe' | 'tourDeCampagne' | 'travelPlan'>, id: string): MembreDeLaReserve | undefined {
  return indexDeLaReserveSoumise(s.compagnies, [s.compagnieDuGroupe, s.tourDeCampagne?.trajets, s.travelPlan !== null], () =>
    new Map([...reserveSoumiseALEntretien(s)].reverse().map((m) => [m.heros.id, m]))).get(id);
}

/** Les membres de la compagnie du groupe : le groupe engagé, puis sa réserve. */
export const membresDeLaCompagnieDuGroupe = (s: EtatDesCompagnies): Combatant[] => effectifDeLaCompagnie(s, s.compagnieDuGroupe);

/** Ce que lit un interlude de ses participants. */
export type EtatDesParticipants = Pick<Jeu, 'party' | 'detenus' | 'compagnieDuGroupe'>;

/** Le retenu `d` l'est-il en geôle ? DSLF 090 */
export const estDetention = (d: Jeu['detenus'][number]): d is Detenu => 'geole' in d;

/** La détention du héros `heroId`, `undefined` s'il n'est pas en geôle. */
export const detentionDe = (s: Pick<Jeu, 'detenus'>, heroId: string): Detenu | undefined => s.detenus.filter(estDetention).find((d) => d.heros.id === heroId);

/** Les détenus de la compagnie du groupe (`retenusDuGroupe`). */
export const detenusDuGroupe = (s: Pick<Jeu, 'detenus' | 'compagnieDuGroupe'>): Detenu[] => retenusDuGroupe(s).filter(estDetention);

/** Les retenus, en geôle ou hors du jeu, de la compagnie du groupe, ceux qu'elle a détachés compris (`gages.detacheDe`). */
export const retenusDuGroupe = (s: Pick<Jeu, 'detenus' | 'compagnieDuGroupe'>): Jeu['detenus'] =>
  s.detenus.filter(({ heros, compagnie }) => compagnie === s.compagnieDuGroupe || heros.gages?.detacheDe === s.compagnieDuGroupe);

/** Les héros de l'interlude du groupe : le groupe engagé, puis les détenus de sa compagnie. DSLF 093 l.5 ; DSLF 094 l.5 */
export const herosDeLInterlude = (s: EtatDesParticipants): Combatant[] => [...s.party, ...detenusDuGroupe(s).map((d) => d.heros)];

/** Le héros `heroId` est-il détenu ? */
export const estDetenu = (s: Pick<Jeu, 'detenus'>, heroId: string): boolean => detentionDe(s, heroId) !== undefined;

/** Ce que désigne `IdDeMembre`, l'argument des verbes hors scène : les membres de la compagnie du groupe, puis ses
 *  détenus. */
export const membresEtDetenusDuGroupe = (s: EtatDesCompagnies & Pick<Jeu, 'detenus'>): Combatant[] =>
  [...membresDeLaCompagnieDuGroupe(s), ...detenusDuGroupe(s).map((d) => d.heros)];

/** Les héros qu'un verbe hors scène désigne : le groupe engagé en combat, hors combat les membres de la compagnie du
 *  groupe (`membresDeLaCompagnieDuGroupe`). MyEdO/game#5251 */
export const herosHorsScene = (s: EtatDesCompagnies & Pick<Jeu, 'battle'>): Combatant[] =>
  (s.battle ? s.party : membresDeLaCompagnieDuGroupe(s));

/** Ce que lit la place d'un héros. */
export type EtatDesPlaces = Pick<Jeu, 'party' | 'compagnies' | 'detenus'>;
/** Ce que lit la compagnie de la place d'un héros. */
export type EtatDesCompagniesEtPlaces = EtatDesCompagnies & EtatDesPlaces;

/** Les héros placés : le groupe engagé, puis la réserve de chaque compagnie, puis les détenus. Ce que désigne
 *  `IdDeHerosPlace`. MyEdO/game#5251 ; MyEdO/game#7420 */
export const herosPlaces = (s: EtatDesPlaces): Combatant[] => [...s.party, ...s.compagnies.flatMap(herosDeLaReserve), ...s.detenus.map((d) => d.heros)];
/** Les ids des héros placés de `s` (`herosPlaces`) encore en vie. */
export const survivantsPlaces = (s: EtatDesPlaces): ReadonlySet<string> => new Set(herosPlaces(s).filter((h) => !h.dead).map((h) => h.id));

/** Les personnages nommés (`isNamed`) du bestiaire que portent les héros `heros`, vivants ou morts, par id. PUR. MyEdO/game#5215 */
export const nommesPlaces = (heros: readonly Combatant[], cat: Catalogue): string[] =>
  heros.flatMap(({ creatureId }) => { const fiche = entreeDe('creatures', creatureId, cat); return fiche && isNamed(fiche) ? [fiche.id] : []; });

/** La place d'un héros : engagé au groupe, dans la réserve d'une compagnie, en geôle ou hors du jeu (`compagnie` : celle d'où il vient). */
export type PlaceDuHeros = { heros: Combatant } & ({ ou: 'groupe' } | { ou: 'reserve' | 'geole' | 'horsDuMonde'; compagnie: IdDeCompagnie });

/** La place du héros `id` dans `s`, l'accès unique d'un verbe hors scène à son héros ; `undefined` s'il n'en a pas. */
export function placeDuHeros(s: EtatDesPlaces, id: string): PlaceDuHeros | undefined {
  const engage = s.party.find((h) => h.id === id);
  if (engage) return { ou: 'groupe', heros: engage };
  const reserve = reserveDuHeros(s, id);
  if (reserve) return { ou: 'reserve', compagnie: reserve.compagnie, heros: reserve.membre.heros };
  const detenu = s.detenus.find((d) => d.heros.id === id);
  return detenu && { ou: estDetention(detenu) ? 'geole' : 'horsDuMonde', compagnie: detenu.compagnie, heros: detenu.heros };
}

/** Ceux qui peuvent agir auprès du porteur `id`, lui compris : le groupe pour un engagé ou une bête, sinon les membres vivants
 *  de sa réserve au même logement que lui, ou sans logement comme lui ; personne en geôle. MyEdO/game#7616 */
export function aupresDe(s: EtatDesPlaces, id: string): Combatant[] {
  const place = placeDuHeros(s, id);
  if (!place || place.ou === 'groupe') return s.party;
  if (place.ou === 'geole') return [];
  const reserve = compagnieParId(s, place.compagnie)!.reserve;
  const noeud = (m: Compagnie['reserve'][number] | undefined) => m?.lieu && cleDuNoeud(m.lieu.noeud);
  const sien = noeud(reserve.find((m) => m.heros.id === id));
  return reserve.filter((m) => !m.heros.dead && noeud(m) === sien).map((m) => m.heros);
}

/** Les alliés PNJ du héros placé `id` : ceux qui se tiennent auprès de lui (`aupresDe`), vivants, ses Hommes de main ou les membres
 *  à gages. Lustria 83 l.116 ; LDB 75 l.5, l.11 ; MyEdO/game#7441 */
export const alliesDuHeros = (s: EtatDesPlaces, id: string): Combatant[] =>
  (placeDuHeros(s, id) ? aupresDe(s, id).filter((h) => h.id !== id && !h.dead && (h.patron === id || h.gages !== undefined)) : []);

/** La place du porteur `id` : celle du héros (`placeDuHeros`), ou, pour une possession, celle de son propriétaire. LDB 75 l.11 ; #7726 */
export const placeDuPorteur = (s: EtatDesPlaces & Pick<Jeu, 'possessions'>, id: string): PlaceDuHeros | undefined =>
  placeDuHeros(s, s.possessions.find((p) => p.uid === id)?.ownerId ?? id);

/** Les Hommes de main du héros `patron` : les héros placés (`herosPlaces`) dont il est le patron.
 *  LDB 75 l.11, CRB 101 l.17 */
export const hommesDeMainDe = (s: EtatDesPlaces, patron: string): Combatant[] => herosPlaces(s).filter((h) => h.patron === patron);

/** La compagnie d'une place : celle de la réserve, celle d'où vient un détenu, celle du groupe pour un engagé. */
export const compagnieDeLaPlace = (s: Pick<Jeu, 'compagnieDuGroupe'>, place: PlaceDuHeros): IdDeCompagnie =>
  (place.ou === 'groupe' ? s.compagnieDuGroupe : place.compagnie);

/** Le combattant `id` est-il d'une menace (`menaceDe`). PUR. MyEdO/game#5215 */
export function estDUneMenace(s: EtatDesPlaces & Pick<Jeu, 'compagnieDuGroupe' | 'profilsDeCompagnie'>, id: string): boolean {
  const place = placeDuHeros(s, id);
  return place !== undefined && menaceDe(s, compagnieParId(s, compagnieDeLaPlace(s, place))) !== undefined;
}

/** La compagnie qui tient le héros d'une place : celle d'où il est détaché (`Combatant.gages`), sinon celle de sa place
 *  (`compagnieDeLaPlace`). Lue par la tenue de l'IA (`compagnieTenante`), le siège (`siegeDe`) et le surfaçage
 *  (`jetSurfaced`). MyEdO/game#7015 */
export const compagnieDeTenue = (s: Pick<Jeu, 'compagnieDuGroupe'>, place: PlaceDuHeros): IdDeCompagnie =>
  place.heros.gages?.detacheDe ?? compagnieDeLaPlace(s, place);

/** Le porteur des données de la compagnie `id` : elle, absent (la partie) pour la compagnie du groupe. PUR. MyEdO/game#7012 */
export const porteurDeLaCompagnie = (s: Pick<Jeu, 'compagnieDuGroupe'>, id: IdDeCompagnie): Extract<PorteurDObjectif, { compagnie: IdDeCompagnie }> | undefined =>
  (id === s.compagnieDuGroupe ? undefined : { compagnie: id });

/** Le porteur d'une donnée qu'écrit un Flow porté par le héros `porteurId` : celui de la compagnie de sa place
 *  (`porteurDeLaCompagnie`), absent sans porteur ou pour un héros sans place. Lu par les Effets `setFlag`, `setObjective` et
 *  `sessionEnd` et par la prise d'une offre. MyEdO/game#7012 ; MyEdO/game#7017 ; MyEdO/game#7093 */
export function porteurDuFlow(s: EtatDesCompagniesEtPlaces, porteurId: string | undefined): Extract<PorteurDObjectif, { compagnie: IdDeCompagnie }> | undefined {
  const place = porteurId === undefined ? undefined : placeDuHeros(s, porteurId);
  return place && porteurDeLaCompagnie(s, compagnieDeLaPlace(s, place));
}

/** La compagnie qui porte l'objectif `o`, celle du groupe pour la partie. */
export const compagnieDeLObjectif = (s: Pick<Jeu, 'compagnieDuGroupe'>, o: Pick<Objective, 'porteur'>): IdDeCompagnie =>
  (o.porteur && 'compagnie' in o.porteur ? o.porteur.compagnie : s.compagnieDuGroupe);

/** La compagnie avec laquelle voyage la possession `p` qui suit son propriétaire (`avec-son-proprietaire`) : celle de la
 *  place de son propriétaire (`placeDuHeros`), `undefined` s'il n'en a pas. MyEdO/game#5474 */
export function compagnieDeLaPossession(s: EtatDesCompagniesEtPlaces, p: Possession): IdDeCompagnie | undefined {
  const place = placeDuHeros(s, p.ownerId);
  return place && compagnieDeLaPlace(s, place);
}

/** L'hôte intact sur lequel `p` est embarquée. */
export function hoteDe(p: Possession, s: Pick<Jeu, 'possessions'>): Possession | undefined {
  const l = p.location;
  return l.kind === 'embarquee' ? s.possessions.find((h) => h.uid === l.hostUid && !h.destroyed) : undefined;
}

/** La possession dont le lieu est celui de `p`, intacte : elle-même, ou le premier hôte (`hoteDe`) qui n'est pas embarqué ;
 *  `undefined` : détruite, ou à bord de rien. #6144 */
export function possessionQuiPorte(s: Pick<Jeu, 'possessions'>, p: Possession): Possession | undefined {
  const vus = new Set<string>();
  let porteuse: Possession | undefined = p.destroyed ? undefined : p;
  while (porteuse?.location.kind === 'embarquee' && !vus.has(porteuse.uid)) {
    vus.add(porteuse.uid);
    porteuse = hoteDe(porteuse, s);
  }
  return porteuse?.location.kind === 'embarquee' ? undefined : porteuse;
}

/** La possession `p`, intacte, est-elle là où est la compagnie `compagnie`, par défaut celle du groupe ? Avec elle
 *  (`compagnieDeLaPossession`), à sa position, ou embarquée sur un hôte qui l'est lui-même. Verdict UNIQUE de la présence
 *  d'une possession auprès d'une compagnie : gestes de possession (`refusDAcces`) et bêtes et serviteurs hors rencontre
 *  (`betesHorsRencontre`). #6144 ; MyEdO/game#7127 */
export function possessionLaOuEstLeGroupe(
  s: EtatDesCompagniesEtPlaces & Pick<Jeu, 'possessions'>, p: Possession, compagnie: IdDeCompagnie = s.compagnieDuGroupe,
): boolean {
  const porteuse = possessionQuiPorte(s, p);
  if (!porteuse) return false;
  return porteuse.location.kind === 'au-lieu'
    ? porteuse.location.ref.lieu === compagnieParId(s, compagnie)?.position?.lieu
    : compagnieDeLaPossession(s, porteuse) === compagnie;
}

/** La faction dont `c` est membre : celle de la compagnie de sa place pour un héros placé (`placeDuHeros`), sinon,
 *  hors de toute place ou dans une compagnie sans faction, la sienne (`Combatant.faction`). Plan `docs/plans/2026-12-01-lieu-unique.md` § 3.4 ; MyEdO/game#5474 */
export function factionDuMembre(s: EtatDesCompagniesEtPlaces, c: { id?: string; faction?: Id<'faction'> }): Id<'faction'> | undefined {
  const place = c.id === undefined ? undefined : placeDuHeros(s, c.id);
  return (place && compagnieParId(s, compagnieDeLaPlace(s, place))?.faction) ?? c.faction;
}

/** La compagnie de la faction `faction` qui se tient au lieu `lieu` : la première dans l'ordre des compagnies ; `undefined`
 *  sans elle. Lue par le poseur d'un objectif (`setObjective`). PUR. MyEdO/game#7016 ; MyEdO/game#7115 */
export const compagnieDeLaFactionAuLieu = (s: Pick<Jeu, 'compagnies'>, faction: Id<'faction'>, lieu: IdDeLieu): IdDeCompagnie | undefined =>
  s.compagnies.find((c) => c.faction === faction && c.position?.lieu === lieu)?.id;

/** Le tenant `tenant` désigne-t-il la compagnie `c` : elle (`{compagnie}`), sa faction (`{faction}`), ou un héros de sa
 *  place (`placeDuHeros`, `compagnieDeLaPlace`) ; jamais une alliée. Lu par la place d'une compagnie
 *  (`estUnePlaceDeLaCompagnie`) et la libération des lieux à la dissolution (`dissoudreLesCompagnies`). PUR. MyEdO/game#7129 */
export function tenantDeLaCompagnie(s: EtatDesCompagniesEtPlaces, tenant: Tenant | null, c: Pick<Compagnie, 'id' | 'faction'>): boolean {
  if (tenant === null) return false;
  if ('compagnie' in tenant) return tenant.compagnie.id === c.id;
  if ('faction' in tenant) return tenant.faction.id === c.faction;
  const place = 'heros' in tenant ? placeDuHeros(s, tenant.heros.id) : undefined;
  return !!place && compagnieDeLaPlace(s, place) === c.id;
}

/** Le nœud `ref`, lieu ou établissement, est-il une place de la compagnie `c` : son tenant (`tenantDe`) la désigne
 *  (`tenantDeLaCompagnie`), ou, lieu, il déclare sa faction présente (`presences`). Seule lecture de la place d'une
 *  compagnie : le but `defendre` (`CANDIDATS`, `tourDeCampagne/`) et la compagnie qui tient un nœud
 *  (`compagnieQuiTientLeNoeud`). PUR. MyEdO/game#7129 */
export function estUnePlaceDeLaCompagnie(s: EtatDesCompagniesEtPlaces & Pick<Jeu, 'worldMap' | 'tenants'>, c: Pick<Compagnie, 'id' | 'faction'>, ref: RefDeLieu): boolean {
  return tenantDeLaCompagnie(s, tenantDe(s, ref), c)
    || (ref.etablissement === undefined && c.faction !== undefined && (noeudDe(s.worldMap, ref)?.presences ?? []).includes(c.faction));
}

/** La compagnie qui tient le nœud `ref`, lieu ou établissement : celle que nomme son tenant (`tenantDe`), présente ou non ;
 *  sinon la première que désigne son tenant (`tenantDeLaCompagnie`), puis la première dont il est une place
 *  (`estUnePlaceDeLaCompagnie`), d'un héros présente ou non, autrement qui se tient au lieu du nœud : l'ordre des
 *  compagnies ne passe jamais une présence avant le tenant ; `undefined` sans elle. Lue par la contrepartie d'un étal
 *  (`contrepartieDeLEtal`), sa fermeture (`refusDuService`) et les compagnies qui tiennent un nœud
 *  (`compagniesQuiTiennent`). PUR. MyEdO/game#7016 ; MyEdO/game#7022 ; MyEdO/game#7129 */
export function compagnieQuiTientLeNoeud(s: EtatDesCompagniesEtPlaces & Pick<Jeu, 'worldMap' | 'tenants'>, ref: RefDeLieu): IdDeCompagnie | undefined {
  const tenant = tenantDe(s, ref);
  if (tenant !== null && 'compagnie' in tenant) return tenant.compagnie.id;
  const sansPresence = tenant !== null && 'heros' in tenant;
  const seTient = (c: Compagnie) => sansPresence || c.position?.lieu === ref.lieu;
  return (s.compagnies.find((c) => tenantDeLaCompagnie(s, tenant, c) && seTient(c))
    ?? s.compagnies.find((c) => estUnePlaceDeLaCompagnie(s, c, ref) && seTient(c)))?.id;
}

/** Les compagnies de `s` qui tiennent l'un des nœuds `noeuds` (`compagnieQuiTientLeNoeud`). Lu par la tenue d'une
 *  compagnie de l'IA (`tientAuMonde`) et par le banc de la tranche de Lustrie. PUR. MyEdO/game#7129 */
export const compagniesQuiTiennent = (s: Parameters<typeof compagnieQuiTientLeNoeud>[0], noeuds: readonly RefDeLieu[]): ReadonlySet<IdDeCompagnie> =>
  new Set(noeuds.flatMap((ref) => compagnieQuiTientLeNoeud(s, ref) ?? []));

/** Le lieu `lieu` est-il un lieu de la faction de la compagnie `c` (`lieuDeLaFaction`, alliées comprises) : où elle se
 *  replie et recrute, non sa place (`estUnePlaceDeLaCompagnie`) ; sans faction, ceux de ses alliées. Lu par le but `replier`
 *  (`CANDIDATS`, `tourDeCampagne/`) et le recrutement du pilote (`piloteDesCompagnies.ts`). MyEdO/game#5959 ;
 *  MyEdO/game#7129 */
export const estUnLieuDeSaFaction = (s: Pick<Jeu, 'worldMap' | 'tenants' | 'ententes' | 'reputations' | 'accords'> & { readonly catalogue?: Catalogue }, c: Pick<Compagnie, 'id' | 'faction'>, lieu: IdDeLieu): boolean =>
  lieuDeLaFaction({ worldMap: s.worldMap, tenants: s.tenants, ...relationsDe(s) }, c, lieu);

/** La compagnie qu'aucun siège ne mène, tenue par l'IA (`Compagnie.pilotage`) ou de candidats (`Compagnie.candidats`), qui
 *  tient `id` : la compagnie `id` elle-même, sinon la compagnie de tenue (`compagnieDeTenue`) du héros `id` ou du
 *  propriétaire de la possession `id`. MyEdO/game#5214 ; MyEdO/game#7015 ; MyEdO/game#5215 */
export function compagnieTenante(s: EtatDesCompagniesEtPlaces & Pick<Jeu, 'possessions'>, id: string): Compagnie | undefined {
  const tenante = (c: Compagnie | undefined) => (c?.pilotage || c?.candidats ? c : undefined);
  const place = placeDuPorteur(s, id);
  return tenante(compagnieParId(s, id)) ?? (place && tenante(compagnieParId(s, compagnieDeTenue(s, place))));
}

/** La première compagnie tenue par l'IA (`compagnieTenante`) qui tient l'un des `ids`. MyEdO/game#5214 */
export function premiereCompagnieTenante(s: EtatDesCompagniesEtPlaces & Pick<Jeu, 'possessions'>, ids: readonly (string | undefined)[]): Compagnie | undefined {
  for (const id of ids) {
    const tenante = id === undefined ? undefined : compagnieTenante(s, id);
    if (tenante) return tenante;
  }
  return undefined;
}

/** Les sujets dont la tenue (`premiereCompagnieTenante`) juge le transfert du héros `heroId` à la compagnie `compagnie`
 *  (`changerDeCompagnie`) : le héros, sauf s'il rentre à la compagnie d'où il est détaché (`Combatant.gages`) ou si le
 *  groupe engage à gages ce candidat (`Compagnie.candidats`), la
 *  compagnie, sauf pour l'engagement à gages d'un membre de la réserve de la compagnie du groupe, la place que toute
 *  compagnie au même lieu, hors candidats, lui offre (`placesOffertes`), et la compagnie qui emploie un détaché, sauf s'il rentre à celle
 *  d'où il est détaché. Source unique de l'intention, du geste sur place et de l'offre. MyEdO/game#7018 ; MyEdO/game#7015 ;
 *  MyEdO/game#5215 */
export function sujetsDuTransfert(
  s: EtatDesCompagniesEtPlaces, heroId: string | undefined, compagnie: IdDeCompagnie | undefined, options: { aGages?: true },
): (string | undefined)[] {
  const place = heroId === undefined ? undefined : placeDuHeros(s, heroId);
  const deCandidats = (id: IdDeCompagnie | undefined) => id !== undefined && !!compagnieParId(s, id)?.candidats;
  const aGages = options.aGages && place?.ou === 'reserve' ? place : undefined;
  const offerte = aGages?.compagnie === s.compagnieDuGroupe && !deCandidats(compagnie);
  const engage = compagnie === s.compagnieDuGroupe && deCandidats(aGages?.compagnie);
  return [
    engage || (compagnie !== undefined && place?.heros.gages?.detacheDe === compagnie) ? undefined : heroId,
    offerte ? undefined : compagnie,
    place?.ou === 'reserve' && place.heros.gages?.detacheDe !== undefined && compagnie !== place.heros.gages.detacheDe ? place.compagnie : undefined,
  ];
}

/** Le refus d'un geste humain sur ce que tient la compagnie `tenante` de l'IA ; `null` sans elle. MyEdO/game#5214 */
export const refusDeLaTenue = (tenante: Compagnie | undefined): RaisonDuRefus | null =>
  (tenante ? { motif: 'tenueParLIA', compagnie: dataLabel(tenante.label) } : null);

/** Le héros `id` d'un verbe hors scène : sa copie en jeu (`actorIn`), sinon sa place (`placeDuHeros`). */
export const membreParId = (s: Jeu, id: string): Combatant | undefined => actorIn(s, id) ?? placeDuHeros(s, id)?.heros;

/** Le référent de `membre` pour un crédit de PX (`caracDuCombattant`), son terme `misHorsDeCombat` compté sur le groupe
 *  engagé (`party`), chacun lu en jeu (`actorIn`). CRB 076 l.127 ; MyEdO/game#5204 */
export const referentAuGroupe = (s: Jeu, membre: Combatant): Referent => ({
  ...caracDuCombattant(membre),
  misHorsDeCombat: (victime) => nombreDeMisHorsDeCombat(s.party.map((h) => actorIn(s, h.id) ?? h), victime),
});
