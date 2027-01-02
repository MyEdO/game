/**
 * LA PART D'UNE BANDE (`BandeDUnJoueur`) DANS LE MONDE : ce qui part dans la partie de son joueur, ce qui en revient, clé par
 * clé (`PART_DES_CLES`), et la fusion au monde de ce qu'elle rend (`avecLaBande`). MyEdO/game#5325
 */
import { type EtatDeJeu, type Jeu, type MemoireDeCompagnie } from './etat';
import { type Objective, type PorteurDObjectif } from './etatDeBataille';
import type { IdDeCompagnie } from './designations';
import type { PatchDeFlux } from './flowTypes';
import type { DonneesDeSave } from './persistance/formeDeLaSave';
import type { ScheduledEffect } from './pendings/echeances';
import { PARTICIPANT_LOCAL, type IdParticipantDeCampagne } from './participantsDeCampagne';
import {
  avecLaCompagnie,
  compagnieDeLaPlace,
  compagnieParId,
  compagniesDuParticipant,
  participantDeLaCompagnie,
  placeDuHeros,
  type EtatDesCompagniesEtPlaces,
} from './compagnies';
import { captifsEnJeu, type Garde } from './captifs';
import { commandeLeLieu } from './garde';
import { bandesDesJoueurs } from './sieges';
import { bandesDuFait } from './vueDesBandes';
import { joueurDe } from './succession';
import { marquesDuMonde } from './monde/usable';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { etatInitialDuJeu } from './etatInitial';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** La part d'une clé : `monde`, elle va chez le joueur et ne revient pas ; `bande`, ses entrées à la bande y vont et en
 *  reviennent ; `partie`, elle y repart de l'état initial (`etatInitialDuJeu`) et ne revient pas. */
type PartDUneCle = 'monde' | 'bande' | 'partie';

/** L'échange du participant `de` et du participant local : le participant que devient chacun (`devient`). */
interface EchangeDeParticipant { de: IdParticipantDeCampagne; devient(participant: IdParticipantDeCampagne): IdParticipantDeCampagne }
/** Une clé où un participant est écrit : sa part, et sa valeur dans `s` une fois l'échange fait. */
type CleDeParticipant<K extends keyof DonneesDeSave> = { part: PartDUneCle; echange: (s: EtatDeJeu, e: EchangeDeParticipant) => EtatDeJeu[K] };

const tableEchangee = <V>(par: Record<IdParticipantDeCampagne, V>, { devient }: EchangeDeParticipant): Record<IdParticipantDeCampagne, V> =>
  Object.fromEntries(Object.entries(par).map(([id, v]) => [devient(Number(id)), v]));

/** La part de chaque clé d'une save, et l'échange de participant de celles où un participant est écrit. */
export const PART_DES_CLES = {
  compagnies: {
    part: 'bande', echange: (s, { devient }) => s.compagnies.map(({ participant, ...c }) => {
      const tenant = c.pilotage || c.candidats ? undefined : devient(participant ?? PARTICIPANT_LOCAL);
      return tenant ? { ...c, participant: tenant } : c;
    }),
  },
  scheduledEffects: { part: 'bande', echange: (s, { devient }) => s.scheduledEffects.map((x) => (x.participant === undefined ? x : { ...x, participant: devient(x.participant) })) },
  succession: {
    part: 'bande', echange: ({ succession: s }, { devient }) => ({
      ...s, titulaireParHeros: Object.fromEntries(Object.entries(s.titulaireParHeros).map(([id, p]) => [id, devient(p)])),
      droits: s.droits.map((d) => ({ ...d, participantId: devient(d.participantId) })),
    }),
  },
  dossiersDeDestinee: {
    part: 'bande', echange: (s, { devient }) => Object.fromEntries(Object.entries(s.dossiersDeDestinee)
      .map(([id, d]) => [id, d.participantId === undefined ? d : { ...d, participantId: devient(d.participantId) }])),
  },
  finsTenues: { part: 'monde', echange: (s, e) => tableEchangee(s.finsTenues, e) },
  finsAtteintes: { part: 'monde', echange: (s, e) => tableEchangee(s.finsAtteintes, e) },
  victoiresLues: { part: 'monde', echange: (s, { devient }) => s.victoiresLues.map(devient) },
  participantsDeCampagne: { part: 'monde', echange: (s, { de }) => s.participantsDeCampagne.map((p) => (p.id === de && s.joueurLocal !== null ? { ...p, nom: s.joueurLocal } : p)) },
  joueurLocal: { part: 'monde', echange: (s, { de }) => garanti(s.participantsDeCampagne.find((p) => p.id === de), String(de), 'participant de la campagne').nom },

  party: 'bande', possessions: 'bande', detenus: 'bande', tourDeCampagne: 'bande',
  flags: 'bande', explored: 'bande', personnesVues: 'bande', meneurChoisi: 'bande', journal: 'bande', reperesDuJournal: 'bande', clues: 'bande', dialogueHistory: 'bande',
  abattus: 'bande', combatsRapportes: 'bande', ambitionsSoldees: 'bande', jauges: 'bande',
  objectives: 'bande', objectifsSoldes: 'bande', etapesFranchies: 'bande', ambitionsPrises: 'bande', placesDAmbition: 'bande',
  bank: 'bande', favors: 'bande', pendingOrders: 'bande', rumeurs: 'bande', meteosDuCiel: 'bande',
  etatDeContagion: 'bande',
  lastUpkeepDay: 'bande', derniereAubeDeLaReserve: 'bande', lastNightDay: 'bande',
  merchantStocks: 'bande', etalsDuJour: 'bande', recherchesDuMilieu: 'bande', marchandagesDesLieux: 'bande', sitesVisites: 'bande', sceneInstances: 'bande', scenesNees: 'bande', fichesDesPnj: 'bande', objetsAuSol: 'bande', worldMap: 'bande',

  gameTime: 'monde', prochainId: 'monde', suiteDesBrouillons: 'monde', lignesAuJournal: 'monde', faitsDuTour: 'monde', combatsOuverts: 'monde',
  campaignDoc: 'monde', campaignSceneId: 'monde', contenuDuProjet: 'monde', chapitreDepuis: 'monde', clotureConsommee: 'monde',
  compagnieDuGroupe: 'monde', contratsOffertsAuGroupe: 'monde', exclusifsTenus: 'monde', personnagesTenus: 'monde', travelDayHours: 'monde', lieuOuvert: 'monde',
  etats: 'monde', identitesFigees: 'monde', tenants: 'monde', postesDesLieux: 'monde', ententes: 'monde', reputations: 'monde', accords: 'monde', pourparlers: 'monde', affiches: 'monde', candidats: 'monde', entreprises: 'monde', fretDesLieux: 'monde',
  ravitaillementEchange: 'monde', mecenes: 'monde', ruinesAnnoncees: 'monde', blocus: 'monde', guetRenforce: 'monde', regionsCorrompues: 'monde', jungle: 'monde', villes: 'monde', tresors: 'monde', etatsPosesDesLieux: 'monde',
  vessel: 'monde', remisesDeDocument: 'monde',
  modificateursDuMarcheDIntermede: 'monde', alterationsDuMarche: 'monde', niveau: 'monde',

  screen: 'partie', scene: 'partie', mode: 'partie', partyWiped: 'partie', facing: 'partie', localIntent: 'partie', dispelCarrierId: 'partie', refus: 'partie',
  creation: 'partie', partyPos: 'partie', lightLevel: 'partie', net: 'partie', battle: 'partie', site: 'partie',
  dialogue: 'partie', merchant: 'partie', tavernGames: 'partie', port: 'partie', landMarket: 'partie',
  medic: 'partie', interlude: 'partie', entreDeuxAventures: 'partie', massBattle: 'partie', serieSubie: 'partie', pnjsHeberges: 'partie', critiquesSuspendus: 'partie',
  cargoRaid: 'partie', document: 'partie', previousScene: 'partie', enSceneDepuis: 'partie',
  travelPlan: 'partie', travelRecap: 'partie', cadenceDeVoyage: 'partie', worldMapOpen: 'partie', cadreDeLaCarte: 'partie',
  expositionsDesLies: 'partie', fateSaveQueue: 'partie', deferredUpkeepQueue: 'partie', dissipationsDHorloge: 'partie', suspendedCascades: 'partie', sequence: 'partie',
  actorAim: 'partie', actorMove: 'partie', actorAoe: 'partie', preemptAiming: 'partie',
  pendingOuverture: 'partie', pendingChapterRecap: 'partie',
  pendingSiegeAim: 'partie', pendingZoneADeplacer: 'partie', pendingInteract: 'partie',
  pendingDesignationHeros: 'partie',
  pendingCascade: 'partie', pendingRest: 'partie',
  pendingCouncil: 'partie', pendingCleave: 'partie', pendingDualStrike: 'partie', pendingLogQueue: 'partie',
  pendingRoundStart: 'partie', pendingFateSave: 'partie', pendingVictory: 'partie',
  pendingLoot: 'partie', pendingCampaign: 'partie', pendingMountTarget: 'partie', pendingDeparture: 'partie',
  pendingSeaActivities: 'partie', pendingShoreLeave: 'partie', preparation: 'partie',
} as const satisfies { [K in keyof DonneesDeSave]: PartDUneCle | CleDeParticipant<K> };

/** La part de la clé `cle` d'une save (`PART_DES_CLES`). */
export function partDeLaCle(cle: keyof DonneesDeSave): PartDUneCle {
  const part = PART_DES_CLES[cle];
  return typeof part === 'string' ? part : part.part;
}

/** `s` où le participant `de` et le participant local ont échangé leur place, partout où l'un des deux est écrit
 *  (`PART_DES_CLES`) : son propre inverse. PUR. MyEdO/game#5325 */
export function participantEchange(s: Jeu, de: IdParticipantDeCampagne): Jeu {
  if (de === PARTICIPANT_LOCAL) return s;
  const e: EchangeDeParticipant = { de, devient: (p) => (p === de ? PARTICIPANT_LOCAL : p === PARTICIPANT_LOCAL ? de : p) };
  return { ...s, ...Object.fromEntries(Object.entries(PART_DES_CLES).flatMap(([cle, part]) => (typeof part === 'string' ? [] : [[cle, part.echange(s, e)]]))) };
}

/** Le porteur d'une entrée de chaque liste de part `bande` : sa compagnie ou son héros ; absent, la compagnie du groupe. */
const PORTEUR_DE_L_ENTREE = {
  possessions: (p) => ({ heros: p.ownerId }),
  detenus: (d) => ({ compagnie: d.compagnie }),
  bank: (d) => ({ heros: d.heroId }),
  favors: (f) => ({ heros: f.heroId }),
  pendingOrders: (o) => ({ heros: o.heroId }),
  rumeurs: (r) => ({ compagnie: r.porteur }),
  meteosDuCiel: (m) => ({ compagnie: m.compagnie }),
  objectives: (o) => o.porteur,
  objectifsSoldes: (o) => o.porteur,
  etapesFranchies: (o) => o.porteur,
  ambitionsPrises: (a) => a.porteur,
  placesDAmbition: (p) => p.porteur,
} satisfies { [K in keyof EtatDeJeu]?: (entree: EtatDeJeu[K] extends readonly (infer E)[] ? E : never) => PorteurDObjectif | undefined };
type CleAPorteur = keyof typeof PORTEUR_DE_L_ENTREE;
const CLES_A_PORTEUR = Object.keys(PORTEUR_DE_L_ENTREE) as CleAPorteur[];
type EntreeAPorteur = EtatDeJeu[CleAPorteur][number];
/** Ce qu'une affaire ne rend pas : ses possessions se jugent avec ses membres (`RapportDeRencontre`), ses détenus restent au
 *  monde, son journal est celui du rapport. */
type HorsDeLAffaire = 'possessions' | 'detenus' | 'journal' | 'reperesDuJournal';

type Portee = (compagnie: IdDeCompagnie) => boolean;
type Destinee = Pick<EtatDeJeu, 'succession' | 'dossiersDeDestinee'>;
/** L'état dont les entrées trouvent leur compagnie. */
type EtatDesPorteurs = EtatDesCompagniesEtPlaces & Destinee & Pick<EtatDeJeu, CleAPorteur | 'scheduledEffects' | 'etatDeContagion' | keyof MemoireDeCompagnie | 'flags'>;

/** La mémoire de la partie `s` que la compagnie du groupe reprend à sa sortie (`Compagnie.memoire`). PUR. */
export const memoireDuGroupe = ({ explored, personnesVues, meneurChoisi, journal, reperesDuJournal, clues, dialogueHistory, abattus, combatsRapportes, ambitionsSoldees, jauges }: MemoireDeCompagnie): MemoireDeCompagnie =>
  ({ explored, personnesVues, meneurChoisi, journal, reperesDuJournal, clues, dialogueHistory, abattus, combatsRapportes, ambitionsSoldees, jauges });

/** La mémoire de la compagnie `id` de `s` (`Compagnie.memoire`), vide sans elle. PUR. */
export const memoireDeLaCompagnie = (s: Pick<Jeu, 'compagnies' | 'gameTime'>, id: IdDeCompagnie, cat: Catalogue = catalogueDuProcessus()): MemoireDeCompagnie =>
  compagnieParId(s, id)?.memoire ?? memoireDuGroupe(etatInitialDuJeu(s.gameTime, cat));

/** La mémoire `memoire`, ce que `vue` a exploré et les personnes qu'elle a vues joints aux siens. PUR. MyEdO/game#6358 */
export function memoireAvec(memoire: MemoireDeCompagnie, vue: Pick<MemoireDeCompagnie, 'explored' | 'personnesVues'> | undefined): MemoireDeCompagnie {
  if (!vue) return memoire;
  const { explored, personnesVues } = memoire;
  return {
    ...memoire,
    explored: { ...explored, ...Object.fromEntries(Object.entries(vue.explored).map(([scene, cases]) => [scene, [...new Set([...(explored[scene] ?? []), ...cases])]])) },
    personnesVues: { ...personnesVues, ...Object.fromEntries(Object.entries(vue.personnesVues).map(([scene, noms]) => [scene, { ...personnesVues[scene], ...noms }])) },
  };
}

/** La compagnie de `s` qui porte ce que porte `porteur`, celle du groupe sans lui. PUR. */
export const compagnieDuPorteur = (s: EtatDesCompagniesEtPlaces, porteur: PorteurDObjectif | undefined): IdDeCompagnie | undefined => {
  if (!porteur) return s.compagnieDuGroupe;
  if ('compagnie' in porteur) return porteur.compagnie;
  const place = placeDuHeros(s, porteur.heros);
  return place && compagnieDeLaPlace(s, place);
};
const compagnieDeLEntree = (s: EtatDesCompagniesEtPlaces, cle: CleAPorteur, entree: EntreeAPorteur): IdDeCompagnie | undefined =>
  compagnieDuPorteur(s, (PORTEUR_DE_L_ENTREE[cle] as (e: EntreeAPorteur) => PorteurDObjectif | undefined)(entree));

/** L'entrée `entree` est-elle la chasse d'un héros que `joue` n'admet pas : elle reste au monde, où elle se relit
 *  (`chasseEncore`). DSLF 102 */
const chasseUnAbsent = (entree: EntreeAPorteur, joue: (heros: string) => boolean): boolean => {
  const { mandat } = entree as Partial<Objective>;
  return mandat !== undefined && !joue(mandat.target);
};

/** Le héros `id` de `s` est-il d'une compagnie que `portee` admet ou, sans place, un personnage du participant
 *  `participant` (`titulaireParHeros`) ? */
const estUnDesSiens = (s: EtatDesPorteurs, participant: IdParticipantDeCampagne, portee: Portee) => (id: string): boolean => {
  const compagnie = compagnieDuPorteur(s, { heros: id });
  return compagnie === undefined ? joueurDe(s.succession, id) === participant : portee(compagnie);
};

/** La Destinée des héros que `sien` admet, écrite au participant `a`. LDB 19 */
function destineeDe({ succession: { titulaireParHeros, droits, retires }, dossiersDeDestinee }: Destinee, sien: (heros: string) => boolean, a: IdParticipantDeCampagne): Destinee {
  const siens = <V>(par: Record<string, V>) => Object.entries(par).filter(([id]) => sien(id));
  const sortis = siens(retires ?? {});
  return {
    succession: {
      titulaireParHeros: Object.fromEntries(siens(titulaireParHeros).map(([id]) => [id, a])),
      droits: droits.filter((d) => sien(d.sortantId)).map((d) => ({ ...d, participantId: a })),
      ...(sortis.length ? { retires: Object.fromEntries(sortis) } : {}),
    },
    dossiersDeDestinee: Object.fromEntries(siens(dossiersDeDestinee).map(([id, d]) => [id, d.participantId === undefined ? d : { ...d, participantId: a }])),
  };
}

/** Les faits du tour qui nomment un membre, un objectif, une chasse ou un contrat offert au groupe. */
const FAITS_PRIVES: ReadonlySet<string> = new Set(['mort', 'oubli', 'objectif-rempli', 'objectif-echoue', 'chasse', 'delit', 'contrat-offert']);

/** Le fait `fait` se dit-il à un joueur : public, ou d'une compagnie ou d'un héros que `connu` admet. */
function seDit(fait: EtatDeJeu['faitsDuTour'][number]['fait'], connu: (id: string) => boolean): boolean {
  if (!FAITS_PRIVES.has(fait.genre)) return true;
  const { compagnie, chasseur, porteur, auteur } = fait as Partial<Record<'compagnie' | 'chasseur' | 'porteur' | 'auteur', { id: string }>>;
  const sujet = compagnie ?? chasseur ?? porteur ?? auteur;
  return sujet !== undefined && connu(sujet.id);
}

/** Les rangs `requis` parmi les faits `faits`, avec ceux de leurs origines, de proche en proche. PUR. MyEdO/game#7008 */
export function avecLeursOrigines(faits: EtatDeJeu['faitsDuTour'], requis: Iterable<number>): ReadonlySet<number> {
  const tous = new Set(requis);
  for (const { rang, fait } of [...faits].reverse()) if (tous.has(rang) && 'origine' in fait) tous.add(fait.origine);
  return tous;
}

/** Les faits `faits` qu'une bande apprend sous `ReglageDuTour.vue` : ceux qui ne nomment aucune compagnie, ou l'une des siennes ; un fait
 *  né d'un autre suit son origine ; et ceux des rangs `requis`, leurs origines comprises. PUR. MyEdO/game#7875 */
function faitsAppris(faits: EtatDeJeu['faitsDuTour'], sienne: (id: string) => boolean, requis: ReadonlySet<number>): EtatDeJeu['faitsDuTour'] {
  const tous = avecLeursOrigines(faits, requis);
  const appris = new Set<number>();
  for (const { rang, fait } of faits) {
    const bandes = bandesDuFait(fait);
    if (tous.has(rang) || ('origine' in fait ? appris.has(fait.origine) : !bandes.length || bandes.some(sienne))) appris.add(rang);
  }
  return faits.filter(({ rang }) => appris.has(rang));
}

/** Les clés de `vue`, le monde `monde` lu par la bande du participant `participant` (`vuDeLaBande`), réduites à ce qui part
 *  chez elle : ce que portent les compagnies que `portee` admet, les captifs que gardent celles d'un joueur, ou le lieu qu'elles commandent, et ses fins, au participant local. Ses chasses à un absent
 *  (`chasseUnAbsent`), les échéances communes et les fins à venir restent au monde. PUR. */
export function clesFiltrees(monde: Jeu, vue: Jeu, participant: IdParticipantDeCampagne, portee: Portee): Partial<EtatDeJeu> {
  const sien = estUnDesSiens(vue, participant, portee);
  const listes = entreesDe(vue, portee, sien);
  const detenus = new Set(listes.detenus.map((d) => d.heros.id));
  const garde = ({ lieu, gardien }: Garde): boolean => vue.compagnies.some((c) => !c.pilotage && portee(c.id) && (gardien !== undefined ? gardien === c.id : commandeLeLieu(vue, lieu, c)));
  const gardes = captifsEnJeu(vue).flatMap((c) => (c.detenu && !detenus.has(c.id) && garde(c) ? [c.detenu] : []));
  const sienne = estSaMinuterie(monde, participant);
  const duParticipant = <V>(par: Record<IdParticipantDeCampagne, V>): Record<IdParticipantDeCampagne, V> => (participant in par ? { [PARTICIPANT_LOCAL]: par[participant] } : {});
  const parCompagnie = <T>(par: Partial<Record<IdDeCompagnie, T>>) => Object.fromEntries(Object.entries(par).filter(([id]) => portee(id)));
  const { tourDeCampagne: tour, chapitreDepuis: chapitre } = vue;
  const faits = vue.faitsDuTour.filter(({ fait }) => seDit(fait, (id) => (compagnieParId(vue, id) ? portee(id) : sien(id))));
  const trajets = parCompagnie(tour?.trajets ?? {});
  const siennes = new Set(compagniesDuParticipant(monde, participant).map((c) => c.id));
  return {
    ...listes, detenus: [...listes.detenus, ...gardes],
    scheduledEffects: vue.scheduledEffects.filter((e) => (e.detenu === undefined ? sienne(e) : detenus.has(e.detenu))).map(({ participant: _sien, ...effet }) => effet),
    ...destineeDe(vue, estUnDesSiens(vue, participant, (c) => portee(c) && participantDeLaCompagnie(vue, c) === participant), PARTICIPANT_LOCAL),
    etatDeContagion: contagionDe(vue, sien),
    finsTenues: duParticipant(vue.finsTenues), finsAtteintes: duParticipant(vue.finsAtteintes),
    victoiresLues: vue.victoiresLues.includes(participant) ? [PARTICIPANT_LOCAL] : [],
    clotureConsommee: true,
    chapitreDepuis: chapitre && { ...chapitre, vivants: chapitre.vivants.filter(sien), xpParHeros: Object.fromEntries(Object.entries(chapitre.xpParHeros).filter(([id]) => sien(id))) },
    entreprises: Object.fromEntries(Object.entries(vue.entreprises).filter(([, e]) => Object.keys(e.investi).every(sien))),
    mecenes: Object.fromEntries(Object.entries(vue.mecenes).filter(([, m]) => listes.favors.some((f) => f.id === m.faveur))),
    faitsDuTour: vue.reglageDuTour?.vue ? faitsAppris(faits, (id) => siennes.has(id), new Set([...Object.values(trajets).flatMap((x) => x?.faitDuDepart ?? []), ...(tour?.rencontres ?? []).map((r) => r.fait)])) : faits,
    tourDeCampagne: tour && { ...tour, ordres: parCompagnie(tour.ordres), trajets },
  };
}

/** Les listes de `s` réduites aux entrées des compagnies que `portee` admet, sans les chasses d'un héros que `joue` refuse. */
const entreesDe = (s: EtatDesPorteurs, portee: Portee, joue: (heros: string) => boolean) =>
  tableTotale(CLES_A_PORTEUR, (cle) => (s[cle] as EntreeAPorteur[]).filter((entree) => {
    const compagnie = compagnieDeLEntree(s, cle, entree);
    return compagnie !== undefined && portee(compagnie) && !chasseUnAbsent(entree, joue);
  })) as unknown as Pick<EtatDeJeu, CleAPorteur>;

const contagionDe = ({ etatDeContagion: { fenetres } }: Pick<EtatDeJeu, 'etatDeContagion'>, sien: (heros: string) => boolean): EtatDeJeu['etatDeContagion'] =>
  ({ fenetres: fenetres.filter((f) => sien(f.porteurId)) });

/** La minuterie est-elle à la bande du participant `participant` de `s` : seule, toutes celles de la partie ; parmi
 *  plusieurs, celles à son nom (`avecLaMinuterie`). */
const estSaMinuterie = (s: Jeu, participant: IdParticipantDeCampagne) => {
  const seule = bandesDesJoueurs(s).length === 1;
  return (effet: EtatDeJeu['scheduledEffects'][number]): boolean => seule || effet.participant === participant;
};

/** L'ordre des minuteries de la partie : les communes, puis celles de chaque participant. */
export const parParticipant = (a: ScheduledEffect, b: ScheduledEffect): number => (a.participant ?? -1) - (b.participant ?? -1);

/** Les minuteries d'`apres` que `avant` n'avait pas : une minuterie se reconnaît à ce qu'elle porte, `avant` traverse la save. PUR. */
export function minuteriesNeuves(avant: readonly ScheduledEffect[], apres: readonly ScheduledEffect[]): ScheduledEffect[] {
  const connues = avant.map((effet) => JSON.stringify(effet));
  return apres.filter((effet) => {
    const rang = connues.indexOf(JSON.stringify(effet));
    if (rang >= 0) connues.splice(rang, 1);
    return rang < 0;
  });
}

/** Ce qu'une partie dérivée rend au monde de la bande qui y tient le groupe (`avecLaBande`). */
export type BandeRendue = Omit<EtatDesPorteurs, 'party' | 'compagnies' | HorsDeLAffaire> & Partial<Pick<EtatDeJeu, HorsDeLAffaire>>;

/** Ce que rend la partie dérivée `derivee` des compagnies que `portee` admet, celle de son groupe comprise : ce qu'elles
 *  portent, les drapeaux et la mémoire de la partie, les minuteries, la Destinée. PUR. */
export function bandeRendue(derivee: EtatDesPorteurs, portee: Portee): Required<BandeRendue> {
  const sien = estUnDesSiens(derivee, PARTICIPANT_LOCAL, portee);
  const listes = entreesDe(derivee, portee, () => true);
  return {
    compagnieDuGroupe: derivee.compagnieDuGroupe, flags: derivee.flags,
    ...memoireDuGroupe(derivee), ...listes,
    scheduledEffects: derivee.scheduledEffects.filter((e) => e.detenu === undefined || listes.detenus.some((d) => d.heros.id === e.detenu)),
    ...destineeDe(derivee, sien, PARTICIPANT_LOCAL), etatDeContagion: contagionDe(derivee, sien),
  };
}

/** Le monde `s` dont `rendus` pose les compagnies et le groupe engagé que rend une partie dérivée, où les compagnies que
 *  `portee` admet reprennent ce qu'elles portent de `rendue` (`bandeRendue`), au participant de leur bande et dans l'ordre des
 *  compagnies : deux bandes rendues dans un ordre ou dans l'autre donnent le même monde. Une chasse d'un héros que la partie
 *  dérivée n'avait pas (`joue`) y reste. Les drapeaux rendus s'ajoutent à ceux de la bande, leurs marques d'épuisement
 *  (`marquesDuMonde`) à ceux du groupe. PUR. */
export function avecLaBande(s: Jeu, rendus: Pick<Jeu, 'party' | 'compagnies'>, rendue: BandeRendue, portee: Portee, joue: (heros: string) => boolean): PatchDeFlux {
  const { compagnieDuGroupe: sienne } = rendue;
  const participant = participantDeLaCompagnie(s, sienne);
  const auGroupe = sienne === s.compagnieDuGroupe;
  const apres = { ...s, ...rendus, detenus: rendue.detenus ? [...s.detenus.filter((d) => !portee(d.compagnie)), ...rendue.detenus] : s.detenus };
  const rangs = new Map(rendus.compagnies.map((c, rang) => [c.id, rang]));
  const rangee = <E,>(entrees: readonly { entree: E; compagnie: IdDeCompagnie | undefined }[]): E[] => {
    const rang = (id: IdDeCompagnie | undefined) => (id === undefined ? undefined : rangs.get(id)) ?? rangs.size;
    return [...entrees].sort((a, b) => rang(a.compagnie) - rang(b.compagnie)).map((e) => e.entree);
  };
  const auPorteur = (entree: EntreeAPorteur): EntreeAPorteur => ({ porteur: { compagnie: sienne }, ...entree }) as EntreeAPorteur;
  const listes = tableTotale(CLES_A_PORTEUR.filter((cle) => rendue[cle] !== undefined), (cle) => {
    const objectif = cle === 'objectives' || cle === 'objectifsSoldes' || cle === 'etapesFranchies' || cle === 'ambitionsPrises' || cle === 'placesDAmbition';
    const auMonde = (s[cle] as EntreeAPorteur[]).map((entree) => ({ entree, compagnie: compagnieDeLEntree(s, cle, entree) }))
      .filter((e) => e.compagnie === undefined || !portee(e.compagnie) || chasseUnAbsent(e.entree, joue));
    const siennes = (rendue[cle] as EntreeAPorteur[]).map((entree) => (objectif && !auGroupe ? auPorteur(entree) : entree)).map((entree) => ({ entree, compagnie: compagnieDeLEntree(apres, cle, entree) }));
    return rangee([...auMonde, ...siennes]);
  }) as Partial<Pick<Jeu, CleAPorteur>>;

  const sien = estUnDesSiens(s, participant, portee);
  const horsDesSiens = <V,>(par: Record<string, V> = {}) => Object.fromEntries(Object.entries(par).filter(([id]) => !sien(id)));
  const { succession: { titulaireParHeros, droits, retires }, dossiersDeDestinee } = destineeDe(rendue, () => true, participant);
  const fenetres = rangee([...s.etatDeContagion.fenetres.filter((f) => !sien(f.porteurId)), ...rendue.etatDeContagion.fenetres]
    .map((entree) => ({ entree, compagnie: compagnieDuPorteur(apres, { heros: entree.porteurId }) })));

  const plusieurs = bandesDesJoueurs(s).length > 1;
  const sienneAuMonde = estSaMinuterie(s, participant);
  const detenus = new Set(rendue.detenus && s.detenus.filter((d) => portee(d.compagnie)).map((d) => d.heros.id));
  const autresMinuteries = s.scheduledEffects.filter((e) => (e.detenu === undefined ? !sienneAuMonde(e) : !detenus.has(e.detenu)));

  const { journal, reperesDuJournal, ...souvenirs } = memoireDuGroupe({ ...rendue, journal: rendue.journal ?? [], reperesDuJournal: rendue.reperesDuJournal ?? [] });
  return {
    party: rendus.party, ...listes,
    compagnies: auGroupe ? rendus.compagnies : avecLaCompagnie(rendus.compagnies, sienne, (c) => ({ ...c, flags: { ...c.flags, ...rendue.flags }, memoire: { ...souvenirs, journal, reperesDuJournal } })),
    ...(auGroupe ? souvenirs : {}),
    flags: { ...s.flags, ...(auGroupe ? rendue.flags : marquesDuMonde(rendue.flags)) },
    scheduledEffects: [...autresMinuteries, ...rendue.scheduledEffects.map((effet) => (plusieurs ? { ...effet, participant } : effet))]
      .sort(parParticipant),
    succession: {
      titulaireParHeros: { ...horsDesSiens(s.succession.titulaireParHeros), ...titulaireParHeros },
      droits: [...s.succession.droits.filter((d) => !sien(d.sortantId)), ...droits].sort((a, b) => a.participantId - b.participantId),
      ...(s.succession.retires || retires ? { retires: { ...horsDesSiens(s.succession.retires), ...retires } } : {}),
    },
    dossiersDeDestinee: { ...horsDesSiens(s.dossiersDeDestinee), ...dossiersDeDestinee },
    etatDeContagion: { fenetres },
  };
}
