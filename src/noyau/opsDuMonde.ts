/**
 * Ops du MONDE (`estOpDuMonde`, `engine/faitsDOp.ts`) : des ops que le noyau retire de la liste qui les porte, joue une
 * fois sur l'état du monde, ou sur les héros que la liste vise (`ContexteDuMonde.heros`), puis rend le reste à `applyOps`
 * (qui les laisse inertes). Composé par la feuille de scène `ops` (`noyau/combatEffects.ts`) et par la rangée d'une table
 * d'effets (`jouerLaRangee`, `noyau/rangeesDeTable.ts`) : le schéma n'ouvre aux ops du monde que les conteneurs que ces deux chemins
 * jouent (régime `opsDuMonde`, `data/schemas/grammaire/mecanique.ts`). Celles de la tenue, du déplacement et du trajet
 * terrestre en cours (`GESTES_DU_TRAJET`) se jouent sans référent.
 * MDG 15 l.245-247, l.253, l.256, l.259, l.263 ; LDB 22 ; LDB 75 l.11
 */
import type { Get, Set } from './flowTypes';
import type { Combatant } from '../engine/types';
import type { RNG } from '../engine/dice';
import {
  cleDeDe,
  demandesDeDesDuMonde,
  estOpDeLaBete,
  estOpDeLEntreprise,
  estOpDeLaBourseDuGroupe,
  estOpDePx,
  estOpDIntermede,
  estOpDeTirageDeDivinite,
  estOpDeLaTenue,
  estOpDeDeplacement,
  estOpDuMarche,
  estOpDuMonde,
  estOpDuPaiementEnObjets,
  estOpDuFretDuLieu,
  estOpDuRavitaillementDuLieu,
  estOpDuTrajet,
  estOpDesLieux,
  estOpDeTirageCommun,
  resolveFormula,
  type DemandeDe,
  type GameOp,
  type NomDOpDuTrajet,
  type OpDeLEntreprise,
  type OpDesLieux,
  type OpDuTrajet,
} from '../engine/ops';
import { entreeDeFait, faitDArgent, nomDeSource, sourceDuLot } from '../engine/faits';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { betesEnSelle } from '../engine/mountTravel';
import { catalogueDu } from '../engine/catalogueDu';
import { possessionLabel, type Possession } from '../engine/possession';
import { dataLabel } from '../data/schemas/dataLabel';
import { detruireLaPossession } from './possessionsFlow';
import { entreeDeBetePerdue } from './incidentsDeBetes';
import { toBrass } from '../engine/money';
import { mouvementDeLaBourseDuGroupe, payerEnObjets, porteursDeLaCotisation } from './bourseFlow';
import { alterLeMarche } from './portFlow';
import { jouerLOpDIntermede, refusDeLOpDIntermede } from './opsDIntermede';
import { jouerLOpDeLaBete } from './incidentsDeBetes';
import { applyEffects, jouerFlowEntier, ouvrirLeDeDuMonde, runFlow } from './combatEffects';
import { priestCult } from '../engine/magic';
import { nomDe } from '../engine/nom';
import { valeurSansTirage, type Referent } from '../engine/formule';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { jouerLOpDeLaTenue, refusDeLOpDeLaTenue } from './tenueFlow';
import {
  apporterDuFret,
  defricher,
  echangerDuRavitaillement,
  jungleQuiAvance,
  poserAuLieu,
  refusDApporterDuFret,
  refusDEchangerDuRavitaillement,
  refusDeLEtatDuLieu,
} from './etatsDesLieux';
import { choixDesDestructions, detruireDesStructures, detruireLesEtablissements, ravitaillementEnPlus } from './developpement';
import { avecLEntreprise, ecrireLesEntreprises, entrepriseDe, entrepriseDuHeros, entrepriseMajoree } from './entreprises';
import { placeById } from './worldMap';
import { sinistrerLesCoques } from './possessionsFlow';
import { findTableEntry } from '../engine/tables';
import { effectTableDie, findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { crediterLesPx } from './partyFlow';
import { referentAuGroupe } from './compagnies';
import { jouerLeDeplacement, refusDuDeplacement } from './lieuFlow';
import { t } from '../i18n';
import { ouvrirLActiviteSupplementaire, ouvrirLeTestDExposition, rangeeDeRencontreDuJour } from './travelPostes';
import { tomberDansLEmbuscade } from './travelFlow';
import { garanti } from '../lib/garanti';

/** L'op du monde `o` demande-t-elle un référent (`ContexteDuMonde.referent`) ? Celles de la tenue, du déplacement et du
 *  trajet se jouent sans. */
export const exigeUnReferent = (o: GameOp): boolean => !(estOpDeLaTenue(o) || estOpDeDeplacement(o) || estOpDuTrajet(o));

/** Le trajet TERRESTRE en cours de `s`, celui dont chaque Étape tire sa Météo (`buildTravelDayCascade`, `noyau/travelFlow.ts`) ;
 *  `null` sans trajet, en mer ou au fleuve. EDOC 08 l.50 */
const trajetTerrestre = (s: Jeu) => (s.travelPlan && !s.travelPlan.sea && !s.travelPlan.river ? s.travelPlan : null);

type LigneDuMonde = string | EntreeDuJournal;

/** L'état que lisent les refus : le jeu et, en partie, son catalogue. */
type EtatDuRefus = Jeu & Partial<CatalogueDeLaPartie>;

/** Le refus PUR d'une op du trajet sur l'état `s` (`null` : elle se joue) et son geste, qui se fie au refus. */
type GesteDuTrajet<N extends NomDOpDuTrajet> = {
  refus: (s: EtatDuRefus) => string | null;
  jouer: (get: Get, set: Set, o: Extract<GameOp, { op: N }>, ctx: ContexteDuMonde) => LigneDuMonde[];
};

/** Les bêtes en selle (`betesEnSelle`) des héros vivants de `s`, chacune avec son propriétaire, dans l'ordre du groupe. */
const betesTirables = (s: EtatDuRefus): { bete: Possession & { nature: 'bete' }; proprietaire: Combatant }[] =>
  s.party.filter((h) => !h.dead).flatMap((h) => betesEnSelle(h, s.possessions, catalogueDu(s)).map((bete) => ({ bete, proprietaire: h })));

/** La bête en fuite du trajet terrestre en cours (`TravelPlan.montureEnFuite`), `undefined` sans elle. */
const beteEnFuite = (s: Jeu): (Possession & { nature: 'bete' }) | undefined => {
  const uid = trajetTerrestre(s)?.montureEnFuite?.possessionUid;
  return s.possessions.find((p): p is Possession & { nature: 'bete' } => p.uid === uid && p.nature === 'bete');
};

/** La rangée de Rencontre qui cause l'op `op` (`rangeeDeRencontreDuJour`). EDOC 08 l.233 */
const rangeeQuiLaCause = (s: Jeu, op: NomDOpDuTrajet) => garanti(rangeeDeRencontreDuJour(s), op, 'rangée de Rencontre du jour');

/** Réécrit le trajet terrestre en cours, que l'op `op` exige, par `f` : seul écrivain du plan des ops du trajet. */
const reecrireLeTrajet = (get: Get, set: Set, op: NomDOpDuTrajet, f: (plan: NonNullable<Jeu['travelPlan']>) => NonNullable<Jeu['travelPlan']>): void =>
  set({ travelPlan: f(garanti(trajetTerrestre(get()), op, 'trajet terrestre')) });

/** Le trajet terrestre en cours sans la bête en fuite. */
const sansLaBeteEnFuite = (get: Get, set: Set, op: NomDOpDuTrajet): void =>
  reecrireLeTrajet(get, set, op, ({ montureEnFuite: _effacee, ...plan }) => plan);

/** Les ops du trajet terrestre en cours (`estOpDuTrajet`), chacune refusée hors de lui. EDOC 08 l.195, l.227, l.230, l.233 */
const GESTES_DU_TRAJET: { [N in NomDOpDuTrajet]: GesteDuTrajet<N> } = {
  meteoDuProchainJet: {
    refus: (s) => (trajetTerrestre(s) ? null : t('eff.meteoHorsDuTrajet')),
    jouer: (get, set, o) => poserLaMeteoDuProchainJet(get, set, o.mod),
  },
  activiteDeVoyageSupplementaire: {
    refus: (s) => (trajetTerrestre(s)?.stage ? null : t('eff.activiteSupplementaireHorsDEtape')),
    jouer: (get, set) => ouvrirLActiviteSupplementaire(get, set),
  },
  embuscadeDeRoute: {
    refus: (s) => (trajetTerrestre(s)?.land ? null : t('eff.embuscadeHorsDuTrajet')),
    jouer: (get, set) => {
      const { worldMap, travelPlan } = get();
      const plan = garanti(travelPlan, 'embuscadeDeRoute', 'trajet terrestre');
      const route = garanti(worldMap?.routes.find((r) => r.id === plan.routeId), plan.routeId, 'route du trajet');
      return tomberDansLEmbuscade(get, set, route, garanti(plan.land, plan.routeId, 'journée du trajet').destLabel);
    },
  },
  montureEnFuite: {
    refus: (s) => (!trajetTerrestre(s) ? t('eff.montureHorsDuTrajet') : betesTirables(s).length ? null : t('eff.montureSansBete')),
    jouer: (get, set, o, ctx) => {
      const betes = betesTirables(get());
      const cle = cleDeDe(0, 'monture');
      const tiree = betes.length === 1 ? 1 : ctx.des?.get(cle);
      if (tiree === undefined) {
        ouvrirLeDeDuMonde(set, o, ctx, { cle, spec: { n: 1, sides: betes.length }, libelle: t('op.montureEnFuite.de') });
        return [];
      }
      const { bete, proprietaire } = garanti(betes[tiree - 1], String(tiree), 'bête tirée');
      reecrireLeTrajet(get, set, 'montureEnFuite', (plan) => ({ ...plan, montureEnFuite: { possessionUid: bete.uid } }));
      return [entreeDeDonnee(rangeeQuiLaCause(get(), 'montureEnFuite'), { nature: 'beteEnFuite', animal: dataLabel(possessionLabel(bete, catalogueDu(get()))), proprietaire: nomDe(proprietaire) })];
    },
  },
  montureRetrouvee: {
    refus: (s) => (beteEnFuite(s) ? null : t('eff.montureSansFuite')),
    jouer: (get, set) => {
      sansLaBeteEnFuite(get, set, 'montureRetrouvee');
      return [];
    },
  },
  monturePerdue: {
    refus: (s) => (beteEnFuite(s) ? null : t('eff.montureSansFuite')),
    jouer: (get, set) => {
      const bete = garanti(beteEnFuite(get()), 'monturePerdue', 'bête en fuite');
      detruireLaPossession(set, bete.uid);
      sansLaBeteEnFuite(get, set, 'monturePerdue');
      return [entreeDeBetePerdue(rangeeQuiLaCause(get(), 'monturePerdue'), bete, 'perdue')];
    },
  },
  testDExposition: {
    refus: (s) => (trajetTerrestre(s)?.stage ? null : t('eff.expositionHorsDEtape')),
    jouer: (get, set, _o, ctx) => ouvrirLeTestDExposition(get, set, ctx.heros()),
  },
};

/** Le geste de l'op du trajet `o` : la table indexée par son nom. */
const gesteDuTrajet = <N extends NomDOpDuTrajet>(o: { op: N }): GesteDuTrajet<N> => GESTES_DU_TRAJET[o.op];

/** Le refus PUR de l'op du monde `o` sur l'état `s`, déclaré par sa famille ; `null` : elle se joue. */
export const refusDOpDuMonde = (s: EtatDuRefus, o: GameOp): string | null =>
  (estOpDeLaTenue(o) ? refusDeLOpDeLaTenue(o, s)
    : estOpDeDeplacement(o) ? refusDuDeplacement(o, s)
      : estOpDuTrajet(o) ? gesteDuTrajet(o).refus(s)
        : estOpDuFretDuLieu(o) ? refusDApporterDuFret(s, o.cargo.id)
          : estOpDuRavitaillementDuLieu(o) ? refusDEchangerDuRavitaillement(s)
            : estOpDesLieux(o) ? refusDeLEtatDuLieu(s)
              : estOpDIntermede(o) ? refusDeLOpDIntermede(s, o) : null);

/** Ce que l'appelant sait de la liste qui porte les ops : son libellé, son dé, le référent de ses quantités, les héros
 *  qu'elle vise, la rangée de table qui l'a tirée (`source`, id stable), s'il en est une, la bête liée de l'étape qui la
 *  joue (`bete`, UID de possession) que lisent les ops de la bête, et les dés déjà tombés à la porte pour ses ops (`des`,
 *  par `cleDeDe`). */
export interface ContexteDuMonde {
  label?: string;
  rng: RNG;
  referent: (op: GameOp) => Referent | Combatant | undefined;
  heros: () => readonly string[];
  source?: string;
  bete?: string;
  des?: ReadonlyMap<string, number>;
  groupe?: string;
}

/** Joue les ops du MONDE de `ops`, une fois chacune, et rend le reste (à appliquer aux cibles) et les lignes du journal.
 *  Une op qui demande un dé à la porte (`demandesDeDesDuMonde`) non encore tombé l'ouvre (`ouvrirLeDeDuMonde`) et se
 *  joue à sa chute. #1508 */
export function jouerLesOpsDuMonde(get: Get, set: Set, ops: readonly GameOp[], ctx: ContexteDuMonde): { reste: GameOp[]; lignes: LigneDuMonde[] } {
  const lignes = ops.filter(estOpDuMonde).flatMap((o) => {
    if (estOpDeLaTenue(o)) return jouerLOpDeLaTenue(get, set, o);
    if (estOpDeDeplacement(o)) return jouerLeDeplacement(get, set, o);
    if (estOpDuTrajet(o)) return jouerLOpDuTrajet(get, set, o, ctx);
    const ref = ctx.referent(o);
    if (!ref) return [];
    const demande = demandesDeDesDuMonde([o]).find((d) => !ctx.des?.has(d.cle));
    if (demande) { ouvrirLeDeDuMonde(set, o, ctx, demande); return []; }
    return jouerLOpDuMonde(get, set, o, ctx, ref);
  });
  return { reste: ops.filter((o) => !estOpDuMonde(o)), lignes };
}

function jouerLOpDuMonde(get: Get, set: Set, o: GameOp, ctx: ContexteDuMonde, ref: Referent | Combatant): LigneDuMonde[] {
  if (estOpDeTirageDeDivinite(o)) return jouerLeTirageDeDivinite(get, set, o, ctx);
  if (o.op === 'parChance') return jouerParChance(get, set, o, ctx);
  if (estOpDeLaBete(o)) return jouerLOpDeLaBete(get, set, o, ctx.heros(), ctx.source, ctx.bete);
  if (estOpDeLEntreprise(o)) return ctx.heros().flatMap((id) => jouerLOpDeLEntreprise(get, set, o, id));
  if (estOpDIntermede(o)) return jouerLOpDIntermede(get, set, o, ctx.heros(), ctx.source);
  if (estOpDePx(o)) return crediterLesPx(get, set, ctx.heros(), (h) => resolveFormula(o.amount, referentAuGroupe(get(), h), ctx.rng), sourceDuLot({ label: ctx.label }));
  if (estOpDuMarche(o)) {
    return alterLeMarche(get, set, o, nomDeSource({ label: ctx.label }), (f) => Math.max(0, Math.round(resolveFormula(f, ref, ctx.rng))), ctx.rng);
  }
  if (estOpDuPaiementEnObjets(o)) return [payerEnObjets(get, set, o.objet.id, o.count, o.portee)];
  if (estOpDuFretDuLieu(o)) return apporterDuFret(get, set, o.cargo.id, Math.round(valeurSansTirage(o.enc, ref, catalogueDu(get()))));
  if (estOpDuRavitaillementDuLieu(o)) return echangerDuRavitaillement(get, set, o.n);
  if (estOpDesLieux(o)) return jouerLOpDesLieux(get, set, o, ctx);
  if (estOpDeTirageCommun(o)) return jouerLeTirageCommun(get, set, o, ctx);
  if (!estOpDeLaBourseDuGroupe(o)) return [];
  const portee = o.groupe === 'compagnie' ? o.groupe : undefined;
  const montant = Math.round(resolveFormula(o.montant.brass, ref, ctx.rng));
  const porteurs = porteursDeLaCotisation(get(), portee);
  const allocation = mouvementDeLaBourseDuGroupe(get, set, montant, portee);
  return porteurs.flatMap((heros) => Object.prototype.hasOwnProperty.call(allocation, heros.id)
    ? [entreeDeFait(heros, faitDArgent(heros, Math.sign(montant) * toBrass(allocation[heros.id])), sourceDuLot({ label: ctx.label }))]
    : []);
}

/** L'op `o` sur l'Entreprise du héros `heroId` (`entrepriseDuHeros`) : son intérêt suivant majoré, une Faveur due à son
 *  créancier (`accorderLaFaveur`, qui la journalise), ou l'Entreprise saisie (`detruireLesEtablissements`), sa dette
 *  éteinte avec elle ; rend l'entrée du journal qui le dit, aucune sans Entreprise endettée. ADE3 07 l.27-29 */
function jouerLOpDeLEntreprise(get: Get, set: Set, o: OpDeLEntreprise, heroId: string): EntreeDuJournal[] {
  const ref = entrepriseDuHeros(get(), heroId);
  const dette = ref && entrepriseDe(get(), ref)?.dette;
  if (!ref || !dette) return [];
  const sorte = garanti(placeById(garanti(get().worldMap, heroId, 'carte de l’Entreprise'), ref.lieu)?.services?.find((sv) => sv.id === ref.etablissement), ref.lieu, 'établissement de l’Entreprise').kind.id;
  const entree = (detail: Parameters<typeof entreeDeDonnee>[1]) => [entreeDeDonnee({ category: 'lieuxServices', id: sorte }, detail)];
  if (o.op === 'interetMajore') {
    ecrireLesEntreprises(get, set, (es) => avecLEntreprise(es, ref, (e) => entrepriseMajoree(e, o.facteur)));
    return entree({ nature: 'interetMajore', facteur: o.facteur, creancier: dette.creancier });
  }
  if (o.op === 'faveurAuCreancier') {
    get().accorderLaFaveur(heroId, o.level, dette.creancier, t('favor.creancier.desc', { creancier: dette.creancier }), 'due');
    return [];
  }
  detruireLesEtablissements(get, set, ref.lieu, [garanti(ref.etablissement, ref.lieu, 'établissement de l’Entreprise')]);
  return entree({ nature: 'entrepriseSaisie', creancier: dette.creancier });
}

/** L'op du trajet `o`, jouée si son refus ne la retient pas. */
function jouerLOpDuTrajet(get: Get, set: Set, o: OpDuTrajet, ctx: ContexteDuMonde): LigneDuMonde[] {
  const geste = gesteDuTrajet(o);
  return geste.refus(get()) === null ? geste.jouer(get, set, o, ctx) : [];
}

/** Le modificateur `mod` du prochain jet de Météo du trajet terrestre en cours (`TravelPlan.prochaineMeteo`), servi à la
 *  Météo de l'Étape suivante. EDOC 08 l.230 */
function poserLaMeteoDuProchainJet(get: Get, set: Set, mod: number): [] {
  reecrireLeTrajet(get, set, 'meteoDuProchainJet', (plan) => ({ ...plan, prochaineMeteo: { mod } }));
  return [];
}

/** Le dieu tiré par le dé posé (`des`, clé de `demandesDeDesDuMonde`) parmi les dieux de l'op ; ses ops jouées sur chaque
 *  héros visé voué à ce dieu (`priestCult`). CRB 046 l.9 */
function jouerLeTirageDeDivinite(get: Get, set: Set, o: Extract<GameOp, { op: 'tirageDeDivinite' }>, ctx: ContexteDuMonde): EntreeDuJournal[] {
  const [demande] = demandesDeDesDuMonde([o]);
  const dieu = o.dieux[ctx.des!.get(demande.cle)! - 1];
  const devots = get().party.filter((h) => !h.dead && ctx.heros().includes(h.id) && priestCult(h) === dieu);
  for (const h of devots) jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId: h.id, ops: o.ops, ...(ctx.label ? { label: ctx.label } : {}) }], undefined, undefined, { heroId: h.id, ...(ctx.source ? { source: ctx.source } : {}) }));
  return [entreeDeDonnee({ category: 'gods', id: dieu }, { nature: 'diviniteTiree', devots: devots.map(nomDe) })];
}

/** Les ops de `o` jouées sur chaque héros visé vivant quand le d100 posé (`des`, clé de `demandesDeDesDuMonde`) tombe à sa
 *  chance ou moins. Lustria 87 l.83 */
function jouerParChance(get: Get, set: Set, o: Extract<GameOp, { op: 'parChance' }>, ctx: ContexteDuMonde): [] {
  const [demande] = demandesDeDesDuMonde([o]);
  if (ctx.des!.get(demande.cle)! > o.chance) return [];
  const vises = get().party.filter((h) => !h.dead && ctx.heros().includes(h.id));
  for (const h of vises) jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId: h.id, ops: o.ops, ...(ctx.label ? { label: ctx.label } : {}) }], undefined, undefined, { heroId: h.id, ...(ctx.source ? { source: ctx.source } : {}) }));
  return [];
}

/** Les lignes d'une op à dés tirés selon l'état (`DemandeDe`) : la demande s'ouvre à la porte dans la grappe de
 *  `ctx.groupe`, et l'op se rejoue à la chute du dé. */
function lignesOuDe(set: Set, o: GameOp, ctx: ContexteDuMonde, r: EntreeDuJournal[] | DemandeDe): EntreeDuJournal[] {
  if (Array.isArray(r)) return r;
  ouvrirLeDeDuMonde(set, o, ctx, r, ctx.groupe);
  return [];
}

/** L'op `o` sur l'état du lieu du groupe. Lustria 87 l.11, l.15-47, l.75, l.91, l.127 */
function jouerLOpDesLieux(get: Get, set: Set, o: Extract<GameOp, { op: OpDesLieux['op'] }>, ctx: ContexteDuMonde): LigneDuMonde[] {
  switch (o.op) {
    case 'detruireDesStructures': {
      const flow = choixDesDestructions(get(), o);
      if (!flow) return lignesOuDe(set, o, ctx, detruireDesStructures(get, set, o, ctx.des));
      jouerFlowEntier(runFlow(get, set, flow, ctx.label, undefined, { heroId: garanti(ctx.heros()[0], o.op, 'héros visé'), ...(ctx.source ? { source: ctx.source } : {}) }));
      return [];
    }
    case 'ravitaillementEnPlus': return ravitaillementEnPlus(get, set, o);
    case 'sinistreDesCoques': return lignesOuDe(set, o, ctx, sinistrerLesCoques(get, set, o.chance, ctx.des));
    case 'annoncerLaRuine': return poserAuLieu(get, set, 'ruinesAnnoncees');
    case 'bloquerLePort': return poserAuLieu(get, set, 'blocus');
    case 'jungleQuiAvance': return jungleQuiAvance(get, set, o.deforestations);
    case 'defricher': return defricher(get, set);
  }
}

/** UN tirage sur la table de l'op (son dé à la porte, clé `cleDeDe(0, 'tirage')`), puis les ops de la rangée tirée sur
 *  chaque porteur du groupe (`on: 'porteurs'`). Lustria 87 l.51 */
function jouerLeTirageCommun(get: Get, set: Set, o: Extract<GameOp, { op: 'tirageCommun' }>, ctx: ContexteDuMonde): EntreeDuJournal[] {
  const cat = catalogueDu(get());
  const cle = cleDeDe(0, 'tirage');
  const jet = ctx.des?.get(cle);
  const table = findEffectTableById(o.table.id, cat);
  if (jet === undefined) return lignesOuDe(set, o, ctx, { cle, spec: effectTableDie(o.table.id, cat), libelle: t('op.tirageCommun.de', { table: dataLabel(table.label) }) });
  const rangee = findTableEntry(table.entries, jet);
  const heroId = garanti(ctx.heros()[0], o.op, 'héros visé');
  jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'porteurs', ops: rangee.ops, ...(ctx.label ? { label: ctx.label } : {}) }], undefined, undefined, { heroId, ...(ctx.source ? { source: ctx.source } : {}) }));
  return [entreeDeDonnee({ category: 'effectTableRows', id: garanti(rangee.id, o.table.id, 'id de rangée') }, { nature: 'rangeeCommune', jet, libelle: dataLabel(garanti(rangee.label, o.table.id, 'libellé de rangée')) })];
}
