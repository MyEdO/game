import type { Get, Set } from '../flowTypes';
import { memeCleDObjectif } from '../etatDeBataille';
import type { Compagnie, Jeu } from '../etat';
import type { Objective } from '../etatDeBataille';
import type { Combatant } from '../../engine/types';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { IdDeCompagnie, IdDeProfil } from '../designations';
import { entreeDeNarration } from '../../engine/journal';
import { noeudsDuLieu, tenantDe } from '../../engine/factions';
import { ciblesDuGrief, griefsDuMonde } from '../griefs';
import { dureeEnJours, MINUTES_PER_DAY } from '../../engine/clock';
import { nomDe } from '../../engine/nom';
import {
  avecLaCompagnie,
  compagnieDeLaPossession,
  compagnieParId,
  compagniesQuiTiennent,
  detachesDeLaCompagnie,
  tenantDeLaCompagnie,
  designeLaCompagnie,
  effectifDeLaCompagnie,
  nommesPlaces,
  estUnLieuDeSaFaction,
  videeParLaMort,
  aDesCaptifs,
} from '../compagnies';
import { bateauxAQuai } from '../bateauDuVoyage';
import { designeLeLieu, placeById } from '../worldMap';
import { garanti } from '../../lib/garanti';
import { solderCeQuiSEnVa } from '../effets/effets';
import { reprendreLesDetenus } from '../justiceFlow';
import { niveauDe } from '../developpement';
import { equipeDeTrop, rentrerAuRepaire } from '../equipes';
import { mandatsOuverts } from '../mandats';
import { dire } from '../../i18n';
import { cleDuNoeud } from '../../data/schemas/grammaire/lieu';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import { nombreDHommes } from '../../engine/effectifs';
import { rejoindreSonLieu, rentrerAuLieu } from '../garde';
import { groupeVoitLaGarde } from '../renseignement';
import { quitterLeLogement } from '../lieuDeLaReserve';
import { delivrerLesCaptifsDe, verserLesRanconsDe } from '../prisonniers';
import { finirLesAccordsDe } from '../accords';
import { foyerDeLaMission, lieuxDeLaMission, missionFinie } from './conduite';
import { idsDesMembres } from './rencontre';
import { avecLeTour, journaliser } from './journal';
import { quitterLeTrajet } from '../finDuTrajet';
import type { OuDeLaRencontre } from './etat';
import { designeOu } from './croisements';

/** Ce qui fait tenir une compagnie au monde `s` : une place, qu'elle tient un nœud de la carte
 *  (`compagniesQuiTiennent`, `noeudsDuLieu`) ou un poste (`Compagnie.travail`) ; un objectif de la pile qu'elle porte
 *  (`memeCleDObjectif`) ou qu'elle pose (`Objective.poseur`) ; un grief qu'elle détient (`griefsDuMonde`) ou qui l'a levée
 *  (`Compagnie.pilotage.grief`), tant qu'il vit et poursuit une cible (`ciblesDuGrief`) ; un lieu qu'elle vient prendre (`lieuxDeLaMission`) ; un membre détaché qu'elle
 *  emploie (`detachesDeLaCompagnie`) ; un des siens en geôle (`EtatDeJeu.detenus`) ou recherché
 *  (`mandatsOuverts`). PUR. MyEdO/game#7022 ; MyEdO/game#7129 */
function tientAuMonde(s: Jeu & Partial<CatalogueDeLaPartie>): (c: Compagnie) => boolean {
  const places = compagniesQuiTiennent(s, (s.worldMap?.places ?? []).flatMap(noeudsDuLieu));
  const griefs = griefsDuMonde(s);
  const recherches = new Set(mandatsOuverts(s).map((m) => m.compagnie));
  const detenteurs = new Set(griefs.map((g) => g.compagnie));
  const poursuivis = new Set(griefs.filter((g) => ciblesDuGrief(s, g).length > 0).map((g) => g.objet.uid));
  return (c) => places.has(c.id) || c.travail !== undefined
    || s.objectives.some((o) => o.poseur === c.id || memeCleDObjectif(o, { id: o.id, porteur: { compagnie: c.id } }))
    || detenteurs.has(c.id) || (c.pilotage?.grief !== undefined && poursuivis.has(c.pilotage.grief.objet)) || (c.pilotage?.pretention !== undefined && lieuxDeLaMission(s, c) !== undefined)
    || detachesDeLaCompagnie(s, c.id).length > 0 || s.detenus.some((d) => d.compagnie === c.id) || recherches.has(c.id);
}

/** La date de la liberté, à la clôture du tour d'un jeu qui règle l'oubli (`ReglageDuTour.oubli`) : chaque compagnie
 *  pilotée qui ne tient rien (`tientAuMonde`) et n'a pas sa date la reçoit, `gameTime`
 *  (`Compagnie.pilotage.libreDepuis`) ; chaque compagnie qui tient perd la sienne. MyEdO/game#7022 */
export function daterLesCompagniesLibres(get: Get, set: Set): void {
  const s = get();
  if (s.reglageDuTour!.oubli === undefined) return;
  const tient = tientAuMonde(s);
  set((etat: Jeu) => ({ compagnies: etat.compagnies.map((c) => {
    if (!c.pilotage) return c;
    if (!tient(c)) return c.pilotage.libreDepuis === undefined ? { ...c, pilotage: { ...c.pilotage, libreDepuis: s.gameTime } } : c;
    const { libreDepuis: _tient, ...pilotage } = c.pilotage;
    return { ...c, pilotage };
  }) }));
}

/** Le profil `profil` arme-t-il ses compagnies d'un navire (`ProfilDeCompagnie.vehicules`) ? PUR. MyEdO/game#8024 */
export const armeUnNavire = (s: Pick<Jeu, 'profilsDeCompagnie'> & Partial<CatalogueDeLaPartie>, profil: IdDeProfil): boolean =>
  !!s.profilsDeCompagnie[profil]?.vehicules?.some((v) => entreeDe('vehicles', v, catalogueDu(s))?.ship);

/** La compagnie pilotée `c` de `s`, à un lieu, que son profil arme d'un navire (`armeUnNavire`), n'en a-t-elle plus aucun, ou, à un port (`MapPlace.port`), aucun
 *  à ce quai (`bateauxAQuai`) ? Jamais tant qu'elle emploie un héros détaché (`detachesDeLaCompagnie`). PUR. MyEdO/game#8024 */
function sansSonNavire(s: Jeu & Partial<CatalogueDeLaPartie>, c: Compagnie): boolean {
  const lieu = c.position?.lieu;
  if (lieu === undefined || !c.pilotage || !armeUnNavire(s, c.pilotage.profil) || detachesDeLaCompagnie(s, c.id).length > 0) return false;
  if (placeById(s.worldMap!, lieu)?.port) return bateauxAQuai(s, c.id).length === 0;
  return !s.possessions.some((p) => p.nature === 'navire' && !p.destroyed && compagnieDeLaPossession(s, p) === c.id);
}

/** La compagnie pilotée `c` de `s` est-elle oubliée : un équipage qui a perdu ou laissé derrière lui son navire (`sansSonNavire`), ses hommes repartis chacun de son côté ; ou, hors expédition
 *  (`Compagnie.pilotage.expedition`) et d'une compagnie franche, libre
 *  (`libreDepuis`) depuis au moins le délai d'oubli du réglage (`ReglageDuTour.oubli`). PUR. MyEdO/game#7022 ; valeur maison MyEdO/game#8024 */
function oubliee(s: Jeu & Partial<CatalogueDeLaPartie>, c: Compagnie): boolean {
  const oubli = s.reglageDuTour!.oubli;
  const depuis = c.pilotage?.libreDepuis;
  return sansSonNavire(s, c) || (oubli !== undefined && depuis !== undefined && !c.franche && !c.pilotage!.expedition
    && s.gameTime - depuis >= dureeEnJours(oubli, catalogueDu(s)) * MINUTES_PER_DAY);
}

/** La compagnie `c` de `s`, levée pour une mission, est-elle rentrée : sa mission finie (`missionFinie`), elle se tient à son
 *  foyer (`foyerDeLaMission`) ou à un lieu de sa faction (`estUnLieuDeSaFaction`). PUR. Lustria 85 l.27 ; MyEdO/game#7224 */
function aRentre(s: Jeu, c: Compagnie): boolean {
  const lieu = c.position?.lieu;
  return lieu !== undefined && missionFinie(s, c) && (lieu === foyerDeLaMission(c) || estUnLieuDeSaFaction(s, c, lieu));
}

/** Ce que l'état `s` garde des héros `partis`, et de leur compagnie `compagnie` si elle sort aussi : leurs morts nommés retenus
 *  (`Jeu.personnagesTenus`), leurs objectifs oubliés. PUR. */
export function traceDesPartis(s: Jeu & CatalogueDeLaPartie, partis: readonly Combatant[], compagnie?: IdDeCompagnie): Pick<Jeu, 'personnagesTenus' | 'objectives' | 'objectifsSoldes' | 'etapesFranchies'> {
  const ids = new Set(partis.map((h) => h.id));
  const reste = ({ porteur }: Pick<Objective, 'porteur'>): boolean => !porteur || ('compagnie' in porteur ? porteur.compagnie !== compagnie : !ids.has(porteur.heros));
  return {
    personnagesTenus: [...s.personnagesTenus, ...nommesPlaces(partis.filter((h) => h.dead), s.catalogue), ...partis.flatMap((h) => (h.dead && h.personnage ? [h.personnage] : []))],
    objectives: s.objectives.filter(reste), objectifsSoldes: s.objectifsSoldes.filter(reste), etapesFranchies: s.etapesFranchies.filter(reste),
  };
}

/** Retire la compagnie `c` de l'état, ce qu'elle et ses morts laissent soldé (`solderCeQuiSEnVa`), avec elle son trajet, son ordre, les ordres de la pister, ses rumeurs, les possessions de ses membres et leurs objectifs,
 *  ses morts nommés retenus (`Jeu.personnagesTenus`) ; sa faction sans plus aucune compagnie ni levée au réglage
 *  (`ReglageDuTour.levees`), chaque lieu dont le tenant la désigne (`tenantDeLaCompagnie`) et qui ne compte plus d'homme en
 *  armes (`MapPlace.effectif`) perd son tenant ; ses établissements gardent le leur ; ce qu'elle ou ses membres tenaient en personne passe à `heritiere`, ou n'a plus de tenant ; ses accords finissent (`finirLesAccordsDe`). Ses détenus passent à une compagnie de
 *  la faction de `heritiere` (`reprendreLesDetenus`), les captifs qu'elle gardait sont délivrés, les rançons qu'elle a payées versées (`verserLesRanconsDe`). MyEdO/game#7224 ; MyEdO/game#7672 */
function retirerDeLEtat(get: Get, set: Set, c: Compagnie, heritiere: Parameters<typeof reprendreLesDetenus>[1]): void {
  delivrerLesCaptifsDe(get, set, [c.id]);
  verserLesRanconsDe(get, set, c);
  const { id } = c;
  quitterLeTrajet(get, set, { compagnie: id });
  const membres = new Set(idsDesMembres(c));
  solderCeQuiSEnVa(get, set, membres, id);
  finirLesAccordsDe(get, set, id);
  const s = get();
  const passe = heritiere.id === id ? null : { compagnie: { id: heritiere.id } };
  const tenus = Object.entries(s.tenants).filter(([, x]) => x && (('compagnie' in x && x.compagnie.id === id) || ('heros' in x && membres.has(x.heros.id)))).map(([noeud]) => [noeud, passe]);
  const eteinte = c.faction !== undefined && !s.reglageDuTour?.levees?.[c.faction] && !s.compagnies.some((x) => x.id !== id && x.faction === c.faction);
  const liberes = eteinte ? (s.worldMap?.places ?? []).filter((p) => tenantDeLaCompagnie(s, tenantDe(s, { lieu: p.id }), c) && nombreDHommes(p.effectif) === 0).map((p) => [cleDuNoeud({ lieu: p.id }), null]) : [];
  set((etat: Jeu) => ({
    compagnies: etat.compagnies.filter((x) => x.id !== id), possessions: etat.possessions.filter((p) => !membres.has(p.ownerId)),
    tenants: { ...etat.tenants, ...Object.fromEntries([...liberes, ...tenus]) }, rumeurs: etat.rumeurs.filter((r) => r.porteur !== id),
    ...traceDesPartis(s, effectifDeLaCompagnie(s, id), id),
  }));
  avecLeTour(set, (tour) => ({
    ...tour,
    ordres: Object.fromEntries(Object.entries(tour.ordres).filter(([c2, o]) => c2 !== id && !(o?.verbe === 'pister' && o.proie === id))),
  }));
  reprendreLesDetenus(set, heritiere);
}

/** Retire de l'état une compagnie dont le groupe a pris la tête (`retirerDeLEtat`), son logement clos (`quitterLeLogement`). MyEdO/game#7860 */
export const absorber = (get: Get, set: Set) => (c: Compagnie): void => {
  quitterLeLogement(get, set, c.id);
  retirerDeLEtat(get, set, c, garanti(compagnieParId(get(), get().compagnieDuGroupe), c.id, 'compagnie du groupe'));
};

/** La compagnie `id` rejoint les hommes de son lieu (`rejoindreSonLieu`), fait `garnison-rejointe` au journal, et quitte
 *  l'état (`retirerDeLEtat`), son logement clos (`quitterLeLogement`). MyEdO/game#7672 */
export function rejoindreLesHommes(get: Get, set: Set, id: IdDeCompagnie): void {
  const s = get();
  const c = compagnieParId(s, id)!;
  quitterLeLogement(get, set, id);
  const hommes = rejoindreSonLieu(get, set, c);
  journaliser(get, { genre: 'garnison-rejointe', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(s, id), lieu: designeLeLieu(s.worldMap, c.position!.lieu), ...(groupeVoitLaGarde(s, c.position!.lieu) ? { hommes } : {}) });
  retirerDeLEtat(get, set, c, c);
}

/** La dissolution, avant la clôture du tour : chaque compagnie pilotée, hors de celle qui attend un prisonnier (`aDesCaptifs`), dont les hommes sans chef rentrent (`rentrerAuLieu`), que la mort a vidée (`videeParLaMort`), ou
 *  née cachée (`LeveeDeFaction.cachee`) sans plus un membre recherché (`Casier.mandats`), ou sans plus un membre et qui ne tient rien (`tientAuMonde`) sous un réglage sans oubli (`ReglageDuTour.oubli`), à un lieu ou en marche, sinon rentrée (`rentree`), sinon que le jeu oublie (`oubliee`), où qu'elle soit, clôt son logement
 *  (`quitterLeLogement`) et sort de l'état, son trajet, son expédition et les possessions de ses membres avec elle. Vidée
 *  par la mort : fait `dissolution` au journal, où elle se tenait (son lieu, ou la route de son trajet), et, en
 *  expédition, fait `expedition-perdue` à l'origine de son départ. Rentrée : fait `reponse-rentree` à son lieu. Oubliée :
 *  fait `oubli`, ses membres vivants et où elle se tenait, sur la carte. Ses
 *  hommes vivants venus de l'effectif d'un lieu y rentrent (`rentrerAuLieu`), et elle sort de l'état (`retirerLaCompagnie`) ; une équipe de trop (`equipeDeTrop`) sort de même, ses hommes à leur repaire (`rentrerAuRepaire`), fait `equipe-rentree`. Ses détenus passent à une autre compagnie
 *  de sa faction, sans elle, ou d'une compagnie née cachée, quittent le jeu (`reprendreLesDetenus`) ; celle-ci sort sans un fait.
 *  MyEdO/game#5959, MyEdO/game#7014, MyEdO/game#7022, MyEdO/game#7129, MyEdO/game#7224, MyEdO/game#7467 */
export function dissoudreLesCompagnies(get: Get, set: Set): void {
  for (const { id } of get().compagnies) {
    const s = get();
    const c = compagnieParId(s, id)!;
    const videe = estVidee(s, c);
    const rentree = !videe && c.pilotage !== undefined && aRentre(s, c);
    const cause = videe ? 'videe' : rentree ? 'rentree' : equipeDeTrop(s, c) ? 'deTrop' : oubliee(s, c) ? 'oubliee' : null;
    if (c.pilotage && aDesCaptifs(s, id) && nombreDHommes(c.effectif) > 0 && !effectifDeLaCompagnie(s, id).some((h) => !h.dead)) {
      rentrerAuLieu(get, set, { ...c, reserve: [] }, s.tourDeCampagne!.trajets[id]?.vers.lieu);
      set((x: Jeu) => ({ compagnies: avecLaCompagnie(x.compagnies, id, ({ effectif: _effectif, ...reste }) => reste) }));
    }
    if (c.pilotage && cause && !aDesCaptifs(s, id)) retirerLaCompagnie(get, set, id, cause);
  }
}

/** Où le tour trouve la compagnie `c` de `s` : le nœud de sa position, ou la route de son trajet ; `null` hors de la carte. */
function ouDeLaCompagnie(s: Jeu, c: Compagnie): OuDeLaRencontre | null {
  const trajet = s.tourDeCampagne?.trajets[c.id];
  return c.position ? { lieu: c.position } : trajet ? { route: trajet.route } : null;
}

/** La levée de la faction de `c` la fait-elle naître cachée (`LeveeDeFaction.cachee`) ? */
const neeCachee = (s: Jeu, c: Compagnie): boolean => c.faction !== undefined && s.reglageDuTour!.levees?.[c.faction]?.cachee === true;

/** La compagnie `c` de `s`, à un lieu ou en marche, est-elle vidée : par la mort (`videeParLaMort`) ; née cachée
 *  (`neeCachee`), sans plus aucun membre recherché ; sinon sans effectif, dans un jeu sans oubli et quand elle ne tient
 *  plus au monde (`tientAuMonde`). PUR. */
const estVidee = (s: Jeu, c: Compagnie): boolean => ouDeLaCompagnie(s, c) !== null && (videeParLaMort(s, c.id) || (neeCachee(s, c)
  ? !effectifDeLaCompagnie(s, c.id).some((h) => h.casier?.mandats?.length)
  : !effectifDeLaCompagnie(s, c.id).length && s.reglageDuTour!.oubli === undefined && !tientAuMonde(s)(c)));

/** La compagnie `id`, hors du groupe, sort de l'état (`retirerDeLEtat`) : son logement clos (`quitterLeLogement`), le fait
 *  de sa `cause` au journal, vidée, rentrée, de trop ou oubliée (`dissoudreLesCompagnies`), ou sa bande qui quitte la
 *  partie, ses hommes venus de l'effectif d'un lieu rentrés (`rentrerAuLieu`), et ceux d'une équipe non vidée à leur
 *  repaire (`rentrerAuRepaire`). MyEdO/game#7129 ; MyEdO/game#5325 */
export function retirerLaCompagnie(get: Get, set: Set, id: IdDeCompagnie, cause: 'videe' | 'rentree' | 'deTrop' | 'oubliee' | 'quittee'): void {
  const s = get();
  const c = garanti(compagnieParId(s, id), id, 'compagnie qui sort de la partie');
  const numero = s.tourDeCampagne?.numero;
  const ou = ouDeLaCompagnie(s, c);
  quitterLeLogement(get, set, id);
  const compagnie = designeLaCompagnie(s, id);
  const expedition = c.pilotage?.expedition;
  const repaire = c.pilotage?.equipe;
  const auRepaire = cause !== 'videe' && repaire !== undefined && niveauDe(s, repaire) > 0;
  if (numero === undefined) get().ecrireAuJournal(entreeDeNarration(dire('tour.journal.bandePartie', { compagnie: compagnie.nom })));
  else if (cause === 'rentree') journaliser(get, { genre: 'reponse-rentree', numero, compagnie, lieu: designeLeLieu(s.worldMap, c.position!.lieu) });
  else if (cause === 'quittee') journaliser(get, { genre: 'bande-partie', numero, compagnie });
  else if (cause !== 'videe') {
    if (!auRepaire) journaliser(get, { genre: 'oubli', numero, compagnie, membres: effectifDeLaCompagnie(s, id).flatMap((h) => (h.dead ? [] : [{ id: h.id, nom: nomDe(h) }])), ...(ou ? designeOu(s, ou) : {}) });
  } else if (ou && !neeCachee(s, c)) {
    journaliser(get, { genre: 'dissolution', numero, compagnie, ...designeOu(s, ou) });
    if (expedition) journaliser(get, { genre: 'expedition-perdue', numero, compagnie, site: designeLeLieu(s.worldMap, expedition.site), origine: expedition.fait });
  }
  rentrerAuLieu(get, set, c, s.tourDeCampagne?.trajets[id]?.vers.lieu);
  retirerDeLEtat(get, set, c, neeCachee(s, c) ? { id } : c);
  const rentres = rentrerAuRepaire(get, set, c);
  if (auRepaire && numero !== undefined) journaliser(get, { genre: 'equipe-rentree', numero, compagnie, lieu: designeLeLieu(s.worldMap, repaire.lieu), ...(groupeVoitLaGarde(get(), repaire.lieu) ? { hommes: rentres } : {}) });
}
