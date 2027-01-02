/** Un entretien en cours : ses bornes, les faits qu'il lit une fois, et qui vit quoi. */
import type { Jeu } from '../etat';
import type { Logement, MembreDeLaReserve } from '../etatDesCompagnies';
import { type ServiceDuLieu, reserveAuMonde, serviceDuLieu } from '../lieuDeLaReserve';
import type { Cotisation } from '../bourseFlow';
import { type CouvertDuJour, caleDuGroupe, groupeDortAuMonde } from './journee';
import type { Money } from '../../engine/money';
import { type DeferredUpkeepTest, cloreLesPlaiesDuJour, contracte } from './tests';
import type { ContagionSpec } from '../contagion';
import type { Combatant, UpkeepDeferTest } from '../../engine/types';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { IdDeCompagnie } from '../designations';
import { type Catalogue, entreeDe, regle } from '../../data/schemas/catalogue/catalogue';
import { apportsEffectifs, entrepriseDe, entrepriseEnFonction, etablissementsDEntreprise } from '../entreprises';
import type { Get, Set } from '../flowTypes';
import { estALOeuvre, marquesActives } from '../../engine/croissances';
import { dawnMinute, dayIndex, semainesCompletes } from '../../engine/clock';
import { momentDeLaRecuperation } from '../../engine/regimeDesBlessures';
import { apresLeReport, inBattleId } from '../monde/combatants';
import { compagnieAuMonde, compagnieParId, effectifDesVoyageurs, reserveDuGroupe, reserveSoumiseALEntretien } from '../compagnies';
import { bandesDesJoueurs } from '../sieges';
import { garanti } from '../../lib/garanti';
import { eauAssureeParmi, vivresAssuresParmi } from '../../engine/provisions';
import { crochetsDeBlessure } from '../combat/perteHorsCoup';
import { veilleursDeLaScene } from '../monde/sceneNpc';
import { incubationPendantLeVoyage } from '../expositionAMaladie';
import { repasPayes } from '../gages';
import type { LigneDEntretien } from './lignes';
import { tempsSuspendu } from '../../engine/suspension';
import { attendSonDestin } from '../combat/hitModifiers';
import { trajetDEtape, voyageursDuHeros } from '../voyageursDuTrajet';
import { cloreLEtapeDeRepos, needsRecoveryRoll, testDeRecuperation } from '../../engine/rest';
import { sceneDuRegistre } from '../monde/registreDesScenes';
import type { IdDeLieu } from '../../lib/idDeLieu';
import { eauDuLieu } from '../etatsPosesDesLieux';


/** Un membre de la réserve soumis à l'entretien et ce que lui sert chacun de ses logements ; `membre` se relit après une
 *  note impayée (`sejourClos`). */
export interface ServicesDuMembre { membre: MembreDeLaReserve; services: Map<Logement, ServiceDuLieu> }

/** Les notes d'un entretien, par clé : la cotisation qui les paie, le dû cumulé et la part de chaque bénéficiaire, en sous
 *  de cuivre. */
export interface Note { cotisation: Cotisation | undefined; du: number; parts: Record<string, number> }
export type Carnet = Map<string, Note>;

/** Ce que l'appelant de l'entretien (`runDailyUpkeep`) décide, et ce à quoi il remet Tests, contagions et camp. */
export interface OptionsDeLEntretien {
  fedDaily?: CouvertDuJour;
  nuitPayee?: Readonly<Record<string, Money>>;
  reposDepuis?: number;
  onDeferTest: (t: DeferredUpkeepTest) => void;
  onContagion: (c: ContagionSpec) => void;
  /** Les membres du groupe dont la nuit à l'auberge s'ouvre à `reposDepuis` : leurs bêtes y sont à l'écurie, jusqu'au
   *  minuit suivant si la nuit n'en franchit aucun (`ecurieJusquAu`). LDB 66 l.14 */
  maitresALAuberge?: readonly string[];
  /** Ceux du groupe qui ont refusé les vivres de leur table au repos ouvert à `reposDepuis` : ils y jeûnent. LDB 18 l.340 ; MyEdO/game#7827 */
  jeuneurs?: ReadonlySet<string>;
  /** Le camp de la compagnie du groupe à l'aube du jour `day` : ses `campeurs`. LDB 09 l.552 ; MyEdO/game#5859 */
  onCamp: (campeurs: Combatant[], day: number) => void;
}

/** Les écuries des Entreprises en fonction (`entrepriseEnFonction`) : leur nœud, ce qu'y investit chaque héros, les compagnies
 *  de ceux-ci, et ceux du poste qui y soigne, à l'œuvre (`estALOeuvre`) selon la `presence` du patron. AA 66 l.9, AA 74 l.206 ; ADE3 15 l.21 */
const ecuriesDesEntreprises = (etat: Jeu & CatalogueDeLaPartie, compagnieParHeros: ReadonlyMap<string, IdDeCompagnie>, cat: Catalogue) => etablissementsDEntreprise(etat).flatMap((ref) => {
  const e = entrepriseEnFonction(etat, ref);
  const ouvertes = e ? apportsEffectifs(etat, ref).flatMap(({ apporte }) => apporte.ecurie ?? []) : [];
  if (!e || !ouvertes.length) return [];
  const postes = new Set(ouvertes.map(({ poste }) => poste));
  const investi = entrepriseDe(etat, ref)?.investi ?? {};
  return [{
    ref, investi, compagnies: new Set(Object.keys(investi).map((id) => compagnieParHeros.get(id))),
    palefreniers: (presence: boolean) => marquesActives(e.service)
      .reduce((n, m) => (postes.has(m.id) && estALOeuvre(e.service, m, cat, presence) ? n + (m.compte ?? 1) : n), 0),
  }];
});

/** Les bornes de l'entretien : le dernier jour et la dernière aube traités, ceux qu'atteint l'horloge, la nuit d'auberge sans minuit. */
export const bornesDeLEntretien = (etat: Jeu & CatalogueDeLaPartie, opts: OptionsDeLEntretien) => {
  const { gameTime, lastUpkeepDay: last, derniereAubeDeLaReserve: derniereAube, catalogue: cat } = etat;
  const today = dayIndex(gameTime);
  const minuteDAube = dawnMinute(cat);
  return {
    gameTime, last, derniereAube, today, minuteDAube, entretienDu: today > last, jourDeLaDerniereAube: dayIndex(gameTime - minuteDAube),
    nuitSansMinuit: opts.reposDepuis !== undefined && dayIndex(opts.reposDepuis) === today && !!opts.maitresALAuberge?.length,
  };
};

/** Les faits de l'entretien, lus une fois de l'état `etat`, et ce que ses journées accumulent : lignes, carnets, nuits. */
export function faitsDeLEntretien(get: Get, set: Set, opts: OptionsDeLEntretien, etat: Jeu & CatalogueDeLaPartie, bornes: ReturnType<typeof bornesDeLEntretien>) {
  const { party, catalogue: cat } = etat;
  // CRB 038 l.13, #6164 c.7655114408. La clôture est commune aux deux régimes de blessures.
  const quotidien = momentDeLaRecuperation(cat) === 'finDuJour';
  const bataille = apresLeReport(etat) ? null : etat.battle;
  const reserve = reserveSoumiseALEntretien(etat);
  const idsDeLaReserveDuGroupe = new Set(reserveDuGroupe(etat).map(({ heros }) => heros.id));
  const idsAuMonde = reserveAuMonde(etat);
  const servicesDeLaReserve = reserve.map((membre): ServicesDuMembre => {
    const lieux = membre.heros.dead ? [] : [...(membre.sejoursPasses ?? []), ...(membre.lieu ? [membre.lieu] : [])];
    const services = new Map(lieux.map((lieu) => [lieu, serviceDuLieu(membre.heros, lieu.noeud, etat)] as const));
    return { membre, services };
  });
  const groupeDort = groupeDortAuMonde(etat);
  const nuitDuGroupe = Math.max(etat.lastNightDay, compagnieParId(etat, etat.compagnieDuGroupe)?.vecu?.aube ?? 0);
  const compagnieParHeros = new Map([
    ...party.map((h) => [h.id, etat.compagnieDuGroupe] as const),
    ...etat.compagnies.flatMap((c) => c.reserve.map((m) => [m.heros.id, c.id] as const)),
    ...etat.detenus.map((d) => [d.heros.id, d.compagnie] as const),
  ]);
  const compagniesAuMonde: ReadonlySet<IdDeCompagnie> = new Set(etat.compagnies.filter((c) => compagnieAuMonde(etat, c)).map((c) => c.id));
  const vecu = new Map(etat.compagnies.map((c) => [c.id, c.vecu] as const));
  const autresBandes = bandesDesJoueurs(etat).map((b) => b.compagnie)
    .filter((id) => id !== etat.compagnieDuGroupe && compagnieAuMonde(etat, garanti(compagnieParId(etat, id), id, 'compagnie d’une bande')));
  const enBande = new Set(autresBandes.flatMap((id) => effectifDesVoyageurs(etat, { compagnie: id }).map((h) => h.id)));
  const bandes = [
    { compagnie: etat.compagnieDuGroupe, membres: party },
    ...autresBandes.map((compagnie) => ({ compagnie, membres: effectifDesVoyageurs(etat, { compagnie }) })),
  ];
  // LDB 18 l.338 ; MDG 76 l.5, l.9
  const aBord = get().travelPlan?.sea != null;
  const cale = caleDuGroupe(get());
  // Lustria 88 l.68 ; LSS 36 l.15
  const auMonde = [...party, ...servicesDeLaReserve.map(({ membre }) => membre.heros).filter((h) => idsAuMonde.has(h.id))];
  const compagniesDe = (tient: (h: Combatant) => boolean): ReadonlySet<IdDeCompagnie | undefined> => new Set(auMonde.filter(tient).map((h) => compagnieParHeros.get(h.id)));
  const assurees = compagniesDe((h) => vivresAssuresParmi([h])), abreuvees = compagniesDe((h) => vivresAssuresParmi([h]) || eauAssureeParmi([h]));
  return {
    ...bornes, get, set, opts, etat, party, cat, quotidien, bataille, reserve, idsDeLaReserveDuGroupe, idsAuMonde, servicesDeLaReserve, groupeDort, nuitDuGroupe,
    compagnieParHeros, compagniesAuMonde, vecu, enBande, assurees, abreuvees, cale,
    /** Les bandes des joueurs au monde, celle du groupe d'abord : leurs voyageurs. */
    bandes,
    perdre: crochetsDeBlessure(get, set).onPerteHorsCoup,
    // LDB 09 l.265 ; CRB 039 l.201
    traitement: entreeDe('regles', 'traitement-des-maladies', cat),
    recuperations: new Set<string>(),
    /** CRB 038 l.31. Une chaîne par porteur et par avance, sur la copie vivante du combat. */
    plaiesVues: new Set<string>(),
    veilleursDuGroupe: veilleursDeLaScene(etat),
    waterLitres: aBord ? get().vessel?.waterLitres : undefined,
    eauDuPays: regle('penurie-d-eau', cat) !== true,
    provisions: cale?.lots,
    incubation: incubationPendantLeVoyage(get),
    contagion: contracte(get, set, opts.onContagion),
    couvertDuTour: (repasPayes(etat) ? 'paye' : undefined) as CouvertDuJour | undefined,
    // LDB 08 l.112 ; MyEdO/game#5906
    travailDuMembre: new Map(etat.compagnies.flatMap((c) => Object.entries(c.travail?.depuis ?? {}))),
    ecuriesDEntreprise: ecuriesDesEntreprises(etat, compagnieParHeros, cat),
    lines: [] as LigneDEntretien[],
    /** Les notes de logement. LDB 66 l.12-16 ; MyEdO/game#5906 */
    notes: new Map() as Carnet,
    /** Les couverts. LDB 58 l.36 ; MyEdO/game#7129 */
    couverts: new Map() as Carnet,
    /** La pitance des bêtes. AA 70 l.29 */
    pitances: new Map() as Carnet,
    /** Leurs écuries. LDB 66 l.14 */
    ecuries: new Map() as Carnet,
    /** Le dû cumulé de tous les carnets, par clé, puis par compagnie, toutes les notes prises sur son pot. */
    dus: new Map<string, number>(),
    dusEnCommun: new Map<IdDeCompagnie, number>(),
    /** La dépense de train de vie de chaque héros datée de son jour (`jugerLesTrainsDeVie`), en sous de cuivre. */
    depensesDatees: new Map<string, Map<number, number>>(),
    expulses: new Set<ServicesDuMembre>(),
    nuitsManquees: 0,
    derniereNuitDuGroupe: nuitDuGroupe,
  };
}

/** Un entretien en cours (`faitsDeLEntretien`). */
export type Entretien = ReturnType<typeof faitsDeLEntretien>;

export const absent = (ent: Entretien, c: Readonly<Combatant>): boolean => !!c.dead || tempsSuspendu(c) || attendSonDestin(ent.get(), c); // ADE3 47 l.57
/** `c` jeûne-t-il (`jeuneurs`) le jour qui finit à `minuit`, pendant le repos ? */
export const jeune = (ent: Entretien, c: Readonly<Combatant>, minuit: number): boolean => !!ent.opts.jeuneurs?.has(c.id) && minuit > (ent.opts.reposDepuis ?? minuit);
/** L'Étape en cours est-elle celle de `id` ? */
const enEtape = (ent: Entretien, id: string): boolean => !!trajetDEtape(ent.get(), voyageursDuHeros(ent.get(), id))?.stage?.livingIds.includes(id);
export const finirSonEtapeDeRepos = (ent: Entretien, h: Combatant, jour: number): void => {
  if (!enEtape(ent, h.id)) cloreLEtapeDeRepos(inBattleId(ent.etat.battle, h.id) ?? h, jour);
};
export const recuperer = (ent: Entretien, c: Combatant, d: number, defer: UpkeepDeferTest, reposDepuis: number | undefined): void => {
  const cle = `${d}:${c.id}`;
  if (!ent.quotidien || ent.recuperations.has(cle) || !needsRecoveryRoll(c, ent.cat)) return;
  ent.recuperations.add(cle);
  (c.recuperationsEnAttente ??= []).push({ jour: d, manque: c.wounds.max - c.wounds.current });
  defer({ ...testDeRecuperation(c, d - 1, undefined, ent.cat), meta: { journee: { jour: d - 1, reposDepuis } } });
};
export const entretienDesPlaies = (ent: Entretien, h: Combatant, d: number, defer: UpkeepDeferTest): void => {
  if (ent.plaiesVues.has(h.id)) return;
  ent.plaiesVues.add(h.id);
  cloreLesPlaiesDuJour(inBattleId(ent.bataille, h.id) ?? h, d, ent.today, defer, ent.cat);
};
export const vecuParLaCompagnie = (ent: Entretien, id: IdDeCompagnie) => ent.vecu.get(id) ?? { jour: ent.last, aube: ent.derniereAube };
/** Le dernier jour, et la dernière aube, que la compagnie du héros `id` a vécus chez son joueur (`Compagnie.vecu`). */
export const vecuDe = (ent: Entretien, id: string) => vecuParLaCompagnie(ent, garanti(ent.compagnieParHeros.get(id), id, 'compagnie du héros'));
export const veilleursDuLieu = (ent: Entretien, sceneId: string | undefined) => {
  const sceneDuLieu = sceneId === undefined ? undefined : sceneDuRegistre(sceneId);
  return sceneDuLieu ? veilleursDeLaScene({ ...ent.etat, scene: sceneDuLieu }) : [];
};
/** L'eau que donne le lieu `lieu`, sinon le pays. LDB 48 l.708 ; LDB 49 l.20 */
export const eauAuLieu = (ent: Entretien, lieu: IdDeLieu | undefined): boolean => (lieu === undefined ? undefined : eauDuLieu(ent.etat, lieu)) ?? ent.eauDuPays;
export const assure = (ent: Entretien, h: Combatant): boolean => ent.assurees.has(ent.compagnieParHeros.get(h.id));
/** Le membre `id` est-il nourri et logé par son travail le jour qui finit à la minute `borne` : il travaille depuis une
 *  semaine que ce jour a atteinte (`Compagnie.travail.depuis`). Règle UNIQUE de la note et de la ration. */
export const nourriParSonTravail = (ent: Entretien, id: string, borne: number): boolean => {
  const depuis = ent.travailDuMembre.get(id);
  return depuis !== undefined && semainesCompletes(dayIndex(borne) - 1, ent.cat) >= depuis;
};
export const vivant = (ent: Entretien, membre: Combatant): Combatant => inBattleId(ent.bataille, membre.id) ?? membre;
