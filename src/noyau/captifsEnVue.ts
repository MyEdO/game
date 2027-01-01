/**
 * LES PRISONNIERS, EN VUE (MyEdO/game#7707) : ceux que le groupe garde au lieu où il se tient, leur garde et leur pain, et ce qu'il en décide ; les siens aux
 * mains d'un autre, qu'il rachète, échange, ou qui s'évadent. Les refus, les prix et les chances sont ceux des verbes que ses gestes jouent. Lecteur PUR.
 */
import type { Jeu } from './etat';
import { enceinteDuLieu } from './constructionsDuLieu';
import type { GesteDuNoyau, GesteFermable } from './actionsDuNoyau';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { metierDe, refLabel, testSkillLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex, joursParSemaine } from '../engine/clock';
import { troupesDe } from '../engine/effectifs';
import {
  captifDAilleurs,
  captifsEnJeu,
  captifsParGarde,
  conduiteEnvers,
  gardiensDe,
  prixDuCaptif,
  vivresParJour,
  voiesDeCaptivite,
  type Captif,
} from './captifs';
import { compagnieParId, membresDebout, placeDuHeros } from './compagnies';
import { jeteursDeLEvasion } from './evasionFlow';
import { auxMainsDeLIA, factionGardienne, semainesDeCaptivite, voieDeLIA } from './prisonniers';
import {
  chanceDEnrolement,
  decideDuCaptif,
  enrolesPar,
  epreuveDEnrolement,
  estDesSiens,
  lEvasion,
  mandatDuTribunal,
  refusDEchanger,
  refusDeDecider,
  refusDeRacheter,
  refusDeFinir,
  refusDeSEvader,
  type SortDUnCaptif,
} from './sortDesCaptifs';
import { evadeursPossibles } from './verdictsDInterlude/revenus';
import { placeById, regionDe } from './worldMap';

type Partie = Jeu & CatalogueDeLaPartie;

const geste = (verbe: GesteDuNoyau['verbe'], args: unknown[], refus: RaisonDuRefus | null): GesteFermable => ({ geste: { verbe, args } as GesteDuNoyau, refus });

/** Le captif `c` tel qu'on le lit : qui il est, qui sont les siens, sa créature et sa carrière, depuis quand et où on le tient, ce qu'il vaut en sous, et la `prime` d'un mandat du lieu. */
function vu(s: Partie, c: Captif) {
  const cat = catalogueDu(s);
  const heros = c.detenu?.heros;
  const profil = heros ? heros.creatureId : troupesDe(c.lot!.hommes)[0]?.id;
  const gardien = c.gardien === undefined ? undefined : compagnieParId(s, c.gardien);
  const faction = factionGardienne(s, c);
  return {
    id: c.id, nom: c.nom ?? null, nombre: c.nombre, profil, carriere: heros?.career,
    metier: heros?.career ? metierDe(heros, cat) : profil === undefined ? null : refLabel('creatures', { id: profil }, undefined, cat),
    siens: c.faction === undefined ? heros ? dataLabel(compagnieParId(s, c.detenu!.compagnie)!.label) : null : refLabel('factions', { id: c.faction }, undefined, cat),
    lieu: placeById(s.worldMap!, c.lieu)?.label ?? c.lieu, commandait: c.lot?.chef ? { poste: c.lot.chef.poste, lieu: placeById(s.worldMap!, c.lot.chef.lieu)?.label ?? c.lot.chef.lieu } : null,
    gardien: gardien ? dataLabel(gardien.label) : faction === undefined ? null : refLabel('factions', { id: faction }, undefined, cat),
    jours: dayIndex(s.gameTime) - dayIndex(c.depuis), valeur: c.rancon ?? prixDuCaptif(s, c), demandee: c.rancon !== undefined, auMonde: captifDAilleurs(s, c), prime: mandatDuTribunal(heros?.casier, c.lieu)?.vivant ?? null,
  };
}

/** L'échange du captif `c` que le groupe garde, ou d'un des siens : contre qui, des captifs `autres`, celui que ses gardiens acceptent d'abord, sinon le plus cher ; `contre` est `null` : personne. */
function echange(s: Partie, c: Captif, autres: readonly Captif[], rendu: boolean) {
  const { compagnieDuGroupe: groupe } = s;
  const [mieux] = autres.map((x) => ({ x, refus: rendu ? refusDEchanger(s, groupe, c.id, x.id) : refusDEchanger(s, groupe, x.id, c.id), prix: prixDuCaptif(s, x) }))
    .sort((a, b) => Number(a.refus !== null) - Number(b.refus !== null) || (rendu ? b.prix - a.prix : (a.refus ? b.prix - a.prix : a.prix - b.prix)));
  const contre = mieux?.x.id ?? c.id;
  return { contre: mieux ? vu(s, mieux.x) : null, ...geste('echangerDesCaptifs', [groupe, ...(rendu ? [c.id, contre] : [contre, c.id])], mieux ? mieux.refus : { motif: 'captifDesAutres' }) };
}

/** Ce que le groupe décide du captif `c` qu'il garde, et ce que coûte sa garde. */
function sortsDuCaptif(s: Partie, c: Captif, siens: readonly Captif[]) {
  const { compagnieDuGroupe: groupe } = s;
  const decider = (sort: SortDUnCaptif) => geste('deciderDuCaptif', [groupe, c.id, sort], refusDeDecider(s, groupe, c.id, sort));
  const debout = membresDebout(s, groupe).length > 0;
  const epreuve = debout ? epreuveDEnrolement(s, groupe, c) : null;
  const orateur = epreuve?.etape.actorId === undefined ? undefined : placeDuHeros(s, epreuve.etape.actorId)?.heros;
  const fins = voiesDeCaptivite(s, compagnieParId(s, groupe)?.faction);
  return {
    rancon: decider('rancon'),
    echange: echange(s, c, siens.filter((x) => auxMainsDeLIA(s, x) && c.faction !== undefined && factionGardienne(s, x) === c.faction), true),
    voies: (fins?.voies ?? []).map((voie) => ({ voie, ...geste('deciderDeLaCaptivite', [groupe, c.id, voie.id], refusDeFinir(s, groupe, c.id, voie.id)) })),
    enrolement: fins ? null : { ...decider('enrolement'), chance: epreuve && chanceDEnrolement(epreuve, catalogueDu(s)), hommes: orateur && c.lot && !c.lot.chef ? enrolesPar(s, c, orateur) : null },
    justice: !fins && (c.detenu || c.lot?.chef) ? decider('justice') : null,
    liberation: decider('liberation'),
  };
}

/** Ce que le groupe fait pour le sien `c`, ce que l'IA en fait sans rançon et dans combien de jours, et la fin de captivité qu'elle mène alors (`fin`, `voieDeLIA`). */
function recours(s: Partie, c: Captif, gardes: readonly Captif[]) {
  const { compagnieDuGroupe: groupe, catalogue } = s;
  const faction = factionGardienne(s, c);
  const evasion = c.detenu && (() => {
    const propose = evadeursPossibles(s, c.id, lEvasion(s)).length ? jeteursDeLEvasion(s, c.id, lEvasion(s)).propose : undefined;
    return { ...geste('tenterLEvasion', [groupe, c.id], refusDeSEvader(s, groupe, c.id)), chance: propose?.target ?? null, difficulte: propose?.difficulty ?? null, test: testSkillLabel(propose?.teste ?? {}, catalogue) ?? null };
  })();
  return {
    rachat: geste('racheterLeSien', [groupe, c.id], refusDeRacheter(s, groupe, c.id)),
    echange: echange(s, c, gardes.filter((x) => faction !== undefined && x.faction === faction), false),
    evasion: evasion ?? null,
    sansRancon: auxMainsDeLIA(s, c) ? { vente: conduiteEnvers(s, faction) === 'vente', jours: Math.max(0, semainesDeCaptivite(s) * joursParSemaine(catalogue) - (dayIndex(s.gameTime) - dayIndex(c.depuis))) } : null,
    fin: voieDeLIA(s, c) ?? null,
  };
}

/** Les prisonniers du groupe et les siens captifs, `choisi` celui que l'on regarde, sinon le premier de chaque côté ; `null` : personne, ou hors d'un lieu. PUR. */
export function captifsEnVue(jeu: Jeu & Partial<CatalogueDeLaPartie>, choisi?: string) {
  const s: Partie = { ...jeu, catalogue: catalogueDu(jeu) };
  const { compagnieDuGroupe: groupe } = s;
  const ici = compagnieParId(s, groupe)?.position?.lieu;
  const place = s.worldMap && ici !== undefined ? placeById(s.worldMap, ici) : undefined;
  if (!place) return null;
  const tous = captifsEnJeu(s);
  const [gardes, siens] = [tous.filter((c) => decideDuCaptif(s, groupe, c)), tous.filter((c) => estDesSiens(s, groupe, c))];
  if (!gardes.length && !siens.length) return null;
  const regarde = (l: readonly Captif[]) => l.find((c) => c.id === choisi) ?? l[0];
  const [garde, sien] = [regarde(gardes), regarde(siens)];
  const ensemble = garde ? gardes.filter((c) => c.gardien === garde.gardien).reduce((n, c) => n + c.nombre, 0) : 0;
  const hommes = garde ? gardiensDe(s, garde) : 0;
  const deGarde = gardes.filter((c, k) => gardes.findIndex((x) => x.gardien === c.gardien) === k).reduce((n, c) => n + gardiensDe(s, c), 0);
  return {
    lieu: { nom: place.label, clos: enceinteDuLieu(s, place) !== undefined, taille: place.taille ?? null, region: regionDe(s.worldMap!, { lieu: place.id })?.label ?? null },
    gardes: garde ? {
      tous: gardes.map((c) => vu(s, c)), vu: vu(s, garde), sorts: sortsDuCaptif(s, garde, siens), nombre: gardes.reduce((n, c) => n + c.nombre, 0), deGarde,
      garde: { tenus: ensemble, parHomme: captifsParGarde(s), places: hommes * captifsParGarde(s), vivres: vivresParJour(s, garde, ensemble) },
    } : null,
    siens: sien ? { tous: siens.map((c) => vu(s, c)), vu: vu(s, sien), recours: recours(s, sien, gardes), nombre: siens.reduce((n, c) => n + c.nombre, 0) } : null,
  };
}
