import type { Combatant } from './types';
import type { DiceSpec } from './dice';
import type { Formula, GameOp, OpsCtx } from './ops';
import { hullShipSize } from './coque';
import { findFallTable } from '../data/shipCriticals';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { effectTableDie, issueDeTable } from '../data/schemas/catalogue/effectTables';
import type { CatalogStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { dataLabel } from '../data/schemas/dataLabel';

/** Les ops de NAVIRE : résolues sur la seule cible `navire` d'une feuille de scène (`noyau/navireOps.ts`), inertes
 *  partout ailleurs ; seule une famille mécanique au régime `opsDuNavire` les admet (`data/schemas/grammaire/mecanique.ts`).
 *  #5663 */
const OPS_DU_NAVIRE = ['shipMorale', 'manann', 'shipCritical', 'navireMod', 'meteoImposee', 'cargaison', 'provisions', 'equipage', 'perilDeMer', 'navireHostile', 'infestation', 'combatEnMer', 'commission', 'constructeurDEscale', 'rationsDEscale'] as const satisfies readonly GameOp['op'][];
export type NomDOpDuNavire = (typeof OPS_DU_NAVIRE)[number];
export type OpDuNavire = Extract<GameOp, { op: NomDOpDuNavire }>;
export const estNomDOpDuNavire = (op: string): boolean => (OPS_DU_NAVIRE as readonly string[]).includes(op);
export const estOpDuNavire = (o: GameOp): o is OpDuNavire => estNomDOpDuNavire(o.op);

/** Une op lue par `opsJoueesEnPlace` : celle du moteur comme celle de l'auteur. */
type OpParcourue = { readonly op: string; readonly entries?: readonly { readonly ops: readonly OpParcourue[] }[]; readonly ops?: readonly OpParcourue[] };

/** Les ops qu'une feuille de scène à `on: 'navire'` joue EN PLACE, chacune à son chemin depuis `ops` : les siennes, les
 *  rangées en ligne d'un `rollTable` et les ops d'un `delayed`, récursivement. Lue par `appliquerAuNavire`
 *  (`noyau/navireOps.ts`), qui déplie et programme, et par la feuille de scène de la grammaire
 *  (`data/schemas/grammaire/mecanique.ts`), qui refuse une op de navire hors de `on: 'navire'`. #5663 */
export function opsJoueesEnPlace(ops: readonly OpParcourue[], chemin: readonly (string | number)[] = []): { op: string; chemin: (string | number)[] }[] {
  return ops.flatMap((o, i) => {
    const ici = [...chemin, i];
    const imbriquees = o.op === 'rollTable' ? (o.entries ?? []).flatMap((r, j) => opsJoueesEnPlace(r.ops, [...ici, 'entries', j, 'ops']))
      : o.op === 'delayed' ? opsJoueesEnPlace(o.ops ?? [], [...ici, 'ops'])
        : [];
    return [{ op: o.op, chemin: ici }, ...imbriquees];
  });
}

/** Les ops d'INTERMÈDE : jouées sur l'état de l'intermède en cours (`noyau/opsDuMonde.ts`), inertes dans `applyOps`. LDB 22 */
const OPS_D_INTERMEDE = ['perteDeBourse', 'revenusDIntermede', 'revenusInterdits', 'depotsDIntermede', 'activitesDIntermede', 'planquePillee', 'failliteBancaire', 'coutDActivite', 'activiteOfferte', 'modificateurDActivite', 'depotsRestreints', 'activitesDuGroupe', 'argentParEchelon', 'faveurAcquise', 'incidentDeBete', 'modificateurDuMarche'] as const satisfies readonly GameOp['op'][];
export type OpDIntermede = Extract<GameOp, { op: (typeof OPS_D_INTERMEDE)[number] }>;
export const estOpDIntermede = (o: GameOp): o is OpDIntermede => (OPS_D_INTERMEDE as readonly string[]).includes(o.op);

/** Op de la BOURSE DU GROUPE (`money` à `groupe`) : résolue une fois par la feuille de scène qui la porte
 *  (Effet `ops`, `noyau/combatEffects.ts`), inerte dans `applyOps`. */
export const estOpDeLaBourseDuGroupe = (o: GameOp): o is Extract<GameOp, { op: 'money' }> => o.op === 'money' && o.groupe !== undefined;

/** L'op des PX : jouée une fois sur les héros que vise la feuille de scène qui la porte, leurs Hommes de main compris
 *  (`noyau/opsDuMonde.ts`), inerte dans `applyOps`. LDB 75 l.11 ; CRB 101 l.17 */
export const estOpDePx = (o: GameOp): o is Extract<GameOp, { op: 'px' }> => o.op === 'px';

/** Op du PAIEMENT EN OBJETS du groupe : résolue une fois par la feuille de scène qui la porte (Effet `ops`,
 *  `noyau/combatEffects.ts`), inerte dans `applyOps`. */
export const estOpDuPaiementEnObjets = (o: GameOp): o is Extract<GameOp, { op: 'payerEnObjets' }> => o.op === 'payerEnObjets';

/** Op du MARCHÉ D'UN PORT : résolue une fois par la feuille de scène qui la porte (Effet `ops`,
 *  `noyau/combatEffects.ts`), inerte dans `applyOps`. */
export const estOpDuMarche = (o: GameOp): o is Extract<GameOp, { op: 'marcheDuPort' }> => o.op === 'marcheDuPort';
/** L'op du DIEU TIRÉ : un dé du MONDE (`demandesDeDesDuMonde`), puis ses ops sur les dévots ; inerte dans `applyOps`.
 *  CRB 046 l.9 */
export const estOpDeTirageDeDivinite = (o: GameOp): o is Extract<GameOp, { op: 'tirageDeDivinite' }> => o.op === 'tirageDeDivinite';
/** Les ops de la TENUE : jouées sur la carte, les attitudes et la faction de la compagnie du groupe de l'état
 *  (`noyau/tenueFlow.ts`), inertes dans `applyOps`. MSRC 13 l.185 ; #5473 ; #5474 */
const OPS_DE_LA_TENUE = ['changerDeTenant', 'presenceDeFaction', 'poserAttitude', 'changerDeFaction'] as const satisfies readonly GameOp['op'][];
export type OpDeLaTenue = Extract<GameOp, { op: (typeof OPS_DE_LA_TENUE)[number] }>;
export const estOpDeLaTenue = (o: GameOp): o is OpDeLaTenue => (OPS_DE_LA_TENUE as readonly string[]).includes(o.op);
/** L'op du DÉPLACEMENT : jouée sur la position de la compagnie du groupe (`noyau/lieuFlow.ts`), inerte dans `applyOps`.
 *  #5474 */
export type OpDeDeplacement = Extract<GameOp, { op: 'deplacerCompagnie' }>;
export const estOpDeDeplacement = (o: GameOp): o is OpDeDeplacement => o.op === 'deplacerCompagnie';
/** Les ops du MONDE nommées (`money` à `groupe` mis à part, champ réservé du payload) : jouées par `jouerLesOpsDuMonde`
 *  (`noyau/opsDuMonde.ts`), inertes dans `applyOps` ; seule une famille mécanique au régime `opsDuMonde` les admet
 *  (`data/schemas/grammaire/mecanique.ts`). #5650 */
const OPS_DU_MONDE = [...OPS_D_INTERMEDE, ...OPS_DE_LA_TENUE, 'px', 'payerEnObjets', 'marcheDuPort', 'tirageDeDivinite', 'deplacerCompagnie'] as const satisfies readonly GameOp['op'][];
export type NomDOpDuMonde = (typeof OPS_DU_MONDE)[number];
export const estNomDOpDuMonde = (op: string): boolean => (OPS_DU_MONDE as readonly string[]).includes(op);
/** Op du MONDE : de la bourse du groupe, du paiement en objets du groupe, du marché d'un port, de l'intermède, des PX, du
 *  dieu tiré, de la tenue ou du déplacement. */
export const estOpDuMonde = (o: GameOp): boolean => estNomDOpDuMonde(o.op) || estOpDeLaBourseDuGroupe(o);
/** L'op des ATTAQUES SUBIES : résolue une fois, sur la cible unique de la feuille de scène `ops` qui la porte ; `applyOps`
 *  la laisse inerte ; seule une famille mécanique au régime `attaquesSubies` l'admet. #5663 */
export const estNomDAttaquesSubies = (op: string): boolean => op === 'attaquesSubies';
export const estOpDAttaquesSubies = (o: GameOp): o is Extract<GameOp, { op: 'attaquesSubies' }> => estNomDAttaquesSubies(o.op);

/**
 * CLÉ d'un dé d'op (#1508) — rang de l'op dans SON tableau + champ qui le porte (`#3.hauteur`).
 * SOURCE UNIQUE de la clé, et personne ne l'écrit à la main : la DÉCLARATION de l'op (`DES_DUNE_OP`)
 * nomme ses champs, `demandesDeDes` en dérive les clés qu'elle annonce et le helper `de(…)` d'`applyOps`
 * en dérive les clés qu'il relit. Le rang suffit à l'unicité (deux ops d'un tableau ne partagent pas de
 * rang) et le champ nomme le dé, pour que l'étape ouverte dise ce qu'elle décide.
 */
export function cleDeDe(rang: number, champ: string): string {
  return `#${rang}.${champ}`;
}

interface TableDeLOp { tableId: string; mod: number; enjeu: CatalogStake }

/**
 * DÉ QU'UNE OP DEMANDE À LA PORTE (#1508) — ce que le moteur FABRIQUE pour que la couche `noyau`
 * OUVRE : quels dés (`spec`), sous quelle clé les reverser (`cle`, cf. `cleDeDe`), ce qu'ils décident
 * (`libelle`) et dans quelle unité se lit leur total (`unite` — « m », affichage pur).
 *
 * C'est la même forme qu'une déclaration d'étape à dé nu (`noyau/rollSeam.DieStepSpec`) privée de ce
 * que seul l'applier sait (le porteur, la séquence d'accueil) : le moteur ne connaît ni sièges ni
 * fenêtres, il dit le dé.
 */
export interface DemandeDe {
  cle: string;
  spec: DiceSpec;
  libelle: PlayerText;
  unite?: string;
  table?: TableDeLOp;
}

/**
 * LES DÉS que chaque op du canal déclare, PAR NOM (#1508) — la table qui donne au `champ` son type.
 * Les deux bouts du canal lisent la MÊME union : le nom demandé par le `case` se vérifie contre les
 * champs que l'op DÉCLARE, et un nom absent de la table ne compile pas.
 *
 * L'op N+1 coûte toujours UNE déclaration : une ligne ici (ses champs) et son entrée dans
 * `DES_DUNE_OP` — les deux au même endroit, impossibles à désaccorder (le registre est typé par cette
 * table, une entrée qui déclarerait un autre champ ne compile pas).
 */
interface ChampsDOp {
  fall: 'hauteur' | 'degats';
  zone: 'duree';
  rollTable: `tirage${number}`;
}

/** UN dé DÉCLARÉ par une op, avant que son rang ne lui donne sa clé — la forme AUTEUR de `DemandeDe`. */
export interface DeDeclare<C extends string = string> {
  champ: C;
  spec: DiceSpec;
  libelle: PlayerText;
  unite?: string;
  table?: TableDeLOp;
}

/** LDB 15 l.80 */
export const D10_CHUTE: DiceSpec = Object.freeze({ n: 1, sides: 10 }); // #2097

/**
 * HAUTEUR déclarée d'une chute d'op `fall` — LECTURE UNIQUE de (table × Taille de coque × station du
 * tombant), MDG 13 l.684-688. Partagée par la DÉCLARATION (qui annonce le dé) et par le `case 'fall'`
 * (qui le consomme) : une seconde lecture ferait diverger ce qui est annoncé de ce qui est lu.
 *
 * Rend la `Formula` de hauteur ET le libellé de la table. Table inconnue, coque absente, Taille non
 * couverte, station sans colonne : anomalie NOMMÉE (une chute sans hauteur n'est pas une chute).
 */
export function hauteurDeChute(o: Extract<GameOp, { op: 'fall' }>, target: Combatant, ctx: OpsCtx): { hauteur: Formula; table: string } {
  const table = findFallTable(o.hauteur.table.id);
  if (!table) throw new Error(`op « fall » : table de hauteur inconnue « ${o.hauteur.table.id} » (tablesDeChute, ship-criticals.json).`);
  const taille = ctx.hull ? hullShipSize(ctx.hull) : undefined;
  if (!taille) throw new Error(`op « fall » (« ${table.label} ») : aucune Taille de coque au contexte (ctx.hull) — la hauteur se lit par la Taille du bateau (MDG 12 l.122-129).`);
  const bande = table.bandes.find((b) => b.tailles.includes(taille));
  if (!bande) throw new Error(`op « fall » (« ${table.label} ») : aucune bande ne couvre la Taille « ${taille} ».`);
  const colonne = Object.entries(bande.hauteurs).find(([station]) => station === target.shipStation)?.[1];
  const hauteur = colonne === undefined ? undefined : structuredClone(colonne); // #2097
  if (hauteur === undefined) throw new Error(`op « fall » (« ${table.label} ») : ${target.label} n'a pas de colonne de hauteur pour la station « ${target.shipStation ?? '—'} ».`);
  return { hauteur, table: table.label };
}

type OpDeTirage = Extract<GameOp, { op: 'rollTable' }>;
type ContexteDuTirage = Pick<OpsCtx, 'sl' | 'overcastDurationSteps' | 'chosenTableRolls'>;

const tableAvecIssue = (o: OpDeTirage, cat = catalogueDuProcessus()) => {
  const table = o.table && entreeDe('effectTables', o.table.id, cat);
  const issue = table && issueDeTable(table);
  return table && issue ? { id: table.id, label: table.label, enjeu: issue.enjeu } : undefined;
};

/** Nombre de tirages de l’op, tirage de base et suppléments selon les étapes retenues. */
export function nombreDeTirages(o: OpDeTirage, ctx: ContexteDuTirage): number {
  const alloues = Math.max(0, ctx.overcastDurationSteps ?? 0);
  const choisis = Math.min(ctx.chosenTableRolls ?? alloues, alloues);
  return 1 + (o.extraRollsPerStep ? choisis * o.extraRollsPerStep : 0);
}

/** Modificateur fixe du tirage, augmenté de l’ampleur des DR négatifs si l’op le demande. */
export const modificateurDeTirage = (o: OpDeTirage, ctx: ContexteDuTirage): number =>
  (o.mod ?? 0) + (o.addNegativeSL ? Math.max(0, -(ctx.sl ?? 0)) : 0);

/** Clé partagée par la déclaration et la lecture du dé à l’indice `i`. */
export const champDuTirage = (i: number): ChampsDOp['rollTable'] => `tirage${i}`;

/**
 * DÉCLARATION UNIQUE « quels dés cette op demande à la porte » (#1508) — le registre par `op`, LU aux
 * DEUX bouts du canal : `demandesDeDes` l'énumère pour ouvrir les étapes, et le helper `de(…)`
 * d'`applyOps` le relit pour consommer ce qui est tombé. Une op qui rejoint le canal coûte UNE entrée
 * ici plus un `de(…)` à son `case` : la clé s'écrit à UN endroit, les deux bouts la dérivent.
 *
 * Une op ABSENTE d'ici tire encore ses dés sous `applyOps` : c'est la DETTE inventoriée par
 * `DES_HORS_PORTE_STOCK`, pas une classe de dé exemptée (doctrine utilisateur du 2026-09-04).
 */
const DES_DUNE_OP: { [K in keyof ChampsDOp]: (o: Extract<GameOp, { op: K }>, target: Combatant, ctx: OpsCtx) => DeDeclare<ChampsDOp[K]>[] } = {
  fall: (o, target, ctx): DeDeclare<ChampsDOp['fall']>[] => {
    const { hauteur, table } = hauteurDeChute(o, target, ctx);
    return [
      // MDG 13 l.684
      ...(typeof hauteur === 'object' && 'dice' in hauteur
        ? [{ champ: 'hauteur' as const, spec: hauteur.dice, libelle: t('op.chute.deHauteur', { table }), unite: 'm' }]
        : []),
      { champ: 'degats' as const, spec: D10_CHUTE, libelle: t('op.chute.deDegats') },
    ];
  },
  // #4202
  zone: (o): DeDeclare<ChampsDOp['zone']>[] => (typeof o.durationRounds === 'object' && 'dice' in o.durationRounds
    ? [{ champ: 'duree' as const, spec: o.durationRounds.dice, libelle: t('op.zone.deDuree'), unite: 'Rounds' }]
    : []),
  rollTable: (o, _target, ctx) => {
    const cat = ctx.catalogue ?? catalogueDuProcessus();
    const table = tableAvecIssue(o, cat);
    if (!table) return [];
    const spec = effectTableDie(table.id, cat);
    const mod = modificateurDeTirage(o, ctx);
    return Array.from({ length: nombreDeTirages(o, ctx) }, (_, i) => ({
      champ: champDuTirage(i), spec, libelle: dataLabel(table.label), table: { tableId: table.id, mod, enjeu: table.enjeu },
    }));
  },
};

/** LES DÉS qu'une op du MONDE (sans cible `Combatant`, `noyau/opsDuMonde.ts`) déclare, PAR NOM : le pendant de
 *  `ChampsDOp` pour les ops que l'état du monde joue une fois. */
interface ChampsDOpDuMonde {
  tirageDeDivinite: 'divinite';
}

/** DÉCLARATION des dés d'une op du MONDE (#1508) : même canal que `DES_DUNE_OP` (même clé `cleDeDe`, même `DemandeDe`,
 *  même porte), sans porteur — `demandesDeDesDuMonde` l'énumère pour ouvrir l'étape de dé de monde, l'op relit le dé
 *  posé. */
const DES_DUNE_OP_DU_MONDE: { [K in keyof ChampsDOpDuMonde]: (o: Extract<GameOp, { op: K }>) => DeDeclare<ChampsDOpDuMonde[K]>[] } = {
  // CRB 046 l.9
  tirageDeDivinite: (o) => [{ champ: 'divinite', spec: { n: 1, sides: o.dieux.length }, libelle: t('op.tirageDeDivinite.de') }],
};

/** DÉS QUE CES OPS DU MONDE DEMANDENT À LA PORTE (#1508) : l'énumération de `DES_DUNE_OP_DU_MONDE`, au format de
 *  `demandesDeDes`. PURE. */
export function demandesDeDesDuMonde(ops: readonly GameOp[]): DemandeDe[] {
  const decl = DES_DUNE_OP_DU_MONDE as Partial<Record<GameOp['op'], (op: GameOp) => DeDeclare[]>>;
  return ops.flatMap((o, rang) => (decl[o.op]?.(o) ?? [])
    .map((d) => ({ cle: cleDeDe(rang, d.champ), spec: d.spec, libelle: d.libelle, ...(d.unite ? { unite: d.unite } : {}) })));
}

/**
 * CETTE OP DEMANDE-T-ELLE UN DÉ À LA PORTE ? (#1508) — lecture du MÊME registre que `demandesDeDes`
 * (`DES_DUNE_OP`), donc jamais une seconde liste à tenir : une op qui rejoint le canal devient vraie
 * ici du seul fait de sa déclaration.
 *
 * PRÉDICAT PUR et TOTAL : il ne lit ni cible ni contexte, donc il ne LÈVE pas — c'est ce qui permet à
 * un appelant de DÉCIDER de son chemin (différable ou non) avant d'avoir de quoi annoncer.
 */
export function opDemandeUnDe(op: GameOp): boolean {
  return op.op === 'rollTable' ? tableAvecIssue(op) !== undefined : op.op in DES_DUNE_OP || op.op in DES_DUNE_OP_DU_MONDE;
}

/** Les dés déclarés, typés par les champs de l’op consommée. */
export function desDeclaresDe<O extends GameOp>(o: O, target: Combatant, ctx: OpsCtx): DeDeclare<ChampsDOp[Extract<O['op'], keyof ChampsDOp>]>[];
export function desDeclaresDe(o: GameOp, target: Combatant, ctx: OpsCtx): DeDeclare[] {
  const decl = (DES_DUNE_OP as Partial<Record<GameOp['op'], (op: GameOp, t: Combatant, c: OpsCtx) => DeDeclare[]>>)[o.op];
  return decl ? decl(o, target, ctx) : [];
}

/**
 * DÉS QUE CES OPS DEMANDENT À LA PORTE (#1508) — ÉNUMÉRATION PURE, ni tirage ni mutation : ce que
 * l'applier doit OUVRIR en étapes de dé avant d'appeler `applyOps`, et ce qu'il lui reversera dans
 * `ctx.des`. Le canal op → applier tient dans ce couple : le moteur FABRIQUE, `noyau` OUVRE (patron
 * `shipCritical.applyCrewHit`, qui REND son `testFlow` au lieu de le jouer).
 *
 * LÈVE sur donnée malformée (table de chute inconnue, coque absente…) AVANT qu'aucune op de la feuille
 * ne s'applique : c'est voulu, et c'est le même fail-fast que le `case` correspondant — une feuille
 * dont un dé ne peut être annoncé ne s'applique pas À MOITIÉ.
 *
 * NIVEAU 1, et l'état des autres niveaux est MESURÉ, pas supposé : une op à dé IMBRIQUÉE (rangée de
 * `rollTable`, palier de `rollThreshold`, forme d'un échelon) n'est pas énumérée et ses dés tombent
 * sous `applyOps` (`imbrique` retire `ctx.des`) ; le walker PUR `noyau/combat/flowEval.runPureFlowLines`
 * appelle `applyOps` hors de la porte. Ces deux chemins sont au solde `DES_HORS_PORTE_STOCK` (comptés
 * à l'`applyOps` de leurs appelants), qui les porte jusqu'à zéro (#1508). Une récursion ici ne les
 * couvrirait pas : elle annoncerait des dés que la branche non prise ne tire jamais.
 */
export function demandesDeDes(ops: readonly GameOp[], target: Combatant, ctx: OpsCtx): DemandeDe[] {
  return ops.flatMap((o, rang) => desDeclaresDe(o, target, ctx)
    .map((d) => ({ cle: cleDeDe(rang, d.champ), spec: d.spec, libelle: d.libelle, ...(d.unite ? { unite: d.unite } : {}), ...(d.table ? { table: d.table } : {}) })));
}
