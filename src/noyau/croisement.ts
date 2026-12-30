/**
 * SE CROISER SANS SE BATTRE (`ReglageDuTour.croisement`, MyEdO/game#7875) : à la clôture du temps du tour, les bandes hostiles d'un
 * même lieu choisissent, en secret, d'attaquer, de laisser passer ou de proposer l'alliance le temps d'une bataille ; le siège de
 * la bande, ou le caractère de son chef. Le tour (`noyau/tourDeCampagne/`) en tire ses rencontres.
 */
import type { CaractereDeChef } from '../data/schemas/grammaire/jauge';
import type { IdDeLieu } from '../lib/idDeLieu';
import { listeEt, t } from '../i18n';
import type { Designe } from '../engine/journal';
import { nomDe } from '../engine/nom';
import type { Combatant } from '../engine/types';
import { compagnieParId, designeLaCompagnie, enLice, hommesDebout, membresDebout } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Compagnie, Jeu } from './etat';
import { gardeDuLieu } from './garde';
import { seBattent } from './hostilites';
import { chefDeBande } from './lieutenants';
import type { CascadeStep } from './pendings/cascade';
import { placeAssiegee } from './placeAssiegee';
import { choiceStep } from './rollSeam';
import { estTenueParUnSiege, siegeDeLaCompagnie, worldSeat } from './sieges';
import type { BuiltCascadeStep } from './stepBrand';
import { effectifEnVue } from './vueDesBandes';
import { designeLeLieu } from './worldMap';

/** Ce que fait le chef d'une bande de l'IA devant des hostiles. Il attaque au-delà de `rapport`, ses hommes sur les leurs ; un lieu
 *  qu'il prendrait ou tient (`lieuAPrendre`), ou seulement qu'il tient (`sien`) ; l'ennemie en guerre avec sa faction (`guerre`). Sinon il propose l'alliance contre une
 *  troisième bande plus forte que lui (`allie`), ou laisse passer. Avant tout, il propose l'alliance (`front`) contre une compagnie plus forte que lui qui garde
 *  son lieu, à qui n'est pas en guerre avec sa faction. */
export interface TemperamentAuCroisement { readonly rapport?: number; readonly lieuAPrendre?: true; readonly sien?: true; readonly guerre?: true; readonly allie?: true; readonly front?: true }
/** Le tempérament de chaque caractère de chef. */
export type TemperamentsAuCroisement = Readonly<Record<CaractereDeChef, TemperamentAuCroisement>>;

/** Le choix d'une bande : attaquer, laisser passer, ou l'alliance qu'elle propose à `allie`. */
export type ChoixAuCroisement = 'attaquer' | 'laisserPasser' | { readonly allie: IdDeCompagnie };

type Battent = (a: Compagnie, b: Compagnie) => boolean;

/** Un croisement au lieu `lieu` : les compagnies en lice qui s'y tiennent, garde comprise (`presentes`), celles qui choisissent
 *  (`bandes`), et qui s'y bat avec qui sans leur choix (`battent`). */
export interface Croisement { readonly lieu: IdDeLieu; readonly presentes: readonly Compagnie[]; readonly bandes: readonly Compagnie[]; readonly battent: Battent }

/** La compagnie `c` garde-t-elle son lieu, sans choix : les hommes du lieu, ou une compagnie de l'IA dont le profil ne reçoit aucun ordre. */
export const gardeSonLieu = (s: Jeu, c: Compagnie): boolean => !!c.garde || (!!c.pilotage && !s.profilsDeCompagnie[c.pilotage.profil]?.ordres);

/** Le croisement du lieu `lieu` du monde `s`, `parmi` les seules compagnies données si elles le sont : celles qui choisissent s'y
 *  battent avec une autre qui choisit ; `undefined` : aucune, ou une place assiégée. PUR. */
export function croisementAuLieu(s: Jeu, lieu: IdDeLieu, parmi?: readonly IdDeCompagnie[]): Croisement | undefined {
  if (placeAssiegee(s, lieu)) return undefined;
  const seBat = seBattent(s);
  const battent: Battent = (a, b) => seBat(a, b, { lieu });
  const enPlace = s.compagnies.filter((c) => c.position?.lieu === lieu && enLice(s, c) && (!parmi || parmi.includes(c.id)));
  const libres = enPlace.filter((c) => !gardeSonLieu(s, c));
  const bandes = libres.filter((c) => libres.some((d) => battent(c, d)));
  const garde = parmi ? undefined : gardeDuLieu(s, lieu);
  return bandes.length ? { lieu, presentes: garde ? [...enPlace, garde] : enPlace, bandes, battent } : undefined;
}

/** Les compagnies du croisement `x` avec qui la bande `c` s'y bat. PUR. */
export const hostilesDe = ({ presentes, battent }: Croisement, c: Compagnie): Compagnie[] => presentes.filter((d) => battent(c, d));

/** À qui la bande `c` du croisement `x` peut proposer l'alliance : chaque autre qui choisit, quand une troisième se bat avec elles
 *  deux. PUR. */
export const alliablesDe = (x: Croisement, c: Compagnie): Compagnie[] =>
  hostilesDe(x, c).filter((d) => x.bandes.includes(d) && x.presentes.some((e) => e !== c && e !== d && x.battent(c, e) && x.battent(d, e)));

/** La bande `id` est-elle rentrée ce tour-ci défendre le lieu `lieu` (fait `defense`). PUR. MyEdO/game#5215 */
export const estRentreeDefendre = (s: Pick<Jeu, 'tourDeCampagne' | 'faitsDuTour'>, id: IdDeCompagnie, lieu: IdDeLieu): boolean =>
  s.faitsDuTour.some(({ fait }) => fait.genre === 'defense' && fait.numero === s.tourDeCampagne?.numero && fait.lieu.id === lieu && fait.compagnie.id === id);

/** La bande `c` s'est-elle déjà résolue à attaquer l'une des autres du croisement `x` : l'une des deux est rentrée défendre ce lieu
 *  (`estRentreeDefendre`), elle lui a tendu une embuscade ce tour-ci, ou l'IA l'a envoyée chasser à ce lieu. PUR. */
export function aDejaChoisi(s: Jeu, x: Croisement, c: Compagnie): boolean {
  const { numero } = s.tourDeCampagne!;
  const hostiles = new Set(hostilesDe(x, c).map((d) => d.id));
  const motif = c.pilotage?.motif;
  return [c.id, ...hostiles].some((id) => estRentreeDefendre(s, id, x.lieu)) || (motif?.but === 'chasser' && motif.cible.lieu === x.lieu)
    || s.faitsDuTour.some(({ fait }) => fait.genre === 'embuscade' && fait.numero === numero && fait.bande.id === c.id && hostiles.has(fait.proie.id));
}

/** Le choix d'un chef de tempérament `temperament` : `rapport`, ses hommes sur ceux des hostiles ; `aPrendre`, le lieu l'est pour sa
 *  faction ; `sien`, elle le tient ; `enGuerre`, l'une l'est avec elle ; `allie`, à qui il proposerait l'alliance, `auFront`, à qui contre une compagnie qui garde son lieu. PUR. */
export function choixDuTemperament({ rapport, lieuAPrendre, sien, guerre, allie, front }: TemperamentAuCroisement, devant: { rapport: number; aPrendre: boolean; sien: boolean; enGuerre: boolean; allie?: IdDeCompagnie; auFront?: IdDeCompagnie }): ChoixAuCroisement {
  if (front && devant.auFront !== undefined) return { allie: devant.auFront };
  if ((rapport !== undefined && devant.rapport > rapport) || (lieuAPrendre && (devant.aPrendre || devant.sien)) || (sien && devant.sien) || (guerre && devant.enGuerre)) return 'attaquer';
  return allie && devant.allie !== undefined ? { allie: devant.allie } : 'laisserPasser';
}

/** Le lieu `lieu` a-t-il un site à fouiller ? */
const aFouiller = (s: Jeu, lieu: IdDeLieu): boolean => !!s.worldMap?.places.find((p) => p.id === lieu)?.site;

/** Ce qu'une bande fait au lieu où une autre la croise : elle rentre le défendre, elle le garde, sa faction le tient, elle le fouille, ou elle passe ; elle y entre, celle qui le tient sortie ailleurs (`envahit`) ; `neutre` : elles ne se battent pas. */
export type PresenceAuCroisement = 'defend' | 'envahit' | 'garde' | 'tient' | 'fouille' | 'passe' | 'neutre';
/** Une bande que croise celle qui choisit : ses hommes tels qu'elle les voit (`effectifEnVue`), son chef, ce qu'elle fait au lieu de nom `lieu`, ou qu'elle ne se bat pas avec elle (`neutre`). */
export interface BandeCroisee { readonly lieu: string; readonly bande: Compagnie; readonly effectif: number; readonly chef: Designe | undefined; readonly presence: PresenceAuCroisement }

/** Le membre `h` tel que le journal le nomme. */
export const designeLeMembre = (h: Combatant | undefined): Designe | undefined => h && { id: h.id, nom: nomDe(h) };

/** La bande `d` telle que la voit la bande `bande` au lieu `lieu`, où elle fait `presence`. PUR. */
export const bandeCroisee = (s: Jeu, bande: Compagnie, d: Compagnie, lieu: IdDeLieu, presence: PresenceAuCroisement): BandeCroisee =>
  ({ lieu: designeLeLieu(s.worldMap, lieu).nom, bande: d, effectif: effectifEnVue(s, bande, d), chef: designeLeMembre(chefDeBande(s, d.id)), presence });

/** Les bandes que croise, les hostiles d'abord, au lieu de nom `lieu`, celle de l'étape `etape`, de genre `croisement`, et les hommes debout de celle-ci (`siens`) ;
 *  `undefined` : une autre étape. PUR. */
export function bandesCroisees(s: Jeu, etape: CascadeStep | null | undefined): { lieu: string; siens: number; bandes: BandeCroisee[] } | undefined {
  const { lieu, compagnies: [id] = [], allies } = (etape?.kind === 'croisement' && etape.meta) || {};
  const bande = id === undefined ? undefined : compagnieParId(s, id);
  const x = lieu && croisementAuLieu(s, lieu, allies);
  if (!x || !bande) return undefined;
  const tenant = s.worldMap?.places.find((p) => p.id === lieu)?.tenant?.faction?.id;
  const hostiles = hostilesDe(x, bande);
  return {
    lieu: designeLeLieu(s.worldMap, x.lieu).nom, siens: hommesDebout(s, bande.id),
    bandes: [...hostiles, ...x.presentes.filter((d) => d !== bande && !hostiles.includes(d))].map((d) => bandeCroisee(s, bande, d, x.lieu,
      !hostiles.includes(d) ? 'neutre' : estRentreeDefendre(s, d.id, x.lieu) ? 'defend' : gardeSonLieu(s, d) ? 'garde' : tenant !== undefined && tenant === d.faction ? 'tient' : aFouiller(s, lieu) ? 'fouille' : 'passe',
    )),
  };
}

const ALLIANCE = 'alliance:';

/** Le choix qu'a pris l'étape `etape` d'un croisement. */
export function choixDeLEtape({ chosen }: CascadeStep): ChoixAuCroisement {
  if (chosen === 'attaquer') return 'attaquer';
  return chosen?.startsWith(ALLIANCE) ? { allie: chosen.slice(ALLIANCE.length) } : 'laisserPasser';
}

/** Les étapes de décision des bandes du croisement `x` qu'un siège tient et qui n'ont pas déjà choisi, celles du siège du monde
 *  d'abord ; `allies` : la bataille gagnée côte à côte par ces compagnies. Un joueur qui ne répond pas laisse passer. PUR. */
export function etapesDuCroisement(s: Jeu, x: Croisement, allies?: readonly IdDeCompagnie[]): BuiltCascadeStep[] {
  const lieu = designeLeLieu(s.worldMap, x.lieu).nom;
  const nom = (c: Compagnie) => designeLaCompagnie(s, c.id).nom;
  const siege = (c: Compagnie) => siegeDeLaCompagnie(s, c.id);
  const rang = (c: Compagnie) => (siege(c) === worldSeat(s) ? -1 : siege(c));
  return x.bandes.filter((c) => estTenueParUnSiege(s, c.id) && membresDebout(s, c.id).length > 0 && (allies || !aDejaChoisi(s, x, c)))
    .sort((a, b) => rang(a) - rang(b))
    .flatMap((c) => choiceStep({
      id: `croisement-${x.lieu}-${c.id}${allies ? '-rupture' : ''}`, kind: 'croisement', actorId: membresDebout(s, c.id)[0].id,
      label: t(allies ? 'step.croisement.rupture' : 'step.croisement', { bande: nom(c), autres: listeEt(hostilesDe(x, c).map(nom)), lieu }),
      options: [
        { key: 'attaquer', label: t('opt.croisement.attaquer'), detail: t('opt.croisement.attaquer.detail') },
        { key: 'laisserPasser', label: t('opt.croisement.laisserPasser'), detail: t(aFouiller(s, x.lieu) && !allies ? 'opt.croisement.laisserPasser.fouille' : 'opt.croisement.laisserPasser.detail') },
        ...alliablesDe(x, c).map((d) => ({ key: `${ALLIANCE}${d.id}`, label: t('opt.croisement.allier', { bande: nom(d) }), detail: t('opt.croisement.allier.detail') })),
      ],
      defaultChoice: 'laisserPasser',
      meta: { lieu: x.lieu, compagnies: [c.id], ...(allies ? { allies: [...allies] } : {}), differeLaSuite: true },
    }) ?? []);
}

/** L'étape `etape` d'un croisement n'a qu'à se lire : la réponse à une alliance (`reponsesALAlliance`), et non un choix. PUR. */
export const litLaReponse = ({ kind, options }: Pick<CascadeStep, 'kind' | 'options'>): boolean => kind === 'croisement' && options?.length === 1;

/** Les étapes où les bandes d'un siège lisent, au croisement `x`, ce que répond celle à qui elles ont proposé l'alliance, une fois les
 *  choix `choix` connus ; chacune y garde son choix. PUR. */
export function reponsesALAlliance(s: Jeu, x: Croisement, choix: ReadonlyMap<IdDeCompagnie, ChoixAuCroisement>): BuiltCascadeStep[] {
  return x.bandes.flatMap((c) => {
    const pris = choix.get(c.id);
    const allie = estTenueParUnSiege(s, c.id) && typeof pris === 'object' ? pris.allie : undefined;
    if (allie === undefined) return [];
    const siens = choix.get(allie);
    const reponse = typeof siens === 'object' && siens.allie === c.id ? 'accepte' : siens === 'attaquer' ? 'attaque' : 'passe';
    return choiceStep({
      id: `croisement-${x.lieu}-${c.id}-reponse`, kind: 'croisement', actorId: membresDebout(s, c.id)[0].id,
      label: t(`step.croisement.reponse.${reponse}`, { bande: designeLaCompagnie(s, allie).nom }),
      options: [{ key: `${ALLIANCE}${allie}`, label: t('opt.croisement.entendu') }],
      defaultChoice: `${ALLIANCE}${allie}`,
      meta: { lieu: x.lieu, compagnies: [c.id], differeLaSuite: true },
    }) ?? [];
  });
}

/** Qui se bat avec qui au croisement `x`, une fois les choix `choix` de ses bandes connus : celles qui ne choisissent pas, comme
 *  avant ; deux qui choisissent, si l'une attaque et qu'elles ne se sont pas proposé l'alliance l'une à l'autre ; deux alliées
 *  attaquent les autres. PUR. */
export function battentApresLesChoix({ battent, bandes }: Croisement, choix: ReadonlyMap<IdDeCompagnie, ChoixAuCroisement>): Battent {
  const propose = (a: IdDeCompagnie, b: IdDeCompagnie): boolean => {
    const c = choix.get(a);
    return typeof c === 'object' && c.allie === b;
  };
  const alliees = (a: IdDeCompagnie, b: IdDeCompagnie) => propose(a, b) && propose(b, a);
  const attaque = ({ id }: Compagnie) => choix.get(id) === 'attaquer' || bandes.some((d) => alliees(id, d.id));
  return (a, b) => battent(a, b) && (!choix.has(a.id) || !choix.has(b.id) || (!alliees(a.id, b.id) && (attaque(a) || attaque(b))));
}
