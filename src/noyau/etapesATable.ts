/** Les ÉTAPES à table : le jet, les deux jets dont on garde un, et la garde de leur porteur. */
import { nomDe } from '../engine/nom';
import type { IconId } from '../data/schemas/icons';
import type { Get } from './flowTypes';
import type { CascadeStep, CascadeTableDecl, CascadeTableResult, CascadeDeResult } from './pendings/cascade';
import type { PendingDeviation, PendingCritSeverity } from './pendings/critique';
import type { PendingMiscastStep, PendingMutationStep, PendingDeuxJets } from './pendings/incident';
import type { PendingCasseDArme } from './pendings/suiteDuCoup';
import type { BuiltCascadeStep } from './stepBrand';
import type { PlayerText } from '../i18n/playerText';
import { ditDeLaRangee, tableStepDef, tableStepPosee, tableStepResolved, tirageDeTable, roulerDe } from './tableDEtape';
import { tablesPosees, type FragmentDeTables, type GenreDeCascade, type PartDeTable } from './tablesPosees';
import { type EntreeDuJournal } from '../engine/journal';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { t } from '../i18n';
import { dataLabel } from '../data/schemas/dataLabel';
import { reverseRoll } from '../engine/tests';
import { battleRng } from './battleRng';
import { refusePorte, type StakeRef } from './jetMonte';
import { dieStep, type DieStepSpec } from './etapesSansTest';
import { choiceStep } from './rollSeam';
import { stepDetail } from './libellesDeJet';
import { testAuxDesTombes } from './desDeLigne';
import { type CascadeStepMeta } from './pendings/metaDEtape';

/** DÉCLARATION d'une étape à TABLE : quel tirage, pour qui. La DÉCLARATION du tirage (`table`) est
 *  celle des tables posées (`tableStepDef`, `cascade.ts`) — modificateur, plancher, dé imposé compris. */
export interface TableSpec {
  id: string;
  kind: GenreDeCascade;
  label: PlayerText;
  icon?: IconId;
  /** PORTEUR du tirage : l'arbitre route la fenêtre à son siège (un d100 subi a son sujet). Absent
   *  UNIQUEMENT sur une table de MONDE (`worldOwner`), où aucun personnage n'est concerné. */
  actorId?: string;
  /** Tirage de MONDE (#1426) — Météo d'étape, événement de bord, cargaison disponible : la table
   *  n'appartient à AUCUN personnage. L'arbitre route sa fenêtre au sentinel `WORLD_STEP_OWNER`
   *  (siège MJ s'il existe, hôte sinon), exactement comme un `worldStep`. EXCLUSIF avec `actorId` :
   *  une table a un sujet, ou elle est au monde — jamais les deux, jamais aucun des deux. */
  worldOwner?: boolean;
  table: CascadeTableDecl;
  /** ENJEU du tirage (#1117) ; il redescend à la ligne jouée (`stakeAtTableRow`, `cascade.ts`). */
  stake: StakeRef;
  /** VOIES offertes APRÈS le dé (#1426) — une étape porte une table ET un choix quand la décision se
   *  prend DEVANT le tirage qui la motive : la sévérité d'une Blessure critique se tire dans la
   *  fenêtre où le porteur choisit Dévier ou Subir. `stepInteraction` est une chaîne de PRIORITÉ :
   *  l'étape se présente en `'table'` tant que le dé n'est pas tombé, puis en `'choix'`. UNE fenêtre,
   *  jamais deux corps successifs. Même murage du texte joueur que `ChoiceSpec.options`. */
  options?: readonly { key: string; label: PlayerText; detail?: string }[];
  /** Clé retenue d'office par une résolution IMMÉDIATE — l'une des `options`. */
  defaultChoice?: string;
  /** CHARGE de l'applier « déviation » (`combat/`) quand elle est connue AU MINT (aucune table à
   *  tirer : variante Aux Armes, chemins auto-contenus). Avec une table, c'est le PLI post-dé
   *  (table `plis`) qui la pose — le Critique n'existe qu'après le tirage. */
  deviation?: PendingDeviation;
  /** CHARGE de l'applier « sévérité du Critique » (`combat/`) : de quel coup le d100 posé décide.
   *  Recopiée telle quelle — une charge n'est pas une forme : elle ne rend rien et ne change pas
   *  l'interaction de l'étape, elle est ce que l'applier LIT quand le dé est posé. */
  critSeverity?: PendingCritSeverity;
  /** CHARGE de l'applier « Imparfaite/Colère » (`combat/`) : sévérité, domaine, relance en cours. */
  incantationImparfaite?: PendingMiscastStep;
  /** CHARGE des appliers de MUTATION (`corruptionFlow`) : le porteur, l'alignement de la source, la
   *  nature déjà tirée et la table en cours — ce que l'applier LIT pour chaîner le tirage suivant. */
  mutation?: PendingMutationStep;
  /** CHARGE d'une étape de la grappe de dés d'une CASSE D'ARME (#1508 T3b-4) : la table des Incidents
   *  par Salve (`AA 79 l.44-51`) est une étape de cette grappe — même charge que ses dés en seuil. */
  casse?: PendingCasseDArme;
  meta?: CascadeStepMeta;
}

function possessionDeLEtapeATable({ actorId, worldOwner }: TableSpec): Pick<CascadeStep, 'actorId' | 'worldOwner'> {
  return worldOwner ? { worldOwner: true } : { actorId };
}

/**
 * CONSTRUCTEUR d'étape à TABLE À POSER (#1262) — le dé n'est PAS tombé : l'étape est l'interaction
 * `'table'` (`stepInteraction`), et c'est la fenêtre qui le jette (ou le pose, option « Dés fixés »).
 *
 * DEUX entrées séparées, jamais un drapeau : une table à poser et une table résolue n'ont ni les
 * mêmes champs (`result`, enjeu redescendu à la ligne jouée) ni le même cycle. Un booléen les
 * confondrait, et « résolue » sans résultat serait exprimable.
 */
export function tableStep(spec: TableSpec): BuiltCascadeStep | undefined {
  if (spec.table.result != null) {
    refusePorte(`table « ${spec.id} » (${spec.kind}) : un résultat est DÉJÀ posé sur une table à POSER `
      + '— le dé serait re-jeté par la fenêtre. Aucun tirage ouvert.');
    return undefined;
  }
  const defaut = spec.defaultChoice != null && (spec.options ?? []).some((o) => o.key === spec.defaultChoice) ? spec.defaultChoice : undefined;
  if (spec.defaultChoice != null && defaut == null) {
    refusePorte(`table « ${spec.id} » (${spec.kind}) : `
      + `\`defaultChoice\` « ${spec.defaultChoice} » hors de ses options — écarté ; une résolution immédiate s'arrête sur ce choix.`);
  }
  if (spec.options && !spec.options.length) {
    refusePorte(`table « ${spec.id} » (${spec.kind}) : \`options\` VIDE — la fenêtre serait une impasse après le dé. Aucun tirage ouvert.`);
    return undefined;
  }
  return {
    id: spec.id,
    kind: spec.kind,
    label: spec.label,
    ...(spec.icon ? { icon: spec.icon } : {}),
    ...possessionDeLEtapeATable(spec),
    table: spec.table,
    stake: spec.stake,
    ...(spec.options ? { options: spec.options.map((o) => ({ ...o })) } : {}),
    ...(defaut != null ? { defaultChoice: defaut } : {}),
    ...(spec.deviation ? { deviation: spec.deviation } : {}),
    ...(spec.critSeverity ? { critSeverity: spec.critSeverity } : {}),
    ...(spec.incantationImparfaite ? { incantationImparfaite: spec.incantationImparfaite } : {}),
    ...(spec.mutation ? { mutation: spec.mutation } : {}),
    ...(spec.casse ? { casse: spec.casse } : {}),
    ...(spec.meta ? { meta: spec.meta } : {}),
  // eslint-disable-next-line murs/marques -- #1262 : porte `tableStep` du seam — forger `BuiltCascadeStep` depuis sa spec est son corps de métier.
  } as BuiltCascadeStep;
}

/** L'étape à table `spec` dont le dé est tombé d'avance : `result`, qu'elle rapporte. ISS 12 l.33-35 */
export function tableStepDone(spec: TableSpec, result: CascadeTableResult, cat: Catalogue): BuiltCascadeStep | undefined {
  const step = tableStep(spec);
  // eslint-disable-next-line murs/marques -- #1262 : porte `tableStepDone` du seam — l'étape posée par `tableStepPosee` sort mintée par cette porte.
  return step && tableStepPosee(step, spec.table, result, cat) as BuiltCascadeStep;
}

/** Le genre de l'étape de GARDE « deux jets, en garder un » (`gardeDeDeuxJets`). MSRC 61 l.181 */
export const DEUX_JETS = 'deuxJets';

/** Les deux jets d'une garde à table, tirés au montage par la porte. */
export type DeuxJets = readonly [CascadeTableResult, CascadeTableResult];

/** Les deux jets d'une garde à dé nu, tirés au montage par la porte. CRB 021 l.141 */
export type DeuxDes = readonly [CascadeDeResult, CascadeDeResult];

/** POLITIQUE de garde : le jet que la résolution immédiate retient d'office (`defaultChoice`), par `kind` de l'étape
 *  doublée (table `politiquesDeGarde`) ; sans entrée, `plusHaut`. */
export type PolitiqueDeGarde = (get: Get, etape: TableSpec, jets: DeuxJets) => 0 | 1;

/** La garde que la règle impose, lue sur les seuls dés naturels des deux jets. */
export type GardeImposee = (get: Get, etape: unknown, jets: readonly [{ roll: number }, { roll: number }]) => 0 | 1;

/** La politique par défaut : le dé naturel le plus haut, le premier à égalité. */
export function plusHaut(_get: Get, _etape: unknown, [a, b]: readonly [{ roll: number }, { roll: number }]): 0 | 1 {
  return b.roll > a.roll ? 1 : 0;
}

/** Le dé naturel le plus bas, le premier à égalité. CRB 086 l.304 */
export function plusBas(_get: Get, _etape: unknown, [a, b]: readonly [{ roll: number }, { roll: number }]): 0 | 1 {
  return b.roll < a.roll ? 1 : 0;
}

/**
 * CONSTRUCTEUR de l'étape de GARDE (#6002) : l'étape à table ou à dé nu `etape` est DOUBLÉE. Ses deux jets sont tirés AU
 * MONTAGE par le résolveur unique (`rollTableStep` ou `roulerDe`, RNG des dés de la cascade `battleRng`, celui des pilotes de
 * `cascade.ts`), puis offerts en `choix` à `choisit` ; la politique du `kind` doublé pose le `defaultChoice` (à dé nu :
 * `plusHaut`). `inverse` : le second jet d'une table est le premier, chiffres inversés. `impose` : la garde que la règle impose au lieu du choix, l'étape née tranchée à son jet (`chosen`). L'applicateur
 * (`TABLES.appliers`) insère l'étape doublée déjà tirée au jet gardé. Un `forcedRoll` déjà présent au montage : pas de
 * garde, l'étape doublée telle quelle. MSRC 61 l.181 ; CRB 021 l.141 ; CRB 086 l.304 ; ADE II 21 l.246
 */
export function gardeDeDeuxJets(get: Get, etape: TableSpec | DieStepSpec, choisit: string, { impose, inverse = false }: { impose?: GardeImposee; inverse?: boolean } = {}): BuiltCascadeStep | undefined {
  if ('spec' in etape) {
    const pose = dieStep(etape);
    if (!pose?.de || etape.forcedRoll != null) return pose;
    const de = pose.de;
    const rng = battleRng();
    const jets: DeuxDes = [roulerDe(de, de.spec, rng), roulerDe(de, de.spec, rng)];
    return etapeDeGarde(etape, choisit, jets.map((j) => ({ label: t('step.deDeGarde', { roll: j.roll, total: j.total }) })), (impose ?? plusHaut)(get, etape, jets), { etape, jets }, !!impose);
  }
  if (etape.table.forcedRoll != null) return tableStep(etape);
  const premier = tirageDeTable(etape.table, get);
  const jets: DeuxJets = [premier, tirageDeTable(inverse ? { ...etape.table, forcedRoll: reverseRoll(premier.roll) } : etape.table, get)];
  const garde = (impose ?? tablesPosees().politiquesDeGarde[etape.kind] ?? plusHaut)(get, etape, jets);
  const def = tableStepDef(etape.table.tableId, get().catalogue);
  const options = jets.map((j): OptionDeGarde => {
    const dit = ditDeLaRangee(def, j.id, j.lines);
    return typeof dit === 'string' ? { label: t('step.jetDeGarde', { roll: j.roll, ligne: dit }) } : { label: dataLabel(String(j.roll)), rangee: dit };
  });
  return etapeDeGarde(etape, choisit, options, garde, { etape, jets }, !!impose || jets[0].id === jets[1].id);
}

/** L'option d'un des deux jets : son dé et ce que dit sa rangée, ou la fiche de Codex qui le porte. */
type OptionDeGarde = Pick<NonNullable<CascadeStep['options']>[number], 'label' | 'rangee'>;

/** L'étape de CHOIX d'une garde : les deux jets en options, `garde` par défaut, ou née tranchée quand la règle
 *  l'impose ou que les deux jets ont la même issue (`imposee`), la charge pour l'applicateur. */
function etapeDeGarde(
  etape: TableSpec | DieStepSpec, choisit: string, options: readonly OptionDeGarde[], garde: 0 | 1, deuxJets: PendingDeuxJets, imposee: boolean,
): BuiltCascadeStep | undefined {
  const choix = choiceStep({
    id: `${etape.id}-${DEUX_JETS}`,
    kind: DEUX_JETS,
    label: stepDetail(etape.label, t('step.deuxJets')),
    ...(etape.icon ? { icon: etape.icon } : {}),
    actorId: choisit,
    options: options.map((o, i) => ({ key: String(i), ...o })),
    defaultChoice: String(garde),
    deuxJets,
    ...(etape.meta?.differeLaSuite ? { meta: { differeLaSuite: true } } : {}),
  });
  // eslint-disable-next-line murs/marques -- #6968 : porte de garde du seam — la garde imposée naît tranchée (patron `monoStep` `issues`).
  return imposee && choix ? ({ ...choix, chosen: String(garde) } as BuiltCascadeStep) : choix;
}

/** Le genre de l'étape de dés d'une ligne de DR (`cascade.devancerDesDes`). EDO 21 l.25 */
export const DES_DE_LIGNE = 'desDeLigne';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [DEUX_JETS, DES_DE_LIGNE] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Rend à la séquence le Test retenu, sa ligne au total des dés. EDO 21 l.25 */
    [DES_DE_LIGNE]: (get, _set, step) => {
      const dr = step.de?.result?.total;
      // eslint-disable-next-line murs/marques -- porte du seam : le Test retenu, sorti d'un constructeur, revient à sa séquence.
      return step.testRetenu && dr !== undefined ? { insert: [testAuxDesTombes(step.testRetenu, dr, get().catalogue) as BuiltCascadeStep] } : undefined;
    },
    /** Trace les deux jets, le gardé et l'écarté, puis insère l'étape doublée DÉJÀ tirée au jet gardé, posée par le site
     *  unique de pose (`tableStepResolved`, pli post-dé compris), avec la suite qu'elle fait attendre (`differeLaSuite`). MSRC 61 l.181 */
    [DEUX_JETS]: (get, _set, step, porteur) => {
      const charge = step.deuxJets;
      const gardeAt = Number(step.chosen);
      if (!charge?.jets[gardeAt]) return;
      const nom = porteur ? nomDe(porteur) : null;
      const applique = charge.jets.map((j, i): EntreeDuJournal => ({
        sorte: 'de', nom, libelle: stepDetail(charge.etape.label, t(i === gardeAt ? 'step.jetGarde' : 'step.jetEcarte')), roll: j.roll, total: 'die' in j ? j.die : j.total,
      }));
      let suivante: BuiltCascadeStep | undefined;
      if (gardeADe(charge)) suivante = deGarde(charge.etape, charge.jets[gardeAt]);
      else {
        const pose = tableStep(charge.etape);
        // eslint-disable-next-line murs/marques -- #6968 : porte de garde du seam — l'étape mintée par `tableStep` reçoit le jet gardé tiré par la porte.
        suivante = pose && (tableStepResolved(pose, charge.etape.table, charge.jets[gardeAt], get) as BuiltCascadeStep);
      }
      if (!suivante) return { applique };
      const suite = step.meta?.apresSuite;
      if (!suivante.meta?.differeLaSuite || !suite) return { applique, insert: [suivante] };
      // eslint-disable-next-line murs/marques -- #1508 : porte de garde du seam — l'étape doublée reçoit la suite qu'elle fait attendre.
      return { applique, insert: [{ ...suivante, meta: { ...suivante.meta, apresSuite: suite } } as BuiltCascadeStep], suite: [] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;

/** La garde `charge` double-t-elle une étape à dé nu. */
const gardeADe = (charge: PendingDeuxJets): charge is Extract<PendingDeuxJets, { jets: DeuxDes }> => 'spec' in charge.etape;

/** L'étape à dé nu `etape` DÉJÀ tirée au jet gardé `garde` : la déclaration de `dieStep`, son résultat posé. CRB 021 l.141 */
function deGarde(etape: DieStepSpec, garde: CascadeDeResult): BuiltCascadeStep | undefined {
  const pose = dieStep(etape);
  // eslint-disable-next-line murs/marques -- #6968 : porte de garde du seam — l'étape mintée par `dieStep` reçoit le jet gardé tiré par la porte.
  return pose?.de ? ({ ...pose, de: { ...pose.de, result: garde } } as BuiltCascadeStep) : undefined;
}
