/**
 * LES TRAVAUX D'UN LIEU (MyEdO/game#7672) : les hommes que `affecterDesHommes` met à un travail du catalogue (`mass-battle.json`) y font chacun
 * une journée par jour. Fini, un travail de défense d'un lieu clos (`enceinteDuLieu`) ajoute sa Puissance à qui y soutient un siège, quel que soit
 * son tenant ; une faction menacée y met sa milice. Une récolte (`noyau/recoltes.ts`) recommence. EERC 102 l.9-15 ; EERC 103 l.11-41 ; EERC 104 l.25 ;
 * Lustria 88 l.19
 */
import type { Compagnie, Jeu } from './etat';
import { effetsDesConstructions, enceinteDuLieu } from './constructionsDuLieu';
import type { Get, Set } from './flowTypes';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { constater } from './viesDesChefs';
import type { MapPlace } from './worldMap';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex } from '../engine/clock';
import { avecLesHommes, effectifEnArmes, nombreDHommes, troupesDe, type HommeDuLieu } from '../engine/effectifs';
import { tenantDe } from '../engine/factions';
import { jaugeDuCatalogue, jaugesDuPorteur, palierDeLaJauge } from '../engine/jauges';
import { currentSeason } from '../engine/travelStages';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { apporterDuFret, ecrireAuLieu } from './etatsDesLieux';
import type { TravailDuLieu } from './recoltes';
import { chefDuPoste, ecrireLEffectif, ecrireLEquipe, gardeDuLieu, postesRefuses, rappelerLesEquipes, tenantEnPersonne } from './garde';
import { compagnieParId } from './compagnies';
import { constaterAuLieu, noterAuLieu } from './humeurDesLieux';
import { gouvernementEnPlace } from './villes';
import { designeLeLieu, placeById } from './worldMap';

/** Les journées que le lieu `lieu` a faites au travail `travail`. PUR. */
const journeesFaites = (s: Pick<Jeu, 'postesDesLieux'>, lieu: IdDeLieu, travail: TravailDuLieu): number =>
  s.postesDesLieux[lieu]?.travaux?.[travail.id]?.journees ?? 0;

/** Ce que ses travaux finis ajoutent à la Puissance de qui défend le lieu `lieu` à un siège. PUR. EERC 109 l.41-45 */
export const puissanceDesTravaux = (s: Pick<Jeu, 'postesDesLieux'> & Partial<CatalogueDeLaPartie>, lieu: IdDeLieu): number =>
  collectionDuCatalogue('massBattleTravaux', catalogueDu(s)).reduce((n, travail) => (journeesFaites(s, lieu, travail) >= travail.journees ? n + (travail.puissance ?? 0) : n), 0);

/** Ce qu'ajoute à la Puissance de qui le défend le lieu `lieu` à un siège : ses travaux finis (`puissanceDesTravaux`) et ses constructions debout (`effetsDesConstructions`). PUR. MyEdO/game#6075 */
export const puissanceDuLieu = (s: Pick<Jeu, 'postesDesLieux' | 'worldMap'> & Partial<CatalogueDeLaPartie>, lieu: IdDeLieu): number =>
  puissanceDesTravaux(s, lieu) + effetsDesConstructions(s, garanti(placeById(s.worldMap!, lieu), lieu, 'lieu du siège'), 'puissance');

/** L'équipe fait `faites` journées de plus à la récolte `travail` du lieu `lieu` : chaque fois que ses journées sont pleines, elle rend son fret et recommence,
 *  dit au journal du groupe qui tient le lieu. Lustria 88 l.19 */
function recolter(get: Get, set: Set, lieu: IdDeLieu, travail: TravailDuLieu, faites: number): void {
  const fret = travail.recolte?.fret;
  if (!fret) return;
  const s = get();
  const total = journeesFaites(s, lieu, travail) + faites, pleines = Math.floor(total / travail.journees);
  ecrireAuLieu(get, set, 'postesDesLieux', lieu, (e) => ({ ...e, travaux: { ...e?.travaux, [travail.id]: { ...e?.travaux?.[travail.id], journees: total % travail.journees } } }));
  const lignes = apporterDuFret(get, set, fret.cargo.id, fret.enc * pleines, lieu);
  if (tenantEnPersonne(s, lieu, garanti(compagnieParId(s, s.compagnieDuGroupe), s.compagnieDuGroupe, 'compagnie du groupe'))) s.ecrireAuJournal(lignes);
}

/** Les travaux des lieux avancent des jours franchis depuis la minute `debut`, à la clôture d'un tour : chaque homme en armes de
 *  l'équipe y fait sa journée par jour, au plus `parJour` ; la milice au travail est une corvée des habitants (`constaterAuLieu`), et des soldats, un affront à leur chef (`constater`). Fini, le travail
 *  rend ses hommes à leur poste, mécontente s'il le doit, et se dit au journal du tour, fait `travail-fini`. Une récolte (`recolter`) n'est ni corvée ni affaire
 *  de saison. EERC 103 l.13, l.39-41 */
export function avancerLesTravaux(get: Get, set: Set, debut: number): void {
  const cat = catalogueDu(get());
  const jours = dayIndex(get().gameTime) - dayIndex(debut);
  if (jours <= 0) return;
  for (const { id: lieu } of get().worldMap?.places ?? []) {
    for (const travail of collectionDuCatalogue('massBattleTravaux', cat)) {
      const s = get();
      const auTravail = s.postesDesLieux[lieu]?.travaux?.[travail.id]?.equipe ?? {};
      const equipe = travail.recolte ? auTravail : effectifEnArmes(auTravail, currentSeason(s.gameTime, cat));
      const bras = Math.min(nombreDHommes(equipe), travail.parJour ?? Infinity);
      if (bras === 0) continue;
      if (travail.recolte) {
        recolter(get, set, lieu, travail, bras * jours);
        continue;
      }
      const journees = Math.min(travail.journees, journeesFaites(s, lieu, travail) + bras * jours);
      ecrireAuLieu(get, set, 'postesDesLieux', lieu, (e) => ({ ...e, travaux: { ...e?.travaux, [travail.id]: { ...e?.travaux?.[travail.id], journees } } }));
      if (nombreDHommes(equipe, 'milice') > 0) constaterAuLieu(get, set, lieu, 'corvee');
      if (nombreDHommes(equipe, 'garnison') > 0) constater(get, set, { lieu, poste: 'garnison' }, 'soldatsAuxTravaux');
      if (journees < travail.journees) continue;
      rappelerLesEquipes(get, set, lieu, undefined, travail.id);
      if (travail.mecontente) noterAuLieu(get, set, lieu, jaugeDuCatalogue(travail.mecontente.jauge.id, cat), travail.mecontente.facteur.id);
      s.ecrireAuJournal({ sorte: 'tour', fait: { genre: 'travail-fini', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, lieu), travail: { id: travail.id, nom: travail.label } } });
    }
  }
}

/** Les habitants du lieu `lieu` sont-ils agités : une de ses jauges a quitté le palier de sa base. PUR. EERC 108 l.9 */
export const agite = (s: Jeu & Partial<CatalogueDeLaPartie>, lieu: IdDeLieu): boolean => jaugesDuPorteur('lieu', catalogueDu(s)).some((jauge) => {
  const etat = s.postesDesLieux[lieu]?.jauges?.[jauge.id];
  return etat !== undefined && palierDeLaJauge(jauge, etat.score)?.id !== palierDeLaJauge(jauge, jauge.base)?.id;
});

/** Fait passer `nombre` hommes du rôle `homme` de leur poste du lieu `lieu` au travail `travail`. */
export function mettreAuTravail(get: Get, set: Set, lieu: IdDeLieu, travail: string, homme: HommeDuLieu, nombre: number): void {
  ecrireLEffectif(get, set, lieu, (e) => avecLesHommes(e, homme, -nombre));
  ecrireLEquipe(get, set, lieu, travail, (e) => avecLesHommes(e, homme, nombre));
}

/** Met la milice en armes du lieu `lieu` au travail `travail`, à concurrence des bras qu'il occupe encore par jour et de ses journées restantes. */
function yMettreLaMilice(get: Get, set: Set, lieu: IdDeLieu, travail: TravailDuLieu): void {
  const s = get();
  const chantier = s.postesDesLieux[lieu]?.travaux?.[travail.id];
  let places = Math.min(travail.parJour ?? Infinity, travail.journees - journeesFaites(s, lieu, travail)) - nombreDHommes(chantier?.equipe);
  const { effectif = {} } = placeById(s.worldMap!, lieu)!;
  for (const { poste, id, nombre } of troupesDe(effectifEnArmes({ milice: effectif.milice }, currentSeason(s.gameTime, catalogueDu(s))))) {
    const pris = Math.min(places, nombre);
    if (pris <= 0) return;
    places -= pris;
    mettreAuTravail(get, set, lieu, travail.id, { poste, id }, pris);
  }
}

/** Le lieu clos `place` est-il à l'ordre d'une faction, qui y dispose de sa milice : nul héros ne la commande. PUR. */
const auxOrdresDUneFaction = (s: Jeu, place: MapPlace): boolean => {
  const { id: lieu, effectif } = place;
  const tenant = tenantDe(s, { lieu });
  return enceinteDuLieu(s, place) !== undefined && effectif?.milice !== undefined && tenant !== null && 'faction' in tenant && !chefDuPoste(s, lieu, 'milice')?.heros;
};

/** Les travaux que chaque faction ordonne à ses lieux clos, à la clôture du tour : menacé (`menacee`, sur sa garde), le lieu met sa milice aux
 *  travaux qui lui restent, ceux qui rendent le plus de Puissance par journée d'abord ; la menace passée, ou ses habitants agités (`agite`), elle
 *  revient à son poste. Un lieu gouverné ne l'y met que si son conseil l'a votée (`EtatDeVille.corvee`). Valeur maison. EERC 102 l.9-15 */
export function ordonnerLesTravaux(get: Get, set: Set, menacee: (garde: Compagnie, lieu: IdDeLieu) => boolean): void {
  const travaux = collectionDuCatalogue('massBattleTravaux', catalogueDu(get())).filter((t) => t.puissance !== undefined).sort((a, b) => b.puissance! / b.journees - a.puissance! / a.journees);
  for (const place of get().worldMap?.places ?? []) {
    const s = get();
    if (!auxOrdresDUneFaction(s, place)) continue;
    const garde = gardeDuLieu(s, place.id);
    const refusee = gouvernementEnPlace(s, place) !== undefined && !s.villes[place.id]?.corvee;
    if (refusee || !garde || !menacee(garde, place.id) || agite(s, place.id) || postesRefuses(s, place.id).includes('milice')) rappelerLesEquipes(get, set, place.id, ['milice']);
    else for (const travail of travaux) if (journeesFaites(get(), place.id, travail) < travail.journees) yMettreLaMilice(get, set, place.id, travail);
  }
}
