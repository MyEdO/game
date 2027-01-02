
import type { OpsCtx } from './ops/contexte';
import { type CatalogStake, combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { type DiceSpec, type LancerUnDe, totalDuDe, appelleUnAutreDe } from './dice';
import type { PlayerText } from '../i18n/playerText';
import type { GenreDeDeuxJets } from './combatFeatures/types';
import { type ChampDuGrimoire, ecrireLeGrimoire } from './grimoire';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { CHAR_LABELS, type Combatant, type HitLocation, type ItemInstance, MAINS, type Weapon } from './types';
import { type Catalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { isUnarmed } from './items/arme';
import { estMagique, isUnbreakable, qualiteRefusee, qualiteSuperflue } from './qualities/dispatch';
import { MINUTES_PER_DAY } from './clock';
import { TIME_COST } from './timeCost';
import type { DesAuDR, Formula } from './ops/formules';
import { catalogueDu } from './catalogueDu';
import { findFallTable } from '../data/schemas/catalogue/shipCriticals';
import { hullShipSize, postesDeLaFamille } from './coque';
import { type DrsDuCtx, desTires, nombreLie, referentDuLancer, resolveFormula, slBonus } from './formule';
import { effectTableDie, findEffectTableById, issueDeTable } from '../data/schemas/catalogue/effectTables';
import { deDeTirageDe } from '../data/schemas/rangees';
import { deDivise, findTableEntry } from './tables';
import { dataLabel } from '../data/schemas/dataLabel';
import { t } from '../i18n';
import { type TableDAttache, tablesDAttacheSchema } from '../data/schemas/grammaire/valeurs/enums';
import { cibleTiree, deDeCible } from '../data/schemas/catalogue/obsessions';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { itemFromGive } from './items/don';
import { avecLaQualite, qualityInstance } from '../data/schemas/catalogue/objets';
import type { TrappingResolver } from '../data/schemas/trappings.types';
import { chargeLArme } from './items/munitions';
import { type SequelleNeuve } from './trauma';
import { dechirureFractureFicheId, traumaAvecConvalescence } from './evolutionDesTraumas';
import { bonusDe } from './characteristics';
import { degatsDeChute } from './movement';
import { mainDuBras } from './localisations';
import { armeDeLaMain } from './items/armesDuPorteur';
import { paUnParUn } from './armourBypass';
import { sauvegardeImperdable, solideSaveThreshold } from './weaponDamage';
import { DIR8_ORDER } from '../geometry/dir8';
import { deDExposition } from './passifsDePrivation';
import { exposureFailureRank } from './exposure';
import { objetsAPerdre } from './items/inventaire';
import { acquisAPerdre, acquisDesigne, desDesAcquis } from './acquisPerdus';
import { tablesDuTirage } from './traitOctroye';
import { tirerLeSort } from './lecture';
import { tableDeMutationTiree, tablesDeCiblesDe } from './corruption';
import { tableDeLaPlaie } from './regeneration';
import { mutationById, mutationTablePlayerLabel, tirerLaMutation } from '../data/schemas/catalogue/mutations';
import { garanti } from '../lib/garanti';
import { deitySkills, priestCult } from './canauxDeMagie';
import { sortsAOublier } from './sortsDuPnj';
import { deDuFacteur, etatDeLaJauge, facteurDeLaJauge, jaugeDuCatalogue, tientLaJauge } from './jauges';
import { deDuTableauDIvresse, tireLeTableau } from './drunkenness';
import { type OpABord, estOpABord, estOpDuMonde } from './famillesDOps';
import { groupMatch, groupesDe } from './groups';
import { brasPresents } from './localisationDuCoup';
import { itemCapability } from './capabilities';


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

/** Les dés tombés `des` des ops qu'un dé de clé `cle` a appelées (rangée tirée), à leurs clés dans ces ops. */
export function sousVueDesDes(des: OpsCtx['des'], cle: string): OpsCtx['des'] {
  return des && new Map([...des].flatMap(([k, v]) => (k.startsWith(`${cle}#`) ? [[k.slice(cle.length), v] as const] : [])));
}

interface TableDeLOp { tableId: string; mod: number; diviseur?: number; enjeu: CatalogStake }

/**
 * DÉ QU'UNE OP DEMANDE À LA PORTE (#1508) — ce que le moteur FABRIQUE pour que la couche `noyau`
 * OUVRE : quels dés (`spec`), sous quelle clé les reverser (`cle`, cf. `cleDeDe`), ce qu'ils décident
 * (`libelle`), dans quelle unité se lit leur total (`unite` — « m », affichage pur), et si l'auteur de l'effet le pose
 * plutôt que la cible ne le subit (`posee`).
 *
 * C'est la même forme qu'une déclaration d'étape à dé nu (`noyau/etapesSansTest.DieStepSpec`) privée de ce
 * que seul l'applier sait (le porteur, la séquence d'accueil) : le moteur ne connaît ni sièges ni
 * fenêtres, il dit le dé.
 */
export interface DemandeDe {
  cle: string;
  spec: DiceSpec;
  libelle: PlayerText;
  unite?: string;
  table?: TableDeLOp;
  posee?: true;
  auMJ?: true;
  /** Le genre de dé que sa cible peut lancer deux fois (`lanceDeuxFois`). MSRC 61 l.181 */
  deuxJets?: GenreDeDeuxJets;
  /** Le tirage tombé que sa cible garde ou relance (`DECISION_DE_RELANCE`) : une décision, aucun dé. DSLF 022 l.5 */
  decision?: string;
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
  rollTable: string;
  rollThreshold: 'jet';
  intoxicate: 'ivresse';
  reduceDiseaseDays: 'jours';
  abregerLaFracture: 'jours';
  cureCriticalWound: `regain.${number}`;
  fracturer: 'convalescence';
  wounds: 'localisation' | 'jambe';
  removeShipPoste: 'poste';
  disarm: 'main';
  detruireLObjet: 'sauvegarde';
  push: 'direction';
  echecDExposition: 'degats';
  objetPerdu: 'objet';
  perdreUnAcquis: string;
  damageArmour: `pa${number}`;
  scheduleRespawn: 'blessures';
  poserDesQualites: `cible${number}` | 'enMunitions.count';
  grantTrait: `cible${number}`;
  giveTrapping: 'cible' | 'famille' | 'niveau' | 'sort' | ChampDuGrimoire;
  rollMutation: string;
  effetDurable: `cible${number}`;
  deitySkillMod: 'competence';
  oublierLeSort: 'sort';
  jauge: 'jauge';
}

/** La Localisation du Projectile de `o` se tire-t-elle : l'op le dit, ou ni elle, ni la touche, ni le Test d'Incantation ne la donnent.
 *  LDB 46 l.104 ; LDB 13 l.137-145 */
export const tireSaLocalisation = (o: Extract<GameOp, { op: 'wounds' }>, ctx: Pick<OpsCtx, 'location' | 'jet'>): boolean =>
  !!o.localisationAuHasard || (o.localisation === undefined && ctx.location === undefined && ctx.jet === undefined);

/** L'op détruit-elle l'arme `arme`, ni naturelle, ni mains nues, ni Incassable ? DPG 34 l.85 ; LDB 62 l.260 */
export const armeADetruire = (o: Extract<GameOp, { op: 'detruireLObjet' }>, arme: Weapon, cat: Catalogue): boolean =>
  !arme.natural && !isUnarmed(arme) && !isUnbreakable(arme, cat) && (!o.magique || estMagique(arme, cat));

/** Les jambes entre lesquelles tire une op `wounds` à `apFrom: 'jambe'`. DSLF 030 l.38 */
export const JAMBES = ['jambeG', 'jambeD'] as const satisfies readonly HitLocation[];

/** Les temps d'une op `delayed`, le délai puis la durée de ce qu'elle pose, chacun en minutes par unité. */
export const TEMPS_DU_DIFFERE = [
  { champ: 'afterRounds', minutes: TIME_COST.combatRound, unite: t('jet.unite.rounds') },
  { champ: 'afterMinutes', minutes: 1, unite: t('jet.unite.minutes') }, { champ: 'afterHours', minutes: 60, unite: t('jet.unite.heures') }, { champ: 'afterDays', minutes: MINUTES_PER_DAY, unite: t('jet.unite.jours') },
  { champ: 'forRounds', minutes: TIME_COST.combatRound, unite: t('jet.unite.rounds') }, { champ: 'forMinutes', minutes: 1, unite: t('jet.unite.minutes') }, { champ: 'forHours', minutes: 60, unite: t('jet.unite.heures') }, { champ: 'forDays', minutes: MINUTES_PER_DAY, unite: t('jet.unite.jours') },
] as const;

/** Le temps `champ` d'une op `delayed` est-il son délai (sinon la durée de ce qu'elle pose) ? */
export const estUnDelai = (champ: (typeof TEMPS_DU_DIFFERE)[number]['champ']): boolean => champ.startsWith('after');

/** UN dé DÉCLARÉ par une op, avant que son rang ne lui donne sa clé — la forme AUTEUR de `DemandeDe`. */
export interface DeDeclare<C extends string = string> {
  champ: C;
  spec: DiceSpec;
  libelle: PlayerText;
  unite?: string;
  table?: TableDeLOp;
  posee?: true;
  deuxJets?: GenreDeDeuxJets;
  /** Le tirage tombé que sa cible garde ou relance (`DECISION_DE_RELANCE`) : une décision, aucun dé. DSLF 022 l.5 */
  decision?: string;
}

/**
 * HAUTEUR déclarée d'une chute d'op `fall` — LECTURE UNIQUE de (table × Taille de coque × station du
 * tombant), MDG 70 l.33-37. Partagée par la DÉCLARATION (qui annonce le dé) et par le `case 'fall'`
 * (qui le consomme) : une seconde lecture ferait diverger ce qui est annoncé de ce qui est lu.
 *
 * Rend la `Formula` de hauteur ET la référence de la table, 0 du haut d'un appui, que mesure `onPerteDAppui`. Table inconnue, coque absente, Taille non
 * couverte, station sans colonne : anomalie NOMMÉE (une chute sans hauteur n'est pas une chute).
 */
export function hauteurDeChute(o: Extract<GameOp, { op: 'fall' }>, target: Combatant, ctx: OpsCtx): { hauteur: Formula; table?: { id: string } } {
  if ('metres' in o.hauteur) return { hauteur: o.hauteur.metres };
  if ('appui' in o.hauteur) return { hauteur: 0 };
  const cat = catalogueDu(ctx);
  const table = findFallTable(o.hauteur.table.id, cat);
  if (!table) throw new Error(`op « fall » : table de hauteur inconnue « ${o.hauteur.table.id} » (tablesDeChute, tables-de-coque.json).`);
  const taille = ctx.hull ? hullShipSize(ctx.hull, cat) : undefined;
  if (!taille) throw new Error(`op « fall » (« ${table.label} ») : aucune Taille de coque au contexte (ctx.hull) — la hauteur se lit par la Taille du bateau (MDG 55 l.17-24).`);
  const bande = table.bandes.find((b) => b.sizes.includes(taille));
  if (!bande) throw new Error(`op « fall » (« ${table.label} ») : aucune bande ne couvre la Taille « ${taille} ».`);
  const colonne = Object.entries(bande.hauteurs).find(([station]) => station === target.station)?.[1];
  const hauteur = colonne === undefined ? undefined : structuredClone(colonne); // #2097
  if (hauteur === undefined) throw new Error(`op « fall » (« ${table.label} ») : ${target.label} n'a pas de colonne de hauteur pour la station « ${target.station ?? '—'} ».`);
  return { hauteur, table: { id: table.id } };
}

type OpDeTirage = Extract<GameOp, { op: 'rollTable' }>;
/** Ce qu'un tirage sur table lit du contexte de son lot d'ops. */
export type ContexteDuTirage = Pick<OpsCtx, 'issue' | 'overcastDurationSteps' | 'chosenTableRolls' | 'catalogue'>;

/** Nombre de tirages de l’op, tirage de base et suppléments selon les étapes retenues. */
function nombreDeTirages(o: OpDeTirage, ctx: ContexteDuTirage): number {
  const alloues = Math.max(0, ctx.overcastDurationSteps ?? 0);
  const choisis = Math.min(ctx.chosenTableRolls ?? alloues, alloues);
  return ('differentes' in o ? o.differentes ?? 1 : 1) + (o.extraRollsPerStep ? choisis * o.extraRollsPerStep : 0);
}

/** Modificateur fixe du tirage, augmenté du DR, ou de l’ampleur d’un DR négatif, si l’op le demande. */
const modificateurDeTirage = (o: OpDeTirage, ctx: ContexteDuTirage): number =>
  nombreLie(o.mod ?? 0) + (o.drAjoute === 'signe' ? ctx.issue?.sl ?? 0 : o.drAjoute === 'negatif' ? Math.max(0, -(ctx.issue?.sl ?? 0)) : 0);

/** Le diviseur du dé de l’op, s’il en est un (`deDivise`). ADE II 21 l.291 */
const diviseurDeTirage = (o: OpDeTirage): number | undefined => ('diviseur' in o ? o.diviseur : undefined);

/** Le tirage tombé sur la rangée `rangee` se rejoue-t-il (`relance`) ? ADE II 21 l.112 */
const seRelance = (relance: { rangees: readonly string[] }, rangee: string | undefined): boolean => rangee !== undefined && relance.rangees.includes(rangee);

/** La valeur du dé de décision d'une relance au choix (`rollTable.relance.auChoix`), qui ne roule jamais : un joueur la
 *  choisit, l'automate garde. DSLF 022 l.5 */
export const DECISION_DE_RELANCE = { garder: 1, relancer: 2 } as const;
const DE_DE_DECISION: DiceSpec = { n: 1, sides: 1 };

/** Une rangée d'une op `rollTable` : la plage de faces qui la donne, et les ops qu'elle joue. */
export type RangeeDeTirage = { id?: string; label?: string; min: number; max: number; ops: GameOp[] } & Pick<ReturnType<typeof findEffectTableById>['entries'][number], 'consequence' | 'effetVoulu'>;

/** Les rangées d'une op `rollTable` : en ligne (`entries`) ou de la table de `tables.json` (`table`). */
const rangeesDeLaTable = (o: OpDeTirage, cat: Catalogue): RangeeDeTirage[] => (o.table ? findEffectTableById(o.table.id, cat).entries : o.entries);

/** L'op `o` d'une rangée au signe contraire : l'effet qu'elle pose remplace le sien, ses modificateurs de Test inversés. VDM 19 l.22 */
const auSigneContraire = (o: GameOp): GameOp[] => (o.op === 'effetDurable' && o.passive
  ? [{ op: 'leverLEffetDurable', effet: o.effet }, { ...o, passive: o.passive.map((p) => (p.op === 'testMod' && typeof p.amount === 'number' ? { ...p, amount: -p.amount } : p)) }]
  : [o]);

/** La rangée que l'op `rollTable` joue sans dé (`rangee`). VDM 19 l.22, l.28 */
export function rangeeChoisie(o: OpDeTirage, cat: Catalogue): RangeeDeTirage | undefined {
  if (!o.table || o.rangee === undefined) return undefined;
  const rangee = rangeesDeLaTable(o, cat).find((r) => r.id === o.rangee);
  return rangee && o.inverse ? { ...rangee, ops: rangee.ops.flatMap(auSigneContraire) } : rangee;
}

/** Le dé d'une op `rollTable`. */
export const deDuTirage = (o: OpDeTirage, cat: Catalogue): DiceSpec => (o.table ? effectTableDie(o.table.id, cat) : deDeTirageDe(o));

/** La rangée `ops` pose-t-elle à l'un des `objets` une Qualité qu'il ne peut pas recevoir (`qualiteRefusee`) ? ADE II 21 l.349, l.369 */
const rangeeRefusee = (ops: readonly GameOp[], objets: readonly ItemInstance[], cat: Catalogue): boolean =>
  ops.some((o) => o.op === 'poserDesQualites' && o.qualities?.some((q) => objets.some((objet) => qualiteRefusee(objet, q.id, cat) !== null)));

/** Un dé d'une op `rollTable`, à son modificateur ; `rangee` et la face qui la donne (`rolled`) quand l'op la joue. */
type DeDuTirage = { champ: string; mod: number; decision?: RangeeDeTirage } & ({ rolled: number; rangee: RangeeDeTirage } | { rolled?: undefined; rangee?: undefined });

/** Les dés d'une op `rollTable` dans l'ordre où ils tombent, `lire` rendant la face de chacun (`undefined` : pas encore
 *  tombé, et la suite de son tirage attend). Le dé se relance tant que l'un des `objets` en jeu refuse la rangée, si une autre
 *  leur convient, puis selon la `relance` de l'op ; `decision` : le tirage que son porteur garde ou relance. VDM 21 l.75 ; EDOC 103 l.15 ;
 *  ADE II 21 l.112, l.349 ; DSLF 022 l.5 */
export function* desDuTirage(o: OpDeTirage, ctx: ContexteDuTirage, lire: (champ: string) => number | undefined, objets: readonly ItemInstance[] = []): Generator<DeDuTirage> {
  const cat = catalogueDu(ctx);
  const rangees = rangeesDeLaTable(o, cat);
  if (o.table && o.rangee !== undefined) {
    const rangee = garanti(rangeeChoisie(o, cat), o.rangee, 'rangée choisie');
    yield { champ: 'choisie', mod: 0, rolled: rangee.min, rangee };
    return;
  }
  const diviseur = diviseurDeTirage(o);
  const refusee = (r: RangeeDeTirage): boolean => rangeeRefusee(r.ops, objets, cat);
  const relancable = rangees.some((r) => !refusee(r));
  const tirees = new Set<RangeeDeTirage>();
  const dejaTiree = (r: RangeeDeTirage): boolean => 'differentes' in o && o.differentes !== undefined && tirees.size < rangees.length && tirees.has(r);
  function* jusquALaRetenue(nom: string, mod: number): Generator<DeDuTirage, Extract<DeDuTirage, { rolled: number }> | undefined> {
    for (let n = 0; ; n++) {
      const champ = n ? `${nom}r${n}` : nom;
      const rolled = lire(champ);
      if (rolled !== undefined) {
        const rangee = findTableEntry(rangees, deDivise(rolled, diviseur) + mod);
        if (!dejaTiree(rangee) && (!relancable || !refusee(rangee))) { tirees.add(rangee); return { champ, mod, rolled, rangee }; }
      }
      yield { champ, mod };
      if (rolled === undefined) return undefined;
    }
  }
  const mod = modificateurDeTirage(o, ctx);
  const relance = 'relance' in o ? o.relance : undefined;
  for (let i = 0; i < nombreDeTirages(o, ctx); i++) {
    let retenue = yield* jusquALaRetenue(`tirage${i}`, mod);
    if (retenue && relance && 'auChoix' in relance) {
      const decision = lire(`decision${i}`);
      yield { champ: `decision${i}`, mod, decision: retenue.rangee };
      if (decision !== DECISION_DE_RELANCE.garder) yield { champ: retenue.champ, mod };
      if (decision === undefined) return;
      if (decision === DECISION_DE_RELANCE.relancer) retenue = yield* jusquALaRetenue(`relance${i}`, mod);
    } else if (retenue && relance && 'rangees' in relance && seRelance(relance, retenue.rangee.id)) {
      yield { champ: retenue.champ, mod };
      retenue = yield* jusquALaRetenue(`relance${i}`, mod + relance.mod);
    }
    if (retenue) yield retenue;
  }
}

/** Les ops `ops`, chaque op `rollTable` remplacée par celles des rangées que donnent les dés tombés `des`, récursivement,
 *  et ces rangées ; ou `manque`, le premier dé à ouvrir. #1508 */
export function tablesDepliees(ops: readonly GameOp[], ctx: ContexteDuTirage, des: ReadonlyMap<string, number>, prefixe = ''): { ops: GameOp[]; rangees: RangeeDeTirage[]; manque?: undefined } | { manque: DemandeDe } {
  const cat = catalogueDu(ctx);
  const sortie: GameOp[] = [];
  const rangees: RangeeDeTirage[] = [];
  for (const [rang, o] of ops.entries()) {
    if (o.op !== 'rollTable') { sortie.push(o); continue; }
    const cleDe = (champ: string): string => prefixe + cleDeDe(rang, champ);
    for (const { champ, mod, rangee, decision } of desDuTirage(o, ctx, (c) => des.get(cleDe(c)))) {
      if (!rangee) {
        if (des.has(cleDe(champ))) continue;
        return { manque: { cle: cleDe(champ), ...demandeDuTirage(o, mod, decision, cat) } };
      }
      const dessous = tablesDepliees(rangee.ops, ctx, des, cleDe(champ));
      if (dessous.manque) return dessous;
      sortie.push(...dessous.ops);
      rangees.push(rangee, ...dessous.rangees);
    }
  }
  return { ops: sortie, rangees };
}

/** `tablesDepliees` des ops `ops`, chaque dé jeté par `lancer`. VDM 75 l.60 */
export function tablesDeplieesAuDe(ops: readonly GameOp[], ctx: ContexteDuTirage, lancer: LancerUnDe): { ops: GameOp[]; rangees: RangeeDeTirage[] } {
  const des = new Map<string, number>();
  for (;;) {
    const depliees = tablesDepliees(ops, ctx, des);
    if (!depliees.manque) return depliees;
    des.set(depliees.manque.cle, lancer(depliees.manque.spec));
  }
}

/** La formule `f` est-elle un lancer de dés ? */
const enDes = (f: Formula | undefined): f is { dice: DiceSpec } => typeof f === 'object' && 'dice' in f;

/** L'habillage du dé qui tire sur la table d'effets `id`, à son modificateur `mod` : la table et l'enjeu qu'elle déclare. */
function habillageDeLaTable(id: string, mod: number, cat: Catalogue): Pick<DeDeclare, 'libelle' | 'table'> {
  const table = findEffectTableById(id, cat);
  const enjeu = issueDeTable(table)?.stake;
  return { libelle: dataLabel(table.label), ...(enjeu ? { table: { tableId: table.id, mod, enjeu } } : {}) };
}

function habillageDuTirage(o: OpDeTirage, mod: number, cat: Catalogue): Pick<DeDeclare, 'libelle' | 'table'> {
  if (!o.table) return { libelle: t('op.tirage.de') };
  const { table, ...nu } = habillageDeLaTable(o.table.id, mod, cat);
  const diviseur = diviseurDeTirage(o);
  return table ? { ...nu, table: { ...table, ...(diviseur === undefined ? {} : { diviseur }) } } : nu;
}

/** Ce que demande un dé de l'op `o`, à son modificateur `mod` : le dé de sa table, ou de garder le tirage `decision`. */
const demandeDuTirage = (o: OpDeTirage, mod: number, decision: RangeeDeTirage | undefined, cat: Catalogue): Omit<DeDeclare, 'champ'> => (decision
  ? { spec: DE_DE_DECISION, libelle: habillageDuTirage(o, mod, cat).libelle, decision: decision.label ?? decision.id ?? '' }
  : { spec: deDuTirage(o, cat), ...habillageDuTirage(o, mod, cat) });

/** Le dé `champ` d'un tirage sur la table de Cibles `table`. */
const deDeLaCible = <C extends string>(champ: C, table: TableDAttache, cat: Catalogue): DeDeclare<C> =>
  ({ champ, spec: deDeCible(table, cat), libelle: dataLabel(libelleDeValeur(tablesDAttacheSchema, table)) });

/** Les dés des Cibles que tire l'op `o`, une par table de `tablesDuTirage`. EDOC 084 l.166, l.183 ; ADE II 21 l.118-133 */
const desDesCibles = (tables: readonly TableDAttache[], cat: Catalogue): DeDeclare<`cible${number}`>[] =>
  tables.map((table, i) => deDeLaCible(`cible${i}`, table, cat));

/** Les Cibles tombées des tables `tables`, `lire` rendant la face de chacune (`desDesCibles`). */
export const ciblesTombees = (tables: readonly TableDAttache[], lire: (champ: `cible${number}`) => number, cat: Catalogue): string[] =>
  tables.map((table, i) => cibleTiree(table, lire(`cible${i}`), cat));

/** Ce que les ops `ops` donnent et posent aux `objets` en jeu, aux dés tombés de `ctx`, objet à objet : mute `objets`.
 *  ADE II 21 l.23-36, l.349 */
function jouerSurLesObjets(ops: readonly GameOp[], ctx: OpsCtx, objets: ItemInstance[]): void {
  const cat = catalogueDu(ctx);
  let don = false;
  for (const [rang, o] of ops.entries()) {
    if (o.op === 'giveTrapping') {
      if (!don) objets.length = 0;
      objets.push(itemFromGive({ ...o, trappingId: o.objet?.id, spec: o.objet?.spec, price: undefined }, () => `don-${rang}-${objets.length}`, undefined, ctx.resolveTrapping, undefined, cat));
    } else if (o.op === 'poserDesQualites' && o.qualities && !munitionDesQualites(o, objets[0], ctx.resolveTrapping, cat)) {
      for (const objet of objets) objet.qualities = o.qualities.map(qualityInstance).filter((q) => qualiteSuperflue(objet, q, cat) === null).reduce((base, q) => avecLaQualite(base, q, cat), objet.qualities);
    } else if (o.op === 'rollTable') {
      for (const { champ, rolled, rangee } of desDuTirage(o, ctx, (c) => ctx.des?.get(cleDeDe(rang, c)), objets)) {
        if (rangee) jouerSurLesObjets(rangee.ops, { ...ctx, rolled, des: sousVueDesDes(ctx.des, cleDeDe(rang, champ)) }, objets);
      }
    }
    don = o.op === 'giveTrapping';
  }
}

/** Les `objets` en jeu (`OpsCtx.objet`) une fois les ops `avant` jouées sur `target`, qui les porte, et `ctx` qui les vise. */
function enJeuApres(avant: readonly GameOp[], target: Combatant, ctx: OpsCtx): { objets: ItemInstance[]; target: Combatant; ctx: OpsCtx } {
  const vises = [ctx.objet ?? []].flat();
  const objets = structuredClone((target.items ?? []).filter((it) => vises.includes(it.uid)));
  jouerSurLesObjets(avant, ctx, objets);
  const uids = objets.map((it) => it.uid);
  return { objets, target: { ...target, items: [...(target.items ?? []).filter((it) => !uids.includes(it.uid)), ...objets] }, ctx: { ...ctx, objet: uids } };
}

/** La munition, parmi celles que nomme l'op `o`, qui charge l'objet `arme` et porte ses Qualités à sa place. ADE II 21 l.248 */
export function munitionDesQualites(
  o: Pick<Extract<GameOp, { op: 'poserDesQualites' }>, 'enMunitions'>, arme: ItemInstance | undefined, resolveTrapping: OpsCtx['resolveTrapping'], cat: Catalogue,
): string | undefined {
  const objetDe: TrappingResolver = resolveTrapping ?? ((id) => entreeDe('trappings', id, cat));
  return arme && o.enMunitions?.objets.find((id) => chargeLArme(objetDe, { trappingId: id, subType: objetDe(id)?.subType?.id }, arme, cat));
}

/** La fracture que pose l'op, son dé de convalescence encore dû. RM 48 l.273 */
export function fractureDeLOp(o: Extract<GameOp, { op: 'fracturer' }>, target: Combatant, ctx: OpsCtx): SequelleNeuve {
  const [lieu, cat] = [ctx.location ?? 'corps', catalogueDu(ctx)];
  return traumaAvecConvalescence(dechirureFractureFicheId('fracture', o.gravite, lieu), bonusDe(target, 'endurance', undefined, cat), lieu, cat);
}

/** Les dés qu'une op déclare en propre, hors ceux de ses formules (`desDesFormules`) : `demandesDeDes` les annonce à la porte,
 *  `de(…)` d'`applyOps` les relit une fois tombés. #1508 */
const DES_DUNE_OP: { [K in keyof ChampsDOp]: (o: Extract<GameOp, { op: K }>, target: Combatant, ctx: OpsCtx, avant: readonly GameOp[], rang: number) => DeDeclare<ChampsDOp[K]>[] } = {
  fall: (o, target, ctx): DeDeclare<ChampsDOp['fall']>[] => {
    const { hauteur, table } = hauteurDeChute(o, target, ctx);
    const { de } = degatsDeChute(catalogueDu(ctx));
    return [
      // MDG 70 l.33
      ...(enDes(hauteur)
        ? [{ champ: 'hauteur' as const, spec: hauteur.dice, libelle: table === undefined ? t('op.chute.deHauteur.sansTable') : t('op.chute.deHauteur', { table: garanti(findFallTable(table.id, catalogueDu(ctx)), table.id, 'table de chute').label }), unite: 'm' }]
        : []),
      ...(de ? [{ champ: 'degats' as const, spec: de, libelle: t('op.chute.deDegats') }] : []),
    ];
  },
  // MSRC 10 l.141
  reduceDiseaseDays: (o): DeDeclare<ChampsDOp['reduceDiseaseDays']>[] => (o.dice
    ? [{ champ: 'jours' as const, spec: o.dice, libelle: t('op.maladieRaccourcie.de'), unite: t('jet.unite.jours') }]
    : []),
  // RM 48 l.35
  abregerLaFracture: (o, _target, ctx): DeDeclare<ChampsDOp['abregerLaFracture']>[] =>
    [{ champ: 'jours', spec: { ...o.dice, n: o.dice.n + slBonus(ctx, o.diceParDR) }, libelle: t('op.fractureAbregee.de'), unite: t('jet.unite.jours') }],
  // LRCC 23 l.301
  cureCriticalWound: (o, target): DeDeclare<ChampsDOp['cureCriticalWound']>[] => (o.sequelle || o.regeneration || o.count === 0 ? [] : target.caracteristiquesPerdues ?? []).flatMap(({ characteristic, regain }, rang) => (regain.soinDeCritique
    ? [{ champ: `regain.${rang}` as const, spec: regain.soinDeCritique, libelle: t('op.regainDeCaracteristique.de', { car: CHAR_LABELS[characteristic] }) }] : [])),
  // LDB 18 l.200
  fracturer: (o, target, ctx): DeDeclare<ChampsDOp['fracturer']>[] => {
    const { joursDus } = fractureDeLOp(o, target, ctx);
    return joursDus ? [{ champ: 'convalescence', spec: joursDus.de, libelle: t('op.fracture.deConvalescence'), unite: t('jet.unite.jours') }] : [];
  },
  rollThreshold: (o, _target, ctx): DeDeclare<ChampsDOp['rollThreshold']>[] => [{ champ: 'jet', spec: { n: 1, sides: o.sides }, libelle: ctx.label !== undefined ? dataLabel(ctx.label) : t('op.rollThreshold.de', { faces: o.sides }) }],
  // MDG 70 l.111
  removeShipPoste: (o, target, ctx): DeDeclare<ChampsDOp['removeShipPoste']>[] => {
    const { length } = postesDeLaFamille(target, o.familles, catalogueDu(ctx));
    return length > 1 ? [{ champ: 'poste' as const, spec: { n: 1, sides: length }, libelle: t('op.posteDeNavire.de') }] : [];
  },
  // AA 46 l.75 ; #7583
  disarm: (o, target, ctx): DeDeclare<ChampsDOp['disarm']>[] => {
    if (ctx.armeVisee || mainDuBras(o.localisation ?? ctx.location) || armeDeLaMain(target, 'main') === armeDeLaMain(target, 'secondaire')) return [];
    return [{ champ: 'main', spec: { n: 1, sides: MAINS.length }, libelle: t('op.desarmement.deMain') }];
  },
  // HEPG 42 l.35
  damageArmour: (o, target, ctx) => {
    if (o.auHasard === undefined) return [];
    const cat = catalogueDu(ctx);
    const portes = paUnParUn(target, cat).length;
    const n = Math.min(portes, resolveFormula(o.auHasard, referentDuLancer(ctx.caster ?? target, target, cat), undefined, undefined, undefined, undefined, undefined, ctx, cat));
    return Array.from({ length: n }, (_, i) => ({ champ: `pa${i}` as const, spec: { n: 1, sides: portes - i }, libelle: t('op.paDetruit.de') })).filter(({ spec }) => spec.sides > 1);
  },
  // LDB 60 l.30
  detruireLObjet: (o, _target, ctx): DeDeclare<ChampsDOp['detruireLObjet']>[] => {
    const seuil = o.vise === 'armeVisee' && ctx.armeVisee && armeADetruire(o, ctx.armeVisee, catalogueDu(ctx)) ? solideSaveThreshold(ctx.armeVisee, catalogueDu(ctx)) : null;
    return seuil !== null && !sauvegardeImperdable(seuil) ? [{ champ: 'sauvegarde' as const, spec: { n: 1, sides: 10 }, libelle: t('op.objetDetruit.de', { n: seuil }) }] : [];
  },
  // VDM 69 l.35
  push: (o) => (o.direction === 'auHasard' ? [{ champ: 'direction', spec: { n: 1, sides: DIR8_ORDER.length }, libelle: t('op.poussee.deCap') }] : []),
  // LDB 18 l.328, l.332
  echecDExposition: (o, target, ctx): DeDeclare<ChampsDOp['echecDExposition']>[] => {
    const de = o.remove ? undefined : deDExposition(exposureFailureRank(target, o.volet, catalogueDu(ctx)));
    return de ? [{ champ: 'degats' as const, spec: de, libelle: t(o.volet === 'froid' ? 'exp.labelFroid' : 'exp.labelChaleur') }] : [];
  },
  // SWC 06 l.85
  scheduleRespawn: (o, _target, ctx): DeDeclare<ChampsDOp['scheduleRespawn']>[] => {
    if (!o.blessures) return [];
    const { de: { n, sides }, desParDR = 0 } = o.blessures;
    return [{
      champ: 'blessures', spec: { n: n + slBonus(ctx, { every: 1, amount: desParDR }), sides },
      libelle: t('op.reconstitution.deBlessures'), unite: t('jet.unite.blessures'), posee: true,
    }];
  },
  // CRB 047 l.69 ; Lustria 53 l.73
  objetPerdu: (o, target, ctx) => {
    const { length } = o.tirage === 'auHasard' ? objetsAPerdre(target, o, catalogueDu(ctx)) : [];
    return length > 1 ? [{ champ: 'objet', spec: { n: 1, sides: length }, libelle: t('op.objetPerdu.de') }] : [];
  },
  // TOS 28 l.115 ; EDOC 103 l.34
  perdreUnAcquis: (o, target, ctx) => {
    if (acquisDesigne(o)) return [];
    const cat = catalogueDu(ctx);
    if (o.aDefaut && !acquisAPerdre(target, o, cat).length) return demandesDeDes([o.aDefaut], target, { ...ctx, des: undefined }).map(({ cle, ...d }) => ({ champ: `defaut${cle}`, ...d }));
    return desDesAcquis(target, o, ctx, cat).flatMap((spec, i) => (spec.sides > 1 ? [{ champ: `acquis${i}`, spec, libelle: t('op.acquisPerdu.de') }] : []));
  },
  // ADE II 21 l.248
  poserDesQualites: (o, target, ctx, avant) => {
    const cat = catalogueDu(ctx);
    const nombre = o.enMunitions?.count;
    const munitions = enDes(nombre) && !ctx.sansMunitions && munitionDesQualites(o, enJeuApres(avant, target, ctx).objets[0], ctx.resolveTrapping, cat);
    return [
      ...('target' in o ? desDesCibles(tablesDuTirage(o), cat) : []),
      ...(munitions ? [{ champ: 'enMunitions.count' as const, spec: nombre.dice, libelle: t('op.don.deNombre') }] : []),
    ];
  },
  grantTrait: (o, _target, ctx) => desDesCibles(tablesDuTirage(o), catalogueDu(ctx)),
  // ADE II 21 l.400-414 ; VDM 76 l.21-29, l.81-95
  giveTrapping: (o, _target, ctx, _avant, rang) => {
    const cat = catalogueDu(ctx);
    if (o.target) return [deDeLaCible('cible', o.target.id, cat)];
    const des: DeDeclare<ChampsDOp['giveTrapping']>[] = [];
    const { sortTire } = o;
    if (!sortTire) {
      const fiche = o.objet && (ctx.resolveTrapping?.(o.objet.id) ?? entreeDe('trappings', o.objet.id, cat));
      if (fiche) ecrireLeGrimoire({ capabilities: fiche.capabilities, trappingId: fiche.id }, (champ, spec, table) => {
        des.push({ champ, spec, ...(table === undefined ? { libelle: t('op.grimoire.de') } : habillageDeLaTable(table, 0, cat)) });
        return ctx.des?.get(cleDeDe(rang, champ));
      }, cat);
      return des;
    }
    tirerLeSort(sortTire, (champ, spec) => {
      des.push({ champ, spec, ...(champ === 'sort' ? { libelle: t('op.sortTire.de') } : habillageDeLaTable(sortTire.table.id, 0, cat)) });
      return ctx.des?.get(cleDeDe(rang, champ));
    }, cat);
    return des;
  },
  // EDOC 103 l.15 ; EDOC 084 l.166, l.183 ; LDB 19 l.76-81
  rollMutation: (o, target, ctx, _avant, rang) => {
    if (o.parmi) return [];
    const cat = catalogueDu(ctx);
    const des: DeDeclare[] = [];
    const nommee = tableDeMutationTiree(target, tableDeLaPlaie(target, o), (table, spec) => {
      des.push({ champ: table, spec, libelle: t('step.dissolution'), table: { tableId: table, mod: 0, enjeu: combatStakeRef('mutation-nature', undefined, cat) } });
      return ctx.des?.get(cleDeDe(rang, table));
    }, cat);
    const m = nommee === undefined ? undefined : tirerLaMutation(nommee, (table, spec) => {
      des.push({ champ: table, spec, libelle: mutationTablePlayerLabel(table, cat), table: { tableId: table, mod: 0, enjeu: combatStakeRef('mutation-tableau', undefined, cat) } });
      return ctx.des?.get(cleDeDe(rang, table));
    }, cat);
    return [...des, ...(m ? desDesCibles(tablesDeCiblesDe(m), cat) : [])].map((d) => ({ ...d, deuxJets: 'mutation' }));
  },
  effetDurable: (o, _target, ctx) => {
    const cat = catalogueDu(ctx);
    return o.mutation ? desDesCibles(tablesDeCiblesDe(garanti(mutationById(o.mutation.id, cat), o.mutation.id, 'mutation')), cat) : [];
  },
  deitySkillMod: (o, target, ctx) => {
    const cat = catalogueDu(ctx);
    const { length } = o.pick === 'all' ? [] : deitySkills(ctx.divinite ?? priestCult(target, cat), cat);
    return length > 1 ? [{ champ: 'competence', spec: { n: 1, sides: length }, libelle: t('op.competenceDuDieu.de') }] : [];
  },
  // EDOC 104 l.116 ; TT 11 l.80
  oublierLeSort: (o, target, ctx) => {
    const { length } = o.auHasard ? sortsAOublier(target, catalogueDu(ctx)) : [];
    return length > 1 ? [{ champ: 'sort', spec: { n: 1, sides: length }, libelle: t('op.sortOublie.de') }] : [];
  },
  // MDG 74 l.13 ; MDG 79 l.7
  jauge: (o, target, ctx, avant) => {
    const cat = catalogueDu(ctx);
    const jauge = jaugeDuCatalogue(o.jauge.id, cat);
    if (!tientLaJauge(target, jauge, cat)) return [];
    const de = (spec: DiceSpec | undefined): DeDeclare<'jauge'>[] => (spec ? [{ champ: 'jauge', spec, libelle: dataLabel(jauge.label) }] : []);
    if ('score' in o && o.score !== undefined) return [];
    if (!('facteur' in o) || o.facteur === undefined) return de(typeof o.delta === 'object' && 'sign' in o.delta && o.delta.dice.n ? o.delta.dice : undefined);
    const { id } = o.facteur;
    const dejaDit = jauge.once && avant.some((v) => v.op === 'jauge' && v.jauge.id === jauge.id && 'facteur' in v && v.facteur?.id === id);
    return dejaDit ? [] : de(deDuFacteur(etatDeLaJauge(target.jauges, jauge), jauge, facteurDeLaJauge(jauge, id)));
  },
  // LDB 13 l.137-145 ; DSLF 030 l.38
  wounds: (o, _target, ctx): DeDeclare<ChampsDOp['wounds']>[] => (o.localisationAuHasard || (o.projectile && tireSaLocalisation(o, ctx)) ? [{ champ: 'localisation' as const, spec: { n: 1, sides: 100 }, libelle: t('op.blessures.deLocalisation') }]
    : o.apFrom === 'jambe' ? [{ champ: 'jambe' as const, spec: { n: 1, sides: JAMBES.length }, libelle: t('op.blessures.deJambe') }] : []),
  // LDB 09 l.473 ; CRB 028 l.212
  intoxicate: (o, target, ctx, avant): DeDeclare<ChampsDOp['intoxicate']>[] => {
    const cat = catalogueDu(ctx);
    const verres = avant.filter((v) => v.op === 'intoxicate');
    return tireLeTableau(target, o, ctx.issue?.sl, cat, verres) ? [{ champ: 'ivresse' as const, spec: deDuTableauDIvresse(o, cat), libelle: t('op.ivresse.de') }] : [];
  },
  rollTable: (o, target, ctx, avant, rang) => {
    const cat = catalogueDu(ctx);
    const { objets, ...vu } = enJeuApres(avant, target, ctx);
    return [...desDuTirage(o, ctx, (champ) => ctx.des?.get(cleDeDe(rang, champ)), objets)].flatMap(({ champ, mod, rolled, rangee, decision }): DeDeclare[] => {
      const de = o.table && o.rangee !== undefined ? [] : [{ champ, ...demandeDuTirage(o, mod, decision, cat) }];
      if (!rangee) return de;
      const dessous = { ...vu.ctx, rolled, des: sousVueDesDes(ctx.des, cleDeDe(rang, champ)), ...(o.table && o.sansMunitions ? { sansMunitions: true as const } : {}) };
      return [...de, ...demandesDeDes(rangee.ops, vu.target, dessous).map(({ cle, ...d }) => ({ champ: `${champ}${cle}`, ...d }))];
    });
  },
};

/** L'unité que compte le dé d'un champ de temps d'op. */
export const UNITES_DE_TEMPS: Readonly<Record<string, string>> = {
  durationRounds: t('jet.unite.rounds'), rounds: t('jet.unite.rounds'), durationMinutes: t('jet.unite.minutes'), minutes: t('jet.unite.minutes'), durationHours: t('jet.unite.heures'), heures: t('jet.unite.heures'),
  durationDays: t('jet.unite.jours'), jours: t('jet.unite.jours'), durationWeeks: t('jet.unite.semaines'), semaines: t('jet.unite.semaines'),
};

type HabillageDeDe = Pick<DeDeclare, 'libelle' | 'unite' | 'posee'>;

/** Ce que décide le dé au chemin `chemin` de l'op `op` : son libellé, son unité quand le dé la compte seul (un produit ou une somme en change),
 *  et si l'auteur de l'effet le jette (`posee`). */
function habillageDuDe(op: GameOp['op'], chemin: string): HabillageDeDe {
  const [champ, ...sous] = chemin.split('.');
  const { unite, ...reste } = habillageDuChamp(op, champ);
  return sous.includes('times') || sous.includes('sum') || unite === undefined ? reste : { ...reste, unite };
}

function habillageDuChamp(op: GameOp['op'], champ: string): HabillageDeDe {
  switch (`${op}.${champ}`) {
    case 'wounds.amount': return { libelle: t('op.blessures.de'), unite: t('jet.unite.degats'), posee: true };
    case 'heal.amount': return { libelle: t('op.soin.de'), unite: t('jet.unite.blessures') }; // MSRC 10 l.115
    case 'condition.value': return { libelle: t('op.etat.dePions'), unite: t('jet.unite.pions') };
    case 'charDamage.amount': return { libelle: t('op.caracteristique.dePerte') };
    case 'amputer.unites': return { libelle: t('op.amputation.de') };
    case 'push.metres': return { libelle: t('op.poussee.de'), unite: 'm' };
    case 'giveTrapping.count': return { libelle: t('op.don.deNombre') };
    case 'money.montant': return { libelle: t('op.argent.de') };
    case 'emprisonner.terme': return { libelle: t('op.peine.de') };
    case 'navireMod.jusqua': return { libelle: t('op.differe.deDuree'), unite: t('jet.unite.jours') };
    case 'cargaison.enc': return { libelle: t('op.cargaison.deTrouvee'), unite: 'Enc' }; // MDG 79 l.83, l.89
    case 'cargaison.perdueEnc': case 'cargaison.perteAuDechargement': return { libelle: t('op.cargaison.dePerdue'), unite: 'Enc' }; // MDG 79 l.169
    case 'provisions.rations': return { libelle: t('op.provisions.deVivres'), unite: t('jet.unite.rations') };
    case 'provisions.jours': return { libelle: t('op.provisions.deVivres'), unite: t('jet.unite.jours') };
    case 'provisions.eauTonneaux': return { libelle: t('op.provisions.deEau'), unite: t('jet.unite.tonneaux') };
    case 'equipage.delta': return { libelle: t('op.equipage.de'), unite: t('jet.unite.marins') }; // MDG 79 l.164
    case 'embuscadeDeRoute.bande': return { libelle: t('op.embuscadeDeRoute.deLaBande') }; // DSLF 113 l.27
    case 'summon.count': return { libelle: t('op.invocation.deNombre'), posee: true };
    case 'zone.durationRounds': return { libelle: t('op.zone.deDuree'), unite: t('jet.unite.rounds'), posee: true }; // #4202
    case 'augmentWeapon.durationRounds': return { libelle: t('op.armeAugmentee.deDuree'), unite: t('jet.unite.rounds'), posee: true }; // ZI 47 l.43
    case 'scheduleRespawn.delayDays': return { libelle: t('op.reconstitution.deDelai'), unite: t('jet.unite.jours'), posee: true }; // Middenheim 38 p.115
    case 'scheduleRespawn.delayRounds': return { libelle: t('op.reconstitution.deDelai'), unite: t('jet.unite.rounds'), posee: true }; // SWC 06 l.85
    case 'scheduleRespawn.count': return { libelle: t('op.reconstitution.deNombre'), posee: true };
  }
  // MSRC 10 l.113 ; LDB 71 l.24
  const temps = op === 'delayed' ? TEMPS_DU_DIFFERE.find((x) => x.champ === champ) : undefined;
  if (temps) {
    return { libelle: t(estUnDelai(temps.champ) ? 'op.differe.deDelai' : 'op.differe.deDuree'), unite: temps.unite };
  }
  const unite = UNITES_DE_TEMPS[champ];
  return unite ? { libelle: t('op.differe.deDuree'), unite } : { libelle: t('op.quantite.de') };
}

type ChampsDe<O> = O extends unknown ? Extract<keyof O, string> : never;

/** Les champs dont `appliquerAuNavire` (`noyau/navireOps.ts`) résout la formule en jouant une op À BORD ; ceux qu'elle garde
 *  pour plus tard, et ceux des Flows qu'elle porte, demandent leurs dés quand ils se jouent. MDG 79 l.5-46, l.52-181 */
const FORMULES_A_BORD: { readonly [K in OpABord['op']]: readonly ChampsDe<Extract<OpABord, { op: K }>>[] } = {
  jauge: ['delta'], shipCritical: ['count'], navireMod: ['jusqua'], meteoImposee: ['jours', 'heures', 'minutes'],
  cargaison: ['perteAuDechargement', 'perdueEnc', 'enc'], provisions: ['rations', 'eauTonneaux', 'jours'], equipage: ['delta'],
  perilDeMer: [], navireHostile: [], infestation: [], combatEnMer: [], commission: ['montant'], constructeurDEscale: [], rationsDEscale: ['montant'],
};

/** Visite chaque dé des formules de l'op `o`, à son chemin depuis elle, hors ceux des ops qu'elle porte (rangées, zone,
 *  effets différés) : une op portée demande les siens quand elle se joue ; un passif d'`effetDurable`, à la pose de l'effet. `poser` met une valeur à la place du dé. #7587 */
function visiterLesDes(o: GameOp, voir: (champ: string, spec: DiceSpec | DesAuDR, poser: (valeur: number) => void) => void): void {
  const parcourir = (parent: object, chemin: readonly string[]): void => {
    for (const [cle, v] of Object.entries(parent)) {
      if (typeof v !== 'object' || v === null || ('op' in v && !(o.op === 'effetDurable' && chemin[0] === 'passive'))) continue;
      const ici = [...chemin, cle];
      if ('dice' in v && Object.keys(v).length === 1) voir(ici.join('.'), v.dice, (valeur) => { (parent as Record<string, unknown>)[cle] = valeur; });
      else parcourir(v, ici);
    }
  };
  if (!estOpABord(o)) { parcourir(o, []); return; }
  for (const champ of FORMULES_A_BORD[o.op]) {
    const formule = (o as Record<string, unknown>)[champ];
    if (typeof formule !== 'object' || formule === null) continue;
    const porte = { [champ]: formule };
    parcourir(porte, []);
    if (porte[champ] !== formule) (o as Record<string, unknown>)[champ] = porte[champ];
  }
}

/** Le champ du dé qui suit, à la relance de celui de `champ` (`DiceSpec.relanceAuMax`). */
const champDuDeSuivant = (champ: string): string => `${champ}+`;

/** Les dés des formules que l'op `o` résout sous les DR `drs`, ceux d'une somme grossis au DR (`diceParDR`). Une chute et les munitions d'une Qualité disent elles-mêmes les leurs
 *  (`DES_DUNE_OP`) ; les attaques subies se jouent hors d'elle. Un dé de l'op de `rang` qui se relance en demande un autre à
 *  chaque chute sur sa plus haute face (`des`). CRB 067 l.436 */
function desDesFormules(o: GameOp, drs: DrsDuCtx & Pick<OpsCtx, 'des'> = {}, rang = 0): DeDeclare[] {
  if (o.op === 'fall' || o.op === 'attaquesSubies') return [];
  const des: DeDeclare[] = [];
  const enPlus = o.op === 'money' ? slBonus(drs, o.diceParDR) : 0; // VDM 33 l.274
  visiterLesDes(o, (champ, ecrit) => {
    const spec = desTires(ecrit, drs);
    if (!spec || (o.op === 'poserDesQualites' && champ === 'enMunitions.count')) return;
    const habillage = habillageDuDe(o.op, champ);
    for (let suivant: string | undefined = champ; suivant !== undefined;) {
      des.push({ champ: suivant, spec: enPlus ? { ...spec, n: spec.n + enPlus } : spec, ...habillage });
      suivant = appelleUnAutreDe(spec, drs.des?.get(cleDeDe(rang, suivant)) ?? 0) ? champDuDeSuivant(suivant) : undefined;
    }
  });
  return des;
}

/** Les ops `ops`, chaque dé de formule tombé à la porte (`des`, `cleDeDe`) remplacé par sa valeur : mute `ops`. */
export function poserLesDes(ops: readonly GameOp[], des: ReadonlyMap<string, number>): void {
  ops.forEach((o, rang) => visiterLesDes(o, (champ, _spec, poser) => {
    let total: number | undefined;
    for (let suivant = champ, valeur = des.get(cleDeDe(rang, suivant)); valeur !== undefined; suivant = champDuDeSuivant(suivant), valeur = des.get(cleDeDe(rang, suivant))) total = (total ?? 0) + valeur;
    if (total !== undefined) poser(total);
  }));
}

/** Ce que rend `corps`, PUR, sur les dés `des` tombés pour l'op de rang 0 : son `rendu`, ou la demande du premier dé qui lui
 *  manque, quand l'état du monde dit seul lesquels il faut. */
export function surLesDesTombes<T>(
  des: ReadonlyMap<string, number> | undefined, corps: (tirer: (champ: string, libelle: PlayerText) => LancerUnDe) => T,
): { manque: DemandeDe } | { manque?: undefined; rendu: T } {
  const manquants: DemandeDe[] = [];
  const rendu = corps((champ, libelle) => (spec) => {
    const cle = cleDeDe(0, champ);
    const tombe = des?.get(cle);
    if (tombe === undefined) manquants.push({ cle, spec, libelle });
    return tombe ?? totalDuDe(spec, spec.n);
  });
  return manquants.length ? { manque: manquants[0] } : { rendu };
}

/** LES DÉS qu'une op du MONDE (sans cible `Combatant`, `noyau/opsDuMonde.ts`) déclare, PAR NOM : le pendant de
 *  `ChampsDOp` pour les ops que l'état du monde joue une fois. */
interface ChampsDOpDuMonde {
  tirageDeDivinite: 'divinite';
  parChance: 'chance';
}

/** DÉCLARATION des dés d'une op du MONDE (#1508) : même canal que `DES_DUNE_OP` (même clé `cleDeDe`, même `DemandeDe`,
 *  même porte), sans porteur — `demandesDeDesDuMonde` l'énumère pour ouvrir l'étape de dé de monde, l'op relit le dé
 *  posé. */
const DES_DUNE_OP_DU_MONDE: { [K in keyof ChampsDOpDuMonde]: (o: Extract<GameOp, { op: K }>) => DeDeclare<ChampsDOpDuMonde[K]>[] } = {
  // CRB 046 l.9
  tirageDeDivinite: (o) => [{ champ: 'divinite', spec: { n: 1, sides: o.dieux.length }, libelle: t('op.tirageDeDivinite.de') }],
  // Lustria 87 l.83
  parChance: (o) => [{ champ: 'chance', spec: { n: 1, sides: 100 }, libelle: t('op.parChance.de', { chance: o.chance }) }],
};

/** DÉS QUE CES OPS DU MONDE DEMANDENT À LA PORTE (#1508) : l'énumération de `DES_DUNE_OP_DU_MONDE`, puis les dés de leurs
 *  formules (`desDesFormules`), au format de `demandesDeDes`. PURE. */
export function demandesDeDesDuMonde(ops: readonly GameOp[]): DemandeDe[] {
  const decl = DES_DUNE_OP_DU_MONDE as Partial<Record<GameOp['op'], (op: GameOp) => DeDeclare[]>>;
  return ops.flatMap((o, rang) => [...(decl[o.op]?.(o) ?? []), ...desDesFormules(o, {})]
    .map((d) => ({ cle: cleDeDe(rang, d.champ), spec: d.spec, libelle: d.libelle, ...(d.unite ? { unite: d.unite } : {}) })));
}

/** L'op `o` vise-t-elle `cible` par ses Groupes (`onlyGroups`) ? */
export const viseLeGroupe = (o: { onlyGroups?: readonly string[] }, cible: Combatant, cat: Catalogue): boolean =>
  !o.onlyGroups || o.onlyGroups.some((g) => groupMatch(g, groupesDe(cible, cat), cat));

/** La clé du dé qui tire le bras visé par une liste d'ops (`OpsCtx.membreAleatoire`). CRB 038 l.160 */
const CLE_DU_MEMBRE = 'membre';

/** Le bras de `target` que visent des ops au membre tiré : le seul qu'il porte, ou celui de son dé tombé (`des`). CRB 038 l.160 */
export function brasVise(target: Combatant, des: OpsCtx['des'], cat: Catalogue): HitLocation {
  const bras = brasPresents(target, cat);
  return garanti(bras[bras.length > 1 ? garanti(des?.get(CLE_DU_MEMBRE), target.id, 'dé du bras visé') - 1 : 0], target.id, 'bras visé');
}

/** Les dés que les ops `ops` demandent à la porte sur `target`, ni tirés ni appliqués : ceux que chacune déclare
 *  (`DES_DUNE_OP`, jugée après celles qui la précèdent) et ceux de ses formules (`desDesFormules`). Une op qui ne vise pas
 *  `target` (`viseLeGroupe`) et une op du monde (`demandesDeDesDuMonde`) n'en demandent aucun ; une op portée demande les siens quand elle se joue. LÈVE sur une donnée
 *  malformée (table de chute inconnue, coque absente), avant qu'aucune op ne s'applique. #1508 ; #7587 */
export function demandesDeDes(ops: readonly GameOp[], target: Combatant, ctx: OpsCtx): DemandeDe[] {
  if (ctx.membreAleatoire) {
    const { membreAleatoire: _, ...situe } = ctx;
    const [bras, ...autres] = brasPresents(target, catalogueDu(ctx));
    const de = { cle: CLE_DU_MEMBRE, spec: { n: 1, sides: autres.length + 1 }, libelle: t('op.membreVise.de') };
    return [...(autres.length ? [de] : []), ...demandesDeDes(ops, target, { ...situe, location: bras })];
  }
  return ops.flatMap((o, rang) => (estOpDuMonde(o) || ('onlyGroups' in o && !viseLeGroupe(o, target, catalogueDu(ctx))) ? []
    : [...desDeclaresDe(o, target, ctx, ops.slice(0, rang), rang), ...desDesFormules(o, ctx, rang)]
      .map(({ champ, ...d }) => ({ cle: cleDeDe(rang, champ), ...d }))));
}

/** Une formule de l'op `o` porte-t-elle un dé, au DR ou non ? */
function porteUnDe(o: GameOp): boolean {
  let vu = false;
  if (o.op !== 'fall' && o.op !== 'attaquesSubies') visiterLesDes(o, () => { vu = true; });
  return vu;
}

/** L'op `op` demande-t-elle un dé à la porte (`demandesDeDes`) ? Jugée sans cible ni contexte : un appelant choisit son
 *  chemin avant d'avoir de quoi l'annoncer ; sous `cat`, le grimoire que donne `giveTrapping` compte. #1508 ; VDM 76 l.21-29 */
export function opDemandeUnDe(op: GameOp, cat?: Catalogue): boolean {
  switch (op.op) {
    case 'wounds': return !!op.projectile || op.localisationAuHasard !== undefined || op.apFrom === 'jambe' || porteUnDe(op);
    case 'reduceDiseaseDays': return op.dice !== undefined;
    case 'cureCriticalWound': return !op.sequelle && !op.regeneration;
    case 'objetPerdu': return op.tirage === 'auHasard';
    case 'perdreUnAcquis': return op.auHasard === true || (!acquisDesigne(op) && op.aDefaut !== undefined && opDemandeUnDe(op.aDefaut));
    case 'damageArmour': return op.auHasard !== undefined;
    case 'oublierLeSort': return op.auHasard === true;
    case 'push': return op.direction === 'auHasard' || porteUnDe(op);
    case 'deitySkillMod': return op.pick !== 'all';
    case 'effetDurable': return op.mutation !== undefined || porteUnDe(op);
    case 'poserDesQualites': case 'grantTrait': return ('target' in op && op.target !== undefined) || ('enMunitions' in op && enDes(op.enMunitions?.count)) || porteUnDe(op);
    case 'giveTrapping': return op.target !== undefined || op.sortTire !== undefined
      || (!!cat && !!op.objet && itemCapability({ capabilities: entreeDe('trappings', op.objet.id, cat)?.capabilities }, 'isGrimoire')) || porteUnDe(op);
    default: return op.op in DES_DUNE_OP || op.op in DES_DUNE_OP_DU_MONDE || porteUnDe(op);
  }
}

/** Les dés déclarés, typés par les champs de l’op consommée, jugée sur `target` après les ops `avant` de la même liste
 *  (aucune quand `target` les a déjà reçues). */
export function desDeclaresDe<O extends GameOp>(o: O, target: Combatant, ctx: OpsCtx, avant?: readonly GameOp[], rang?: number): DeDeclare<ChampsDOp[Extract<O['op'], keyof ChampsDOp>]>[];
export function desDeclaresDe(o: GameOp, target: Combatant, ctx: OpsCtx, avant: readonly GameOp[] = [], rang = 0): DeDeclare[] {
  const decl = (DES_DUNE_OP as Partial<Record<GameOp['op'], (op: GameOp, t: Combatant, c: OpsCtx, a: readonly GameOp[], rang: number) => DeDeclare[]>>)[o.op];
  return decl ? decl(o, target, ctx, avant, rang) : [];
}

/** L'op joue-t-elle l'objet que vise le sort (`SpellData.cibleObjet`) ? */
export const joueLObjetVise = (n: { op?: unknown; tirage?: unknown; quoi?: unknown; objet?: unknown; cibleObjet?: unknown; reprendre?: unknown; de?: unknown }): boolean =>
  n.op === 'reparerUnObjet' || n.op === 'prixFeint' || (n.op === 'horsDuMonde' && !n.reprendre) || ((n.op === 'poserLEtatDeLObjet' || n.op === 'transformerLObjet' || (n.op === 'prendreEnMain' && n.de !== 'sol') || (n.op === 'objetPerdu' && n.tirage === 'vise')) && n.cibleObjet === undefined && n.objet === undefined) || (n.op === 'reveler' && n.quoi === 'objet' && n.objet === undefined);
