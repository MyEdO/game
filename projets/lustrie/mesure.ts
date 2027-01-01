/** LE BANC DE LA TRANCHE : le critère d'acceptation de la tranche (`docs/plans/2026-12-15-lustrie/vision.md:928-936`),
 *  joué sans joueur sur la partie de Skeggi et Pahuax (`partie`, `skeggi.ts`) sous des graines, jusqu'à une fin de mois
 *  du calendrier (`toDate`), et jugé ligne par ligne : tenue ou hors borne. Commande : `npm run lustrie:mesure
 *  -- --graines <multiple de 5> --mois <n>`, vingt graines et dix mois par défaut ; code de sortie 1 tant qu'une ligne n'est
 *  pas tenue. */
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { AUTO_SLOT, ecrireLaSauvegarde } from '../../src/hote/sauvegardes';
import { quiComprime, type Stockage } from '../../src/lib/stockage';
import {
  avecLaPosition,
  compagniesQuiTiennent,
  dansLaRegion,
  effectifDeLaCompagnie,
  enVille,
  idDeLieuSchema,
  idDeRegionSchema,
  noeudsDuLieu,
  objectifsDeLOffre,
  orDeLaPartie,
  refCouvre,
  regionDe,
  servicesDuLieu,
  toDate,
} from '../../src/noyau';
import type { CatalogueDeLaPartie, EtatDeJeu, FaitDuTour } from '../../src/noyau';
import { enFils } from './enFils';
import { contenu, partie } from './skeggi';

/** Le relevé d'une graine : les compagnies pilotées à chaque fin de mois, l'or de la partie (`orDeLaPartie`) au départ
 *  puis à chaque fin de mois (MyEdO/game#7016), le plus de PNJ vivants des compagnies posées à un
 *  lieu de la région `skeggi` à la fin d'un tour, la durée des tours en secondes de calcul du fil qui la joue (`process.threadCpuUsage`, sans l'attente des autres graines), celle d'un
 *  passage de l'étalon joué après chaque tour (`jouerLEtalon`, MyEdO/game#7331), les octets de la sauvegarde écrite, comprimée comme la page la garde (`quiComprime`),
 *  au dernier tour (`ecrireLaSauvegarde`), et, lus sur l'archive des faits du tour (`EtatDeJeu.faitsDuTour`,
 *  MyEdO/game#7014) : 1 si une expédition partie vers Pahuax est rentrée ou perdue, 0 sinon ; les expéditions parties et
 *  rentrées ; les faits d'expédition dont la chaîne des origines ne remonte pas à un ordre ; les griefs déplacés d'une
 *  compagnie à une autre et les réponses levées pour un grief (MyEdO/game#6501) ; la part des puissances en place au
 *  dernier tour (`puissancesEnPlace`), et les objets passés d'un membre d'une compagnie à celui d'une autre qui tenait un
 *  établissement avant le tour (`ventesDuTour`, MyEdO/game#7129) ; les combats par paire de factions, en ville et hors de la
 *  ville, et les bras de fer (`combatsEtBrasDeFer`, MyEdO/game#7191) ; les contrats nés d'un besoin que remplit une
 *  compagnie de l'IA (`contratsRemplisParLIA`, MyEdO/game#7007) ; le plus haut cran que Luthor Harkon atteint (`cranDeHarkon`, MyEdO/game#8124). */
export interface ReleveDeLaTranche {
  readonly graine: number;
  readonly compagniesActives: readonly number[];
  readonly orTotal: readonly number[];
  readonly pnjASkeggi: number;
  readonly duree: number;
  readonly etalon: number;
  readonly sauvegarde: number;
  readonly expeditionVersPahuax: number;
  readonly expeditionsParties: number;
  readonly expeditionsRentrees: number;
  readonly faitsSansCause: number;
  readonly griefsDeplaces: number;
  readonly reponsesLevees: number;
  readonly puissancesEnPlace: number;
  readonly ventesAContrepartie: number;
  readonly combats: readonly CombatsDeLaPaire[];
  readonly brasDeFer: number;
  readonly contratsRemplisParLIA: number;
  readonly cranDeHarkon: number;
}

/** Les combats d'une paire de factions (`paire`, dans l'ordre alphabétique ; `—` : une compagnie sans faction) : en ville
 *  (`enVille`) et hors de la ville. MyEdO/game#7191 */
export interface CombatsDeLaPaire {
  readonly paire: readonly [string, string];
  readonly enVille: number;
  readonly horsVille: number;
}

/** Les combats et les bras de fer lus sur l'archive des faits du tour de `s` (`EtatDeJeu.faitsDuTour`) : chaque fait
 *  `rencontre` compte un combat pour chaque paire de factions distincte de ses deux camps, la faction de chaque compagnie
 *  lue dans `factions` (celles qu'a connues la partie, dissoutes comprises), en ville ou hors de la ville à son lieu ou à
 *  sa route (`enVille`) ; chaque fait `bras-de-fer` compte un bras de fer. MyEdO/game#7191 */
export function combatsEtBrasDeFer(s: EtatDeJeu & CatalogueDeLaPartie, factions: ReadonlyMap<string, string | undefined>): Pick<ReleveDeLaTranche, 'combats' | 'brasDeFer'> {
  const parPaire = new Map<string, { paire: readonly [string, string]; enVille: number; horsVille: number }>();
  const faction = (id: string) => factions.get(id) ?? '—';
  for (const { fait } of s.faitsDuTour) {
    if (fait.genre !== 'rencontre') continue;
    const ou = 'lieu' in fait ? { lieu: idDeLieuSchema.parse(fait.lieu.id) }
      : { route: s.worldMap!.routes.find((r) => [r.a.id, r.b.id].sort().join() === [fait.route[0].id, fait.route[1].id].sort().join())!.id };
    const enLaVille = enVille(s.worldMap, ou, s.catalogue);
    const paires = new Set(fait.camps.flatMap((camp, i) => fait.camps.slice(i + 1).flat().flatMap((b) => camp.map((a) => [faction(a.id), faction(b.id)].sort().join('|')))));
    for (const cle of paires) {
      const [x, y] = cle.split('|');
      const c = parPaire.get(cle) ?? { paire: [x, y] as const, enVille: 0, horsVille: 0 };
      parPaire.set(cle, enLaVille ? { ...c, enVille: c.enVille + 1 } : { ...c, horsVille: c.horsVille + 1 });
    }
  }
  return { combats: [...parPaire.values()].sort((a, b) => a.paire.join().localeCompare(b.paire.join())), brasDeFer: s.faitsDuTour.filter(({ fait }) => fait.genre === 'bras-de-fer').length };
}

/** Les objectifs que pose (`objectifsDeLOffre`) chaque offre affichée au groupe sur la carte de `s` (`servicesDuLieu`), primes du tableau comprises, par son lieu, son établissement
 *  et son id (`cleDeLOffre`). MyEdO/game#7007 */
export const contratsAffiches = (s: EtatDeJeu & CatalogueDeLaPartie): [string, ReadonlySet<string>][] =>
  (s.worldMap?.places ?? []).flatMap((p) => servicesDuLieu({ ...s, ...avecLaPosition(s, { lieu: p.id }) }).flatMap((e) => e.offres.map((x): [string, ReadonlySet<string>] => [cleDeLOffre(p.id, e.id, x.id), objectifsDeLOffre(x, s.catalogue)])));

const cleDeLOffre = (...ids: readonly [lieu: string, etablissement: string, offre: string]): string => ids.join('/');

/** Les objectifs remplis lus sur l'archive des faits du tour de `s` (`EtatDeJeu.faitsDuTour`) : chaque fait
 *  `objectif-rempli` dont le porteur est une compagnie de `compagnies` (celles qu'a connues la partie, dissoutes
 *  comprises) autre que celle du groupe (`compagnieDuGroupe`), et dont l'objectif est posé par l'offre d'un fait
 *  `contrat-offert` de rang inférieur, lue dans `affiches`, les offres qu'a connues la partie, retirées comprises
 *  (`contratsAffiches`). MyEdO/game#7007 ; MyEdO/game#8005 */
export function contratsRemplisParLIA(s: EtatDeJeu, compagnies: ReadonlySet<string>, affiches: ReadonlyMap<string, ReadonlySet<string>>): number {
  const posesAvant = (rang: number) => new Set(s.faitsDuTour.flatMap(({ rang: r, fait }) =>
    (fait.genre === 'contrat-offert' && r < rang ? [...affiches.get(cleDeLOffre(fait.lieu.id, fait.etablissement.id, fait.contrat.id)) ?? []] : [])));
  return s.faitsDuTour.filter(({ rang, fait }) => fait.genre === 'objectif-rempli' && fait.porteur !== undefined && fait.porteur.id !== s.compagnieDuGroupe
    && compagnies.has(fait.porteur.id) && posesAvant(rang).has(fait.objectif.id)).length;
}

/** La faction de Luthor Harkon (`skeggi.ts`). */
const HARKON = { id: 'harkon' } as const;

/** Le rang du plus haut cran de la politique de Luthor Harkon (`ReglageDuTour.politiques`, du dernier choix au premier) lu sur l'archive des faits de `s`, de
 *  bas en haut et chacun né d'un fait `politique` ; -1 dès qu'un cran en saute un, hors du retour au premier ; le premier écrit part de celui
 *  du premier tour. MyEdO/game#8124 */
export function cranDeHarkon(s: Pick<EtatDeJeu, 'faitsDuTour' | 'reglageDuTour'>): number {
  const crans = (s.reglageDuTour?.politiques?.[HARKON.id] ?? []).map((c) => c.valeur).reverse();
  const rangs = s.faitsDuTour.flatMap(({ fait }) => (fait.genre === 'politique' && refCouvre(HARKON, fait.faction) ? [crans.indexOf(fait.choix.id)] : []));
  return rangs.every((r, i) => r === 0 || r <= (rangs[i - 1] ?? r) + 1) ? Math.max(0, ...rangs) : -1;
}

/** Les nœuds de la carte de `s` (`noeudsDuLieu`). */
const noeudsDe = (s: EtatDeJeu) => (s.worldMap?.places ?? []).flatMap(noeudsDuLieu);

/** La part des factions des compagnies de départ de `debut` dont le profil porte `defendre` qui, à l'état `fin`, ont une
 *  compagnie, de départ ou levée, qui tient un nœud de la carte (`compagniesQuiTiennent`). MyEdO/game#7129 */
export function puissancesEnPlace(debut: EtatDeJeu, fin: EtatDeJeu): number {
  const factions = new Set(debut.compagnies.flatMap((c) => ((c.pilotage ? debut.profilsDeCompagnie[c.pilotage.profil]?.ordres?.buts.defendre ?? 0 : 0) > 0 ? c.faction ?? [] : [])));
  const tenantes = compagniesQuiTiennent(fin, noeudsDe(fin));
  const enPlace = new Set(fin.compagnies.flatMap((c) => (tenantes.has(c.id) ? c.faction ?? [] : [])));
  return [...factions].filter((f) => enPlace.has(f)).length / factions.size;
}

/** Le porteur de chaque objet que portent les membres des compagnies de `s`, et sa compagnie, par uid. */
const porteursDe = (s: EtatDeJeu): ReadonlyMap<string, { heros: string; compagnie: string }> =>
  new Map(s.compagnies.flatMap((c) => effectifDeLaCompagnie(s, c.id).flatMap((h) => (h.items ?? []).map((it) => [it.uid, { heros: h.id, compagnie: c.id }] as const))));

/** Les objets qui, de l'état `avant` le tour à l'état `apres`, sont passés d'un membre d'une compagnie à celui d'une
 *  autre qui, à l'état `avant`, tient un établissement (`compagniesQuiTiennent`) : les ventes payées par la bourse de la
 *  compagnie qui tient l'étal (`contrepartieDeLEtal`), jouées avant tout départ, du tour (`revelerEtPartir`) comme
 *  d'une marche en ville (`traverserLaVille`). MyEdO/game#7129, MyEdO/game#7402 */
export function ventesDuTour(avant: EtatDeJeu, apres: EtatDeJeu): number {
  const etals = compagniesQuiTiennent(avant, noeudsDe(avant).filter((ref) => ref.etablissement !== undefined));
  const porteurs = porteursDe(avant);
  return [...porteursDe(apres)].filter(([uid, { heros, compagnie }]) => {
    const a = porteurs.get(uid);
    return a !== undefined && a.heros !== heros && a.compagnie !== compagnie && etals.has(compagnie);
  }).length;
}

/** La région de Skeggi au paquet (`skeggi-projet.json`), où se comptent les PNJ. */
const SKEGGI = idDeRegionSchema.parse('skeggi');
/** Le lieu de Pahuax au paquet (`skeggi-projet.json`), site de l'expédition du critère. */
const PAHUAX = idDeLieuSchema.parse('pahuax');

/** Les lectures de l'archive des faits du tour `faits` (`EtatDeJeu.faitsDuTour`) que porte le relevé. MyEdO/game#7014,
 *  MyEdO/game#6501 */
function expeditionsDe(faits: readonly { rang: number; fait: FaitDuTour }[]): Pick<ReleveDeLaTranche, 'expeditionVersPahuax' | 'expeditionsParties' | 'expeditionsRentrees' | 'faitsSansCause' | 'griefsDeplaces' | 'reponsesLevees'> {
  const parRang = new Map(faits.map(({ rang, fait }) => [rang, fait]));
  const cause = (fait: FaitDuTour | undefined): FaitDuTour | undefined => (fait && 'origine' in fait ? cause(parRang.get(fait.origine)) : fait);
  const genre = (g: FaitDuTour['genre']) => faits.filter(({ fait }) => fait.genre === g);
  const finies = new Set([...genre('expedition-rentree'), ...genre('expedition-perdue')].map(({ fait }) => 'origine' in fait && fait.origine));
  const versPahuax = genre('expedition-partie').some(({ rang, fait }) => fait.genre === 'expedition-partie' && fait.site.id === PAHUAX && finies.has(rang));
  const expeditions = faits.filter(({ fait }) => fait.genre.startsWith('expedition-'));
  return {
    expeditionVersPahuax: versPahuax ? 1 : 0,
    expeditionsParties: genre('expedition-partie').length,
    expeditionsRentrees: genre('expedition-rentree').length,
    faitsSansCause: expeditions.filter(({ fait }) => cause(fait)?.genre !== 'ordre').length,
    griefsDeplaces: genre('grief-deplace').length,
    reponsesLevees: genre('levee').filter(({ fait }) => fait.genre === 'levee' && fait.grief).length,
  };
}

/** Le jugement d'une ligne du critère sous des graines. */
type EtatDeLaLigne = 'tenue' | 'hors-borne';

/** Les lignes du critère, chacune avec la part des graines qui doit la tenir et sa lecture :
 *  les valeurs d'un relevé et le jugement de chacune. Bornes de départ maison, `vision.md:928-936` ; Durée, décision du
 *  porteur du 2026-12-15 ; Contrat et Ventes, réglées sur la mesure de MyEdO/game#7402. */
export const BORNES = [
  {
    libelle: 'Expédition vers Pahuax', borne: 'partie, rentrée ou morte', part: 4 / 5,
    lecture: { valeurs: (r: ReleveDeLaTranche) => [r.expeditionVersPahuax], tient: (v: number) => v === 1 },
  },
  {
    libelle: 'Contrat né d’un besoin', borne: 'rempli par une compagnie de l’IA', part: 3 / 5,
    lecture: { valeurs: (r: ReleveDeLaTranche) => [r.contratsRemplisParLIA], tient: (v: number) => v > 0 },
  },
  { libelle: 'Griefs déplacés', borne: 'lecture seule', part: 1, lecture: { valeurs: (r: ReleveDeLaTranche) => [r.griefsDeplaces], tient: () => true } },
  { libelle: 'Réponses levées', borne: 'lecture seule', part: 1, lecture: { valeurs: (r: ReleveDeLaTranche) => [r.reponsesLevees], tient: () => true } },
  { libelle: 'Chaque fait a sa cause', borne: 'au journal', part: 4 / 5, lecture: { valeurs: (r: ReleveDeLaTranche) => [r.faitsSansCause], tient: (v: number) => v === 0 } },
  {
    libelle: 'Puissances en place', borne: 'chaque faction de départ qui défend, tenant une place', part: 4 / 5,
    lecture: { valeurs: (r: ReleveDeLaTranche) => [r.puissancesEnPlace], tient: (v: number) => v === 1 },
  },
  { libelle: 'Ventes à contrepartie', borne: 'une au moins', part: 3 / 5, lecture: { valeurs: (r: ReleveDeLaTranche) => [r.ventesAContrepartie], tient: (v: number) => v > 0 } },
  {
    libelle: 'Compagnies actives', borne: 'de 3 à 16 à chaque fin de mois', part: 1,
    lecture: { valeurs: (r: ReleveDeLaTranche) => r.compagniesActives, tient: (v: number) => v >= 3 && v <= 16 },
  },
  { libelle: 'PNJ à Skeggi', borne: '40 au plus', part: 1, lecture: { valeurs: (r: ReleveDeLaTranche) => [r.pnjASkeggi], tient: (v: number) => v <= 40 } },
  {
    libelle: 'Or total', borne: 'de la moitié au double du départ', part: 1,
    lecture: { valeurs: (r: ReleveDeLaTranche) => r.orTotal.slice(1).map((v) => v / r.orTotal[0]), tient: (v: number) => v >= 1 / 2 && v <= 2 },
  },
  {
    libelle: 'Expéditions', borne: '3 parties et 1 rentrée au moins', part: 1,
    lecture: { valeurs: (r: ReleveDeLaTranche) => [Math.min(r.expeditionsParties / 3, r.expeditionsRentrees)], tient: (v: number) => v >= 1 },
  },
  { libelle: 'Combats en ville', borne: 'lecture seule', part: 1, lecture: { valeurs: (r: ReleveDeLaTranche) => [r.combats.reduce((n, c) => n + c.enVille, 0)], tient: () => true } },
  { libelle: 'Combats hors ville', borne: 'lecture seule', part: 1, lecture: { valeurs: (r: ReleveDeLaTranche) => [r.combats.reduce((n, c) => n + c.horsVille, 0)], tient: () => true } },
  { libelle: 'Harkon, sans joueur', borne: 'cran par cran, jusqu’à « marcher » au moins', part: 1, lecture: { valeurs: (r: ReleveDeLaTranche) => [r.cranDeHarkon], tient: (v: number) => v >= 3 } },
  { libelle: 'Bras de fer', borne: 'lecture seule', part: 1, lecture: { valeurs: (r: ReleveDeLaTranche) => [r.brasDeFer], tient: () => true } },
  { libelle: 'Durée (s de référence)', borne: 'moins de 180', part: 1, lecture: { valeurs: (r: ReleveDeLaTranche) => [r.duree], tient: (v: number) => v < 180 } },
  { libelle: 'Sauvegarde (o)', borne: 'moins de 500 000', part: 1, lecture: { valeurs: (r: ReleveDeLaTranche) => [r.sauvegarde], tient: (v: number) => v < 500_000 } },
];

/** Refuse `n` graines quand ce n'est pas un multiple de cinq, la part de chaque ligne étant comptée en cinquièmes. */
function refuserLesGraines(n: number): void {
  if (!Number.isSafeInteger(n) || n < 5 || n % 5 !== 0) throw new Error(`${n} graines : un multiple de cinq attendu`);
}

/** Le calcul d'un passage de l'étalon sur la machine de référence (`enSecondesDeReference`), en secondes de calcul du fil,
 *  sous quatre graines à la fois. Valeur maison, relevée le 2026-12-24. MyEdO/game#7331 */
const ETALON_DE_REFERENCE = 0.09;

/** Un passage de l'étalon : un travail fixe, sans une ligne du jeu, de la nature du sien (un état copié à chaque pas,
 *  indexé, filtré, trié, puis sérialisé), dont la durée ne dit que la machine. MyEdO/game#7331 */
function jouerLEtalon(): number {
  let gens = Array.from({ length: 400 }, (_, i) => ({ id: `h-${i}`, pv: i % 17, etats: [{ id: 'a', v: i % 3 }, { id: 'b', v: 1 }], x: i % 40 }));
  let somme = 0;
  for (let pas = 0; pas < 1000; pas++) {
    const index = new Map(gens.map((g) => [g.id, g] as const));
    const vises = gens.filter((g) => g.etats.some((e) => e.v > 1)).sort((a, b) => a.pv - b.pv || a.id.localeCompare(b.id));
    for (const v of vises.slice(0, 20)) somme += index.get(v.id)?.x ?? 0;
    const cible = `h-${pas % 400}`;
    gens = gens.map((g) => (g.id === cible ? { ...g, pv: (g.pv + 7) % 23, etats: g.etats.map((e) => ({ ...e, v: (e.v + 1) % 4 })) } : g));
    if (pas % 20 === 0) somme += JSON.stringify(gens).length;
  }
  return somme;
}

/** Le calcul de `travail`, en secondes du fil qui le joue (`process.threadCpuUsage`). */
function secondesDeCalcul(travail: () => void): number {
  const depart = process.threadCpuUsage();
  travail();
  const { user, system } = process.threadCpuUsage(depart);
  return (user + system) / 1_000_000;
}

/** Les relevés `releves`, leur durée ramenée à la machine de référence : au rapport de l'étalon de référence
 *  (`ETALON_DE_REFERENCE`) à la moyenne de l'étalon sous toutes les graines de la course. MyEdO/game#7331 */
export function enSecondesDeReference(releves: readonly ReleveDeLaTranche[]): ReleveDeLaTranche[] {
  const etalon = releves.reduce((n, r) => n + r.etalon, 0) / releves.length;
  return releves.map((r) => ({ ...r, duree: r.duree * (ETALON_DE_REFERENCE / etalon) }));
}

/** Joue la partie de la graine `graine` jusqu'à sa `mois`-ième fin de mois au calendrier, la ferme, et rend son relevé. */
export function mesurerLaTranche(graine: number, mois: number): ReleveDeLaTranche {
  const o = partie.ouvrir(graine);
  try {
    const debut = o.partie.etat();
    if (!debut.worldMap?.regions?.map((r) => r.id).includes(SKEGGI)) throw new Error(`la carte n’a pas de région ${SKEGGI}`);
    let moisCourant = toDate(debut.gameTime, debut.catalogue).mois?.index;
    const compagniesActives: number[] = [];
    const orTotal = [orDeLaPartie(debut)];
    let pnjASkeggi = 0;
    let duree = 0;
    let etalon = 0;
    let tours = 0;
    let ventesAContrepartie = 0;
    const factions = new Map(debut.compagnies.map((c) => [c.id, c.faction]));
    const affiches = new Map(contratsAffiches(debut));
    while (compagniesActives.length < mois) {
      const avant = o.partie.etat();
      duree += secondesDeCalcul(() => partie.jouerLeTour(o));
      etalon += secondesDeCalcul(jouerLEtalon);
      tours++;
      const s = o.partie.etat();
      ventesAContrepartie += ventesDuTour(avant, s);
      for (const c of s.compagnies) factions.set(c.id, c.faction);
      for (const [cle, objectifs] of contratsAffiches(s)) affiches.set(cle, objectifs);
      const aSkeggi = s.compagnies.filter((c) => c.id !== s.compagnieDuGroupe && dansLaRegion(s.worldMap, SKEGGI, regionDe(s.worldMap, c.position ?? undefined)));
      pnjASkeggi = Math.max(pnjASkeggi, aSkeggi.reduce((n, c) => n + effectifDeLaCompagnie(s, c.id).filter((h) => !h.dead).length, 0));
      const m = toDate(s.gameTime, s.catalogue).mois?.index;
      if (m === undefined) continue;
      if (moisCourant !== undefined && m !== moisCourant) {
        compagniesActives.push(s.compagnies.filter((c) => c.pilotage).length);
        orTotal.push(orDeLaPartie(s));
      }
      moisCourant = m;
    }
    const ecrites = new Map<string, string>();
    const stockage: Stockage = { getItem: (k) => ecrites.get(k) ?? null, setItem: (k, v) => void ecrites.set(k, v), removeItem: (k) => void ecrites.delete(k) };
    if (!ecrireLaSauvegarde(quiComprime(stockage), contenu, AUTO_SLOT, partie.sauver(o, new Date().toISOString()))) throw new Error('sauvegarde refusée');
    const sauvegarde = [...ecrites.values()].reduce((n, v) => n + Buffer.byteLength(v), 0);
    const fin = o.partie.etat();
    return {
      graine, compagniesActives, orTotal, pnjASkeggi, duree, etalon: etalon / tours, sauvegarde, puissancesEnPlace: puissancesEnPlace(debut, fin), ventesAContrepartie,
      ...expeditionsDe(fin.faitsDuTour), ...combatsEtBrasDeFer(fin, factions),
      contratsRemplisParLIA: contratsRemplisParLIA(fin, new Set(factions.keys()), affiches),
      cranDeHarkon: cranDeHarkon(fin),
    };
  } finally {
    o.partie.fermer();
  }
}

/** Le jugement de chaque ligne de `bornes` sur les relevés `releves`, un par graine : tenue quand la
 *  part de la ligne des graines a toutes ses valeurs tenues ; hors borne sinon. Refuse un nombre de graines qui n'est pas
 *  un multiple de cinq. */
export function jugerLaTranche(releves: readonly ReleveDeLaTranche[], bornes: typeof BORNES) {
  refuserLesGraines(releves.length);
  return bornes.map(({ libelle, borne, part, lecture }) => {
    const valeurs = releves.flatMap((r) => lecture.valeurs(r));
    const tenues = releves.filter((r) => lecture.valeurs(r).every(lecture.tient)).length;
    return { libelle, borne, etat: (tenues / releves.length >= part ? 'tenue' : 'hors-borne') as EtatDeLaLigne, tenues, valeurs };
  });
}

if (import.meta.main && !isMainThread) {
  const { graine, mois } = workerData as { graine: number; mois: number };
  parentPort!.postMessage(mesurerLaTranche(graine, mois));
} else if (import.meta.main) {
  const { values } = parseArgs({ options: { graines: { type: 'string', default: '20' }, mois: { type: 'string', default: '10' } } });
  const graines = Number(values.graines);
  const mois = Number(values.mois);
  refuserLesGraines(graines);
  if (!Number.isSafeInteger(mois) || mois < 1) throw new Error(`${values.mois} mois : un entier positif attendu`);
  const releves = await enFils<{ graine: number; mois: number }, ReleveDeLaTranche>(import.meta.url, Array.from({ length: graines }, (_, i) => ({ graine: i + 1, mois })));
  for (const releve of releves) console.log(JSON.stringify(releve));
  const nombre = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
  console.log(`\n${graines} graines, ${mois} mois\n\n| Ligne | Borne | Lu | Graines tenues | État |\n|---|---|---|---|---|`);
  const jugement = jugerLaTranche(enSecondesDeReference(releves), BORNES);
  for (const { libelle, borne, etat, tenues, valeurs } of jugement) {
    const lu = valeurs.length === 0 ? '—' : `${nombre(Math.min(...valeurs))} à ${nombre(Math.max(...valeurs))}`;
    console.log(`| ${libelle} | ${borne} | ${lu} | ${tenues}/${graines} | ${etat} |`);
  }
  const parPaire = new Map<string, CombatsDeLaPaire>();
  for (const c of releves.flatMap((r) => r.combats)) {
    const cle = c.paire.join(' ↔ ');
    const avant = parPaire.get(cle);
    parPaire.set(cle, { paire: c.paire, enVille: (avant?.enVille ?? 0) + c.enVille, horsVille: (avant?.horsVille ?? 0) + c.horsVille });
  }
  console.log(`\n| Combats par paire de factions | En ville | Hors ville |\n|---|---|---|`);
  for (const [cle, c] of [...parPaire].sort(([a], [b]) => a.localeCompare(b))) console.log(`| ${cle} | ${c.enVille} | ${c.horsVille} |`);
  console.log(`\nBras de fer : ${releves.reduce((n, r) => n + r.brasDeFer, 0)} sur ${graines} graines`);
  if (jugement.some((l) => l.etat !== 'tenue')) process.exitCode = 1;
}
