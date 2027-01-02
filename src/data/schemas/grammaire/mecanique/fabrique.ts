import { opJaugeDe } from './opJauge';
import { PASSAGES_AU_PLUS } from '../../../../engine/tiragesDeFlow';
import { PARTICIPANTS_HORS_DU_TEST } from './tests';
import { nommerChamps, nommerNoeud, variante } from '../meta';
import { z } from 'zod';
import { estObjet } from '../../../../lib/objet.mjs';
import { tableTotale } from '../../../../lib/tableTotale';
import { proseNommee } from '../prose';
import { declarerEnfants, defDe } from '../descente';
import { listeSansCle } from '../liste-sans-cle';
import { marquerProduit } from '../interne/produits';
import { entreeDe } from '../../catalogue/catalogue';
import type { Catalogue } from '../../catalogue/catalogue';
import {
  differeesDeRangeeInertes,
  opsJoueesEnPlace,
  type OpParcourue,
  FAMILLES_DU_NAVIRE,
  FAMILLES_DU_WALKER_DE_COMBAT,
  estNomDOpDeFamille,
  estOpDeFamille,
} from '../../../../engine/famillesDOps';
import {
  DECLENCHEURS_D_ATTAQUE_GRATUITE,
  DECLENCHEURS_DE_L_ISSUE_D_UN_TEST,
  DECLENCHEURS_HORS_COMBAT,
  DECLENCHEURS_SANS_DE,
  flowHasOpADe,
  flowHasTest,
  flowPorteUneOp,
  isEffectOp,
  isFlowNode,
  seJoueAuxRoundsDeCombat,
  walkFlow,
} from '../../../../engine/flowCore';
import { flowHasFreeAttack, flowHasImpureOp, flowJeteParLAuteur, participantsHorsDeLeurTest } from '../../../../engine/marcheDuFlux';
import type { CheminDeFlow, Flow } from '../../../../engine/flowCore';
import { idDIconeSchema, enumNomme, genreDArmeSchema } from '../valeurs/enums';
import {
  formuleNommee,
  formulaSchema,
  formulaSinSchema,
  formuleLieeSchema,
  formuleAuDRSchema,
  formuleSansTirageSchema,
  messageDeTermeDeJet,
  termeDeJet,
} from '../valeurs/formules';
import { periodeDHorlogeSchema } from '../valeurs/durees';
import { perSLSchema } from '../valeurs/plages';
import { charKeySchema } from '../valeurs/profil';
import { idDe, marquerOpAtteinte, ref, refs, relireChargeSansReperes } from '../ref';
import { raffinementDeCatalogue } from '../raffinement';
import { CIBLE_D_APPARTENANCE } from '../sousListes';
import type { AuPeche } from './familles';
import type { RegimeDuChamp, SchemaDuPayload, GameOp, GameOpDeSceneAuteur } from './typesDesOps';
import type { OPS_AU_REGIME_DU_NAVIRE, DeclarationsDOps, construire } from './declarationsRecursives';
import type { PayloadDeclare, CleRefusee, CoutDuChoix } from './valeursDOp';
import type { Regimes, ClasseRestreinte, SortieDesOps, CHOIX_DE_LA_CIBLE, PAR_ADVERSAIRE_ENGAGE, REPETITIONS, REPARTITIONS } from './regimes';
import { cibleObjetSchema, diagnosticsDeCharge, prixDuChoixSchema, deSaReserve, formuleParDRSchema } from './valeursDOp';
import {
  OPS_A_CHEMIN_RESTREINT,
  CLASSES_RESTREINTES,
  DUREE_DE_LA_SOURCE,
  refusSansDuree,
  MALADIE_DU_SYMPTOME,
  attendSaMaladie,
  QUANTITES,
  TEMOINS_DE_L_EVENEMENT,
} from './regimes';
import { conditionSchema } from './conditions';
import { noeudDeTest } from './tests';
import type { LienRecursif, Condition, cibleDeFeuilleSchema } from './conditions';
import { effectTargetingSchema, effectTriggerSchema, natureDEntreeSchema } from './declencheurs';
import { type rollTableDe } from './opsPorteuses';
import { enTexte } from '../../../../lib/enTexte';

/** La feuille `noeud` d'un payload au dialecte du Péché : `formulaSchema` (facultative ou non) devient `formulaSinSchema`. */
export const feuilleAuPeche = (noeud: z.ZodType): z.ZodType =>
  noeud === formulaSchema ? formulaSinSchema
    : noeud instanceof z.ZodOptional && noeud.unwrap() === formulaSchema ? formulaSinSchema.optional()
      : noeud;

/** Le payload construit `noeud` de l'op `op` au dialecte du Péché : un CLONE (méta, contrôles et message d'union hérités)
 *  dont les feuilles de formule de premier niveau passent par `feuilleAuPeche`. Sans feuille de formule, il ressort identique. */
export function payloadAuPeche<S extends z.ZodType>(noeud: S, op: string): z.ZodType<AuPeche<z.output<S>>>;
export function payloadAuPeche(noeud: z.ZodType, op: string): z.ZodType {
  if (noeud instanceof z.ZodObject) {
    const shape: z.ZodRawShape = Object.fromEntries(Object.entries(noeud.shape).map(([champ, v]) => [champ, feuilleAuPeche(v)]));
    if (Object.entries(shape).every(([champ, v]) => v === noeud.shape[champ])) return noeud;
    return marquerProduit(noeud.clone(z.util.mergeDefs({ ...defDe(noeud) }, { shape }), { parent: true }), 'payloadsDe', op);
  }
  if (noeud instanceof z.ZodUnion) {
    const options = noeud.options.map((o) => (o instanceof z.ZodType ? payloadAuPeche(o, op) : o));
    if (options.every((o, i) => o === noeud.options[i])) return noeud;
    return marquerProduit(noeud.clone(z.util.mergeDefs({ ...defDe(noeud) }, { options }), { parent: true }), 'payloadsDe', op);
  }
  return noeud;
}

type SchemaAuRegime<O extends string, D, R> =
  'peche' extends RegimeDuChamp<R, 'formule'>
    ? z.ZodType<AuPeche<z.output<SchemaDuPayload<O, D, R>>>>
    : SchemaDuPayload<O, D, R>;

/** La déclaration de l'op `K` au régime `R` : celle d'une liste jouée en place sous une feuille du navire quand `R` admet
 *  les ops de navire (`OPS_AU_REGIME_DU_NAVIRE`), et d'abord celle du `rollTable` dont `R` ouvre les rangées à la
 *  téléportation ou, au navire, aux ops du walker (`CLASSES_DES_RANGEES`). */
export type DeclarationAuRegime<K, D, R> = K extends keyof typeof OPS_AU_REGIME_DU_NAVIRE
  ? ([K, 'admis'] extends ['rollTable', RegimeDuChamp<R, 'teleportations'>] ? ReturnType<typeof rollTableDe<GameOp>>
    : 'admis' extends RegimeDuChamp<R, 'opsDuNavire'>
      ? ([K, 'admis'] extends ['rollTable', RegimeDuChamp<R, 'opsDuWalkerDeCombat'>] ? ReturnType<typeof rollTableDe<GameOpDeSceneAuteur>> : (typeof OPS_AU_REGIME_DU_NAVIRE)[K])
      : D)
  : D;
export type CatalogueDePayloads<D, R> = { [K in keyof D & string]: SchemaAuRegime<K, DeclarationAuRegime<K, D[K], R>, R> };

/** Les quantités qu'une op exécutée résout à la pose et qu'un passif porte déjà en nombre, comme `moveMod`
 *  (`modDeMouvementPassifSchema`). LDB 46 l.122 ; LRCC 23 l.465 ; VDM 45 l.108 */
export const QUANTITES_FIGEES = {
  testMod: { amount: z.number() },
  charMod: { mod: z.number() },
  grantTalent: { enPlus: z.number().int().min(1) },
  light: { radiusM: z.number().min(1) },
  altitude: { m: z.number().min(0) },
} as const;
export type OpAQuantiteFigee = keyof typeof QUANTITES_FIGEES;
export const OPS_A_QUANTITE_FIGEE = ['testMod', 'charMod', 'grantTalent', 'light', 'altitude'] as const satisfies readonly OpAQuantiteFigee[];

/** Le payload construit `noeud` de l'op `op` tel que le porte une liste passive : un CLONE (`payloadAuPeche`) dont les
 *  quantités sont des nombres (`QUANTITES_FIGEES`). */
export function payloadFige<T extends z.ZodType>(noeud: T, op: OpAQuantiteFigee): T {
  if (!(noeud instanceof z.ZodObject)) return noeud;
  const figees: Readonly<Record<string, z.ZodType>> = QUANTITES_FIGEES[op];
  const shape: z.ZodRawShape = Object.fromEntries(Object.entries(noeud.shape).map(([champ, v]) =>
    [champ, !figees[champ] ? v : v instanceof z.ZodOptional ? figees[champ].optional() : figees[champ]]));
  return marquerProduit(noeud.clone(z.util.mergeDefs({ ...defDe(noeud) }, { shape }), { parent: true }), 'payloadsDe', op);
}

/** Construit la charge stricte à partir de la forme et des métas sélectionnées dans la même déclaration. */
export function payloadStrict(
  declaration: PayloadDeclare,
  op: keyof DeclarationsDOps,
  shape: z.ZodRawShape,
  reservesAdmises: Readonly<Record<string, z.ZodType>>,
) {
  const meta = tableTotale(Object.keys(shape), (champ) => declaration.meta[champ]);
  return marquerProduit(nommerChamps(z.strictObject(shape).check(...(declaration.affinage ? [declaration.affinage] : [])), meta), 'payloadsDe', op, reservesAdmises);
}
export const REGIMES_D_UNE_RANGEE_DU_NAVIRE = { opsDuNavire: 'admis', critiquesDeCoque: 'admis', meteos: 'admis', opsDifferees: 'admis' } as const satisfies Regimes;

/** L'op `jauge` d'une famille au régime `quantites` : `controlerLaJaugeDeLEffet` y juge le porteur. EW 18 l.9 */
export const JAUGE_DE_L_EFFET = opJaugeDe();
/** Les classes d'ops qu'un crochet d'`applyOps` joue d'une rangée en ligne comme de la feuille qui la porte. EDOC 104 l.52 */
export const CLASSES_DES_RANGEES = ['opsDuWalkerDeCombat', 'poussees', 'teleportations'] as const satisfies readonly ClasseRestreinte[];

/** Remplace le diagnostic de la clé réservée et garde les autres clés du même rejet. */
function nommerCleRefusee(issue: z.core.$ZodIssue, refus: CleRefusee): z.core.$ZodIssue[] {
  if (issue.code !== 'unrecognized_keys' || issue.path.length || !issue.keys.includes(refus.cle)) return [issue];
  const auChamp: z.core.$ZodIssue = { code: 'custom', path: [refus.cle], message: refus.message };
  const cles = issue.keys.filter(cle => cle !== refus.cle);
  return cles.length ? [auChamp, { ...issue, keys: cles, message: `Clés non reconnues : « ${cles.join(' », « ')} ».` }] : [auChamp];
}

/** Une table référencée (`rollTable`, `tables.json`) que tire une op de ce conteneur ne porte, à aucune profondeur de ses
 *  rangées, une op d'une classe restreinte que `refusee` nomme : elle y serait aussi inerte qu'écrite en place. #5698 */
const tablesJoueesSans = (refusee: (op: string) => ClasseRestreinte | undefined) => raffinementDeCatalogue<unknown>((lire) => {
  const catalogue = lire.catalogueLu('table');
  return (o, ctx) => {
    if (!estObjet(o) || o.op !== 'rollTable' || !estObjet(o.table) || typeof o.table.id !== 'string') return;
    for (const { op } of opsDeLaTable(o.table.id, catalogue())) {
      const classe = refusee(op);
      if (!classe) continue;
      ctx.addIssue({
        code: 'custom', path: ['table', 'id'],
        message: `« rollTable » : la table « ${o.table.id} » porte « ${op} », ${OPS_A_CHEMIN_RESTREINT[classe].genre} : ce conteneur ne la joue pas.`,
      });
      return;
    }
  };
});

/** Les ops des rangées de la table `id` (`tables.json`) et, à toute profondeur, de celles qu'elles tirent ou portent en
 *  ligne (rangées, seuils, lot différé), chaque table une fois. */
function opsDeLaTable(id: string, cat: Catalogue, vues = new Set<string>()): readonly { readonly op: string }[] {
  if (vues.has(id)) return [];
  vues.add(id);
  const deployer = (ops: readonly OpParcourue[]): readonly OpParcourue[] => ops.flatMap((o) => [
    o, ...deployer([...(o.entries ?? []), ...(o.seuils ?? [])].flatMap((r) => r.ops)), ...deployer(o.ops ?? []),
    ...(o.op === 'rollTable' && typeof o.table === 'object' ? opsDeLaTable(o.table.id, cat, vues) : []),
  ]);
  return deployer((entreeDe('effectTables', id, cat)?.entries ?? []).flatMap((r) => r.ops));
}

/** L'union des ops de `charges` ; une op d'une classe à chemin restreint que `refusee` nomme n'y est ni offerte ni
 *  admise : elle est refusée nommément. #5650 #5663 */
export function unionDesOps<D extends Readonly<Record<string, z.ZodType>>, R extends Regimes>(
  charges: D,
  regimes: R,
  groupe?: {
    particulieres: readonly (keyof D & string)[];
    schema: z.ZodType;
    lire: (v: unknown, ctx: z.RefinementCtx) => unknown;
  },
) {
  const refusee = (op: string) => CLASSES_RESTREINTES.find((classe) => regimes[classe] !== 'admis' && estNomDOpDeFamille(op, ...OPS_A_CHEMIN_RESTREINT[classe].familles));
  const tablesJouees = z.unknown().check(tablesJoueesSans(refusee));
  const chargeDe = (v: unknown): D[keyof D] | undefined =>
    estObjet(v) && typeof v.op === 'string' && Object.prototype.hasOwnProperty.call(charges, v.op) ? charges[v.op as keyof D] : undefined;
  const partagee = (v: unknown) => groupe !== undefined && estObjet(v) && !groupe.particulieres.some(op => op === v.op);
  // Une op refusée sort avant toute charge : la sortie est celle des charges admises (`SortieDesOps`).
  const lire = (v: unknown, ctx: z.RefinementCtx): SortieDesOps<D, R> => {
    const classe = estObjet(v) && typeof v.op === 'string' ? refusee(v.op) : undefined;
    if (classe) {
      marquerOpAtteinte(ctx);
      ctx.addIssue({ code: 'custom', path: ['op'], message: `« ${String((v as { op: string }).op)} » est ${OPS_A_CHEMIN_RESTREINT[classe].genre} : ce conteneur ne la joue pas.` });
      return z.NEVER;
    }
    const charge = chargeDe(v);
    // Le même contexte garde les repères et la charge pour l'ouvreur de portée englobant.
    if (charge && groupe && partagee(v)) return groupe.lire(v, ctx) as SortieDesOps<D, R>;
    marquerOpAtteinte(ctx);
    if (!charge) {
      ctx.addIssue({
        code: 'custom',
        path: ['op'],
        message: estObjet(v) && typeof v.op === 'string' ? `GameOp « ${v.op} » : op inconnue de OP_DEFS.` : 'Une opération porte un nom « op ».',
      });
      return z.NEVER;
    }
    const res = charge.safeParse(v);
    if (res.success) {
      const sansDuree = regimes[DUREE_DE_LA_SOURCE] === 'admis' ? undefined : refusSansDuree(v);
      if (sansDuree) ctx.addIssue({ code: 'custom', message: sansDuree });
      if (regimes[MALADIE_DU_SYMPTOME] !== 'admis' && attendSaMaladie(v)) ctx.addIssue({ code: 'custom', path: ['disease'], message: 'GameOp « contractDisease » : hors du symptôme d’une maladie, l’op nomme la maladie qu’elle prolonge.' });
      if (estObjet(v) && v.op === 'rollTable' && estObjet(v.table)) for (const { path, message } of tablesJouees.safeParse(v).error?.issues ?? []) ctx.addIssue({ code: 'custom', path, message });
      return res.data as SortieDesOps<D, R>;
    }
    const relue = relireChargeSansReperes(charge, v, res.error.issues);
    if (relue?.success) {
      for (const issue of res.error.issues) ctx.addIssue({ ...issue, continue: true });
      return relue.data as SortieDesOps<D, R>;
    }
    const op = estObjet(v) ? v.op : undefined;
    const diagnostics = diagnosticsDeCharge.get(charge);
    const branche = diagnostics?.branche?.(v);
    // Une branche certaine révèle ses chemins même si zod a interrompu les deux branches.
    const issues = (relue?.error ?? res.error).issues.flatMap((issue) =>
      branche !== undefined && issue.code === 'invalid_union' && issue.path.length === 0
        ? issue.errors[branche] ?? [issue]
        : [issue]);
    const refus = diagnostics?.cleRefusee?.(v);
    for (const issue of refus ? issues.flatMap(i => nommerCleRefusee(i, refus)) : issues)
      ctx.addIssue({ ...issue, message: `GameOp « ${enTexte(op)} » : ${issue.message}` });
    return z.NEVER;
  };
  const union = marquerProduit(z.transform(lire), 'construire', 'gameOp');
  // Le groupe effectue le même parse au même point de la donnée ; seul `^op` nomme sa charge.
  const enfants = groupe ? [
    { noeud: groupe.schema, segment: '' },
    ...groupe.particulieres.map(op => ({ noeud: charges[op], segment: '^' + op })),
  ] : Object.entries(charges).filter(([op]) => !refusee(op)).map(([op, noeud]) => ({ noeud, segment: '^' + op }));
  declarerEnfants(union, enfants, valeur => {
    const charge = chargeDe(valeur);
    return charge && (!groupe || !partagee(valeur)) ? [charge] : [];
  }, 'payloads-op');
  return { schema: union, lire };
}

/**
 * Une attaque gratuite est le DERNIER geste de son Flow d'effet déclenché (#4011, `runCombatFlow`,
 * `noyau/combat/triggeredTest.ts`) : refuse une op `grantFreeAttack` suivie d'une op dans sa feuille, et une
 * étape de `sequence` qui en porte une (`flowHasFreeAttack`, à quelque profondeur de branche) suivie d'une étape.
 */
function refuserLaGratuiteNonTerminale(flow: Flow<unknown>, ctx: z.RefinementCtx): void {
  walkFlow(flow, (noeud, chemin) => {
    if (noeud.kind === 'effet' && isEffectOp(noeud.effet)) {
      const { ops } = noeud.effet;
      ops.forEach((o, i) => {
        if (o.op === 'grantFreeAttack' && i < ops.length - 1) {
          ctx.addIssue({ code: 'custom', path: [...chemin, 'effet', 'ops', i], message: 'attaque gratuite suivie d’une opération : « grantFreeAttack » est la DERNIÈRE opération de sa feuille.' });
        }
      });
    } else if (noeud.kind === 'sequence') {
      noeud.etapes.forEach((e, i) => {
        if (i < noeud.etapes.length - 1 && flowHasFreeAttack(e)) {
          ctx.addIssue({ code: 'custom', path: [...chemin, 'etapes', i], message: 'attaque gratuite suivie d’une étape : l’étape qui accorde « grantFreeAttack » est la DERNIÈRE de sa séquence.' });
        }
      });
    }
  });
}

/** Une frappe sur le jet de l'auteur (`surLeJetDeLAuteur`) et un `oups` lisent un jet : ils se tiennent sous la réussite, ou
 *  l'échec, d'un Test qu'il jette (`FlowTest.jeteur`). HEPG 30 */
function refuserLaFrappeSansJet(flow: Flow<unknown>, ctx: z.RefinementCtx): void {
  const jetes: CheminDeFlow[] = [];
  const manques: CheminDeFlow[] = [];
  const sous = (branches: readonly CheminDeFlow[], chemin: CheminDeFlow): boolean => branches.some((b) => b.every((cle, k) => chemin[k] === cle));
  walkFlow(flow, (noeud, chemin) => {
    if (noeud.kind === 'test' && noeud.test.jeteur) { jetes.push([...chemin, 'reussite']); manques.push([...chemin, 'echec']); }
    if (noeud.kind !== 'effet' || !isEffectOp(noeud.effet)) return;
    noeud.effet.ops.forEach((o, i) => {
      if (o.op === 'grantFreeAttack' && o.surLeJetDeLAuteur && !sous(jetes, chemin))
        ctx.addIssue({ code: 'custom', path: [...chemin, 'effet', 'ops', i, 'surLeJetDeLAuteur'], message: 'frappe sur le jet de l’auteur hors de la réussite d’un Test qu’il jette (`jeteur`).' });
      if (o.op === 'oups' && !sous(manques, chemin))
        ctx.addIssue({ code: 'custom', path: [...chemin, 'effet', 'ops', i], message: '« oups » hors de l’échec d’un Test que l’auteur jette (`jeteur`).' });
    });
  });
}

/** Hors sort, la zone porte sa durée et, en disque, son rayon (`crochetDeZone`, `noyau/combat/coup.ts`). #4202 #5676 */
export function refuserLaZoneSansTerme(ops: readonly { op: string; durationRounds?: unknown; shape?: unknown; radiusM?: unknown; vortex?: unknown }[], chemin: readonly PropertyKey[], ctx: z.RefinementCtx): void {
  ops.forEach((zone, i) => {
    if (zone.op !== 'zone') return;
    if (zone.vortex)
      ctx.addIssue({ code: 'custom', path: [...chemin, i, 'vortex'], message: 'un vortex touche avec les effets de son sort : hors sort, une zone n’en a pas.' });
    if (zone.durationRounds === undefined)
      ctx.addIssue({ code: 'custom', path: [...chemin, i], message: 'op « zone » hors sort sans « durationRounds » : la zone porte sa durée.' });
    if (zone.shape === 'disc' && zone.radiusM === undefined)
      ctx.addIssue({ code: 'custom', path: [...chemin, i], message: 'op « zone » hors sort en disque sans « radiusM » : aucune Zone d’Effet ne le donne.' });
  });
}
function refuserLaZoneIncomplete(flow: Flow<unknown>, ctx: z.RefinementCtx): void {
  walkFlow(flow, (noeud, chemin) => { if (noeud.kind === 'effet' && isEffectOp(noeud.effet)) refuserLaZoneSansTerme(noeud.effet.ops, [...chemin, 'effet', 'ops'], ctx); });
}

/** Chaque option d'un `choix` a son id. La dernière est celle qui se joue quand les autres se ferment ou se refusent
 *  (`optionDOffice`, `engine/flowCore.ts`) : elle reste toujours ouverte. */
function refuserLesOptions(options: { id: string; parmi?: SourceDOptions; when?: unknown; cout?: unknown; price?: unknown }[], ctx: z.RefinementCtx): void {
  if (options.length < 2 && !options[0]?.parmi) ctx.addIssue({ code: 'custom', message: 'un choix offre au moins deux options.' });
  options.forEach(({ id }, i) => {
    if (options.findIndex((o) => o.id === id) !== i) ctx.addIssue({ code: 'custom', path: [i, 'id'], message: `« ${id} » dupliqué : l’id identifie l’option dans son choix, il y est unique.` });
  });
  const derniere = options.length - 1;
  const fermante = (['when', 'cout', 'price'] as const).find((cle) => options[derniere]?.[cle] !== undefined);
  const source = options[derniere]?.parmi?.de;
  if (source === 'objetsPerdus') ctx.addIssue({ code: 'custom', path: [derniere, 'parmi'], message: 'la dernière option d’un choix se joue quand les autres se ferment : le groupe peut n’avoir rien perdu.' });
  if (source === 'personnesConnues') ctx.addIssue({ code: 'custom', path: [derniere, 'parmi'], message: 'la dernière option d’un choix se joue quand les autres se ferment : le groupe peut ne connaître personne de tel.' });
  if (source === 'creatures') ctx.addIssue({ code: 'custom', path: [derniere, 'parmi'], message: 'la dernière option d’un choix se joue quand les autres se ferment : aucune telle créature n’est peut-être là.' });
  if (source === 'lieuxAuPhenomene') ctx.addIssue({ code: 'custom', path: [derniere, 'parmi'], message: 'la dernière option d’un choix se joue quand les autres se ferment : la carte peut n’avoir aucun tel lieu.' });
  if (source === 'navireDuGroupe') ctx.addIssue({ code: 'custom', path: [derniere, 'parmi'], message: 'la dernière option d’un choix se joue quand les autres se ferment : le groupe peut n’avoir aucun navire.' });
  if (options[derniere]?.parmi?.de === 'rangees' && options[derniere].parmi.portees) ctx.addIssue({ code: 'custom', path: [derniere, 'parmi'], message: 'la dernière option d’un choix se joue quand les autres se ferment : la cible peut ne porter aucune de ces rangées.' });
  if (source === 'objetsPoses') ctx.addIssue({ code: 'custom', path: [derniere, 'parmi'], message: 'la dernière option d’un choix se joue quand les autres se ferment : rien n’est peut-être posé à portée de main.' });
  if (source === 'objetsDeLaCible') ctx.addIssue({ code: 'custom', path: [derniere, 'parmi'], message: 'la dernière option d’un choix se joue quand les autres se ferment : une cible peut n’avoir aucun tel objet.' });
  if (source === 'defauts') ctx.addIssue({ code: 'custom', path: [derniere, 'parmi'], message: 'la dernière option d’un choix se joue quand les autres se ferment : une arme peut n’avoir aucun Défaut.' });
  if (fermante) ctx.addIssue({ code: 'custom', path: [derniere, fermante], message: 'la dernière option d’un choix se joue quand les autres se ferment : sans condition, coût ni prix.' });
}

/** Le livre des Atouts et des Défauts qu'une option propose : ceux d'une arme, ou de tout objet. LDB 60 ; LDB 62 */
const sousTypeDOptionSchema = enumNomme({ arme: 'd’arme', objet: 'd’objet' });
/** Les créatures d'un Groupe : ses fiches du bestiaire, ou celles que le lanceur a devant lui (`presentes`), à `rangeM` mètres au plus. VDM 12 l.205-278, l.348-364 */
export const creaturesDuGroupeSchema = nommerChamps(z.strictObject({
  de: z.literal('creatures'), groupe: ref('groupe'), presentes: z.literal(true).optional(), rangeM: formuleSansTirageSchema.optional(),
}).refine((c) => c.rangeM === undefined || c.presentes, { path: ['rangeM'], message: 'une distance ne se mesure qu’à une créature présente (« presentes »).' }), {
  de: { label: 'source' }, groupe: { label: 'Groupe' }, presentes: { label: 'présentes', hint: 'Vide : les fiches du bestiaire' }, rangeM: { label: 'à tant de mètres au plus', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
});
/** Ce qu'une option propose, lu au catalogue et sur la cible (`deployerLesOptions`, `engine/optionsDuChoix.ts`) : une option
 *  par entrée, dont l'id remplit le gabarit `ARG_TEMPLATE` de ses effets, ou la spécialisation `choix` de son `grantTalent`.
 *  `defauts` : ceux de l'arme tenue par la cible, de la `matiere` dite ; `objets` : les objets inanimés sans magie, hors des Groupes `sauf` ; `objetsDeLaCible` : les siens, sans magie, en métal ou non (`metal`), qui portent ou non une Qualité (`avec`, `sans`), ou ceux d'un état (`enEtat`), magiques compris.
 *  LDB 48 l.134, l.444 ; VDM 19 l.17-34 ; VDM 33 l.179, l.270-276 ; VDM 57 l.211 */
const sourceDOptionsSchema = z.discriminatedUnion('de', [
  variante('Créatures d’un Groupe', creaturesDuGroupeSchema),
  variante('Atouts', nommerChamps(z.strictObject({ de: z.literal('atouts'), subType: sousTypeDOptionSchema }), { de: { label: 'source' }, subType: { label: 'genre' } })),
  variante('Défauts de l’arme tenue', nommerChamps(z.strictObject({ de: z.literal('defauts'), subType: sousTypeDOptionSchema, matiere: cibleObjetSchema.shape.matiere }), { de: { label: 'source' }, subType: { label: 'genre' }, matiere: { label: 'matière de l’arme', hint: 'Vide : toutes' } })),
  variante('Compétences de la cible', nommerChamps(z.strictObject({ de: z.literal('competences') }), { de: { label: 'source' } })),
  variante('Spécialisations d’un Talent', nommerChamps(z.strictObject({ de: z.literal('specialisations'), talent: ref('talent') }), { de: { label: 'source' }, talent: { label: 'Talent' } })),
  variante('Objets du catalogue', nommerChamps(z.strictObject({ de: z.literal('objets'), enc: z.number().int().min(0), encParDR: perSLSchema.optional(), sauf: refs('weaponGroup') }), { de: { label: 'source' }, enc: { label: 'Encombrement maximal' }, encParDR: { label: 'Encombrement par DR' }, sauf: { label: 'Groupes exclus', texte: { regime: 'technique' } } })),
  variante('Objets de la cible', nommerChamps(z.strictObject({ de: z.literal('objetsDeLaCible'), nature: cibleObjetSchema.shape.nature, enEtat: ref('etatDObjet').optional(), metal: z.boolean().optional(), avec: ref('quality').optional(), sans: ref('quality').optional(), enc: z.number().int().min(0), encParDR: perSLSchema.optional() }), { de: { label: 'source' }, nature: { label: 'nature' }, enEtat: { label: 'dans l’état', hint: 'Magique ou non' }, metal: { label: 'en métal', hint: 'Absent : de toute matière' }, avec: { label: 'qui porte la Qualité' }, sans: { label: 'sans la Qualité' }, enc: { label: 'Encombrement maximal' }, encParDR: { label: 'Encombrement par DR' } })),
  variante('Rangées d’une table', nommerChamps(z.strictObject({ de: z.literal('rangees'), table: ref('table', undefined, 'tiree'), portees: z.literal(true).optional() }), { de: { label: 'source' }, table: { label: 'table', texte: { regime: 'technique' } }, portees: { label: 'dont la cible porte l’effet', hint: 'Absent : celles dont elle ne le porte pas' } })),
  variante('Objets posés à portée de main', nommerChamps(z.strictObject({ de: z.literal('objetsPoses') }), { de: { label: 'source' } })),
  variante('Navire du groupe', nommerChamps(z.strictObject({ de: z.literal('navireDuGroupe'), empriseMax: z.number().int().positive() }), { de: { label: 'source' }, empriseMax: { label: 'emprise maximale (cases)' } })),
  variante('Objets perdus ou volés', nommerChamps(z.strictObject({ de: z.literal('objetsPerdus') }), { de: { label: 'source' } })),
  variante('Personnes connues', nommerChamps(z.strictObject({ de: z.literal('personnesConnues'), rangeKm: formuleSansTirageSchema.optional(), parmi: z.lazy(() => conditionSchema).optional(), morts: z.literal(true).optional(), recherches: z.literal(true).optional(), dejaVuesDe: ref('spell').optional() }), { de: { label: 'source' }, rangeKm: { label: 'à tant de kilomètres au plus', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, parmi: { label: 'seulement si', hint: 'Jugée sur chaque personne' }, morts: { label: 'les morts', hint: 'Vide : les vivants' }, recherches: { label: 'et ceux que sa compagnie a pris en chasse' }, dejaVuesDe: { label: 'que la victime de ce Sort a rencontrées', texte: { regime: 'technique' } } })),
  variante('Autres lieux d’un même phénomène', nommerChamps(z.strictObject({ de: z.literal('lieuxAuPhenomene'), phenomenes: refs('phenomeneArcanique', { min: 1 }) }), { de: { label: 'source' }, phenomenes: { label: 'phénomènes', texte: { regime: 'technique' } } })),
  variante('Vents de Magie', nommerChamps(z.strictObject({ de: z.literal('vents') }), { de: { label: 'source' } })),
]);
export type SourceDOptions = z.output<typeof sourceDOptionsSchema>;

/** Les options d'un nœud `choix`, deux au moins ou une source (`parmi`) : chacune, offerte sous `quand` et payée par `cout` et `price`,
 *  joue `flow` ; sans lui, rien. */
function optionsDeChoix<C, D, R>(condition: z.ZodType<D>, cout: z.ZodType<C>, renvoi: z.ZodType<R>) {
  const option = marquerProduit(nommerNoeud(nommerChamps(z.strictObject({
    id: z.string().min(1),
    label: z.string().regex(/\S/, 'libellé vide.'),
    parmi: sourceDOptionsSchema.optional(),
    when: condition.optional(),
    cout: cout.optional(),
    price: prixDuChoixSchema.optional(),
    flow: renvoi.optional(),
  }), {
    id: { label: 'identifiant', texte: { regime: 'technique' } }, label: { label: 'libellé', texte: { regime: 'designation' } }, parmi: { label: 'une option par' }, when: { label: 'offerte si' },
    cout: { label: 'coût' }, price: { label: 'prix' }, flow: { label: 'effets', transparent: true },
  }), { element: 'option' }), 'arbreDeFlow', 'flow.choix.option');
  return listeSansCle(z.array(option).min(1, 'un choix offre au moins deux options.').superRefine(refuserLesOptions));
}

/** Les adversaires que l'auteur désigne une fois son Test réussi : au plus `count`, à `range` mètres, Engagés avec lui ou en
 *  Ligne de Vue. `autourDeLaCible` : la cible du Flow d'abord, puis au plus `count` autres, mesurés d'elle, qu'il laisse s'il veut.
 *  HEPG 30 l.29-33, l.65-69 ; TOS 28 l.180 ; TOS 29 ; SWC 04 l.147 */
const auChoixDeLAuteurSchema = nommerChamps(z.strictObject({
  count: formuleAuDRSchema,
  range: formuleAuDRSchema.optional(),
  engages: z.literal(true).optional(),
  enVue: z.literal(true).optional(),
  autourDeLaCible: z.literal(true).optional(),
}), {
  count: { label: 'nombre', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  range: { label: 'portée (m)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  engages: { label: 'Engagés avec l’auteur' },
  enVue: { label: 'en Ligne de Vue' },
  autourDeLaCible: { label: 'La cible et ceux qui l’entourent' },
});
export type AuChoixDeLAuteur = z.output<typeof auChoixDeLAuteurSchema>;

/** Les nœuds qu'un régime réserve : `pourChaque` à une manœuvre, `quantite` à un effet du combat, `repeter` et `repartition` à un
 *  Sort. #7491 #6231 ; VDM 39 l.186 */
type NoeudReserve = 'pourChaque' | 'quantite' | 'repeter' | 'repartition';
/** Ce qu'un régime ouvre à un Flow : des nœuds réservés, le choix que tranche la cible. */
interface ReservesDuFlow { noeuds: readonly NoeudReserve[]; parLaCible?: boolean }
/** Qui tranche un choix à la place de l'auteur du Flow. LDB 43 l.70 ; ADE II 13 l.52 */
const decideurDuChoixSchema = enumNomme({ cible: 'la cible' });

function branchesDeFlow<E, T, C, D, R>(feuille: z.ZodType<E>, condition: z.ZodType<D>, cout: z.ZodType<C>, test: z.ZodType<T>, renvoi: z.ZodType<R>, reserves: ReservesDuFlow) {
  const { noeuds, parLaCible } = reserves;
  // Le champ n'existe qu'au schéma du régime qui l'admet ; la sortie de l'arbre est la plus large.
  const decideur = (parLaCible ? { par: decideurDuChoixSchema.optional() } : {}) as { par: z.ZodOptional<typeof decideurDuChoixSchema> };
  const metaDuDecideur = (parLaCible ? { par: { label: 'décidé par' } } : {}) as { par: { label: string } };
  const communes = [
    variante('Séquence', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('sequence'), etapes: z.array(renvoi) }), { kind: { label: "type"  }, etapes: { label: "étape" } }), 'arbreDeFlow', 'flow.seq')),
    variante('Effet', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('effet'), effet: feuille }), { kind: { label: "type"  }, effet: { label: "effet" } }), 'arbreDeFlow', 'flow.do')),
    variante('Si', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('si'), condition, alors: renvoi, sinon: renvoi.optional() }), { kind: { label: "type"  }, condition: { label: "condition" }, alors: { label: "alors" }, sinon: { label: "sinon" } }), 'arbreDeFlow', 'flow.if')),
    variante('Test', noeudDeTest(test, renvoi, {})),
    variante('Choix', proseNommee(nommerChamps(z.strictObject({
      kind: z.literal('choix'),
      icon: idDIconeSchema.optional(),
      // ADE3 09 l.139
      unanime: enumNomme({ investisseurs: 'tous les investisseurs de son Entreprise' }).optional(),
      ...decideur,
      /** Chaque membre vivant de ces Groupes décide pour lui seul, et joue son option. HEPG 49 l.45 */
      chacunParmi: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE, min: 1 }).optional(),
      /** La décision n'appartient qu'au joueur : sans lui pour trancher, la dernière option se joue (`optionDOffice`). GMB 30 l.131 */
      auJoueur: z.literal(true).optional(),
      options: optionsDeChoix(condition, cout, renvoi),
    }).superRefine((v, ctx) => {
      const refuse = (path: (string | number)[], message: string): void => ctx.addIssue({ code: 'custom', path, message });
      if (v.par !== undefined) {
        if (v.unanime !== undefined) refuse(['unanime'], 'choix de la cible : `par` exclut `unanime`, que vote l’auteur.');
        if (v.chacunParmi) refuse(['chacunParmi'], 'choix de la cible : `par` exclut `chacunParmi`.');
        v.options.forEach((o, i) => { for (const champ of ['cout', 'price'] as const) if (o[champ] !== undefined && !(champ === 'cout' && deSaReserve(o.cout as CoutDuChoix | undefined))) refuse(['options', i, champ], `choix de la cible : \`par\` exclut \`${champ}\`, que paie l’auteur.`); });
      }
      if (!v.chacunParmi) return;
      if (v.unanime !== undefined) refuse(['unanime'], 'choix de chacun : `chacunParmi` exclut `unanime`.');
      v.options.forEach((option, i) => {
        for (const champ of ['cout', 'price'] as const)
          if (option[champ] !== undefined) refuse(['options', i, champ], `choix de chacun : \`chacunParmi\` exclut \`${champ}\`.`);
      });
    }), { kind: { label: "type"  }, icon: { label: "icône" , texte: { regime: "technique"} }, unanime: { label: "à l’unanimité de" }, ...metaDuDecideur, chacunParmi: { label: "à chacun, parmi les Groupes", texte: { regime: "technique" } }, auJoueur: { label: "au joueur seul" }, options: { label: "options", neuve: [{ id: 'oui', label: 'Oui' }, { id: 'non', label: 'Non' }] } }), 'flow.choice.invite')),
  ] as const;
  const repartition = () => variante('Répartition', marquerProduit(nommerChamps(z.strictObject({
    kind: z.literal('repartition'),
    count: formuleLieeSchema.optional(),
    parDR: formuleParDRSchema.optional(),
    distinctes: z.literal(true).optional(),
    /** Les mètres qui séparent au plus deux cibles désignées, là où elles se tiennent quand on les désigne. TT 11 l.418 */
    dispersion: formuleSansTirageSchema.optional(),
    parmi: condition.optional(),
    /** Désignables : ceux qui se tiennent à `metres` au plus de la cible touchée, elle exceptée, ou du lanceur. VDM 63 l.115 ; VDM 45 l.246 */
    autour: marquerProduit(nommerChamps(z.strictObject({ de: enumNomme({ cible: 'la cible', lanceur: 'le lanceur' }), metres: formuleSansTirageSchema }), {
      de: { label: 'autour de' }, metres: { label: 'rayon (m)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    }), 'arbreDeFlow', 'flow.repartition.autour').optional(),
    effects: renvoi.optional(),
  }), {
    kind: { label: 'type' },
    count: { label: 'désignations de base', hint: 'Absent : aucune sans DR', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    parDR: { label: 'désignations par DR', hint: 'Absent : le nombre de base seul' },
    distinctes: { label: 'cibles distinctes', hint: 'Absent : la même cible se désigne plusieurs fois' },
    dispersion: { label: 'mètres entre deux cibles, au plus', hint: 'Absent : nulle limite', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    parmi: { label: 'désignable si', hint: 'Jugée sur chaque cible que le sort touche ou, sans zone ni nombre de cibles, à sa portée' },
    autour: { label: 'dans un rayon', hint: 'Absent : ceux que le sort touche ou atteint' },
    effects: { label: 'effets sur la cible désignée', hint: 'Absent : ceux du sort, sur sa Zone d’Effet autour de la cible désignée' },
  }), 'arbreDeFlow', 'flow.repartition'));
  // HEPG 30 ; TOS 29
  const parAdversaire = () => variante('Pour chaque adversaire', marquerProduit(nommerChamps(z.strictObject({
    kind: z.literal('pourChaque'),
    who: z.union([
      variante('Tous les Engagés', enumNomme({ engages: 'adversaires Engagés avec l’auteur' })),
      variante('Au choix de l’auteur', marquerProduit(nommerChamps(z.strictObject({ auChoix: auChoixDeLAuteurSchema }), { auChoix: { label: 'au choix' } }), 'arbreDeFlow', 'flow.each.auChoix')),
      // VDM 96 l.110
      variante('Dans une aire', marquerProduit(nommerChamps(z.strictObject({ autourDe: enumNomme({ auteur: 'l’auteur', cible: 'la cible', lesDeux: 'l’auteur et la cible' }), radiusM: z.number().positive() }), {
        autourDe: { label: 'autour de', hint: 'Lui compris ; qui est près des deux n’y passe qu’une fois' }, radiusM: { label: 'rayon en mètres' },
      }), 'arbreDeFlow', 'flow.each.autourDe')),
      // EW 20 l.66, l.76
      variante('Autour du véhicule', marquerProduit(nommerChamps(z.strictObject({ near: enumNomme({ sonVehicule: 'le véhicule de l’auteur' }), radiusM: z.number().positive(), horsDuBord: z.literal(true).optional() }), {
        near: { label: 'près de' }, radiusM: { label: 'rayon en mètres' }, horsDuBord: { label: 'sauf qui est à bord', hint: 'Absent : ne sont épargnés que ceux du bord de l’auteur' },
      }), 'arbreDeFlow', 'flow.each.near')),
    ]),
    aPortee: z.literal(true).optional(),
    faire: renvoi,
  }), { kind: { label: "type" }, who: { label: "pour chacun des" }, aPortee: { label: "à portée de son arme" }, faire: { label: "faire" } }), 'arbreDeFlow', 'flow.each'));
  // EW 18 l.9, l.19-21
  const quantite = () => variante('Choisir une quantité', marquerProduit(nommerChamps(z.strictObject({
    kind: z.literal('quantite'),
    invite: z.string().min(1),
    tire: z.string().min(1),
    min: formuleNommee,
    max: formuleNommee,
    defaut: formuleNommee,
    puis: renvoi,
  }).superRefine((n, ctx) => {
    for (const champ of ['min', 'max', 'defaut'] as const) if (termeDeJet(n[champ], (t) => t === 'dice')) ctx.addIssue({ code: 'custom', path: [champ], message: 'Une borne se lit avant tout jet : aucun dé.' });
  }), {
    kind: { label: 'type' }, invite: { label: 'invite', texte: { regime: 'designation' } }, tire: { label: 'valeur liée', texte: { regime: 'technique' } }, min: { label: 'au moins' }, max: { label: 'au plus' },
    defaut: { label: 'sans choix', hint: 'Ce que vaut la quantité quand personne ne la choisit' }, puis: { label: 'puis' },
  }), 'arbreDeFlow', 'flow.quantity'));
  // LDB 43 l.15-20 ; PDTC 27 l.198
  const repetition = () => variante('Répéter', marquerProduit(nommerChamps(z.strictObject({
    kind: z.literal('repeter'),
    fois: formuleAuDRSchema,
    faire: renvoi,
  }).superRefine(({ fois }, ctx) => {
    if (typeof fois === 'number' && (!Number.isInteger(fois) || fois < 1 || fois > PASSAGES_AU_PLUS))
      ctx.addIssue({ code: 'custom', path: ['fois'], message: `« repeter » : un nombre écrit est un entier de 1 à ${PASSAGES_AU_PLUS}.` });
  }), { kind: { label: "type" }, fois: { label: "nombre de fois", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, faire: { label: "faire" } }), 'arbreDeFlow', 'flow.repeat'));
  const toutes = () => z.discriminatedUnion('kind', [...communes, parAdversaire(), quantite(), repetition(), repartition()]);
  const formes = { pourChaque: parAdversaire, quantite, repeter: repetition, repartition } as const;
  return z.discriminatedUnion('kind', [...communes, ...noeuds.map((r) => formes[r]())]) as unknown as ReturnType<typeof toutes>;
}

declare const FEUILLE_DE_FLOW: unique symbol;
declare const TEST_DE_FLOW: unique symbol;
declare const COUT_DU_FLOW: unique symbol;
declare const CONDITION_DU_FLOW: unique symbol;
export type FormesDeFlow = z.output<ReturnType<
  typeof branchesDeFlow<typeof FEUILLE_DE_FLOW, typeof TEST_DE_FLOW, typeof COUT_DU_FLOW, typeof CONDITION_DU_FLOW, LienRecursif>
>>;

/** Les nœuds que tout Flow de scène admet, hors de ceux qu'un régime réserve et du décideur d'un choix. #7491 */
export type NoeudsDeScene = Exclude<FormesDeFlow, { kind: NoeudReserve | 'choix' }> | Omit<Extract<FormesDeFlow, { kind: 'choix' }>, 'par'>;
/** `N` sans les branches partielles d'un Test combiné, que seul admet un Flow de scène. LDB 12 l.206 */
type SansCombine<N> = N extends { kind: 'test' } ? Omit<N, 'premiereSeule' | 'secondeSeule'> : N;
/** Les nœuds que tout Flow admet. */
export type NoeudsCommuns = SansCombine<NoeudsDeScene>;
/** Les nœuds qu'admettent les régimes `R`. */
export type NoeudsDe<R> = (R extends { [CHOIX_DE_LA_CIBLE]: 'admis' } ? SansCombine<Exclude<FormesDeFlow, { kind: NoeudReserve }>> : NoeudsCommuns)
  | (R extends { [PAR_ADVERSAIRE_ENGAGE]: 'admis' } ? Extract<FormesDeFlow, { kind: 'pourChaque' }> : never)
  | (R extends { [QUANTITES]: 'admis' } ? Extract<FormesDeFlow, { kind: 'quantite' }> : never)
  | (R extends { [REPETITIONS]: 'admis' } ? Extract<FormesDeFlow, { kind: 'repeter' }> : never)
  | (R extends { [REPARTITIONS]: 'admis' } ? Extract<FormesDeFlow, { kind: 'repartition' }> : never);

type ChampDuFlow<V, E, T, C, D, N extends FormesDeFlow> =
  V extends LienRecursif ? ArbreDeFlow<E, T, C, D, N>
    : V extends LienRecursif[] ? ArbreDeFlow<E, T, C, D, N>[]
      : V extends typeof FEUILLE_DE_FLOW ? E
        : V extends typeof TEST_DE_FLOW ? T
          : V extends typeof COUT_DU_FLOW ? C
            : V extends typeof CONDITION_DU_FLOW ? D
              : V extends (infer O extends { id: string })[] ? FermerFlow<O, E, T, C, D, N>[]
                : V;
type FermerFlow<S, out E, out T, out C, out D, N extends FormesDeFlow> = { [K in keyof S]: ChampDuFlow<S[K], E, T, C, D, N> };

/** La sortie de la grammaire de Flow compose la feuille, le Test, le coût de choix, la Condition et les nœuds admis `N`, tous
 *  par défaut. */
export type ArbreDeFlow<E, T, C, D = Condition, N extends FormesDeFlow = FormesDeFlow> = FermerFlow<N, E, T, C, D, N>;

/** Construit un Flow dont les branches récursives composent les mêmes schémas ; `reserves`, ce que son régime lui ouvre. Sa
 *  racine prouve le placement de la cible « participants » (`participantsHorsDeLeurTest`). #4834 */
export function arbreDeFlow<E, T, C, D, N extends FormesDeFlow = NoeudsDeScene>(
  feuille: z.ZodType<E>,
  condition: z.ZodType<D>,
  cout: z.ZodType<C>,
  test: z.ZodType<T>,
  reserves: ReservesDuFlow = { noeuds: [] },
): z.ZodType<ArbreDeFlow<E, T, C, D, N>> {
  // Les branches se bâtissent une fois : un schéma dérivé de l'arbre (`superRefine` d'une racine) partage ses nœuds.
  let branches: z.ZodType<ArbreDeFlow<E, T, C, D, N>> | undefined;
  const flow: z.ZodType<ArbreDeFlow<E, T, C, D, N>> = z.lazy(() =>
    (branches ??= branchesDeFlow(feuille, condition, cout, test, flow, reserves) as unknown as z.ZodType<ArbreDeFlow<E, T, C, D, N>>));
  return flow.superRefine((v, ctx) => {
    // Les paramètres de l'arbre sont génériques : seule la forme des nœuds est inspectée, celle que `flowCore.ts` déclare.
    for (const chemin of participantsHorsDeLeurTest(v as ArbreDeFlow<unknown, { crewTestType?: unknown; chacun?: unknown }, unknown, unknown>))
      ctx.addIssue({ code: 'custom', path: [...chemin, 'effet', 'on'], message: PARTICIPANTS_HORS_DU_TEST });
  });
}

/** Un Flow dont la racine porte un Test à elle, `test`, et dont chaque branche est l'arbre `branche` (`arbreDeFlow`) : une
 *  seule union à son `kind`, où une racine inachevée garde sa variante. */
export function racineDeFlow<E, T extends z.ZodType, C, D, B extends z.ZodType>(feuille: z.ZodType<E>, condition: z.ZodType<D>, cout: z.ZodType<C>, test: T, branche: B) {
  type Racine = z.output<ReturnType<typeof noeudDeTest<T, B>>> | Exclude<z.output<B>, { kind: 'test' }>;
  const racine = branchesDeFlow(feuille, condition, cout, test, branche, { noeuds: [] }) as unknown as z.ZodType<Racine>;
  // Une branche prouve le placement de ses propres cibles : reste l'effet posé à la racine même.
  return racine.superRefine((v, ctx) => {
    const r = v as ArbreDeFlow<unknown, { crewTestType?: unknown; chacun?: unknown }, unknown, unknown>;
    if (r.kind === 'effet' && participantsHorsDeLeurTest(r).length) ctx.addIssue({ code: 'custom', path: ['effet', 'on'], message: PARTICIPANTS_HORS_DU_TEST });
  });
}

/** Le ciblage `on` rend-il au plus une cible ? */
const viseAuPlusUn = (on: z.output<typeof effectTargetingSchema>): boolean =>
  (typeof on === 'string' ? on === 'soi' || on === 'victime' || on === 'cavalier' || on === 'sonVehicule' : 'pick' in on && on.max === 1);

/** La jauge d'un véhicule ne se déplace que sur le véhicule de l'auteur (`on: 'sonVehicule'`), qui n'en tient pas d'autre. EW 18 l.9 */
const controlerLaJaugeDeLEffet = raffinementDeCatalogue<{ on?: unknown; flow?: unknown }>((lire) => {
  const catalogue = lire.catalogueLu('jauge');
  return (effet, ctx) => {
    if (!isFlowNode(effet.flow)) return;
    walkFlow(effet.flow, (n, chemin) => {
      if (n.kind !== 'effet' || !isEffectOp(n.effet) || n.effet.on === 'navire') return;
      const auVehicule = effet.on === 'sonVehicule' && n.effet.on !== 'caster';
      n.effet.ops.forEach((o, i) => {
        const jauge = o.op === 'jauge' ? entreeDe('jauges', o.jauge.id, catalogue()) : undefined;
        if (jauge && jauge.porteur !== (auVehicule ? 'vehicule' : 'personnage'))
          ctx.addIssue({ code: 'custom', path: ['flow', ...chemin, 'effet', 'ops', i, 'jauge', 'id'], message: `« ${jauge.label} » ${auVehicule ? 'n’est pas une jauge de véhicule' : jauge.porteur === 'vehicule' ? 'se déplace sur le véhicule de l’auteur : « on: sonVehicule »' : 'n’est pas une jauge de personnage'}.` });
      });
    });
  };
});

/** Les ops d'une rangée de Critique de coque ne déplacent qu'une jauge de véhicule. EW 17 l.40 */
export const controlerLaJaugeDeLaCoque = raffinementDeCatalogue<{ ops?: readonly { op: string; jauge?: { id: string } }[] }>((lire) => {
  const catalogue = lire.catalogueLu('jauge');
  return ({ ops }, ctx) => ops?.forEach((o, i) => {
    const jauge = o.op === 'jauge' ? entreeDe('jauges', o.jauge?.id, catalogue()) : undefined;
    if (jauge && jauge.porteur !== 'vehicule') ctx.addIssue({ code: 'custom', path: ['ops', i, 'jauge', 'id'], message: `« ${jauge.label} » n’est pas une jauge de véhicule.` });
  });
});

/** Effet DÉCLENCHÉ authoré (`TriggeredEffect`, `engine/flowCore.ts`) : un Flow d'ops appliqué à `on` quand
 *  `trigger` se produit, porté indifféremment par un Trait, un Atout, un talent, un État… Même vocabulaire
 *  que les sorts (`runPureFlowLines`/`applyOps`), jamais un handler en dur. */
export function effetDeclencheSur<F extends z.ZodType>(flow: F, enFile = false) {
  const enchainement = flow.superRefine((v, ctx) => {
    if (!isFlowNode(v)) return;
    if (enFile) refuserLaFrappeSansJet(v, ctx);
    else refuserLaGratuiteNonTerminale(v, ctx);
    refuserLaZoneIncomplete(v, ctx);
  });
  return marquerProduit(nommerChamps(z.strictObject({
    trigger: effectTriggerSchema,
    on: effectTargetingSchema,
    flow: enchainement,
    /** Filtre du déclencheur `onMortDUnAffecte` : l'État que tenait le Sort ; et d'`onGainCondition` : ne réagit que si l'État GAGNÉ a cet `id` (Mâchoires
     *  d'acier : `condition:'sonne'`). Absent = réagit à n'importe quel État gagné. Inerte pour les
     *  autres triggers. */
    etat: idDe('etat').optional(),
    /** Filtre du déclencheur `onEtatPsychologique`, au patron de `condition`, et de l'issue d'un Test qui résiste à cet état. CRB 043 l.129 */
    psychType: idDe('psychology').optional(),
    /** Filtre des déclencheurs de l'issue d'un Test du porteur : ces Compétences seules. LDB 47 l.340 */
    skills: listeSansCle(z.array(ref('skill')).min(1)).optional(),
    /** Filtre des mêmes déclencheurs : les Tests de cette Caractéristique et de ses Compétences. LDB 19 l.158 ; EDOC 084 l.156 ; VDM 43 l.21 */
    characteristic: charKeySchema.optional(),
    /** Filtre des mêmes déclencheurs : le Test évite une attaque ou un Sort (`JetDeTest.enDefense`, Dissipation). VDM 49 l.29 */
    enDefense: z.literal(true).optional(),
    /** Filtre d'`onAvantDEntrer`, qui l'exige : la nature du lieu. VDM 61 l.21 ; VDM 67 l.20 */
    entree: natureDEntreeSchema.optional(),
    /** À `onAvantDEntrer` : le Test raté retient le porteur dehors jusqu'au lendemain. VDM 61 l.21 */
    retient: z.literal(true).optional(),
    /** Filtre par TYPE d'attaque (`onHit`/`onHitTaken`/`onAttacked`/`onKill`) : ne réagit que si la touche ou la mise hors de combat provient d'une
     *  attaque de ce type (`melee`/`distance`). Absent = tout type. Lu via `ctx.attackType`. */
    attackType: genreDArmeSchema.optional(),
    /** Filtre d'`onCastResolved` : un autre Sort que la source de l'effet, abouti, d'un de ces Domaines. HEPG 42 l.197 */
    domains: refs('domain', { min: 1 }).optional(),
    /** Filtre d'`onMiscast` : l'Imparfaite d'un de ces Sorts. VDM 57 l.31 */
    spells: refs('spell', { min: 1 }).optional(),
    /** Filtre par l'AUTEUR : l'autre partie de l'événement est le lanceur du Sort qui a posé l'effet. HEPG 42 l.151, l.213 */
    parLeLanceur: z.literal(true).optional(),
    /** Filtre d'`onMiscast` : le Sort en cause est celui que la source de l'effet ouvre au porteur (`sortOuvert`). EDOC 104 l.25 */
    surLeSortOuvert: z.literal(true).optional(),
    /** Filtre `onCrit` : le seul Coup Critique (`estUnCoupCritique(ctx.origine)`). LDB 62 l.246-248 ; VDM 78 l.125. */
    coupCritique: z.boolean().optional(),
    /** Effet OPT-IN (LDB 10 l.249-253) : le porteur CHOISIT de le déclencher. Héros en cadence MANUELLE →
     *  proposé (étape de CHOIX de fin de Round, skippable) ; IA / cadence auto → JAMAIS exercé (ni décision
     *  silencieuse ni jet caché). */
    optional: z.boolean().optional(),
    /** Filtre d'`onGainCondition` : les Tests de l'effet se jouent contre la Force du coup qui a donné l'État, −10 par tranche de 10 au-delà de
     *  l'Endurance du porteur, et vice versa (`forceDuCoup`). LDB 10 l.1053 */
    contreLaForceDuCoup: z.literal(true).optional(),
    /** L'effet d'une fiche d'objet qui se joue aussi l'objet rangé (`effectSourcesOf`). TOS 20 l.9 */
    memeRange: z.literal(true).optional(),
    /** Période de l'effet : en Rounds à `onRoundEnd`, comptée depuis la pose de l'État ou de l'effet actif, ou celle de l'État
     *  que sa Condition (`when`) exige si elle la suit (`ConditionInstance.roundsDepuisLaPose`), et
     *  lue par `sourcesDEtats` et `sourcesDesEffetsActifs` (LDB 16 l.74 ; LDB 48 l.294 ; CRB 042 l.73, l.103) ; en temps d'horloge à `onHorloge`, qui l'exige (`echeancesFranchies`). */
    tousLes: z.union([variante('Rounds', z.lazy(() => formuleSansTirageSchema)), ...periodeDHorlogeSchema.options]).optional(),
    /** Joué à la seule première échéance depuis que le porteur tient la source (`echeancesDuPorteur`) : le contact. LDB 19 l.37, l.51 ; CRB 043 l.21 */
    once: z.literal(true).optional(),
  }).superRefine((v, ctx) => {
    const { trigger } = v;
    const enTemps = periodeDHorlogeSchema.safeParse(v.tousLes).success;
    if (trigger === 'onHorloge' ? !enTemps : v.tousLes != null && (enTemps || trigger !== 'onRoundEnd'))
      ctx.addIssue({ code: 'custom', path: ['tousLes'], message: `période « tousLes » au déclencheur « ${trigger} » : « onHorloge » en exige une en minutes, jours, semaines ou mois, « onRoundEnd » n’en admet qu’en Rounds, tout autre déclencheur aucune.` });
    if (v.once && !(typeof v.tousLes === 'object' && 'minutes' in v.tousLes)) ctx.addIssue({ code: 'custom', path: ['once'], message: '« once » se compte depuis que le porteur tient la source : seule une période en minutes a ce repère.' });
    // Une fin de Round se lit deux fois : par le bus et par le collecteur des Tests différés (`collectRoundEndTestSteps`).
    if (trigger === 'onRoundEnd' && typeof v.on === 'object' && 'near' in v.on) {
      if (messageDeTermeDeJet(v.on.radiusM))
        ctx.addIssue({ code: 'custom', path: ['on', 'radiusM'], message: 'rayon tiré au jet au déclencheur « onRoundEnd » : cet événement se lit deux fois, son rayon se lit sans jet.' });
      if (v.on.auHasard)
        ctx.addIssue({ code: 'custom', path: ['on', 'auHasard'], message: 'cible au hasard au déclencheur « onRoundEnd » : cet événement se lit deux fois, sa cible ne se tire pas.' });
    }
    if (v.contreLaForceDuCoup && trigger !== 'onGainCondition') ctx.addIssue({ code: 'custom', path: ['contreLaForceDuCoup'], message: '« contreLaForceDuCoup » lit le coup qui a donné l’État : le seul déclencheur « onGainCondition » en porte un.' });
    if (v.domains && trigger !== 'onCastResolved') ctx.addIssue({ code: 'custom', path: ['domains'], message: '« domains » filtre le Sort lancé : le seul déclencheur « onCastResolved » en porte un.' });
    if (v.spells && trigger !== 'onMiscast') ctx.addIssue({ code: 'custom', path: ['spells'], message: '« spells » filtre le Sort de l’Imparfaite : le seul déclencheur « onMiscast » en porte un.' });
    if (v.surLeSortOuvert && trigger !== 'onMiscast') ctx.addIssue({ code: 'custom', path: ['surLeSortOuvert'], message: '« surLeSortOuvert » filtre le Sort de l’Imparfaite : le seul déclencheur « onMiscast » en porte un.' });
    const arbre: unknown = (v as { flow?: unknown }).flow;
    if (typeof v.on === 'object' && 'near' in v.on) {
      const sansValeur = termeDeJet(v.on.radiusM, (terme, valeur) => terme === 'tire' || terme === 'surLaCible' || (terme === 'dr' && valeur === 'incantation'));
      if (sansValeur) ctx.addIssue({ code: 'custom', path: ['on', 'radiusM'], message: `le terme \`{${sansValeur}}\` n’a pas de valeur au rayon d’un effet déclenché, qui se résout avant ses cibles, hors du lancer et du Flow.` });
      // Le dé du ciblage s'ouvre à la porte : il faut un combat, et un émetteur que l'attente ne dépasse pas.
      const ferme = (DECLENCHEURS_HORS_COMBAT as readonly string[]).includes(trigger)
        ? `au déclencheur « ${trigger} » : ce déclencheur peut se tirer hors du combat, où aucun dé ne s’ouvre à la porte.`
        : isFlowNode(arbre) && flowHasFreeAttack(arbre)
          ? 'pour une attaque gratuite : `resolveFreeAttacks` enchaîne les frappes de l’événement et s’arrête à la première défense ouverte, sans attendre un dé.'
          : undefined;
      if (ferme && termeDeJet(v.on.radiusM, (terme) => terme === 'dice')) ctx.addIssue({ code: 'custom', path: ['on', 'radiusM'], message: `rayon tiré au jet ${ferme}` });
      if (ferme && v.on.auHasard) ctx.addIssue({ code: 'custom', path: ['on', 'auHasard'], message: `cible au hasard ${ferme}` });
    }
    if (!isFlowNode(arbre)) return;
    // EW 17 l.20 ; EW 18 l.13
    if (flowPorteUneOp(arbre, (o) => o.op === 'shipCritical')
      && (!(v.on === 'soi' || v.on === 'sonVehicule' || (typeof v.on === 'object' && 'station' in v.on && v.on.vacante)) || (DECLENCHEURS_HORS_COMBAT as readonly string[]).includes(trigger)))
      ctx.addIssue({ code: 'custom', path: ['on'], message: 'Un Critique de coque s’ouvre en combat, sur un véhicule : le porteur, celui où il est à bord, ou celui dont une station est vacante.' });
    if (flowJeteParLAuteur(arbre) && !viseAuPlusUn(v.on) && v.on !== 'invocation') // Un Test par invocation. LSS 55 l.47
      ctx.addIssue({ code: 'custom', path: ['on'], message: '`jeteur` : l’auteur jette un Test contre une seule cible, jamais sous un `on` qui en rend plusieurs.' });
    if (trigger === 'onRoundEnd' && flowJeteParLAuteur(arbre))
      ctx.addIssue({ code: 'custom', path: ['trigger'], message: '`jeteur` au déclencheur « onRoundEnd » : le collecteur des Tests différés ne les ouvre qu’au porteur.' });
    if (enFile && flowHasFreeAttack(arbre, true) && !viseAuPlusUn(v.on))
      ctx.addIssue({ code: 'custom', path: ['on'], message: '« grantFreeAttack » oppose l’auteur à une seule cible : sous un `on` qui en rend plusieurs, la frappe s’écrit sous « pourChaque ».' });
    if (!enFile && flowHasFreeAttack(arbre) && !(DECLENCHEURS_D_ATTAQUE_GRATUITE as readonly string[]).includes(trigger))
      ctx.addIssue({ code: 'custom', path: ['trigger'], message: `attaque gratuite au déclencheur « ${trigger} » : « grantFreeAttack » ne se joue qu’à ${DECLENCHEURS_D_ATTAQUE_GRATUITE.map((d) => `« ${d} »`).join(' ou ')}.` });
    if ((DECLENCHEURS_HORS_COMBAT as readonly string[]).includes(trigger) && !walkFlow(arbre, (n) => (n.kind === 'quantite' ? 'stop' : undefined)))
      ctx.addIssue({ code: 'custom', path: ['trigger'], message: `« quantite » au déclencheur « ${trigger} » : ce déclencheur peut se tirer hors du combat, où aucune quantité ne se choisit.` });
    if (!enFile && flowHasFreeAttack(arbre) && (trigger === 'onCombatEnd') !== flowPorteUneOp(arbre, (o) => o.op === 'grantFreeAttack' && !!o.versLePlusProche))
      ctx.addIssue({ code: 'custom', path: ['trigger'], message: 'une attaque gratuite va « versLePlusProche » à « onCombatEnd », qui n’a pas de victime, et à lui seul.' });
    for (const filtre of ['skills', 'characteristic', 'enDefense'] as const) if (v[filtre] && !(DECLENCHEURS_DE_L_ISSUE_D_UN_TEST as readonly string[]).includes(trigger))
      ctx.addIssue({ code: 'custom', path: [filtre], message: `« ${filtre} » filtre l’issue d’un Test : ${DECLENCHEURS_DE_L_ISSUE_D_UN_TEST.map((d) => `« ${d} »`).join(' ou ')}.` });
    if ((trigger === 'onAvantDEntrer') !== !!v.entree) ctx.addIssue({ code: 'custom', path: ['entree'], message: '« entree » dit la nature du lieu où l’on va entrer : « onAvantDEntrer » l’exige, lui seul.' });
    if (v.retient && (trigger !== 'onAvantDEntrer' || arbre.kind !== 'test')) ctx.addIssue({ code: 'custom', path: ['retient'], message: '« retient » : le Test raté d’« onAvantDEntrer » garde son porteur dehors.' });
    // #5172
    if (trigger === 'onRoundEnd' && arbre.kind !== 'test' && flowHasTest(arbre))
      ctx.addIssue({ code: 'custom', path: ['flow'], message: 'Test ou choix enfoui au déclencheur « onRoundEnd » : ce Test s’ouvre à la racine du flux, sa condition s’écrit à sa porte (`when`).' });
    // #5676 #5699
    if ((DECLENCHEURS_SANS_DE as readonly string[]).includes(trigger) && flowHasOpADe(arbre))
      ctx.addIssue({ code: 'custom', path: ['trigger'], message: `op à dé au déclencheur « ${trigger} » : ce déclencheur se joue sans ouvrir de dé à la porte.` });
    else if ((DECLENCHEURS_HORS_COMBAT as readonly string[]).includes(trigger) && !seJoueAuxRoundsDeCombat(arbre) && flowHasImpureOp(arbre, trigger === 'onHorloge' ? ['reveler'] : trigger === 'onOwnTestFailed' ? ['summon'] : [])) // RM 48 l.343 ; VDM 67 l.27
      ctx.addIssue({ code: 'custom', path: ['trigger'], message: `op à crochet au déclencheur « ${trigger} » : ce déclencheur peut se tirer hors du combat, où aucun crochet ne la joue.` });
    if ((DECLENCHEURS_HORS_COMBAT as readonly string[]).includes(trigger) && !walkFlow(arbre, (n) => (n.kind === 'effet' && isEffectOp(n.effet) && n.effet.on === TEMOINS_DE_L_EVENEMENT ? 'stop' : undefined)))
      ctx.addIssue({ code: 'custom', path: ['trigger'], message: `cible « compagnonsTemoins » au déclencheur « ${trigger} » : ce déclencheur peut se tirer hors du combat, où aucun témoin ne se relève.` });
  }).check(controlerLaJaugeDeLEffet), { trigger: { label: "déclenchement"  }, contreLaForceDuCoup: { label: "contre la Force du coup" }, on: { label: "cible"  }, flow: { label: "enchaînement", transparent: true, texte: { regime: "technique", usage: "Flow paramétré par son schéma" } }, characteristic: { label: 'Caractéristique du Test' }, enDefense: { label: 'pour éviter une attaque' }, entree: { label: 'nature du lieu' }, retient: { label: 'l’échec le retient dehors' }, etat: { label: "condition" , texte: { regime: "technique"} }, psychType: { label: "état psychologique", texte: { regime: "technique" } }, skills: { label: "Compétences du Test" }, attackType: { label: "type d’attaque"  }, domains: { label: 'Domaines du Sort lancé', texte: { regime: 'technique' } }, spells: { label: 'Sorts de l’Imparfaite', texte: { regime: 'technique' } }, parLeLanceur: { label: "du fait du lanceur" }, surLeSortOuvert: { label: "sur le Sort que la source ouvre" }, coupCritique: { label: "sur Coup Critique seulement" }, optional: { label: "facultatif" }, memeRange: { label: "même rangé", hint: "L’effet se joue aussi quand l’objet n’est pas porté" }, once: { label: "une seule fois", hint: "À la première échéance depuis que le porteur tient la source" }, tousLes: { label: "période", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }), 'construire', 'triggeredEffect');
}

const CIBLES_UNIQUES: readonly unknown[] = ['heros', 'membreAuHasard'] satisfies z.infer<typeof cibleDeFeuilleSchema>[];
/** Les cibles d'une feuille de scène qui se battent toujours : les seules sur qui se jouent les ops du walker de combat. */
const CIBLES_AU_COMBAT: readonly unknown[] = ['combattants', 'combattantAuHasard'] satisfies z.infer<typeof cibleDeFeuilleSchema>[];

/** La cible d'une feuille d'une famille qui admet les ops de navire ou les attaques subies : une op de navire, jouée en
 *  place par `appliquerAuNavire`, n'y est admise qu'à `on: 'navire'`, et une jauge s'y joue sur son porteur, celle d'une
 *  table référencée étant d'un personnage (`tables.json`) ; `aLaVictoireEnRoute` et `attaquesSubies` y sont seules (#1508), et
 *  `attaquesSubies` vise une cible unique. MDG 79 l.65 ; #5663 */
export const controlerLaCibleDeLaFeuille = (regimes: Regimes): z.core.$ZodCheck<{ on?: unknown; ops: readonly unknown[] }> => raffinementDeCatalogue((lire) => {
  const catalogue = lire.catalogueLu('jauge', 'table');
  return (feuille, ctx) => {
    const porteur = feuille.on === 'navire' ? 'navire' : 'personnage';
    const ops = feuille.ops as readonly GameOpDeSceneAuteur[];
    // `controlerLaJaugeDeLEffet`, `triggeredEffect`
    const jugeeParSonEffet = porteur === 'personnage' && regimes[QUANTITES] === 'admis';
    if (regimes.opsDuNavire === 'admis') for (const { o, chemin } of opsJoueesEnPlace(ops)) {
      if (jugeeParSonEffet && (o.jauge || o.op === 'shipCritical')) continue;
      const jauge = o.jauge && !o.groupe && entreeDe('jauges', o.jauge.id, catalogue());
      if (jauge && jauge.porteur !== porteur)
        ctx.addIssue({ code: 'custom', path: ['ops', ...chemin, 'jauge', 'id'], message: `« ${jauge.label} » n’est pas une jauge ${porteur === 'navire' ? 'de navire' : 'de personnage'}.` });
      else if (porteur === 'navire' && typeof o.table === 'object' && opsDeLaTable(o.table.id, catalogue()).some(({ op }) => op === 'jauge'))
        ctx.addIssue({ code: 'custom', path: ['ops', ...chemin, 'table', 'id'], message: `la table « ${o.table.id} » déplace une jauge de personnage : le navire ne la tient pas.` });
      else if (porteur === 'personnage' && 'tenue' in o)
        ctx.addIssue({ code: 'custom', path: ['ops', ...chemin, 'tenue'], message: 'Seule une jauge de navire se tient à un score.' });
      else if (feuille.on !== 'navire' && estOpDeFamille(o, ...FAMILLES_DU_NAVIRE))
        ctx.addIssue({ code: 'custom', path: ['ops', ...chemin, 'op'], message: `« ${o.op} » ne se joue que sur le navire : sa feuille vise « on: navire ».` });
    }
    if (regimes.opsDuNavire === 'admis')
      for (const chemin of differeesDeRangeeInertes(ops, feuille.on === 'navire'))
        ctx.addIssue({ code: 'custom', path: ['ops', ...chemin, 'op'], message: '« delayed » d’une rangée ne se programme que dans une table du navire, sous une feuille « on: navire ».' });
    if (ops.length > 1 && ops.some((o) => o.op === 'aLaVictoireEnRoute')) ctx.addIssue({ code: 'custom', path: ['ops'], message: '« aLaVictoireEnRoute » est seule dans sa feuille : la bande qu’elle attend s’écrit en Effet précédent.' });
    if (regimes.attaquesSubies !== 'admis') return;
    if (!CIBLES_AU_COMBAT.includes(feuille.on)) opsJoueesEnPlace(ops).forEach(({ o, chemin }) => {
      if (estOpDeFamille(o, ...FAMILLES_DU_WALKER_DE_COMBAT)) ctx.addIssue({ code: 'custom', path: ['ops', ...chemin, 'op'], message: `« ${o.op} » ne se joue que sur qui se bat : sa feuille vise « on: combattants » ou « on: combattantAuHasard ».` });
    });
    if (!ops.some((o) => o.op === 'attaquesSubies')) return;
    if (ops.length > 1) ctx.addIssue({ code: 'custom', path: ['ops'], message: '« attaquesSubies » est seule dans sa feuille : ce qui la suit s’écrit en Effet suivant.' });
    if (!CIBLES_UNIQUES.includes(feuille.on)) ctx.addIssue({ code: 'custom', path: ['on'], message: '« attaquesSubies » vise une cible unique : « on: heros » ou « on: membreAuHasard ».' });
  };
});

/** Les régimes `regimes` admettent-ils tout ce qu'admet la famille `famille` ? */
export const estDeLaFamille = (regimes: Regimes, famille: Regimes): boolean =>
  (Object.entries(famille) as [keyof Regimes, unknown][]).every(([champ, regime]) => regimes[champ] === regime);

/** Une famille mécanique : ses payloads d'op et tout nœud qui compose un `GameOp`. */
export type FamilleMecanique<R extends Regimes = Regimes> = ReturnType<typeof construire<R>>;

/** Le cache de `mecaniqueDe`, par forme CANONIQUE des régimes : il EST le registre des familles. */
export const FAMILLES = new Map<string, FamilleMecanique>();
