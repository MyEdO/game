/**
 * COMPLÉTUDE de l'enjeu DÉRIVÉ (#1262 V2 L6d) — la garde qui remplace une dotation à la main.
 *
 * Arbitrage user 2026-08-12 (verbatim au ticket #1262) : « Le socle dérive l'enjeu de l'entité
 * porteuse ("ce qui se joue : [sort/objet X]" + renvoi Codex […]). Zéro saisie, les 74 nœuds sont
 * couverts par construction […]. Un auteur PEUT toujours surcharger par un texte authoré. »
 *
 * Ce que ce fichier mesure, sur la DONNÉE RÉELLE (jamais une liste recopiée) : CHAQUE nœud Flow
 * `kind:'test'` de `src/data/*.json` produit un enjeu RÉSOLU non vide, au bout du chemin de
 * production — `withDerivedStake` (les deux étages) → `simpleTriggeredTestStep` (le mint, qui exige
 * l'enjeu au TYPE) → `resolveStake` (la porte unique de la surface).
 *
 * CE QU'ELLE VOIT (fail-closed sur l'avenir) : un fichier de données NEUF portant un `kind:'test'`
 * sans nature de source déclarée ici rougit — la table `KIND_PAR_FICHIER` est le seul endroit où une
 * famille d'entités se rattache à son `EffectSourceKind`, et l'oublier ne peut pas passer en silence.
 * Seconde porte, MEME contrat : `ENJEU_AU_PRODUCTEUR`, pour les nœuds dont l'enjeu n'est PAS dérivable
 * d'une nature de source (rangée de Critique — cf. sa déclaration).
 *
 * CE QU'ELLE NE PEUT PAS VOIR, et pourquoi (limite STRUCTURELLE, pas un manque de zèle) : la RÉF
 * PENDANTE. L'enjeu dérivé ne stocke aucun id authoré — il LIT celui de l'entrée qui porte le nœud
 * (`entree.id`). Renommer une entrée déplace donc l'entrée ET sa réf du même geste, et `findById` la
 * retrouve : aucune mutation de renommage ne peut rendre cette garde rouge. C'est le corollaire de la
 * forme choisie (dérivée, jamais authorée) — le risque de réf morte n'existe que pour les datasets
 * d'enjeux à `rule`/`entryId` authorés, où il est mesuré ailleurs (`data/stake-rule-ratchet.test.ts`,
 * volet « aucun renvoi MORT »). La mutation qui MORD ici est la dérivation débranchée, pas le renommage.
 */
import { entreeDuCodex } from '../data/schemas/catalogue/libelles';
import { resolveStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { findEffectTableById, rangeesNommees } from '../data/schemas/catalogue/effectTables';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { simpleTriggeredTestStep, withDerivedStake } from './combat/jetDuTestDeclenche';
import { combatConditionCtx } from './combat/flowEval';
import { effectSourcesOf } from './triggeredEffects';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { EMPTY_FLOW } from '../engine/flowCore';
import { catalogueDuBanc } from './banc.testkit';
import { noeudsDeTest, KIND_PAR_FICHIER, VOIES_DU_KIT } from './noeudsDeTest.testkit';
import { activityStakeRef, findTrappingById, combatStakeRef, flowStakeRef, regles, type StakeRef, TAVERN_GAMES } from '../data';
import { ACTIVITIES, spells, lieuxServices, massBattleHazards, etatsDObjet, trappings } from '../data';
import { avecLEtablissement } from './lieuFlow';
import { avecLePorteurDeLOffre } from './interactionsDExploration';
import { idDeLieuSchema } from '../data/schemas/grammaire/lieu';
import { consequenceDeLaRangee } from './rangeesDeTable';
import { flowDeLActivite } from './verdictsDInterlude/cibles';
import { CRITIQUE_DOCS } from '../data/criticals';
import { scanFlowTestEngineRoll, siteLabel } from '../../scripts/guards/lib/flowTestEngineRoll.mjs';
import { readCorpus } from '../../scripts/guards/lib/sourceCorpus.mjs';
import { documentsDeCritiques } from '../data/schemas/catalogue/shipCriticals';
import { resolveCritique } from '../engine/critical';
import { miscastRowSource } from '../engine/miscast';
import { epreuveDesOccupants } from './combat/critiqueDeStructure';
import { coupALaMontee, coupDeRangee, lireCritiqueDeNavire } from '../engine/shipCritical';
import { applyOps } from '../engine/ops';
import { regleDuBrassage } from '../engine/brassage';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { flowDUsage } from '../engine/consumables';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { trappingDuCatalogue } from '../engine/items/naissance';
import type { FaitsDuLieu } from '../engine/conditionsDuFlux';
import type { TriggeredEffect } from '../engine/flowCore';
import { CATEGORY_BY_SOURCE_KIND, type Combatant, type HitLocation, type ItemInstance } from '../engine/types';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { poserLInventaire } from '../engine/items/pose';

const catalogueNaval = catalogueDuBanc();

/** Chaque table que tire une potion bue qui a tourné, celles de ses rangées comprises, et une potion qui la tire. VDM 75 l.78-221 */
const TABLES_DE_LA_BOISSON = new Map<string, string>();
for (const { id, fabrication } of trappings) {
  if (!fabrication?.brassage) continue;
  const aVoir = [regleDuBrassage(catalogueDuProcessus()).deterioration[fabrication.brassage.instabilite].id as string];
  for (const table of aVoir) if (!TABLES_DE_LA_BOISSON.has(table)) {
    TABLES_DE_LA_BOISSON.set(table, id);
    aVoir.push(...tablesTireesPar(findEffectTableById(table, catalogueDuProcessus())?.entries));
  }
}

/**
 * Familles dont l'ENJEU est POSÉ PAR LE PRODUCTEUR moteur (patron `miscast.mkTest`) — ni une exemption
 * ni un silence : le fichier listé ici est tenu au MÊME contrat positif, mais interrogé par SON
 * producteur au lieu de la dérivation par nature de source.
 *
 * POURQUOI cette seconde porte, nommée : `KIND_PAR_FICHIER` est une table 1:1 `fichier →
 * EffectSourceKind → UNE catégorie Codex`, et elle rattache le nœud à l'entrée de TÊTE du document.
 * Une rangée de Critique ne tient dans NI l'un NI l'autre : son foyer est la LIGNE (`nez-casse`), pas le
 * document-table (`criticals-ldb-tete`), et cette ligne vit dans l'une des 12 catégories que la porte (b)
 * `entryCategory` choisit AU TIRAGE (`data/index.ts`, `STAKE_ENTRY_POOLS` : `criticalsTete`…
 * `crbCriticalsJambe`). Le producteur est donc le seul à pouvoir la nommer — exactement comme
 * `miscast.mkTest`, dont le nœud n'existe pas non plus en donnée.
 *
 * Chaque entrée rend, pour CHAQUE nœud `test` du fichier, l'enjeu que la production pose réellement.
 */
const ENJEU_AU_PRODUCTEUR: Record<string, () => { entryId: string; stake: StakeRef | undefined }[]> = {
  'criticals.json': enjeuxDesRangeesDeCritique,
  // Coup à l'ÉQUIPAGE d'un Critique de coque (MSRC 29 l.35/l.51, MDG 70 l.109) : même raison exactement
  // — le foyer est la RANGÉE (`greement-fluvial`, `canon-detache`), qui vit dans la catégorie Codex des
  // rangées de coque, jamais le document-table.
  'critiques-de-coque.json': () => enjeuxDesCoupsAEquipage(),
  // Coup aux occupants d'une Structure frappée : le foyer est la RANGÉE du Critique de Structure.
  'structure-criticals.json': () => catalogueNaval['structure-criticals.json'].entries.flatMap(({ id, victimes }) => (victimes ?? []).flatMap((v) => {
    const epreuve = epreuveDesOccupants(v, id, catalogueNaval);
    return epreuve ? [{ entryId: id, stake: epreuve.test.stake }] : [];
  })),
  // `consequence` d'une rangée tirée de `tables.json` (événement d'intermède) : même raison — le foyer est la RANGÉE à
  // `id`, que son producteur nomme (`consequenceDeLaRangee`, la suite que `jouerLaRangee` passe à `runFlow`). Celui qu'arme
  // la rangée d'une table tirée par un Sort s'enjeue au Sort, source de l'effet armé (PDTC 27 l.171) ; celui d'une Marque
  // arcanique, à sa rangée, que son porteur garde (VDM 10 l.239). Le coup aux gens d'un véhicule
  // accidenté (`victimes`, EDOC 044 l.93) s'enjeue à sa rangée par `coupDeRangee` ; le prix d'une séquelle de monte (`siForcee.price`,
  // EDOC 043 l.24), à l'enjeu authoré que `payerLePrixDuJour` (`journeeEnSelle.ts`) passe tel quel à `routeTriggeredTest`.
  'tables.json': () => [
    ...rangeesNommees(catalogueDuProcessus()).flatMap(({ rangee: { id, victimes, mount } }) => [
      ...(victimes ?? []).flatMap((v) => (v.test ? [{ entryId: id, stake: coupDeRangee(v, { category: 'effectTableRows', id }, 'vehicule-coup-aux-siens', catalogueNaval).test?.test.stake }] : [])),
      ...noeudsTestDe(mount?.siForcee?.price).map((n) => ({ entryId: id, stake: n.test.stake })),
    ]),
    ...rangeesNommees(catalogueDuProcessus()).filter(({ table }) => !TABLES_DE_LA_BOISSON.has(table.id)).flatMap(({ rangee }) => testsJouesPar(consequenceDeLaRangee(rangee)).map((n) => ({ entryId: rangee.id, stake: n.test.stake }))),
    ...spells.flatMap((sort) => tablesTireesPar(sort.effects).flatMap((id) => findEffectTableById(id, catalogueDuProcessus())?.entries ?? []).flatMap((r) => testsDesOps((r.ops ?? []) as GameOp[]))
      .map((n) => ({ entryId: sort.id, stake: withDerivedStake(n.test, { kind: 'sort', id: sort.id }).stake }))),
    ...collectionDuCatalogue('domains', catalogueDuProcessus()).flatMap((d) => (d.tables?.arcaneMark ? findEffectTableById(d.tables.arcaneMark, catalogueDuProcessus())?.entries ?? [] : [])).flatMap((r) => testsDesOps((r.ops ?? []) as GameOp[])
      .map((n) => ({ entryId: r.id!, stake: withDerivedStake(n.test, { kind: 'rangee', id: r.id! }).stake }))),
    // La table que tire un Trait se joue au Trait, source de sa suite (`detournerLeSort.puis`). VDM 96 l.101-112
    ...collectionDuCatalogue('traits', catalogueDuProcessus()).flatMap((trait) => tablesTireesPar(trait).flatMap((id) => testsSous(findEffectTableById(id, catalogueDuProcessus())?.entries))
      .map((test) => ({ entryId: trait.id, stake: withDerivedStake(test, { kind: 'trait', id: trait.id }).stake }))),
    // Une rangée de détérioration se joue à la potion bue, source de ses suites (`runConsumable`). VDM 75 l.78-221
    ...[...TABLES_DE_LA_BOISSON].flatMap(([table, potion]) => testsSous(findEffectTableById(table, catalogueDuProcessus())?.entries)
      .map((test) => ({ entryId: potion, stake: withDerivedStake(test, { kind: 'objet', id: potion }).stake }))),
  ],
  // `flow` d'une entrée d'offre d'Activité (#5477), à l'ancre et à chaque variante : le producteur `flowDeLActivite` enjeue chacun de ses Tests à
  // l'Activité, dont la fiche est le foyer, sauf foyer qu'elle nomme (`rule`, la table de l'Augure) ; `pratiquer` le
  // passe tel quel à `conclureLaPrise`. Le Test d'une `resolution` a l'enjeu de l'Activité (`activityStakeRef`) ; un second, sous une de ses branches, porte l'enjeu authoré (DSLF 118 l.69).
  'activities.json': () => ACTIVITIES.flatMap((a) => [...[a, ...(a.variants ?? []).map((v) => ({ ...a, flow: undefined, ...v }))]
    .flatMap((lue) => (lue.flow ? noeudsTestDe(flowDeLActivite({ ...lue, flow: lue.flow }, undefined, undefined, { voies: VOIES_DU_KIT })).map((n) => ({ entryId: a.rule?.id ?? a.id, stake: n.test.stake })) : [])),
    ...[a, ...(a.variants ?? [])].flatMap(({ resolution }) => (resolution?.kind === 'test' ? [{ entryId: a.rule?.id ?? a.id, stake: activityStakeRef(a.id) },
      ...[resolution.reussite, resolution.echec].flatMap((branche) => noeudsTestDe(branche as Flow)).map((n) => ({ entryId: a.id, stake: n.test.stake }))] : []))]),
  // `flow` d'une offre d'établissement (#7472) : la prise enjeue chacun de ses Tests à la sorte (`avecLEtablissement`).
  // Celui qu'arme un effet durable de la prise (HEPG 49 l.45) s'enjeue à la règle qu'il nomme.
  'lieux-services.json': () => lieuxServices.flatMap((s) => (s.offres ?? []).flatMap((o) => noeudsTestDe(avecLEtablissement(o.flow, idDeLieuSchema.parse('lieu'), { id: s.id, kind: s.id }, catalogueDuBanc()))
    .flatMap((n) => [{ entryId: s.id, stake: n.test.stake }, ...testsArmesPar(n.echec).map((arme) => ({ entryId: 'invocation-de-khaine', stake: arme.test.stake }))]))),
  // Tests du Tableau d'Ivresse, au cœur 4e comme à sa variante 5e : le réveil d'une rangée renvoie à la Compétence dont la
  // fiche porte le tableau, la gueule de bois au dessoûlage ; l'effet d'ivresse les joue à son échéance
  // (`jouerLesFinsDEffet`), l'enjeu authoré tel quel. LDB 09 l.481-483 ; CRB 028 l.224
  'drunkenness.json': () => {
    const doc = JSON.parse(readFileSync(fileURLToPath(new URL('../data/drunkenness.json', import.meta.url)), 'utf8')) as TableauDIvresseLu;
    return [doc, ...doc.variants].flatMap((t) => [
      ...noeudsTestDe(t.gueuleDeBois).map((n) => ({ entryId: 'resistance-a-l-alcool-dessoulage', stake: n.test.stake })),
      ...t.entries.flatMap((r) => (r.ops ?? []).flatMap((o) => (o.op === 'atExpiry' ? noeudsTestDe(o.flow) : [])))
        .map((n) => ({ entryId: 'resistance-a-l-alcool', stake: n.test.stake })),
    ]);
  },
  // `effets` et `testDesDegats` d'un Type de Souffle, à l'ancre et à chaque variante, Tests qu'ils arment compris (LDB 51 l.17 ; ZI 11 l.25 ;
  // ZI 14 l.27 ; ZI 43 l.61 ; EERC 024 l.35-37) : `souffleDuType` les compose dans la manœuvre qui prend le Type pour argument, dont la
  // fiche est le foyer ; la porte dérive l'enjeu de la manœuvre, source de ses effets.
  'breath-types.json': () => (JSON.parse(readFileSync(fileURLToPath(new URL('../data/breath-types.json', import.meta.url)), 'utf8')) as TypeDeSouffleLu[])
    .flatMap((ty) => [ty, ...(ty.variants ?? [])]).flatMap((t) => [t.effects, t.testDesDegats].flatMap((f) => [...noeudsTestDe(f), ...(f ? testsArmesPar(f) : [])]))
    .map((n) => ({ entryId: 'souffle', stake: withDerivedStake(n.test, { kind: 'manoeuvre', id: 'souffle' }).stake })),
  // `flow` de l'offre d'un phénomène arcanique : la prise enjeue chacun de ses Tests au PHÉNOMÈNE (`avecLePorteurDeLOffre`). HEPG 44 l.195
  // `effects` d'un phénomène : la source des effets est le phénomène (`clockHooks.ts`). VDM 92 l.17
  'arcane-phenomena.json': () => catalogueNaval['arcane-phenomena.json'].phenomena.flatMap((p) => [
    ...(p.offres ?? []).flatMap((o) => noeudsTestDe(avecLePorteurDeLOffre(o.flow, { kind: 'phenomene', id: p.id }, catalogueNaval)).map((n) => ({ entryId: p.id, stake: n.test.stake }))),
    ...(p.effects ?? []).flatMap((e) => noeudsTestDe(e.flow as Flow)).map((n) => ({ entryId: p.id, stake: withDerivedStake(n.test, { kind: 'phenomene', id: p.id }).stake })),
  ]),
  // Effets déclenchés et fin de Round d'un facteur environnemental de bataille : la source des effets est la RANGÉE
  // (`passifsDeLAlea`), et la fin de Round porte l'enjeu authoré. ADE II 29 l.205-211
  'mass-battle.json': () => massBattleHazards.flatMap((h) => [
    ...(h.occupants ?? []).flatMap((o) => (o.passive ?? []).flatMap((op) => (op.op === 'effetsDeclenches' ? op.effects.flatMap((e) => noeudsTestDe(e.flow as Flow)) : []))),
    ...noeudsTestDe(h.finDeRound),
  ].map((n) => ({ entryId: h.id, stake: withDerivedStake(n.test, { kind: 'aleaDeBataille', id: h.id }).stake }))),
  // `repas` d'un état d'objet (RM 48 l.179 ; VDM 63 l.214) : `flowDUsage` le compose à l'usage du vivre qui porte l'état, source de ses effets.
  'etats-d-objet.json': () => {
    const cat = catalogueDuBanc(), vivre = trappings.find((x) => x.capabilities?.isRations && x.consumable)!;
    return etatsDObjet.filter((e) => e.repas).flatMap((e) => noeudsTestDe(flowDUsage({ ...itemFromTrappingById(vivre.id, idsDeTest)!, etat: { id: e.id } }, trappingDuCatalogue(cat), cat) as Flow)
      .filter((n) => noeudsTestDe(e.repas as Flow).some((m) => m.test === n.test))
      .map((n) => ({ entryId: vivre.id, stake: withDerivedStake(n.test, { kind: 'objet', id: vivre.id }).stake })));
  },
  // Effets déclenchés posés par une rangée de contrecoup (`effetsDeclenches`) : le document est la TABLE, la source des
  // effets est la RANGÉE tirée (`miscastRowSource`), dont la porte dérive l'enjeu. CRB 065 l.56
  'miscast.json': () => (JSON.parse(readFileSync(fileURLToPath(new URL('../data/miscast.json', import.meta.url)), 'utf8')) as TableDeContrecoupLue[]).flatMap((t) =>
    [t, ...(t.variants ?? [])].flatMap((v) => (v.entries ?? []).flatMap((r) => (r.ops ?? []).flatMap((o) => (o.op === 'effetsDeclenches' ? o.effects!.flatMap((e) => noeudsTestDe(e.flow)) : []))
      .map((n) => ({ entryId: r.id, stake: withDerivedStake(n.test, miscastRowSource(r.id)).stake }))))),
};

/** Le Test de chaque nœud `test` sous `o`, à toute profondeur. */
function testsSous(o: unknown): Extract<Flow, { kind: 'test' }>['test'][] {
  if (Array.isArray(o)) return o.flatMap(testsSous);
  if (!o || typeof o !== 'object') return [];
  const n = o as Extract<Flow, { kind: 'test' }>;
  return [...(n.kind === 'test' ? [n.test] : []), ...Object.values(o).flatMap(testsSous)];
}

/** Un Type de Souffle tel que son fichier l'écrit : ses Flows, à l'ancre et à chaque variante. */
interface TypeDeSouffleLu {
  effects?: Flow;
  testDesDegats?: Flow;
  variants?: Omit<TypeDeSouffleLu, 'variants'>[];
}

/** Une table de contrecoup telle que son fichier l'écrit : ses rangées, à l'ancre et à chaque variante. */
interface TableDeContrecoupLue {
  id: string;
  entries?: { id: string; ops?: { op: string; effects?: { flow: Flow }[] }[] }[];
  variants?: Omit<TableDeContrecoupLue, 'variants' | 'id'>[];
}

/** Le Tableau d'Ivresse tel que son fichier l'écrit : sa gueule de bois et ses rangées, à l'ancre et à chaque variante. */
interface TableauDIvresseLu {
  gueuleDeBois?: Flow;
  entries: { ops?: { op: string; flow?: Flow }[] }[];
  variants: Omit<TableauDIvresseLu, 'variants'>[];
}

/** Les nœuds `test` des effets déclenchés que les ops d'un Flow arment. */
const testsArmesPar = (f: Flow | undefined): NoeudTest[] =>
  noeudsDe(f).flatMap((n) => (n.kind === 'effet' && n.effet.type === 'ops' ? testsDesOps(n.effet.ops as GameOp[]) : []));

/** Les nœuds `test` d'un Flow, et ceux qu'il arme pour plus tard. */
const testsJouesPar = (f: Flow | undefined): NoeudTest[] => [...noeudsTestDe(f), ...testsArmesPar(f)];

/** Les nœuds `test` des effets déclenchés et des gestes que `ops` posent. */
const testsDesOps = (ops: readonly GameOp[]): NoeudTest[] =>
  ops.flatMap((o) => ('effects' in o && Array.isArray(o.effects) ? (o.effects as { flow: Flow }[]).flatMap((e) => noeudsTestDe(e.flow)) : o.op === 'gesteOffert' ? noeudsTestDe(o.flow) : []));

/** Les ids des tables que tire une op `rollTable` sous `o`. */
function tablesTireesPar(o: unknown): string[] {
  if (Array.isArray(o)) return o.flatMap(tablesTireesPar);
  if (!o || typeof o !== 'object') return [];
  const { op, table } = o as { op?: string; table?: { id: string } };
  return [...(op === 'rollTable' && table ? [table.id] : []), ...Object.values(o).flatMap(tablesTireesPar)];
}

type NoeudTest = Extract<Flow, { kind: 'test' }>;

/** Les nœuds d'un Flow, dans l'ordre. */
function noeudsDe(f: Flow | undefined): Flow[] {
  if (!f) return [];
  switch (f.kind) {
    case 'sequence': return [f, ...f.etapes.flatMap(noeudsDe)];
    case 'si': return [f, ...noeudsDe(f.alors), ...noeudsDe(f.sinon)];
    case 'test': return [f, ...noeudsDe(f.reussite), ...noeudsDe(f.echec)];
    case 'choix': return [f, ...f.options.flatMap((o) => noeudsDe(o.flow))];
    case 'repartition': return [f, ...noeudsDe(f.effects)];
    case 'pourChaque':
    case 'repeter': return [f, ...noeudsDe(f.faire)];
    case 'quantite': return [f, ...noeudsDe(f.puis)];
    case 'effet': return [f];
  }
}

/** Les nœuds `test` d'un Flow, dans l'ordre. */
const noeudsTestDe = (f: Flow | undefined): NoeudTest[] => noeudsDe(f).filter((n): n is NoeudTest => n.kind === 'test');

/** Les enjeux RÉELLEMENT posés par `lireCritiqueDeNavire` sur les nœuds `test` d'un jeu de Critiques de
 *  coque : un par rangée portant un coup à l'équipage ou à qui grimpe À ÉPREUVE (un coup CERTAIN — `ops`,
 *  MSRC 29 l.39 — n'a pas de nœud, donc rien à nommer). Dé FORCÉ sur le `min` de la rangée → c'est bien SA
 *  ligne qui sort. */
function enjeuxDesCoupsAEquipage(): { entryId: string; stake: StakeRef | undefined }[] {
  const out: { entryId: string; stake: StakeRef | undefined }[] = [];
  for (const critiques of documentsDeCritiques(catalogueNaval)) {
    for (const e of critiques.document.entries) {
      const montee = coupALaMontee(e, catalogueNaval);
      if (montee?.test) out.push({ entryId: e.id, stake: montee.test.test.stake });
      if (!e.crewHit?.test) continue;
      const resolu = lireCritiqueDeNavire(critiques, e.min ?? null, catalogueNaval);
      out.push({ entryId: e.id, stake: resolu.crewHit?.test?.test.stake });
    }
  }
  return out;
}

/** LOCALISATION représentative d'une table (`critTableKeyFor` la reprojette à l'identique). */
const LOC_PAR_TABLE: Record<string, HitLocation> = { tete: 'tete', bras: 'brasD', corps: 'corps', jambe: 'jambeD' };

/**
 * Les enjeux RÉELLEMENT posés par `resolveCritique` sur les nœuds `test` de `criticals.json` : ceux de
 * la rangée et de son/ses Test(s) d'Amputation (dé FORCÉ sur son propre `min` → c'est bien SA ligne qui
 * sort), celui du nœud ARMÉ dans l'amputation DIFFÉRÉE (`CriticalResolved.amputationsDues`), et ceux
 * des nœuds d'escalade armés sur la séquelle (`Trauma.critTrigger` et `perRound.testAuCumul`,
 * posés par `stampCriticalEscalation`).
 * Un nœud produit SANS enjeu est un jet muet : il rougit ici, quelle que soit sa place dans le Flow.
 */
function enjeuxDesRangeesDeCritique(): { entryId: string; stake: StakeRef | undefined }[] {
  const out: { entryId: string; stake: StakeRef | undefined }[] = [];
  for (const doc of CRITIQUE_DOCS) {
    const loc = LOC_PAR_TABLE[doc.localisation];
    for (const e of doc.entries) {
      const cumul = e.escalation?.perRound?.testAuCumul;
      if (!e.test && !e.amputation && !e.escalation?.onNextCritWhileCondition && !cumul) continue;
      const crit = resolveCritique(doc.jeu, hero(), loc, { forcedRoll: e.min ?? 1 });
      const differee = crit.amputationsDues?.[0].flow;
      // La perte de la main au dernier doigt arme un second Test sur la plaie (CRB 038 l.144).
      const seuil = crit.traumas.flatMap((t) => noeudsTestDe(t.perRound?.testAuCumul));
      expect(seuil.length, `${e.id} : Tests armés au seuil du cumul`).toBe(noeudsTestDe(cumul).length);
      const noeuds = [...noeudsTestDe(crit.testFlow), ...noeudsTestDe(differee)];
      const attendus = (e.test ? 1 : 0) + noeudsTestDe(e.amputation?.flow).length;
      expect(noeuds.length, `${e.id} : ${noeuds.length} nœud(s) produits pour ${attendus} attendu(s)`).toBe(attendus);
      for (const n of [...noeuds, ...seuil]) out.push({ entryId: e.id, stake: n.test.stake });
      const arme = crit.traumas.find((t) => t.critTrigger)?.critTrigger;
      if (e.escalation?.onNextCritWhileCondition) out.push({ entryId: e.id, stake: arme?.test.test.stake });
    }
  }
  return out;
}

/** Un lieu nu : aucun fait n'y tient. */
const LIEU_NU = { monde: undefined, compagnie: undefined, voyage: { travelPlan: null, vessel: null, battle: null, scene: null, gameTime: 0, facing: {}, catalogue: catalogueNaval }, entreesDuMonde: () => () => [], duCorps: (): FaitsDuLieu => ({ seul: false, eclairage: undefined, eclairagesDuDecor: () => [], terrain: undefined, pleinAir: false, calculDHumeur: false, milieux: [], phenomenes: () => [], dansLaBrume: false, saturation: undefined, enEspaceClos: false, foeInLoS: false, hiddenFromFoes: false, engaged: false, allieEngage: false, engagePar: 0, nearestFoeDist: Infinity, nearestAllyDist: Infinity, regarde: () => false, jaugesDuBord: {} }) };

const hero = (): Combatant => (combattantDeTest({
  id: 'H1', label: 'Sonde', camp: 'groupe',
  characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 40, agilite: 40, dexterite: 40, intelligence: 40, 'force-mentale': 40, sociabilite: 40 },
  wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], movement: 4,
  skills: [], talents: [], weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [],
}));

const BRANCHES = { onSuccess: EMPTY_FLOW, onFail: EMPTY_FLOW };

describe('#1262 V2 L6d — TOUT `FlowTest` de la donnée dit ce qui se joue', () => {
  const noeuds = noeudsDeTest();

  it('la sonde MESURE quelque chose (sinon elle serait verte à vide)', () => {
    expect(noeuds.length, 'aucun nœud `kind:test` trouvé : le scan de la donnée a glissé').toBeGreaterThanOrEqual(70);
  });

  it('chaque famille porteuse de `FlowTest` a sa NATURE de source déclarée (ou son producteur)', () => {
    const orphelines = [...new Set(noeuds.map((n) => n.fichier))]
      .filter((f) => !KIND_PAR_FICHIER[f] && !ENJEU_AU_PRODUCTEUR[f] && noeuds.some((n) => n.fichier === f && !n.ft.stake));
    expect(orphelines, 'famille de données porteuse d’un jet sans nature de source : son enjeu ne pourrait pas se dériver').toEqual([]);
  });

  /** MÊME contrat positif que la dérivation, sur les familles dont le producteur pose l'enjeu : chaque
   *  nœud dit ce qui se joue, et le renvoi Codex descend à LA RANGÉE qui exige le jet (jamais au
   *  document-table, jamais au foyer générique du `kind`). Mesuré sur la production, pas sur une liste. */
  it('enjeu POSÉ PAR LE PRODUCTEUR ou par l’auteur : chaque nœud renvoie à la fiche de SA rangée', () => {
    const muets: string[] = [];
    let mesures = 0;
    const poses = Object.entries(ENJEU_AU_PRODUCTEUR).flatMap(([fichier, produire]) => {
      const enjeux = produire();
      const attendus = noeuds.filter((n) => n.fichier === fichier).length;
      expect(enjeux.length, `${fichier} : ${enjeux.length} enjeu(x) pour ${attendus} nœud(s) — la sonde a glissé`).toBe(attendus);
      return enjeux.map((e) => ({ fichier, ...e }));
    });
    // Un enjeu authoré, hors nature et hors producteur, passe tel quel à la porte du Test : son foyer est la rangée qui le porte, ou la
    // règle qu'une action déclare (`rule`).
    const authores = noeuds.filter((n) => !KIND_PAR_FICHIER[n.fichier] && !ENJEU_AU_PRODUCTEUR[n.fichier]).map((n) => ({ fichier: n.fichier, entryId: n.rangeeId, foyer: (n.entree as { rule?: { id: string } }).rule?.id, stake: n.ft.stake }));
    for (const { fichier, entryId, foyer, stake } of [...poses.map((p) => ({ ...p, foyer: undefined })), ...authores]) {
      mesures++;
      if (!stake) { muets.push(`${fichier}:${entryId} — nœud sans enjeu`); continue; }
      const resolu = resolveStake(stake, catalogueDuProcessus());
      if (!resolu.rule) muets.push(`${fichier}:${entryId} — aucun renvoi Codex`);
      // Le renvoi doit descendre à la RANGÉE : un `entryId` que le pool de sa catégorie ne connaît
      // pas replie sur le foyer du `kind` (`blessures-critiques`) — c'est ce repli que cette
      // comparaison attrape, sans jamais avoir à lister les catégories ici.
      else if (resolu.rule.id !== (foyer ?? entryId)) muets.push(`${fichier}:${entryId} — renvoi hors de sa propre rangée (${resolu.rule.category}:${resolu.rule.id})`);
    }
    expect(mesures, 'la sonde du producteur n’a rien mesuré').toBeGreaterThanOrEqual(70);
    expect(muets, ['Jet de donnée MUET — chaque nœud posé par son producteur dit ce qui se joue :', ...muets].join('\n')).toEqual([]);
  });

  it('chaque nœud produit une étape MINTÉE dont l’enjeu se résout en texte + renvoi Codex', () => {
    const muets: string[] = [];
    for (const n of noeuds) {
      const kind = KIND_PAR_FICHIER[n.fichier];
      if (!kind) continue; // dit par le test précédent
      // L'enjeu se mesure sur chaque nœud : la porte (`when`, Groupes) se juge à `resoudreFlowTest`.
      const { when: _gate, onlyGroups: _seuls, exceptGroups: _sauf, ...ouvert } = n.ft;
      const ft = withDerivedStake(ouvert, { kind, id: n.entryId });
      const step = simpleTriggeredTestStep(hero(), ft, combatConditionCtx(hero(), kind === 'sort' ? { drDOption: 0, drDIncantation: 0 } : {}, LIEU_NU), BRANCHES, EMPTY_FLOW, () => false);
      if (!step?.stake) { muets.push(`${n.fichier}:${n.entryId} — étape sans enjeu`); continue; }
      const resolu = resolveStake(step.stake, catalogueDuProcessus());
      const label = entreeDuCodex(CATEGORY_BY_SOURCE_KIND[kind], n.entryId, catalogueDuProcessus())?.label;
      if (!resolu.text?.trim()) muets.push(`${n.fichier}:${n.entryId} — enjeu résolu vide`);
      else if (label && !resolu.text.includes(label)) muets.push(`${n.fichier}:${n.entryId} — l’enjeu ne nomme pas l’entité (« ${resolu.text} »)`);
      if (!resolu.rule) muets.push(`${n.fichier}:${n.entryId} — aucun renvoi Codex`);
      else if (resolu.rule.id !== n.entryId) muets.push(`${n.fichier}:${n.entryId} — renvoi hors de sa propre fiche (${resolu.rule.category}:${resolu.rule.id})`);
    }
    expect(muets, ['Jet de donnée MUET — chaque `FlowTest` dit ce qui se joue :', ...muets].join('\n')).toEqual([]);
  });

  /**
   * ASSERTION INVERSE (#1657 B3-3) — « un chemin de résolution par la porte existe, ET AUCUN AUTRE ».
   *
   * Les `it` ci-dessus tiennent le premier bout : chaque nœud authoré atteint un routeur canonique, qui
   * monte une étape à enjeu résolu. Ça ne dit RIEN du second : un résolveur de `src/engine/**` qui LIT
   * un nœud et le ROULE consomme le jet AVANT la porte, et la donnée reste pourtant « routée » sur le
   * papier — c'est exactement ce que faisaient les 42 nœuds de Critiques/équipage/maladie jusqu'en B3.
   *
   * Le second bout se mesure donc sur le MOTEUR, avec le scanner du garde (aucun second socle) : la
   * population attendue est VIDE. Contrat POSITIF, sans liste ni exemption — le seul moyen d'y échapper
   * serait de RENDRE le nœud (`miscast.mkTest`) ou de le DIFFÉRER (`UpkeepDeferTest`), c'est-à-dire de
   * repasser par la porte.
   */
  it('assertion INVERSE : les 3 portes existent, et AUCUN moteur ne résout un nœud hors d’elles', () => {
    const portes: [string, string][] = [
      ['resolveFlowTest', 'src/noyau/combat/triggeredTest.ts'],
      ['resolveInlineFlowTest', 'src/noyau/testSansFenetre.ts'],
      ['bandeTriggeredTest', 'src/noyau/combat/testsSubis.ts'],
    ];
    const RACINE = fileURLToPath(new URL('../..', import.meta.url));
    const absentes = portes.filter(([nom, fichier]) =>
      !new RegExp(`function\\s+${nom}\\b`).test(readFileSync(join(RACINE, fichier), 'utf8')));
    expect(absentes.map(([n]) => n), 'porte de résolution introuvable : la thèse n’est plus mesurable').toEqual([]);

    const corpus = readCorpus(['src/engine']).map(({ rel, text }) => ({ rel, text }));
    const rouleurs = scanFlowTestEngineRoll(corpus).map(siteLabel);
    expect(
      rouleurs,
      'un résolveur de `src/engine/**` consomme un nœud `test` AVANT la porte : la donnée serait « routée »\n'
      + 'sans que le joueur voie rien (ni enjeu, ni Chance, ni Résilience, et la valeur ne serait pas celle\n'
      + 'de la porte). Sites :\n' + rouleurs.join('\n'),
    ).toEqual([]);
    expect(noeuds.length,
      'la sonde doit couvrir une population RÉELLE de nœuds, sinon « aucun autre chemin » ne dit rien').toBeGreaterThanOrEqual(100);
  });

  /** L'ENJEU DÉCLARÉ PRIME — l'étage 1 du contrat : la dérivation ne recouvre jamais ce que le
   *  producteur (dataset) ou l'auteur (document) a dit lui-même. */
  it('un enjeu DÉCLARÉ sur le nœud prime sur celui du porteur', () => {
    const declare = combatStakeRef('combat-fatigue');
    const ft = withDerivedStake({ skill: { id: 'resistance' }, label: 'Résister', stake: declare }, { kind: 'etat', id: 'empoisonne' });
    expect(ft.stake, 'la dérivation a recouvert un enjeu déclaré').toBe(declare);

    const authore = { authored: 'Tenir la corniche, ou tomber.' };
    const ftA = withDerivedStake({ skill: { id: 'escalade' }, stake: authore }, { kind: 'sort', id: 'chute' });
    expect(ftA.stake).toBe(authore);
  });

  it('sans porteur à fiche, l’enjeu est celui du Test simple', () => {
    const simple = flowStakeRef('test-simple');
    expect(withDerivedStake({ skill: { id: 'resistance' }}, undefined).stake).toEqual(simple);
    expect(withDerivedStake({ skill: { id: 'resistance' }}, { kind: 'sort', id: 'sort-qui-n-existe-pas' }).stake).toEqual(simple);
  });

  /** Natures sans `case` dans `findById` (#2820) : l'enjeu dérivé nomme le libellé de la fiche, lu par
   *  `entreeDeCategorie` — la règle de l'Empoignade (`GRAPPLE_SOURCE`, `combat/deplacement.ts`), une Activité,
   *  un jeu de taverne. */
  it.each([
    ['regle', 'empoignade', regles],
    ['activite', 'plein-air', ACTIVITIES],
    ['jeuDeTaverne', 'al-zahr', TAVERN_GAMES],
  ] as const)('nature `%s` : l’enjeu dérivé nomme le libellé de la fiche `%s`', (kind, id, dataset) => {
    const fiche = (dataset as readonly { id: string; label: string }[]).find((e) => e.id === id)!;
    const ft = withDerivedStake({ skill: { id: 'resistance' } }, { kind, id });
    expect(resolveStake(ft.stake!, catalogueDuProcessus())).toEqual({ text: `Ce qui se joue : ${fiche.label}.`, rule: { category: CATEGORY_BY_SOURCE_KIND[kind], id } });
  });
});

/**
 * PROVENANCE des effets FONDUS dans un objet (#1262 V2 L6d, verdict du juge G1) — un enjeu qui NOMME
 * la mauvaise entité est pire qu'un silence : il se lit comme une vérité.
 *
 * Cinq entités de donnée exigent un jet par un `onHitEffects`, en DEUX classes que ce volet sépare :
 *  · FONDUE par une op (`augmentWeapon`) — les sorts `morsure-de-l-hiver` / `epee-de-justice` et les
 *    poisons `lotus-noir` / `racine-des-tombes` (consommables qui enduisent la lame) : l'effet vit
 *    ensuite dans `weapon.onHitEffects` (`applyEnchants`, engine/weaponDamage) et le dispatcher
 *    (`effectSourcesOf`) tague au porteur ce qui n'a pas déjà de source. Sans provenance conservée,
 *    l'enjeu disait « ce qui se joue : Épée » ;
 *  · EN PROPRE sur l'objet (`TrappingData.onHitEffects`) — `dechireur-de-sociabilite` : là,
 *    l'attribution à l'objet est JUSTE, c'est bien lui qui exige le jet. Ce volet le fige aussi,
 *    pour qu'une « correction » ne le casse pas au passage.
 */
describe('#1262 V2 L6d — l’enjeu nomme l’entité qui EXIGE le jet, jamais l’arme qui la porte', () => {
  const arme = (): ItemInstance => ({ uid: 'w', label: 'Épée', kind: 'melee', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', range: null, qualities: [], enc: 1, equipped: true } as unknown as ItemInstance);

  const porteur = (): Combatant => {
    const c = hero();
    poserLInventaire(c as unknown as { items: ItemInstance[] }, [arme()]);
    (c as unknown as { loadouts: unknown[] }).loadouts = [{ id: 'lo', main: 'w' }];
    (c as unknown as { activeLoadoutId: string }).activeLoadoutId = 'lo';
    recomputeLoadout(c);
    return c;
  };

  /** Le Test « à la touche » authoré par le sort (forme réelle de `morsure-de-l-hiver`). */
  const testOnHit: TriggeredEffect = { trigger: 'onHit', on: 'victime', flow: { kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire' }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW } };

  it('effet FONDU par un sort : l’enjeu nomme le SORT (jamais l’épée qui le porte)', () => {
    const c = porteur();
    applyOps(c, [{ op: 'augmentWeapon', onHitEffects: [testOnHit] }], { auteurId: null, idNeuf: idsDeTest, label: 'Morsure de l’hiver', source: { kind: 'sort', id: 'morsure-de-l-hiver' }, defaultDurationRounds: 4 });
    const src = effectSourcesOf(c, findTrappingById, c.weapons[0]).find((s) => s.key.startsWith('weapon:'))!;
    const eff = src.effects[0];
    expect(eff.source, 'la provenance du sort est perdue en route').toEqual({ kind: 'sort', id: 'morsure-de-l-hiver' });
    const stake = withDerivedStake({ skill: { id: 'resistance' }}, eff.source).stake!;
    const texte = resolveStake(stake, catalogueDuProcessus()).text!;
    expect(texte).toContain(entreeDuCodex('spells', 'morsure-de-l-hiver', catalogueDuProcessus())!.label);
    expect(texte, 'l’enjeu nomme l’ARME : il ment sur ce qui se joue').not.toContain('Épée');
    expect(resolveStake(stake, catalogueDuProcessus()).rule).toEqual({ category: 'spells', id: 'morsure-de-l-hiver' });
  });

  it('effet FONDU par un POISON bu : l’enjeu nomme le poison (même règle, autre nature de source)', () => {
    const c = porteur();
    applyOps(c, [{ op: 'augmentWeapon', onHitEffects: [testOnHit] }], { auteurId: null, idNeuf: idsDeTest, label: 'Lotus noir', source: { kind: 'objet', id: 'lotus-noir' }, defaultDurationRounds: 4 });
    const eff = effectSourcesOf(c, findTrappingById, c.weapons[0]).find((s) => s.key.startsWith('weapon:'))!.effects[0];
    const texte = resolveStake(withDerivedStake({ skill: { id: 'resistance' }}, eff.source).stake!, catalogueDuProcessus()).text!;
    expect(texte).toContain(entreeDuCodex('trappings', 'lotus-noir', catalogueDuProcessus())!.label);
    expect(texte).not.toContain('Épée');
  });

  it('effet EN PROPRE de l’objet : l’enjeu nomme l’OBJET — c’est lui qui exige le jet', () => {
    const c = hero();
    const w = { label: 'Déchireur de sociabilité', trappingId: 'dechireur-de-sociabilite', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], onHitEffects: [testOnHit] } as unknown as Combatant['weapons'][number];
    const eff = effectSourcesOf(c, findTrappingById, w).find((s) => s.key.startsWith('weapon:'))!.effects[0];
    expect(eff.source).toEqual({ kind: 'objet', id: 'dechireur-de-sociabilite' });
    expect(resolveStake(withDerivedStake({ skill: { id: 'resistance' }}, eff.source).stake!, catalogueDuProcessus()).text)
      .toContain(entreeDuCodex('trappings', 'dechireur-de-sociabilite', catalogueDuProcessus())!.label);
  });

  it('effet fondu SANS provenance : l’enjeu est celui du Test simple, jamais celui de l’arme', () => {
    const c = porteur();
    applyOps(c, [{ op: 'augmentWeapon', onHitEffects: [testOnHit] }], { auteurId: null, idNeuf: idsDeTest, label: 'Enchantement anonyme', defaultDurationRounds: 4 });
    const eff = effectSourcesOf(c, findTrappingById, c.weapons[0]).find((s) => s.key.startsWith('weapon:'))!.effects[0];
    // Le dispatcher tague au porteur ce qui n'a pas de source : ici l'arme est SANS id de catalogue
    // (arme forgée pour la sonde) : aucune fiche à nommer.
    expect(withDerivedStake({ skill: { id: 'resistance' }}, eff.source).stake).toEqual(flowStakeRef('test-simple'));
  });
});
