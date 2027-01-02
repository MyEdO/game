/**
 * #1874 C0 — la CLASSE, pas le cas : TOUT nœud `kind:'test'` de `src/data/*.json` joué HORS COMBAT
 * fait tomber ses conséquences sur SON sujet, et sur lui seul.
 *
 * Le banc ne connaît aucun id de donnée et ne compte aucun cardinal : il scanne la base
 * (`noeudsDeTest.testkit`), choisit la PORTE de chaque nœud par un prédicat calculé sur le NŒUD (ce
 * que ses ops exigent, où il vit), le joue sur le sujet `h3` d'un groupe de quatre, et mesure que
 * les trois autres sont IDENTIQUES en JSON. Une entrée de donnée NEUVE à branche `on:'target'` entre
 * donc dans la garde sans qu'on touche à ce fichier.
 *
 * Anti-vacuité SANS cardinal : chaque fichier porteur doit avoir au moins un nœud RÉELLEMENT ouvert
 * (une gate fermée est un no-op légitime, compté à part), et la liste des levées est attendue VIDE.
 */
import { critTableKeyFor } from '../data/schemas/catalogue/criticals';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import type { Possession } from '../engine/possession';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { surUnBancHorsTest, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { routeTriggeredTest, bandeTriggeredTest, jouerLesFinsDEffet } from './combat/testsSubis';
import { runCombatFlow } from './combat/triggeredTest';
import { journaliser } from './combatLog';
import { avecLaCible } from './cibleDesignee';
import type { PorteurDuFlow } from './pendings/dialogue';
import { combatConditionCtx } from './combat/flowEval';
import { resoudreFlowTest } from '../engine/decisionDuTest';
import { pushCombatStep } from './effets/journal';
import { runFlow } from './effets/effets';
import { releveDeRound } from './triggeredEffects';
import { faitsDuLieu } from './faitsDuLieu';
import { avanceEtapeCascade, draineCascade, poseLeMaximum, tomberLesDes } from './cascade.testkit';
import { bakeConsumableFlow, dureeDeLUsage } from '../engine/consumables';
import { runConsumable } from './consumableFlow';
import { itemFromTrappingRef } from '../engine/items/gabarit';
import { specPoolOf } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { decorHorsCombat, noeudsDeTest, porteDeMaladie, rendreMalade, nuitDuMalade, type Noeud } from './noeudsDeTest.testkit';
import { miscastRowSource } from '../engine/miscast';
import { LOCALISATIONS_DE_COUP, type ActiveEffect, type Combatant, type ItemInstance } from '../engine/types';
import { CRITIQUE_DOCS } from '../data/criticals';
import { gestesDesEffets } from '../engine/gesteOffert';
import { lancerLeGesteOffert } from './consumableFlow';
import { resolveCritique } from '../engine/critical';
import { valeurAuxDes } from '../engine/formule';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { estOpDeLaBourseDuGroupe, estOpDIntermede } from '../engine/famillesDOps';
import { avecLaTestee } from '../engine/brancheDuTest';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { EMPTY_FLOW, isFlowNode, walkFlow, type Condition, opsRetenues } from '../engine/flowCore';
import { reecrireFlow } from '../engine/marcheDuFlux';
import { testDeSoinDe } from '../engine/healing';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { issueDeMarge } from '../engine/issueDeTest';
import { testAvec, testOuvert } from './testDeScene.testkit';
import { enTexte } from '../lib/enTexte';

/** Le banc du balayage, ouvert à la collecte du `describe` (`surUnBancHorsTest`) : les tests ne lisent que ses relevés. */
let banc: Banc;

const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

/** Coque de service : les ops de chute d'un Critique de navire dimensionnent leur hauteur dessus. */
const coque = (): Combatant => combattantDeTest({ id: 'coque', bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille' });

/** Un familier de `h3`, d'une espèce qui entreprend des Activités (`activitesDuFamilier`). */
function familierDeH3(): Possession {
  const { catalogue } = get();
  const fiche = collectionDuCatalogue('creatures', catalogue).find((c) => entreeDe('species', c.especeDeNaissance?.id, catalogue)?.activitesDuFamilier)!;
  return { uid: 'familier', nature: 'bete', ownerId: 'h3', location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: fiche.id }, learnedTraits: [], corps: { species: fiche.especeDeNaissance!.id } };
}

function decor(): Combatant {
  seedBattleRng(1874);
  banc.setState((s) => decorHorsCombat(s) as never);
  return get().party[2];
}

/** Empreinte des porteurs AUTRES que le sujet, hors ce que la porte a dû poser au décor (une coque) :
 *  l'instantané se prend AVANT la porte, qui peut jouer INLINE — le comparé doit donc ignorer ses
 *  ajouts, pas l'inverse. */
const lesAutres = (exclus: readonly string[] = []): string =>
  JSON.stringify(get().party.filter((c) => c.id !== 'h3' && !exclus.includes(c.id)).map(({ passifsProjetes: _aura, attackedThisRound: _trace, ...c }) => c)).replace(/\b(it|lo)-\d+\b/g, '$1-#');

/** Ce qu'une branche a pu PRODUIRE sur le sujet : sa fiche, plus les dépôts qu'une op peut faire
 *  ailleurs dans l'état (effet programmé, drapeau, intermède, fenêtre ouverte). Le JOURNAL en est exclu : la
 *  résolution du jet y écrit sa ligne pour tout nœud, branche jouée ou lâchée. */
const consequenceSurLeSujet = (): string => JSON.stringify({
  sujet: get().party.find((c) => c.id === 'h3'),
  scheduledEffects: get().scheduledEffects,
  flags: get().flags,
  destin: get().pendingFateSave,
  interlude: get().interlude,
  cascade: get().pendingCascade?.participants.map((p) => p.kind),
// Les identifiants d'objet sont MINTÉS par un compteur de module (`newUid`, `engine/items/`) : deux
// décors successifs n'en portent jamais les mêmes. C'est une IDENTITÉ, pas une conséquence — on la
// neutralise, sinon deux courses du MÊME site différeraient toujours et le témoin ne mesurerait rien.
}).replace(/\bit-\d+\b/g, 'it-#');

/** Hauteur du journal. Une conséquence peut n'exister QUE là (op `narrative`) : le contrat positif la
 *  compte, et le témoin à branches vides annule la ligne que la résolution du jet y écrit de toute façon. */
const lignesDeJournal = (): number => get().journal.length;

/** DR injecté à la résolution du jet, par issue — le MÊME pour la porte, le témoin et l'oracle ; l'échec tient contre un
 *  opposant au pire de ses dés. */
const slDe = (issue: boolean): number => (issue ? 2 : -14);
/** Le dé injecté avec lui, ni Critique ni Maladresse : l'oracle n'a pas de dé. */
const deDe = (issue: boolean): number => (issue ? 1 : 98);

/** Un Talent se prête au nom de l'Activité qui porte le nœud (`preterUnTalent`). */
const preteUnTalent = (n: Noeud): boolean => opsDesBranches(n.node).some((o) => o.op === 'preterUnTalent');

/** Le porteur d'un Flow de scène : le sujet, et l'Activité au nom de laquelle il prête un Talent. */
const porteurDuNoeud = (n: Noeud): PorteurDuFlow => (preteUnTalent(n) ? { heroId: 'h3', activite: n.entryId as PorteurDuFlow['activite'] } : { heroId: 'h3' });

/** ORACLE du contrat positif : la MÊME branche appliquée DIRECTEMENT sur le sujet par le marcheur
 *  d'ACTEUR, dans le MÊME décor et avec le MÊME `OpsCtx` que sa porte (`preparerPorte` — coque et
 *  station comprises). Il répond à la seule question qu'on ne peut pas lire dans la donnée :
 *  cette branche PRODUIT-elle quelque chose ICI ? Une branche dont les ops portent sur un préexistant
 *  que le décor n'a pas (aggraver un symptôme d'une maladie non contractée, purger un poison absent) est
 *  inerte pour TOUT marcheur : l'exiger bruyante serait exiger un décor par entrée, donc une liste d'ids.
 *  Elle sort du contrat par un PRÉDICAT MESURÉ, jamais par une exemption écrite ici. Une LEVÉE de
 *  l'oracle n'est jamais une inertie : elle remonte, préfixée, et fait rougir la garde au site. */
function brancheInerteIci(n: Noeud, issue: boolean): boolean {
  decor();
  const { opsCtx } = preparerPorte(n);
  const sujet = get().party[2];
  const avant = consequenceSurLeSujet();
  const jAvant = lignesDeJournal() + get().pendingLogQueue.length;
  let leve: unknown;
  try {
    const branche = (issue ? n.node.reussite : n.node.echec) ?? EMPTY_FLOW;
    const marge = issueDeMarge(drFixe(slDe(issue)));
    if (porteDe(n) === 'scene') runFlow(get, set, branche, n.entryId, porteurDuNoeud(n), marge);
    else runCombatFlow({ get, set, target: sujet, caster: sujet, label: n.entryId, opsCtx: { ...opsCtx, issue: marge } }, branche);
    tomberLesDes(get, poseLeMaximum);
  } catch (e) { leve = e; }
  if (leve !== undefined) throw new Error(`ORACLE — ${enTexte(leve)}`);
  return consequenceSurLeSujet() === avant
    && lignesDeJournal() + get().pendingLogQueue.length <= jAvant
    && !testOuvert(get());
}

/** Toutes les `GameOp` des branches d'un nœud — la matière du prédicat de porte. */
function opsDesBranches(f: Flow | undefined, out: GameOp[] = []): GameOp[] {
  if (!f) return out;
  if (f.kind === 'effet') { if (f.effet.type === 'ops') out.push(...f.effet.ops); return out; }
  if (f.kind === 'sequence') { f.etapes.forEach((s) => opsDesBranches(s, out)); return out; }
  if (f.kind === 'si') { opsDesBranches(f.alors, out); opsDesBranches(f.sinon, out); return out; }
  if (f.kind === 'test') { opsDesBranches(f.reussite, out); opsDesBranches(f.echec, out); return out; }
  if (f.kind === 'pourChaque' || f.kind === 'repeter') return opsDesBranches(f.faire, out);
  if (f.kind === 'quantite') return opsDesBranches(f.puis, out);
  if (f.kind === 'repartition') return opsDesBranches(f.effects, out);
  for (const o of f.options) if (o.flow) opsDesBranches(o.flow, out);
  return out;
}

/** PORTE d'un nœud, dérivée de ce que le nœud EST — jamais d'une liste d'ids :
 *  - il EST le jet de cycle d'une maladie (`onTick.test` d'un symptôme, `dailyTest.test` d'une maladie,
 *    `porteDeMaladie`) → la porte de l'ENTRETIEN (étape `maladie-test-quotidien` de la nuit) ;
 *  - ses ops exigent une COQUE (une chute dont la hauteur se lit sur la table de la taille du navire) → la porte
 *    des bandes d'équipage (`bandeTriggeredTest`) ;
 *  - il vit dans le `flow` d'une op `atExpiry` (`sousLeFlowDe`) → la porte des fins d'effet
 *    (`jouerLesFinsDEffet`), qui prime sur celle du consommable qui pose l'effet ;
 *  - il vit dans le `flow` d'une op `gesteOffert` → la porte de qui joue le geste d'un effet porté (`lancerLeGesteOffert`) ;
 *  - une de ses branches porte une durée tirée par la scène (`pendantJours`), ou prête un Talent au nom de son Activité
 *    (`preterUnTalent`) → la porte du Flow de scène (`runFlow`) ;
 *  - il EST le Flow bu d'une possession (chemin `.consumable…`, hors greffe d'arme `onHitEffects`, hors effet
 *    déclenché qu'il pose, `effects[…]`, et hors manœuvre qu'il offre, `manoeuvreOfferte`) →
 *    la porte du consommable (`utiliserLObjet`, ou, sous un choix du buveur (`sousUnChoix`), son Flow joué de la
 *    branche prise, `runConsumable`) ;
 *  - il se joue au lancer même d'un Sort, hors de toute op qui le reporterait (`auLancerDuSort`) → la porte du lancer
 *    (`runCastFlow`, qui confie le Flow à `runCombatFlow`) ;
 *  - sinon la porte générale des effets déclenchés (`routeTriggeredTest`).
 */
type Porte = 'maladie' | 'bande' | 'expiration' | 'gesteOffert' | 'scene' | 'consommable' | 'lancer' | 'generale';
/** La branche `f` a-t-elle une feuille à durée tirée par la scène ? */
const aDureeDeScene = (f: Flow | undefined): boolean => !!f && !walkFlow(f, (n) => (n.kind === 'effet' && n.effet.type === 'ops' && n.effet.pendantJours !== undefined ? 'stop' : undefined));
function porteDe(n: Noeud): Porte {
  if (porteDeMaladie(n)) return 'maladie';
  const ops = [...opsDesBranches(n.node.reussite), ...opsDesBranches(n.node.echec)];
  if (ops.some((o) => o.op === 'fall' && 'table' in o.hauteur)) return 'bande';
  if (sousLeFlowDe(n, 'atExpiry')) return 'expiration';
  if (sousLeFlowDe(n, 'gesteOffert')) return 'gesteOffert';
  if (aDureeDeScene(n.node.reussite) || aDureeDeScene(n.node.echec) || preteUnTalent(n)) return 'scene';
  if (/^\.consumable/.test(n.chemin) && !/onHitEffects|\.effects\[/.test(n.chemin) && !sousLeFlowDe(n, 'manoeuvreOfferte')) return 'consommable';
  if (auLancerDuSort(n)) return 'lancer';
  return 'generale';
}

/** Le nœud est-il dans le Flow du Sort sans être dans une op ? */
function auLancerDuSort(n: Noeud): boolean {
  return n.source?.kind === 'sort' && ![...descenteVers(n)].some(({ o }) => typeof (o as { op?: unknown }).op === 'string');
}

/** Le nœud vit-il dans le `flow` d'une op `op` ? Lu en descendant son `chemin` dans son entrée. #6043 */
function sousLeFlowDe(n: Noeud, op: GameOp['op']): boolean {
  let o: unknown = n.entree;
  for (const [, cle, rang] of n.chemin.matchAll(/\.([^.[\]]+)|\[(\d+)]/g)) {
    if (cle === 'flow' && (o as { op?: unknown }).op === op) return true;
    o = (o as Record<string, unknown>)[cle ?? rang];
  }
  return false;
}

/** Le nœud vit-il dans un geste offert qui vise un être ? */
const viseUnEtre = (n: Noeud): boolean => [...descenteVers(n)].some(({ o }) => (o as { viseUnEtre?: true }).viseUnEtre);

/** Les étages traversés en descendant le `chemin` du nœud dans son entrée : chaque objet, et la clé prise pour en sortir. */
function* descenteVers(n: Noeud): Generator<{ o: unknown; cle: string }> {
  let o: unknown = n.entree;
  for (const [, nom, rang] of n.chemin.matchAll(/\.([^.[\]]+)|\[(\d+)]/g)) {
    const cle = nom ?? rang;
    yield { o, cle };
    o = (o as Record<string, unknown>)[cle];
  }
}

/** L'entité porteuse du nœud ; celle d'un geste offert de table est la rangée qui porte l'op. LDB 40 l.52-86 */
function sourceDuNoeud(n: Noeud): Noeud['source'] {
  if (n.source || porteDe(n) !== 'gesteOffert') return n.source;
  return miscastRowSource(([...descenteVers(n)].find(({ cle }) => cle === 'ops')!.o as { id: string }).id);
}

/** Le nœud d'un consommable, variante comprise, tel que sa prise le produit : ses effets datés de la durée lue à côté du
 *  `consumable` qui le porte (`bakeConsumableFlow`) ; celui d'une identité d'emprunt, au Statut que la composition de
 *  l'Activité y écrit (`flowDeLActivite`) ; tout autre nœud, tel quel. */
function noeudDeLaPrise(n: Noeud): Noeud {
  for (const { o, cle } of descenteVers(n)) {
    if (cle === 'consumable') {
      const duree = dureeDeLUsage(o as Parameters<typeof dureeDeLUsage>[0]);
      const echeance = duree === undefined ? undefined : get().gameTime + valeurAuxDes(duree, combattantDeTest({ id: 'h3' }), ({ n }) => n, get().catalogue);
      return { ...n, node: bakeConsumableFlow(n.node as Parameters<typeof bakeConsumableFlow>[0], 'h3', echeance, n.entryId) as Noeud['node'] };
    }
  }
  if (!opsDesBranches(n.node).some((o) => o.op === 'identiteDEmprunt')) return n;
  const node = structuredClone(n.node);
  for (const o of opsDesBranches(node)) if (o.op === 'identiteDEmprunt') o.statut = { tier: 'or', standing: 1 };
  return { ...n, node };
}
/** Le nœud vit-il sous une quantité à choisir, que le seul combat joue (`HoteDeFlow.quantite`) ? */
const sousUneQuantite = (n: Noeud): boolean => [...descenteVers(n)].some(({ o }) => isFlowNode(o) && o.kind === 'quantite');
/** Le nœud suit-il l'issue d'un Test que l'objet tient d'ailleurs (`testReussi`, #7360) ? Il se joue à l'acte de soin, après lui
 *  (`preparer-un-remede.hors-store.test.ts`). CRB 031 l.72-83 */
const sousLIssueDuSoin = (n: Noeud): boolean => [...descenteVers(n)].some(({ o }) => isFlowNode(o) && o.kind === 'si' && o.condition.kind === 'testReussi');
/** Le nœud est-il le Test à compétence libre d'une Activité, que seul son poste joue, sur la Compétence choisie
 *  (`pratiquer-competence.hors-store.test.ts`) ? EDOC 053 l.46 */
const aCompetenceLibre = (n: Noeud): boolean => 'libre' in n.node.test;
/** Le nœud vit-il dans la branche d'un `choix` ? */
const sousUnChoix = (n: Noeud): boolean => /\.options\[\d+]\.flow\b/.test(n.chemin);

/** Ce qu'exigent du sujet les `si` au-dessus du nœud, lu en descendant son `chemin` dans son entrée : la Compétence d'une
 *  préparation, l'effet encore actif d'un objet déjà pris, l'effet durable tenu. */
function exigencesDuNoeud(n: Noeud): { skills: Combatant['skills']; activeEffects: ActiveEffect[] } {
  const conditions: Condition[] = [];
  for (const { o, cle } of descenteVers(n)) {
    const si = o as { kind?: unknown; condition: Condition };
    if (cle === 'alors' && si.kind === 'si') conditions.push(si.condition);
  }
  return {
    skills: conditions.flatMap((c) => (c.kind === 'skill' ? [{ id: c.id, ...(c.spec ? { spec: c.spec } : {}), characteristic: 'dexterite' as const, advances: 1 }] : [])),
    activeEffects: conditions.flatMap((c): ActiveEffect[] => (c.kind === 'has' && c.what === 'objet'
      ? [{ label: c.ref.id, bonus: 0, duration: { scale: 'clock' as const, until: get().gameTime + 60 }, source: { kind: 'objet' as const, id: c.ref.id } }]
      : c.kind === 'has' && c.what === 'effet' ? [{ label: c.effet, bonus: 0, duration: { scale: 'clock' as const, until: get().gameTime + 60 }, effectId: c.effet }] : [])),
  };
}

/** Ce que la porte a joué : `jouee` = la gate de la donnée était ouverte (sinon no-op légitime) ;
 *  `poses` = les porteurs que la porte a dû ajouter au décor (coque), à exclure du diff. */
type Jouee = { jouee: boolean; poses: readonly string[] };

/** La Durée du Sort porteur dans l'échelle qu'il imprime, comme `dureeDuLancer` la pose (`noyau/combat/lancer.ts`) ; un Sort sans
 *  durée chiffrée n'en pose aucune. */
function dureeDuSort(n: Noeud): Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime'> {
  const echelle = (n.entree as { duration?: { kind: string } | null }).duration?.kind;
  if (echelle === 'rounds') return { defaultDurationRounds: 2 };
  return echelle === 'clock' ? { defaultUntilTime: get().gameTime + 60 } : {};
}

/** L'objet qu'utilise le sujet d'un effet `onObjetUtilise`, à la Qualité qui porte le nœud : celui que son déclencheur met en jeu. */
function objetUtilise(n: Noeud): ItemInstance | undefined {
  if (![...descenteVers(n)].some(({ o }) => (o as { trigger?: string }).trigger === 'onObjetUtilise')) return undefined;
  const [{ id }] = collectionDuCatalogue('trappings', catalogueDuProcessus());
  return { ...itemFromTrappingRef({ id } as Parameters<typeof itemFromTrappingRef>[0], idsDeTest)!, uid: 'sonde-utilisee', qualities: [{ id: n.entryId }] };
}

/** Le DÉCOR et l'`OpsCtx` de la porte d'un nœud — UNE écriture, lue par la porte ET par l'oracle.
 *  L'ENTITÉ PORTEUSE voyage avec le nœud, comme chez tout producteur réel (`effectSourcesOf`,
 *  `runCastFlow`) : c'est d'elle que le nœud — et un second Test enfoui dans sa branche — dérive
 *  son enjeu. Porte `bande` : un coup à l'ÉQUIPAGE frappe qui TIENT un poste — la station se lit au
 *  `crewTarget` de la rangée qui porte le nœud, jamais à une liste écrite ici ; sans elle, la table de
 *  hauteur n'a pas de colonne pour le porteur et l'op `fall` lève. La coque entre au décor. Porte
 *  `maladie` : le sujet contracte la maladie qui porte le nœud (`rendreMalade`).
 *
 *  Le SUJET reçoit ce que le nœud PRÉSUPPOSE, lu dans sa donnée : les Groupes que ses `onlyGroups`
 *  exigent (Test ou op), les États que ses ops `removeCondition`, ou celles du produit bu, retirent, et ce que demandent les `si` qui le portent
 *  (`exigencesDuNoeud`) ; une op d'intermède ouvre l'interlude où elle se joue, celle offerte au familier avec le familier
 *  que vise la composition. */
function preparerPorte(n: Noeud): { opsCtx: OpsCtx; poses: readonly string[] } {
  // Le relevé d'arène du Round que le dispatcher pose (`releveDeRound`), ici hors combat ; le nœud d'un sort reçoit son lanceur, le DR
  // du Test d'Incantation et la Durée que son producteur pose (`ctxDuLancer`, #5363).
  const utilise = objetUtilise(n);
  const opsCtx: OpsCtx = { ...(utilise ? { objet: utilise.uid } : {}), idNeuf: idsDeTest, auteurId: null, label: n.entryId, issue: issueDeMarge(drFixe(-10)), alliesAuContact: releveDeRound(get, get().party[2]), ...(sourceDuNoeud(n) ? { source: sourceDuNoeud(n) } : {}), ...(n.source?.kind === 'sort' ? { source: { ...n.source, lancer: { parId: 'h1', dr: 2 } }, auteurId: 'h1', drDIncantation: 2, drDOption: 2, ...dureeDuSort(n) } : {}), ...(viseUnEtre(n) ? { victime: get().party[2] } : {}) };
  const ops = [...opsDesBranches(n.node.reussite), ...opsDesBranches(n.node.echec)];
  const groupes = [...(n.node.test.onlyGroups ?? []), ...ops.flatMap((o) => (o as { onlyGroups?: string[] }).onlyGroups ?? [])];
  if (!opsRetenues(ops, (o) => estOpDIntermede(o as unknown as GameOp)).next().done) set({ interlude: { semaines: 1, phase: 'activities', perHero: {} } });
  if (ops.some((o) => o.op === 'activiteOfferte' && o.auFamilier)) set({
    possessions: [familierDeH3()],
    interlude: { semaines: 1, phase: 'activities', perHero: { h3: { left: 1, granted: 1, revenueBrass: 0, composition: { activite: n.entryId, cibles: { animalUid: 'familier' }, atouts: [], defauts: [] } } } },
  });
  const duProduit = porteDe(n) === 'consommable' ? opsDesBranches((n.entree as { consumable?: Flow }).consumable) : [];
  const aRetirer = [...ops, ...duProduit].flatMap((o) => (o.op === 'removeCondition' && o.id ? [o.id.id] : []));
  const { skills, activeEffects } = exigencesDuNoeud(n);
  set({ party: get().party.map((c) => (c.id === 'h3' ? {
    ...c,
    ...(groupes.length ? { groups: [...new Set([...(c.groups ?? []), ...groupes])] } : {}),
    conditions: [...c.conditions, ...aRetirer.map((id) => ({ id, value: 1 }))],
    ...(utilise ? { items: [...(c.items ?? []), utilise] } : {}),
    skills: [...c.skills, ...skills],
    activeEffects: [...(c.activeEffects ?? []), ...activeEffects],
  } : c)) as never });
  if (porteDe(n) === 'maladie') {
    set({ party: get().party.map((c) => (c.id === 'h3' ? rendreMalade(c, n) : c)) as never });
    return { opsCtx, poses: [] };
  }
  if (porteDe(n) !== 'bande') return { opsCtx, poses: [] };
  const station = [...descenteVers(n)].map(({ o }) => (o as { crewTarget?: { stations?: string[] } }).crewTarget?.stations?.[0]).find((s) => s);
  set({
    party: [...get().party.map((c) => (c.id === 'h3' ? { ...c, station } : c)), coque()] as never,
  });
  return { opsCtx: { ...opsCtx, hull: coque() }, poses: ['coque'] };
}

/** La porte REND son étape de cascade (`testDeclenche`) : résultat injecté, comme pour une bande, puis joué. */
function imposerLIssue(issue: boolean): void {
  // L'adversaire que son siège tient jette d'abord, à sa fenêtre.
  const enTete = get().pendingCascade;
  if (enTete?.participants[enTete.cursor]?.kind === 'adverseDuTestOppose') avanceEtapeCascade(get);
  const p = get().pendingCascade;
  const etape = p?.participants.find((s) => s.kind === 'testDeclenche' && s.actorId === 'h3' && !s.result);
  if (!p || !etape) throw new Error(`porte sans étape \`testDeclenche\` : l’issue n’a pas pu être imposée (Test de scène : ${testOuvert(get()) ? 'ouvert' : 'aucun'})`);
  set({ pendingCascade: { ...p, participants: p.participants.map((s) => (s === etape
    ? { ...s, result: { roll: deDe(issue), target: s.target!, success: verdictFixe(issue), sl: drFixe(slDe(issue)) } } : s)) } });
  draineCascade(get);
}

/** Joue le nœud par SA porte, l'issue IMPOSÉE quand la porte la rend (étape de bande) ; `branchesVides`
 *  neutralise les branches du nœud joué (témoin). */
function jouerParSaPorte(n: Noeud, issue: boolean, branchesVides: boolean): Jouee {
  const { opsCtx, poses } = preparerPorte(n);
  // Un Test d'équipage se jette par les marins, jamais par le sujet : hors de la classe (`ouvrirLeTestDEquipage`, `reparation-temporaire.hors-store.test.ts`).
  if (n.node.test.crewTestType) return { jouee: false, poses };
  // Le geste qui vise un adversaire ne s'offre qu'au combat (`ciblesDuGesteOffert`) : hors de la classe (`objets-changes-par-un-sort.hors-store.test.ts`).
  if ([...descenteVers(n)].some(({ o }) => (o as Partial<Extract<GameOp, { op: 'gesteOffert' }>>).viseUnAdversaire)) return { jouee: false, poses };
  // Le Test que l'auteur d'une manœuvre jette, et ce qui s'y tient, se jouent en combat : hors de la classe (`combat/danse-de-l-epee.hors-store.test.ts`).
  if ([...descenteVers(n)].some(({ o }) => (o as Partial<Noeud['node']>).test?.jeteur) || n.node.test.jeteur) return { jouee: false, poses };
  const sujet = get().party[2];
  switch (porteDe(n)) {
    case 'maladie': {
      // L'ENTRETIEN réel de la nuit : l'étape `maladie-test-quotidien` reçoit l'issue imposée par un dé POSÉ. Le témoin
      // est la MÊME nuit réussie : l'applier `maladie-test-quotidien` (`noyau/restFlow.ts`) n'applique que l'échec.
      nuitDuMalade(get, n, 'h3', branchesVides || issue);
      return { jouee: true, poses };
    }
    case 'bande': {
      // La porte des bandes REND son étape : « la couture décide où elle atterrit ». Le banc tient donc
      // le rôle de la couture — il pousse l'étape, RÉSULTATS INJECTÉS (patron `ship-crew-hit-porte`),
      // puis la joue comme un joueur (`draineCascade`, qui ne relance pas un résultat posé).
      const node = branchesVides ? { ...n.node, reussite: EMPTY_FLOW, echec: EMPTY_FLOW } : n.node;
      const etape = bandeTriggeredTest(get, set, [get().party[2]], node, n.entryId, opsCtx);
      if (!etape) throw new Error('porte `bande` sans étape : l’issue n’a pas pu être imposée');
      pushCombatStep(set, {
        ...etape,
        participants: etape.participants!.map((p) => ({
          ...p, result: { roll: deDe(issue), target: p.target!, success: verdictFixe(issue), sl: drFixe(slDe(issue)), crit: false, fumble: false },
        })),
      });
      draineCascade(get);
      return { jouee: true, poses };
    }
    case 'expiration': {
      // La fin d'un effet échu porteur du nœud, versée au journal comme la purge d'horloge (`purgeClockEffects`).
      const node = branchesVides ? { ...n.node, reussite: EMPTY_FLOW, echec: EMPTY_FLOW } : n.node;
      if (!resoudreFlowTest(node.test, { cc: combatConditionCtx(sujet, opsCtx, faitsDuLieu(get)), sujet }).joue) return { jouee: false, poses };
      const echu: ActiveEffect = { label: n.entryId, bonus: 0, duration: { scale: 'permanent' }, flowAtExpiry: node as ActiveEffect['flowAtExpiry'], ...(n.source ? { source: n.source } : {}) };
      journaliser(get, set, jouerLesFinsDEffet(get, set, sujet, [echu]), 'etat', { actorId: 'h3' });
      imposerLIssue(issue);
      return { jouee: true, poses };
    }
    case 'lancer': {
      const node = branchesVides ? { ...n.node, reussite: EMPTY_FLOW, echec: EMPTY_FLOW } : n.node;
      if (!resoudreFlowTest(node.test, { cc: combatConditionCtx(sujet, opsCtx, faitsDuLieu(get)), sujet }).joue) return { jouee: false, poses };
      runCombatFlow({ get, set, target: sujet, caster: sujet, label: n.entryId, opsCtx }, node);
      imposerLIssue(issue);
      return { jouee: true, poses };
    }
    case 'gesteOffert': {
      // L'effet porteur du nœud, posé sur le sujet comme l'op `gesteOffert` le pose, puis joué ; celui d'une zone ou d'une aura, au nom
      // de qui la tient, à la porte du lancer ; celui qui vise un être, sur le sujet lui-même.
      const tenu = [...descenteVers(n)].some(({ o }) => ['zone', 'aura'].includes((o as { op?: string }).op ?? ''));
      const vise = viseUnEtre(n);
      const node = (tenu || vise) && branchesVides ? { ...n.node, reussite: EMPTY_FLOW, echec: EMPTY_FLOW } : n.node;
      const effet: ActiveEffect = { label: n.entryId, bonus: 0, duration: { scale: 'clock', until: get().gameTime + 60 }, gesteOffert: { flow: node as NonNullable<ActiveEffect['gesteOffert']>['flow'], minutes: 10 }, source: opsCtx.source! };
      set({ party: get().party.map((c) => (c.id === 'h3' ? { ...c, activeEffects: [...(c.activeEffects ?? []), effet] } : c)) as never });
      const porteur = get().party[2];
      const [porte] = gestesDesEffets(porteur);
      if (!porte) throw new Error('porte `gesteOffert` sans geste porté : l’entité porteuse manque au nœud');
      lancerLeGesteOffert(get, set, porteur, tenu ? { ...porte, de: porteur.id } : porte, vise ? porteur : undefined);
      if (tenu || vise) imposerLIssue(issue);
      return { jouee: true, poses };
    }
    case 'scene': {
      runFlow(get, set, n.node, n.entryId, porteurDuNoeud(n));
      return { jouee: !!testOuvert(get()), poses };
    }
    case 'consommable': {
      // Le Test de soin d'un remède se jette par le soigneur, jamais par le sujet : hors de la classe (`remede.hors-store.test.ts`).
      if (testDeSoinDe(n.node as Parameters<typeof testDeSoinDe>[0])) return { jouee: false, poses };
      const def = entreeDe('trappings', n.entryId, catalogueDuProcessus());
      const [spec] = def ? specPoolOf(def) : [];
      const it = itemFromTrappingRef({ id: n.entryId, ...(spec && { spec }) } as Parameters<typeof itemFromTrappingRef>[0], idsDeTest);
      if (!it) return { jouee: false, poses };
      it.uid = 'sonde-1';
      set({ party: get().party.map((c) => (c.id === 'h3' ? { ...c, items: [...(c.items ?? []), it] } : c)) as never });
      if (sousUnChoix(n)) runConsumable(get, set, get().party[2], it, { flow: n.node as Parameters<typeof bakeConsumableFlow>[0] });
      else get().utiliserLObjet('sonde-1');
      return { jouee: true, poses };
    }
    default: {
      if (!resoudreFlowTest(n.node.test, { cc: combatConditionCtx(sujet, opsCtx, faitsDuLieu(get)), sujet }).joue) return { jouee: false, poses };
      routeTriggeredTest(get, set, sujet, sujet, n.node, opsCtx);
      return { jouee: true, poses };
    }
  }
}

/** L'amputation est instanciée par la rangée du Critique avant de passer à la porte. */
function preparerNoeudDAmputation(n: Noeud, sujet: Combatant): Noeud {
  const porteur = n.fichier === 'criticals.json' && /^\.entries\[(\d+)]\.amputation\.flow/.exec(n.chemin);
  if (!porteur) return n;
  const table = CRITIQUE_DOCS.find((doc) => doc.id === n.entryId);
  const rangee = table?.entries[Number(porteur[1])];
  const loc = LOCALISATIONS_DE_COUP.find((l) => critTableKeyFor(l) === table?.localisation);
  if (!table || !rangee?.amputation || !loc) throw new Error(`Porteur d’amputation introuvable pour ${n.entryId}${n.chemin}`);

  const crit = resolveCritique(table.jeu, sujet, loc, { forcedRoll: rangee.min ?? 1 });
  if (crit.critique.rangee.id !== rangee.id) throw new Error(`Critique « ${crit.critique.rangee.id} » produit pour la rangée « ${rangee.id} »`);
  const testFlow = crit.testFlow;
  const flow = rangee.amputation.timing === 'postEncounter'
    ? crit.amputationsDues?.[0].flow
    : rangee.test && testFlow?.kind === 'sequence' ? testFlow.etapes[1] : testFlow;
  let node: Noeud['node'] | undefined;
  if (flow) {
    walkFlow(flow, (f, chemin) => {
      const suffixe = chemin.map((pas) => typeof pas === 'number' ? `[${pas}]` : `.${pas}`).join('');
      if (f.kind !== 'test' || `${porteur[0]}${suffixe}` !== n.chemin) return;
      node = f;
      return 'stop';
    });
  }
  if (!node) throw new Error(`Test d’amputation non produit par ${crit.critique.rangee.id} pour ${n.chemin}`);
  return { ...n, node, ft: node.test };
}

/** L'adhésion reçoit son établissement de la composition de l'Activité (`flowDeLActivite`) avant de passer à la porte. */
const composerLAdhesion = (n: Noeud): Noeud => ({ ...n, node: reecrireFlow(n.node, (f) => (f.kind !== 'effet' || f.effet.type !== 'ops' ? f
  : { ...f, effet: { ...f.effet, ops: f.effet.ops.map((o): GameOp => (o.op === 'adherer' ? { ...o, etablissement: { lieu: { id: lieuDeTest('decor') }, etablissement: { id: etablissementDeTest('decor') } } } : o)) } })) as Noeud['node'] });

/** La cible à désigner reçoit un lieu de la composition de l'Activité ou de l'offre (`avecLaCible`) avant de passer à la porte. */
const designerLaCible = (n: Noeud): Noeud => ({ ...n, node: avecLaCible(n.node, { designee: { lieu: { id: lieuDeTest('decor') } }, nom: 'Décor' }) });

/** Le Groupe adverse, que l'événement fige (`figerLEvenement`), est nommé avant de passer à la porte. HEPG 49 l.45 */
const figerLeGroupeAdverse = (n: Noeud): Noeud => ({ ...n, node: reecrireFlow(n.node, (f) => (f.kind !== 'effet' || f.effet.type !== 'ops' ? f
  : { ...f, effet: { ...f.effet, ops: f.effet.ops.map((o): GameOp => {
    if (o.op !== 'grantPsychTrait' || !o.groupeAdverse) return o;
    const { groupeAdverse: _fige, ...op } = o;
    return { ...op, target: { id: 'humain' } };
  }) } })) as Noeud['node'] });

/** L'auteur que l'échéance d'un Sort porte jusqu'à sa suite (`sorts-de-la-parole.hors-store.test.ts`), nommé avant de passer à la porte. LDB 48 l.667 */
const nommerLAuteurOublie = (n: Noeud): Noeud => ({ ...n, node: reecrireFlow(n.node, (f) => (f.kind !== 'effet' || f.effet.type !== 'ops' ? f
  : { ...f, effet: { ...f.effet, ops: f.effet.ops.map((o): GameOp => (o.op === 'detourneDeLAuteur' && o.connu === undefined ? { ...o, connu: 'h1' } : o)) } })) as Noeud['node'] });

/** Les branches nomment ce que le Test a jeté (`avecLaTestee`) avant de passer à la porte. LDB 23 l.203-207 */
const nommerLaTestee = (n: Noeud): Noeud => {
  const { skill } = n.node.test;
  return skill ? { ...n, node: { ...n.node, reussite: avecLaTestee(n.node.reussite, { skill }), echec: avecLaTestee(n.node.echec, { skill }) } } : n;
};

/** Ce qu'un site produit quand on le joue d'un bout à l'autre. `branchesVides` rejoue le MÊME site
 *  avec des branches neutralisées : c'est le TÉMOIN auquel la course réelle se compare. */
function jouerUnSite(n: Noeud, issue: boolean, opts?: { branchesVides?: boolean }):
{ jouee: boolean; autresAvant: string; autres: string; etat: string; lignes: number; file: boolean } {
  decor();
  // INSTANTANÉ PRIS AVANT LA PORTE : la porte des bandes ne passe par AUCUNE modale (elle rend son
  // étape, jouée ici même) — un instantané pris après elle ne mesurerait plus rien pour ces nœuds-là.
  const autresAvant = lesAutres();
  const etatAvant = consequenceSurLeSujet();
  const jAvant = lignesDeJournal();
  const { jouee, poses } = jouerParSaPorte(n, issue, !!opts?.branchesVides);
  if (!jouee) return { jouee: false, autresAvant, autres: autresAvant, etat: etatAvant, lignes: 0, file: false };
  tomberLesDes(get, poseLeMaximum);
  if (testOuvert(get())) {
    set({ pendingCascade: testAvec(get(), { roll: deDe(issue), success: verdictFixe(issue), sl: drFixe(slDe(issue)) },
      opts?.branchesVides ? { branches: { onSuccess: EMPTY_FLOW, onFailure: EMPTY_FLOW } } : {}) });
    get().jetValider('cascade');
    tomberLesDes(get, poseLeMaximum);
  }
  return {
    jouee: true,
    autresAvant,
    autres: lesAutres(poses),
    etat: consequenceSurLeSujet(),
    lignes: lignesDeJournal() - jAvant,
    file: get().pendingLogQueue.length > 0,
  };
}

describe('#1874 C0 — CLASSE : aucun nœud `test` de la donnée ne déborde sur le groupe', () => {
  // Le Test que chaque cavalier passe pour sa bête se joue au marcheur de scène, son Étape ouverte : hors de la classe
  // (`voyage-par-etapes.hors-store.test.ts`).
  const noeuds = noeudsDeTest().filter((n) => n.node.test.when?.kind !== 'beteAuTrait' && !sousUneQuantite(n) && !sousLIssueDuSoin(n) && !aCompetenceLibre(n));
  const fichiersPorteurs = [...new Set(noeuds.map((n) => n.fichier))];

  const leves: string[] = [];
  const deborde: string[] = [];
  const muets: string[] = [];
  /** Sites tenus au contrat positif (branche productive dans ce décor) — l'anti-vacuité du contrat. */
  let tenus = 0;
  /** Sites écartés par l'ORACLE : branche inerte dans ce décor, pour tout marcheur. */
  const inertes: string[] = [];
  const ouvertsParFichier = new Map<string, number>();
  const gatesFermees: string[] = [];

  surUnBancHorsTest((b) => {
    banc = b;
    for (const brut of noeuds) {
      for (const issue of [true, false]) {
        const site = `${brut.fichier} ${brut.entryId}${brut.chemin} [${issue ? 'reussite' : 'echec'}]`;
        try {
          const n = noeudDeLaPrise(nommerLaTestee(nommerLAuteurOublie(figerLeGroupeAdverse(designerLaCible(composerLAdhesion(preparerNoeudDAmputation(brut, combattantDeTest({ id: 'h3' }))))))));
          const reel = jouerUnSite(n, issue);
          if (!reel.jouee) { gatesFermees.push(site); continue; }
          ouvertsParFichier.set(n.fichier, (ouvertsParFichier.get(n.fichier) ?? 0) + 1);
          // La NUIT (porte `maladie`) touche tout le groupe (repas, contagion) : le débord se mesure alors
          // contre la MÊME nuit à branche vide, pas contre l'avant.
          const autresTemoin = porteDe(n) === 'maladie' ? jouerUnSite(n, issue, { branchesVides: true }).autres : reel.autresAvant;
          // La bourse du groupe se partage par tête : son op nomme ses bénéficiaires.
          const partage = opsDesBranches(issue ? n.node.reussite : n.node.echec).some(estOpDeLaBourseDuGroupe);
          if (reel.autres !== autresTemoin && !partage) deborde.push(site);
          if (reel.file) deborde.push(`${site} — file de journal NON drainée`);
          // CONTRAT POSITIF, CALIBRÉ PAR SITE : une branche que l'ORACLE dit productive ICI doit produire
          // par la PORTE aussi — sur l'ÉTAT du sujet, ou en DISANT quelque chose. Le journal seul ne peut pas
          // servir de témoin (la résolution du jet y écrit SA ligne pour tout nœud) : on rejoue donc le MÊME
          // site avec des branches VIDES et on compare — le témoin est ce que la branche ajoute PAR-DESSUS
          // ce jet-là. Sans ce contrat, « personne n'a bougé » suffirait à rendre la garde verte.
          if (brancheInerteIci(n, issue)) { inertes.push(site); continue; }
          tenus++;
          const temoin = jouerUnSite(n, issue, { branchesVides: true });

          if (reel.etat === temoin.etat && reel.lignes <= temoin.lignes) muets.push(site);
        } catch (e) {
          leves.push(`${site} — ${String(e).slice(0, 200)}`);
        }
      }
    }
  });

  it('aucun nœud ne LÈVE sur le chemin hors combat', () => {
    expect(leves, ['Nœuds de donnée qui LÈVENT à leur porte hors combat :', ...leves].join('\n')).toEqual([]);
  });

  it('aucune conséquence ne déborde du sujet sur le reste du groupe', () => {
    expect(deborde, ['Conséquences ÉCHAPPÉES du sujet (les 3 autres héros ont bougé) :', ...deborde].join('\n')).toEqual([]);
  });

  it('chaque branche PORTEUSE produit sa conséquence sur le sujet — aucune lâchée en silence', () => {
    expect(tenus, 'aucun site tenu au contrat positif : la garde serait verte à vide').toBeGreaterThan(100);
    expect(muets, [`Nœuds MUETS (l'oracle produit, la porte non) — ${muets.length}/${tenus} ;`,
      `branches inertes dans ce décor (hors contrat, mesurées) : ${inertes.length}`, ...muets].join('\n')).toEqual([]);
  });

  it('anti-vacuité : chaque fichier porteur a au moins un nœud RÉELLEMENT ouvert', () => {
    const vides = fichiersPorteurs.filter((f) => !ouvertsParFichier.get(f));
    expect(vides, ['Fichiers porteurs dont AUCUN nœud n’a été joué (garde verte à vide) :', ...vides,
      `gates fermées (no-op légitime) : ${gatesFermees.length}`].join('\n')).toEqual([]);
  });
});
