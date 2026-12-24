/**
 * LA PARTIE D'UNE BANDE : une sauvegarde ordinaire que le monde fabrique pour le joueur d'une bande, sa semaine
 * (`envoyerLaBande`) ou une affaire du tour (`partieDeLAffaire`), clé par clé selon sa part (`PART_DES_CLES`), et son retour
 * au monde (`rendreLaBande`). MyEdO/game#5325
 */
import { fluxDerive } from '../engine/dice';
import type { RaisonDuRefus } from '../engine/journal';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { SceneEntity } from './monde/scene';
import { vuDeLaBande } from './bandesDeJoueurs';
import {
  avecLaCompagnie,
  bandeSortie,
  compagnieDeLaPlace,
  compagnieParId,
  compagniesDuParticipant,
  effectifDeLaCompagnie,
  herosPlaces,
  nommesPlaces,
  participantDeLaCompagnie,
  placeDuHeros,
  positionDuGroupe,
  refusDuLieuOccupe,
} from './compagnies';
import type { IdDeCompagnie } from './designations';
import { instancesALaSortie } from './entreeEnScene';
import { etatInitialDuJeu, type Compagnie, type EtatDeJeu, type Jeu, type MembreDeLaReserve } from './etat';
import type { Get, PatchDeFlux, Set } from './flowTypes';
import { PLAGE_D_IDS, plusGrandRangPorte } from './idsDuMonde';
import { objectifsExclusifs } from './lieuFlow';
import type { CatalogueDeLaPartie, MachinerieDuNoyau } from './machinerieDuNoyau';
import { surfaceTientLaMain } from './modalArbiter';
import { avecLaBande, bandeRendue, clesFiltrees, compagnieDuPorteur, PART_DES_CLES } from './partDesCles';
import { releaseHeroSeats } from './partyFlow';
import { chargerLaSave, lireSave, snapshotSave, type DonneesDeSave, type SaveGame } from './persistance/save';
import { PARTICIPANT_LOCAL, type IdParticipantDeCampagne } from './participantsDeCampagne';
import { bandesDesJoueurs } from './sieges';
import { compagniesDe, partieDeLaRencontre, refusSansTour } from './tourDeCampagne';
import { lieuDeLaScene, placeById, placeServiceMerchantId } from './worldMap';

type Monde = Jeu & CatalogueDeLaPartie & Pick<MachinerieDuNoyau, 'reserverDesIds'>;

/** La sauvegarde de la partie où la compagnie `compagnie` du monde `monde` est au groupe (`vuDeLaBande`), son participant au
 *  siège local, chaque clé selon sa part (`PART_DES_CLES`), ses dés, la graine de son tour et sa suite de brouillons au flux dérivé de `segments`.
 *  D'une compagnie que `portee` refuse, un autre joueur ne montre que son nom, sa faction et sa place, et des candidats que
 *  leur place ; d'un contrat `exclusif` qu'il tient, que sa prise (`Jeu.exclusifsTenus`), comme d'un personnage nommé (`Jeu.personnagesTenus`). PUR. */
function partieDerivee(monde: Monde, compagnie: IdDeCompagnie, portee: (c: Compagnie) => boolean, segments: readonly (string | number)[]): SaveGame {
  const participant = participantDeLaCompagnie(monde, compagnie);
  const vue = { ...vuDeLaBande(monde, compagnie), catalogue: monde.catalogue };
  const entieres = new Set(vue.compagnies.filter(portee).map((c) => c.id));
  const compagnies = vue.compagnies.map((c): Compagnie => {
    const { participant: sien, ...locale } = c;
    if (c.candidats && !entieres.has(c.id)) return { ...c, reserve: [] };
    if (compagniesDuParticipant(monde, participant).some((x) => x.id === c.id)) return locale;
    if (c.pilotage || c.candidats) return c;
    const { flags: _flags, memoire: _memoire, ...sansSecret } = c;
    return entieres.has(c.id) ? { ...sansSecret, ...(sien === undefined ? {} : { participant: sien }) }
      : { id: c.id, label: c.label, position: c.position, reserve: [], ...(c.faction === undefined ? {} : { faction: c.faction }) };
  });
  const neuf = etatInitialDuJeu(monde.gameTime);
  const etat = { ...vue, ...clesFiltrees(monde, vue, participant, (id) => entieres.has(id)), compagnies, lieuOuvert: positionDuGroupe(vue) !== null };
  const deLaPartie = Object.fromEntries((Object.keys(PART_DES_CLES) as (keyof DonneesDeSave)[]).filter((cle) => PART_DES_CLES[cle] === 'partie').map((cle) => [cle, neuf[cle]]));
  const { graine, numero } = garanti(monde.tourDeCampagne, 'tourDeCampagne', 'tour de la partie du monde');
  const exclusifs = monde.worldMap ? objectifsExclusifs(monde.worldMap)(monde.catalogue) : new Set<string>();
  const exclusifsTenus = monde.objectives.filter((o) => exclusifs.has(o.id) && !etat.objectives.some((sien) => sien.id === o.id)).map((o) => o.id);
  const personnagesTenus = [...new Set([...monde.personnagesTenus, ...nommesPlaces(herosPlaces(monde), monde.catalogue)])].filter((id) => !nommesPlaces(herosPlaces(etat), monde.catalogue).includes(id));
  return {
    ...snapshotSave({ ...etat, ...deLaPartie, exclusifsTenus, personnagesTenus, tourDeCampagne: etat.tourDeCampagne && { ...etat.tourDeCampagne, graine: fluxDerive(graine, numero, ...segments, 'tour').graine() }, suiteDesBrouillons: { graine: fluxDerive(graine, numero, ...segments, 'brouillons').graine(), rang: 0 } }, new Date(0).toISOString()),
    tirage: fluxDerive(graine, numero, ...segments).graine(),
  };
}

/** La partie de la semaine de la bande `compagnie` du monde `monde`, qui y forge ses ids au rang `ids` : ses compagnies, celles de
 *  l'IA et les candidats de son lieu y vont entiers. PUR. */
export function partieDeLaBande(monde: Monde, compagnie: IdDeCompagnie, ids: number): SaveGame {
  const participant = participantDeLaCompagnie(monde, compagnie);
  const lieu = compagnieParId(monde, compagnie)?.position?.lieu;
  const portee = (c: Compagnie): boolean => !!c.pilotage || (c.candidats ? c.position?.lieu === lieu : participantDeLaCompagnie(monde, c.id) === participant);
  const save = partieDerivee(monde, compagnie, portee, ['bande', compagnie, ids]);
  return { ...save, data: { ...save.data, prochainId: ids } };
}

/** La partie de la première affaire en attente du monde `monde`, réduite à elle (`partieDeLaRencontre`) : la compagnie
 *  `compagnie` au groupe, par défaut celle en visite, sinon celle du groupe du monde. PUR. MyEdO/game#6357 */
export function partieDeLAffaire(monde: Monde, compagnie?: IdDeCompagnie): SaveGame {
  const rencontre = garanti(monde.tourDeCampagne?.rencontres[0], 'rencontres', 'rencontre en attente du tour');
  const auGroupe = compagnie ?? ('visite' in rencontre ? rencontre.visite : monde.compagnieDuGroupe);
  const siennes = new Set([auGroupe, ...compagniesDe(rencontre)]);
  return partieDeLaRencontre(partieDerivee(monde, auGroupe, (c) => siennes.has(c.id), ['affaire', auGroupe]));
}

/** Le groupe joue-t-il encore au lieu de `compagnie` : un membre vivant, et l'ordre du tour à donner, l'écran du lieu fermé
 *  ou son site ouvert ? */
function lieuTenuParLeGroupe(s: Jeu, compagnie: IdDeCompagnie): boolean {
  const lieu = compagnieParId(s, compagnie)?.position?.lieu;
  return lieu !== undefined && positionDuGroupe(s)?.lieu === lieu && effectifDeLaCompagnie(s, s.compagnieDuGroupe).some((h) => !h.dead)
    && (!s.tourDeCampagne!.ordres[s.compagnieDuGroupe] || !s.lieuOuvert || !!s.site?.lieu);
}

/** Refus de `envoyerLaBande` : aucun tour, un combat, un tour révélé, une compagnie qui n'est la bande d'aucun autre joueur
 *  que celui du groupe, son lieu à une autre bande (`refusDuLieuOccupe`, `lieuTenuParLeGroupe`), ou une fenêtre qui tient la
 *  main au monde. PUR. */
function refusDEnvoyer(s: Jeu, compagnie: IdDeCompagnie): RaisonDuRefus | null {
  const sansTour = refusSansTour(s);
  if (sansTour) return sansTour;
  if (s.battle) return { motif: 'tourApresLeCombat' };
  if (s.tourDeCampagne!.rencontres.length) return { motif: 'tourRevele' };
  if (compagnie === s.compagnieDuGroupe || !bandesDesJoueurs(s).some((b) => b.compagnie === compagnie)) return { motif: 'compagnieHorsDeLaPartie' };
  if (lieuTenuParLeGroupe(s, compagnie)) return { motif: 'lieuOccupe' };
  return refusDuLieuOccupe(s, compagnie) ?? (surfaceTientLaMain(s, 'ecranDuLieu', 'carteDuMonde') ? { motif: 'mainTenue' } : null);
}

/** Envoie la bande `compagnie` chez son joueur : sa partie (`partieDeLaBande`), une plage d'ids réservée (`reserverDesIds`) et
 *  son départ marqué (`Compagnie.sortie`), ou le refus. */
export function envoyerLaBande(get: Get<Monde>, set: Set, compagnie: IdDeCompagnie): SaveGame | { refus: RaisonDuRefus } {
  const refus = refusDEnvoyer(get(), compagnie);
  if (refus) return { refus };
  const ids = get().reserverDesIds();
  set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, compagnie, (c) => ({ ...c, sortie: ids })) }));
  return partieDeLaBande(get(), compagnie, ids);
}

/** Une bande qui rentre : le participant qui la tient, ses compagnies au monde, celles qu'elle rend (les siennes, les
 *  candidats de son lieu, celles qu'elle y a fait naître), et son lieu. */
interface Retour { ids: number; participant: IdParticipantDeCampagne; siennes: ReadonlySet<IdDeCompagnie>; rendues: ReadonlySet<IdDeCompagnie>; lieu: IdDeLieu | undefined }

/** Le retour de la bande que porte la partie `chez`, attendue au monde `s` ; `null` : aucune ne l'est. PUR. */
function retourAttendu(s: Jeu, chez: EtatDeJeu): Retour | null {
  const partie = chez.compagnies.find(bandeSortie);
  const attendue = partie && compagnieParId(s, partie.id);
  if (attendue?.sortie === undefined || attendue.sortie !== partie?.sortie) return null;
  const { sortie: ids } = attendue;
  const lieu = attendue.position?.lieu;
  const participant = participantDeLaCompagnie(s, attendue.id);
  const siennes = new Set(compagniesDuParticipant(s, participant).map((c) => c.id));
  const candidats = s.compagnies.filter((c) => c.candidats && c.position?.lieu === lieu && plusGrandRangPorte(c.id) < ids);
  const nees = chez.compagnies.filter((c) => !compagnieParId(s, c.id) && c.position?.lieu === lieu);
  return { ids, participant, siennes, lieu, rendues: new Set([...siennes, ...[...candidats, ...nees].map((c) => c.id)]) };
}

/** Refus du retour `retour` de la partie `chez` au monde `s` : un geste en cours chez elle ; une de ses compagnies à un autre lieu ; un membre d'une autre compagnie, ou passé dans une autre ; une compagnie, un
 *  membre ou une possession hors de sa plage d'ids ; un contrat `exclusif` qu'une autre bande tient ; la possession d'un
 *  autre. PUR. */
function refusDuRetour(s: Monde, chez: EtatDeJeu, { ids, siennes, rendues }: Retour): RaisonDuRefus | null {
  if (chez.battle) return { motif: 'tourApresLeCombat' };
  if (chez.site) return { motif: 'siteDejaOuvert' };
  if (chez.creation || chez.pendingCascade || chez.suspendedCascades.length || surfaceTientLaMain({ ...s, ...chez }, 'ecranDuLieu', 'carteDuMonde')) return { motif: 'mainTenue' };
  if ([...siennes].some((id) => compagnieParId(chez, id) && compagnieParId(chez, id)!.position?.lieu !== compagnieParId(s, id)!.position?.lieu)) return { motif: 'lieuChange' };
  const ou = (etat: EtatDeJeu, id: string) => {
    const place = placeDuHeros(etat, id);
    return place && rendues.has(compagnieDeLaPlace(etat, place));
  };
  if ([...herosPlaces(chez), ...herosPlaces(s)].some(({ id }) => ou(chez, id) !== undefined && ou(s, id) !== undefined && ou(chez, id) !== ou(s, id))) return { motif: 'autresMembres' };
  const deSaPlage = (id: string) => {
    const rang = plusGrandRangPorte(id);
    return rang === 0 || (rang >= ids && rang < ids + PLAGE_D_IDS);
  };
  const possessions = new Map(s.possessions.map((p) => [p.uid, p.ownerId]));
  const siens = chez.possessions.filter((p) => ou(chez, p.ownerId));
  const nes = [
    ...[...rendues].filter((id) => !compagnieParId(s, id)),
    ...herosPlaces(chez).map((h) => h.id).filter((id) => ou(chez, id) && !placeDuHeros(s, id)),
    ...siens.map((p) => p.uid).filter((id) => !possessions.has(id)),
  ];
  const nommes = (etat: EtatDeJeu, chezEux: boolean) => nommesPlaces(herosPlaces(etat).filter((h) => !!ou(etat, h.id) === chezEux), s.catalogue);
  if (nommes(chez, true).some((id) => s.personnagesTenus.includes(id) || nommes(s, false).includes(id))) return { motif: 'autresMembres' };
  if (!nes.every(deSaPlage)) return { motif: 'horsDeSaPlage' };
  const estSienne = (id: IdDeCompagnie | undefined): boolean => id !== undefined && siennes.has(id);
  const exclusifs = objectifsExclusifs(garanti(s.worldMap, 'worldMap', 'carte du tour'))(s.catalogue);
  const pris = chez.objectives.find((o) => exclusifs.has(o.id) && s.objectives.some((x) => x.id === o.id && !estSienne(compagnieDuPorteur(s, x.porteur))));
  if (pris) return { motif: 'offreAbsente', action: dataLabel(pris.titre) };
  return siens.every((p) => !possessions.has(p.uid) || ou(s, possessions.get(p.uid)!) !== false) ? null : { motif: 'autrePossession' };
}

/** Le membre `m` rendu à la minute `maintenant` du monde, que sa partie a pu dépasser : ses séjours n'y sont pas à venir. */
function membreRendu({ heros, lieu, sejoursPasses }: MembreDeLaReserve, maintenant: number): MembreDeLaReserve {
  const passes = sejoursPasses?.filter((x) => x.jusqua <= maintenant);
  return { heros, lieu: lieu && { ...lieu, depuis: Math.min(lieu.depuis, maintenant) }, ...(passes?.length ? { sejoursPasses: passes } : {}) };
}

/** Ce que les compagnies de la bande que porte `chez` ont vécu de plus que le monde `s` : la minute de sa partie, le dernier
 *  jour et la dernière aube comptés par son entretien. PUR. */
const vecuChezElle = (s: Jeu, chez: EtatDeJeu): Pick<Compagnie, 'vecu'> => {
  const vecu = { minute: chez.gameTime, jour: chez.lastUpkeepDay, aube: Math.max(chez.derniereAubeDeLaReserve, chez.lastNightDay) };
  return vecu.minute > s.gameTime || vecu.jour > s.lastUpkeepDay || vecu.aube > Math.max(s.derniereAubeDeLaReserve, s.lastNightDay) ? { vecu } : {};
};

/** Les compagnies du monde `s` où celles du retour `retour` sont celles de `chez`, le groupe de la bande rentré à la réserve
 *  de la sienne ; les compagnies nées chez elle suivent les siennes, au participant
 *  de la bande hors candidats. PUR. */
function compagniesAuRetour(s: Jeu, chez: EtatDeJeu, { participant, siennes, rendues }: Retour): Compagnie[] {
  const rendue = (c: Compagnie): Compagnie => {
    const { sortie: _sortie, ...reste } = c;
    const engages = c.id === chez.compagnieDuGroupe ? chez.party.map(({ passifsProjetes: _p, ...heros }) => ({ heros, lieu: null })) : [];
    const { participant: sien, flags, memoire } = compagnieParId(s, c.id) ?? (c.candidats || participant === PARTICIPANT_LOCAL ? {} : { participant });
    return {
      ...reste, reserve: [...engages, ...c.reserve].map((m) => membreRendu(m, s.gameTime)),
      ...vecuChezElle(s, chez), ...(sien === undefined ? {} : { participant: sien }), ...(flags || c.flags ? { flags: { ...flags, ...c.flags } } : {}), ...(memoire && !c.memoire ? { memoire } : {}),
    };
  };
  const nees = chez.compagnies.filter((c) => rendues.has(c.id) && !compagnieParId(s, c.id)).map(rendue);
  const derniere = s.compagnies.filter((c) => siennes.has(c.id)).pop()!.id;
  return s.compagnies.flatMap((c) => {
    const sienne = rendues.has(c.id) ? chez.compagnies.filter((x) => x.id === c.id).map(rendue) : [c];
    return c.id === derniere ? [...sienne, ...nees] : sienne;
  });
}

/** Ce que la partie `chez` rend du lieu `lieu` du monde `s` : ses établissements, leurs stocks, ses étals et sa contrebande du jour, son site connu, et ce qui a
 *  changé dans ses scènes, celle où la bande se tient comprise. PUR. */
function lieuRendu(s: Monde, chez: EtatDeJeu, lieu: IdDeLieu): PatchDeFlux {
  const carte = garanti(s.worldMap, 'worldMap', 'carte du tour');
  const place = garanti(placeById(garanti(chez.worldMap, 'worldMap', 'carte de la partie rendue'), lieu), lieu, 'lieu de la bande');
  const auteurs = garanti(s.campaignDoc, 'campaignDoc', 'campagne du tour').scenes.filter((x) => lieuDeLaScene(carte, x.id)?.id === lieu);
  const scenes = new Set(auteurs.map((x) => x.id));
  const instances = instancesALaSortie(chez.sceneInstances, releaseHeroSeats(chez.scene), s.catalogue);
  const entites = new Set([...auteurs.flatMap((x): readonly SceneEntity[] => x.entities), ...[s.sceneInstances, instances].flatMap((i) => [...scenes].flatMap((id) => i[id]?.entitesChangees ?? []))].map((e) => e.id));
  const echoppes = new Set((place.services ?? []).map((sv) => placeServiceMerchantId({ lieu, etablissement: sv.id })));
  const rendre = <V,>(auMonde: Record<string, V>, rendues: Record<string, V>, sienne: (cle: string) => boolean): Record<string, V> =>
    Object.fromEntries([...Object.entries(auMonde).filter(([cle]) => !sienne(cle)), ...Object.entries(rendues).filter(([cle]) => sienne(cle))]);
  const rangs = new Map(garanti(s.campaignDoc, 'campaignDoc', 'campagne du tour').scenes.map((x, rang) => [x.id, rang]));
  return {
    worldMap: { ...carte, places: carte.places.map((p) => (p.id === lieu ? { ...p, services: place.services } : p)) },
    merchantStocks: rendre(s.merchantStocks, chez.merchantStocks, (id) => echoppes.has(id) || entites.has(id)),
    etalsDuJour: [...s.etalsDuJour.filter((e) => e.etal.placeId !== lieu), ...chez.etalsDuJour.filter((e) => e.etal.placeId === lieu)],
    recherchesDuMilieu: rendre(s.recherchesDuMilieu, chez.recherchesDuMilieu, (id) => id === lieu),
    sitesVisites: rendre(s.sitesVisites, chez.sitesVisites, (id) => id === lieu),
    sceneInstances: rendre(s.sceneInstances, instances, (id) => scenes.has(id)),
    objetsAuSol: rendre(s.objetsAuSol, chez.objetsAuSol, (id) => entites.has(id)),
    fichesDesPnj: [...s.fichesDesPnj.filter((f) => !scenes.has(f.sceneId)), ...chez.fichesDesPnj.filter((f) => scenes.has(f.sceneId))]
      .sort((a, b) => (rangs.get(a.sceneId) ?? rangs.size) - (rangs.get(b.sceneId) ?? rangs.size)),
  };
}

/** Rend au monde de `get` la partie `save` d'une bande partie ce tour (`envoyerLaBande`), relue comme toute sauvegarde
 *  (`lireSave`) : ses compagnies et leur ordre, ce qu'elles portent (`avecLaBande`) et l'état de leur lieu (`lieuRendu`). Rend
 *  le refus, sans rien écrire ; `null` : la bande est au monde. */
export function rendreLaBande(get: Get<Monde>, set: Set, save: SaveGame): RaisonDuRefus | null {
  const s = get();
  const sansTour = refusSansTour(s);
  if (sansTour) return sansTour;
  const lue = lireSave(JSON.stringify(save), s.formatDuContenu, s.catalogue);
  if (typeof lue === 'string') return { motif: 'partieIllisible' };
  const chez = chargerLaSave(lue, s.catalogue).etat;
  const retour = retourAttendu(s, chez);
  if (!retour) return { motif: 'partieNonAttendue' };
  const refus = refusDuRetour(s, chez, retour);
  if (refus) return refus;
  const { rendues, lieu } = retour;
  const siennes = (id: IdDeCompagnie) => rendues.has(id);
  const joues = new Set(herosPlaces(chez).map((h) => h.id));
  const sansSiens = <T,>(par: Partial<Record<IdDeCompagnie, T>>, garder: boolean) => Object.fromEntries(Object.entries(par).filter(([id]) => siennes(id) === garder));
  set({
    ...avecLaBande(s, { party: s.party, compagnies: compagniesAuRetour(s, chez, retour) }, bandeRendue(chez, siennes), siennes, (id) => joues.has(id)),
    ...(lieu === undefined ? {} : lieuRendu(s, chez, lieu)),
    tourDeCampagne: { ...s.tourDeCampagne!, ordres: { ...sansSiens(s.tourDeCampagne!.ordres, false), ...sansSiens(chez.tourDeCampagne!.ordres, true) } },
  });
  return null;
}
