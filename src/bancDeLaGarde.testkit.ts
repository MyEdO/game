/**
 * LE BANC DE LA GARDE D'UN LIEU (MyEdO/game#7672) : la chaîne A-B-C-D-E de `tourDeCampagne.testkit.ts`, A à D tenus par la guilde,
 * hostile à la ligue, où chaque lieu compte ses hommes, leurs chefs et son Guet.
 */
import { afterAll, beforeAll, expect } from 'vitest';
import { ouvrirLeLancement, rouvrirLaSauvegarde, type PartieAuGroupe } from './hote/partie';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from './hote/catalogue';
import { BIBLIOTHEQUE } from './data/_racines-vivantes.generated';
import { LIGUE, LIVRE_DES_FACTIONS } from './engine/factionsDeTest.testkit';
import type { Combatant } from './engine/types';
import { regionDeTest } from './engine/lieuDeTest.testkit';
import { tenantDe } from './engine/factions';
import { nombreDHommes, type PosteDuLieu } from './engine/effectifs';
import { poserLObservateurDesJets } from './engine/tests';
import { currentSeason, type Season } from './engine/saisons';
import { MINUTES_PER_DAY } from './engine/clock';
import { fromBrass } from './engine/money';
import { withBourseMoney } from './engine/bourse';
import { idsDeTest } from './engine/idsDeTest.testkit';
import { heros } from './noyau/herosDeRencontre.testkit';
import { lireSave, snapshotSave } from './noyau/persistance/save';
import type { EffectifDuLieu } from './data/schemas/grammaire/effectif';
import { lancementDuProjet } from './noyau/lancementDeScenario';
import { emptyNarratif } from './noyau/monde/campaignNarratif';
import { buildScene } from './noyau/mapSpec';
import type { Jeu } from './noyau/etat';
import type { MapPlace, WorldMap } from './noyau/worldMap';
import type { FaitDuTour } from './engine/journal';
import { A, B, D, ENTREES, LIEUX, REGLAGE, carte, jeu, jouerLesOps, ordonnerAuSiege, sceneDu } from './noyau/tourDeCampagne.testkit';
import { draineLeTour, resoudreAuSiege } from './tourAuSiege.testkit';

export const SOLDAT = 'soldat' as NonNullable<EffectifDuLieu['garnison']>[number]['id'];
export const RESUMEES = jeu({ ...REGLAGE, rencontres: 'resumees' });
const VILLE = regionDeTest('ville-gardee');
export const ENCEINTE = 'scene-enceinte';
type JeuDuBanc = ReturnType<typeof jeu>;

/** Pose, pour toute la suite, la bibliothèque aux factions de fixture, sinon celles de `factions`, et aux entrées `enPlus` de chaque dataset en plus des siennes. */
export function sousLesFactionsDeTest(factions: readonly unknown[] = LIVRE_DES_FACTIONS['factions.json'], enPlus: { readonly [D in 'creatures.json' | 'activities.json']?: readonly unknown[] } = {}): void {
  let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
  beforeAll(() => {
    bibliotheque = bibliothequeDeLHote();
    const augmentes = Object.entries(enPlus).map(([dataset, entrees]) => [dataset, [...(BIBLIOTHEQUE[dataset] as readonly unknown[]), ...entrees]]);
    remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': factions, ...Object.fromEntries(augmentes) } as never);
  });
  afterAll(() => remplacerLaBibliotheque(bibliotheque));
}

/** Un jeu dont le tour dure `n` jours. */
export const deJours = (n: number) => jeu({ ...REGLAGE, duree: n * MINUTES_PER_DAY, rencontres: 'resumees' });
/** Un jeu dont le tour dure une semaine. */
export const SEMAINE = deJours(8);
export const groupeDe = (o: PartieAuGroupe) => o.partie.etat().compagnieDuGroupe;
export const milice = (nombre: number, reste: EffectifDuLieu = {}): EffectifDuLieu => ({ ...reste, milice: [{ id: SOLDAT, count: nombre }] });
export const garnison = (nombre: number): EffectifDuLieu => ({ garnison: [{ id: SOLDAT, count: nombre }] });

type Guet = Pick<MapPlace, 'guet' | 'presenceDuGuet'>;
export const guet = (nombre: number, reste: EffectifDuLieu = {}): EffectifDuLieu => ({ ...reste, guet: [{ id: SOLDAT, count: nombre }] });
/** Un Guet au complet de `complet` hommes, à une présence d'auteur nulle, sous la faction `faction`, sinon celle du tenant. */
export const veille = (complet: number, faction?: string): Guet => ({ presenceDuGuet: 0, guet: { complet, ...(faction ? { faction: { id: faction as never } } : {}) } });

/** Ce que la partie gardée ajoute à la chaîne A-B-C-D-E : le jeu ouvert, le groupe en A, les lieux clos, un autre tenant, les
 *  lieux qui comptent un Guet, d'une même ville, les chefs de poste, les règles optionnelles choisies et la graine. */
interface PartieGardee {
  sous?: JeuDuBanc;
  party?: Parameters<typeof lancementDuProjet>[1];
  enceintes?: readonly string[];
  tenants?: Partial<Record<string, string>>;
  guets?: Partial<Record<string, Guet>>;
  chefs?: Partial<Record<string, MapPlace['chefs']>>;
  gouvernements?: Partial<Record<string, MapPlace['gouvernement']>>;
  /** Les habitants de chaque lieu gouverné. */
  habitants?: number;
  /** Ce que la carte ajoute à un lieu. */
  lieux?: Partial<Record<string, Partial<MapPlace>>>;
  regles?: Parameters<typeof ouvrirLeLancement>[0]['regles'];
  graine?: number;
}

/** La partie du tour où chaque lieu de `effectifs` compte ses hommes. */
export function partie(effectifs: Partial<Record<string, EffectifDuLieu>>, { sous = RESUMEES, party = [], enceintes = [], tenants = {}, guets = {}, chefs = {}, gouvernements = {}, habitants = 8000, lieux = {}, regles = {}, graine = ENTREES.graine }: PartieGardee = {}): PartieAuGroupe {
  const scenes = [...[...LIEUX, 'route'].map((l) => sceneDu(l)), buildScene({
    id: ENCEINTE, label: 'Enceinte', size: [8, 8], terrain: 'herbe', heroStart: [1, 1], ambientLight: 'jour', entryPoints: { adverse: [6, 6] },
    encounters: (['groupe', 'ennemis'] as const).map((siege) => ({ id: `assaut-${siege}`, siege, adversaire: { id: 'adverse' } })),
  })];
  const c = carte();
  const worldMap: WorldMap = { ...c, regions: [{ id: VILLE, label: 'Ville', plan: { pos: { x: 0, y: 50 } } }], enceinteBatie: { id: ENCEINTE as never }, places: c.places.map((p) => ({
    ...p,
    ...(effectifs[p.id] ? { effectif: effectifs[p.id] } : {}),
    ...(chefs[p.id] ? { chefs: chefs[p.id] } : {}),
    ...(gouvernements[p.id] ? { gouvernement: gouvernements[p.id], habitants } : {}),
    ...(guets[p.id] ? { ...guets[p.id], region: { id: VILLE } } : {}),
    ...(tenants[p.id] ? { tenant: { faction: { id: tenants[p.id] as never } } } : {}),
    ...(enceintes.includes(p.id) ? { assaut: { id: ENCEINTE as never } } : {}),
    ...lieux[p.id],
  })) };
  return ouvrirLeLancement({ ...ENTREES, regles, graine }, sous, () => lancementDuProjet({ scenes, worldMap, narratif: emptyNarratif() }, party, scenes[0].id, null), () => {});
}

/** La partie `o` rouverte de sa sauvegarde, sous `sous`, son état changé par `patch` ; `o` se ferme. */
export function rouverte(o: PartieAuGroupe, patch: (s: Jeu) => Partial<Jeu>, sous: JeuDuBanc = SEMAINE): PartieAuGroupe {
  const s = o.partie.etat();
  const lue = lireSave(JSON.stringify(snapshotSave({ ...s, ...patch(s) }, '2026-12-24T00:00:00.000Z')), null);
  o.partie.fermer();
  if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
  return rouvrirLaSauvegarde(lue, sous, () => {});
}

/** La partie `o` rouverte (`rouverte`), son lieu ouvert au groupe. */
export function rouverteAuLieu(o: PartieAuGroupe, patch: (s: Jeu) => Partial<Jeu>, sous: JeuDuBanc = SEMAINE): PartieAuGroupe {
  const r = rouverte(o, patch, sous);
  if (r.partie.etat().party.length) r.partie.etat().ouvrirLeLieu();
  return r;
}

/** La partie `o` rouverte de sa sauvegarde, sous `sous`, aux premiers jours de la saison `saison`, ses postes des lieux ceux que donne `postes` à cette minute ; `o` se ferme. */
export function enSaison(o: PartieAuGroupe, saison: Season, sous: JeuDuBanc = RESUMEES, postes?: (minute: number) => Jeu['postesDesLieux']): PartieAuGroupe {
  const s = o.partie.etat();
  let jours = 0;
  while (currentSeason(s.gameTime + jours * MINUTES_PER_DAY, s.catalogue) !== saison) jours++;
  const gameTime = s.gameTime + jours * MINUTES_PER_DAY;
  const tourDeCampagne = s.tourDeCampagne && { ...s.tourDeCampagne, debut: gameTime };
  return rouverte(o, () => ({ gameTime, lastUpkeepDay: s.lastUpkeepDay + jours, tourDeCampagne, postesDesLieux: postes?.(gameTime) ?? s.postesDesLieux }), sous);
}

/** L'été, la partie où le groupe tient A, clos, ses postes sous les `chefs`, et B, ouvert ; un meneur à la bourse de `bourse` sous, s'il y en a. */
export function tenue(effectif: EffectifDuLieu, sous = deJours(1), bourse = 0, chefs?: MapPlace['chefs']): PartieAuGroupe {
  const o = enSaison(partie({ [A]: effectif, [B]: milice(5, guet(1)) }, { sous, enceintes: [A], chefs: { [A]: chefs }, guets: { [A]: veille(4), [B]: veille(1) }, party: bourse > 0 ? [withBourseMoney(heros('meneur', 40, []), fromBrass(bourse), idsDeTest)] : [] }), 'ete', sous);
  jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: groupeDe(o) }, vers: { lieu: { id: A } } } as never,
    ...[A, B].map((l) => ({ op: 'changerDeTenant', lieu: { lieu: { id: l } }, tenant: { compagnie: { id: groupeDe(o) } } }) as never));
  o.partie.etat().ouvrirLeLieu();
  return o;
}
/** Le groupe, un meneur riche de `or` couronnes, au service de `faction` et tenant A, clos, sa garnison de `hommes` soldats. */
export function seigneurDeA(faction: string, { hommes = 10, or = 0, sous = SEMAINE, party = [heros('meneur', 40, [])], veilleurs = 0 }: { hommes?: number; or?: number; sous?: JeuDuBanc; party?: Combatant[]; veilleurs?: number } = {}): PartieAuGroupe {
  const [meneur, ...suite] = party;
  const o = partie({ [A]: veilleurs ? guet(veilleurs, garnison(hommes)) : garnison(hommes), [D]: garnison(5) }, { sous, enceintes: [A], tenants: { [D]: LIGUE }, guets: veilleurs ? { [A]: veille(veilleurs) } : {}, party: [or ? withBourseMoney(meneur, fromBrass(or * 240), idsDeTest) : meneur, ...suite] });
  jouerLesOps(o, { op: 'changerDeFaction', compagnie: { id: groupeDe(o) }, faction: { id: faction } } as never, { op: 'deplacerCompagnie', compagnie: { id: groupeDe(o) }, vers: { lieu: { id: A } } } as never,
    { op: 'changerDeTenant', lieu: { lieu: { id: A } }, tenant: { compagnie: { id: groupeDe(o) } } } as never);
  return o;
}
/** Joue `f`, puis ferme la partie `o`. */
export const fermer = <T>(o: PartieAuGroupe, f: () => T): T => {
  try {
    return f();
  } finally {
    o.partie.fermer();
  }
};

/** Résout un tour où les compagnies `tiennent` tiennent leur place, dés compris. */
export function tour(o: PartieAuGroupe, ...tiennent: string[]): void {
  for (const id of tiennent) expect(ordonnerAuSiege(o, id, { verbe: 'tenir' }).issue).toBe('appliquee');
  resoudreAuSiege(o);
  draineLeTour(o);
}

/** Résout un tour où la compagnie `id` donne l'assaut à la place qu'elle assiège, ou fait une sortie de celle où elle est prise. */
export function donnerLAssaut(o: PartieAuGroupe, id: string): void {
  expect(ordonnerAuSiege(o, id, { verbe: 'assaillir' }).issue).toBe('appliquee');
  tour(o);
}

/** Les cibles des deux Tests de Puissance du premier Round de l'assaut que donne la compagnie `id` (`donnerLAssaut`), sans l'ordre de leurs camps ; `o` se ferme. ADE II 29 l.15 */
export function puissancesDeLAssaut(o: PartieAuGroupe, id: string): number[] {
  const cibles: number[] = [];
  const precedent = poserLObservateurDesJets((jet, resultat, origine) => {
    if ('puissance' in jet.teste) cibles.push(resultat.target);
    precedent?.(jet, resultat, origine);
  });
  try {
    donnerLAssaut(o, id);
    return cibles.slice(0, 2);
  } finally {
    poserLObservateurDesJets(precedent);
    o.partie.fermer();
  }
}

export const noms = (n: number, prefixe: string) => Array.from({ length: n }, (_, i) => `${prefixe}${i}`);
export const auLieu = (o: PartieAuGroupe, lieu: string, poste?: PosteDuLieu) => nombreDHommes(o.partie.etat().worldMap!.places.find((p) => p.id === lieu)?.effectif, poste);
export const tenantEn = (o: PartieAuGroupe, lieu: string) => tenantDe(o.partie.etat(), { lieu: lieu as never });
export const gardes = (o: PartieAuGroupe) => o.partie.etat().compagnies.filter((c) => c.garde);
/** Les faits de genre `genre` de l'archive du tour, que la fenêtre du journal ne tronque pas. */
export const faits = <G extends FaitDuTour['genre']>(o: PartieAuGroupe, genre: G) =>
  o.partie.etat().faitsDuTour.map(({ fait }) => fait).filter((f): f is Extract<FaitDuTour, { genre: G }> => f.genre === genre);
