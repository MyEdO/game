/** Ce qu'une liste d'ops en train de s'appliquer prête à chacune de ses ops. */

import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { ActiveEffect, Combatant, ItemInstance } from '../types';
import { type OpsCtx, type SujetsDeFormule, deTombe, formuleDuCtx, limitesDuSoin, typesDeLaPerte } from './contexte';
import {
  type Applique,
  type DureeDuFait,
  type FaitAvecLigne,
  type FaitDObjet,
  type ObjetTenu,
  type OpAppliquee,
  entreeDeFait,
  nomDeSource,
  sourceDuLot,
} from '../faits';
import { type DeDeclare, brasVise, cleDeDe, poserLesDes } from '../faitsDOp';
import { catalogueDu } from '../catalogueDu';
import { perteSansCritique } from '../conditions';
import { pionsQuiBlessent, suiteDUnMalMagique } from '../poseDesEtats';
import type { TrappingResolver } from '../../data/schemas/trappings.types';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { campOf } from '../relations';
import type { Duration } from '../duration';
import type { Designe } from '../journal';
import { vientDeMagie } from './passifs';
import { type SourceDeDegats, incomingDamageNullified, vientDUnSort } from '../mitigation';
import { sourceDuCoup } from '../typesDeDegats';
import { traitCapability } from '../traits/dispatch';
import { applyActiveEffect } from '../effetsActifs';
import { applyHealWounds } from '../healing';
import { type OpSurUnObjet, estOpAChoix } from '../opAChoix';
import { garanti } from '../../lib/garanti';
import { objetsVisables } from '../items/usure';
import { poserLesBlessures } from '../characteristics';

/** L'op nommée `K`. */
export type OpDe<K extends GameOp['op']> = { [P in GameOp['op']]: Extract<GameOp, { op: P }> }[K];

/** Joue l'op `o`, à son `rang` dans la liste, sous l'application `a` ; `'finDuLot'` : les ops qui la suivent ne se jouent pas. */
export type JoueurDOp<K extends GameOp['op']> = (o: OpDe<K>, a: ApplicationDOps, rang: number) => 'finDuLot' | void;
/** Le joueur de chaque op du vocabulaire : une op sans joueur ne compile pas. */
export type JoueursDOps = { readonly [K in GameOp['op']]: JoueurDOp<K> };

/** Ce qu'une liste d'ops en train de s'appliquer (`applyOps`) prête à chacune : sa cible, son contexte, son journal, ses objets en jeu. */
export type ApplicationDOps = ReturnType<typeof ouvrirLApplication>;

/** Ouvre l'application des `opsRecues` à `target` ; `applyOps`, l'exécuteur, pour celles qu'une op imbrique. */
export function ouvrirLApplication(target: Combatant, opsRecues: GameOp[], ctx: OpsCtx, applyOps: (target: Combatant, ops: GameOp[], ctx: OpsCtx) => Applique) {
  const ops = structuredClone(opsRecues); // #2097
  if (ctx.des) poserLesDes(ops, ctx.des);
  if (ctx.membreAleatoire) {
    ctx.location = brasVise(target, ctx.des, catalogueDu(ctx));
    delete ctx.membreAleatoire;
  }
  const source = structuredClone(ctx.source); // #2097
  const ref = ctx.caster ?? target;
  const sujets: SujetsDeFormule = { ref, cible: target };
  /** Nul n'est l'auteur de ce qu'il se fait : les ops de son propre effet n'en nomment aucun. #5347 */
  const auteur = ctx.auteurId === target.id ? null : ctx.auteurId;
  const cat = catalogueDu(ctx);
  const perdre = ctx.onPerteHorsCoup ?? perteSansCritique(cat);
  const resoudreTrapping: TrappingResolver = ctx.resolveTrapping ?? ((id) => entreeDe('trappings', id, cat));
  const sortie: Applique = [];
  // LA seule émission d'un fait de la classe (#4574) : le fait et sa ligne, ensemble.
  const emettre = (cible: Combatant, f: FaitAvecLigne) => sortie.push(entreeDeFait(cible, f, sourceDuLot(ctx)));
  const endommager = (cible: Combatant, f: FaitDObjet) => { emettre(cible, f); if (f.issue === 'menacee') ctx.onPieceMenacee?.(cible, f); };
  const sur = (cible: Combatant) => ({ cible: cible.id, camp: campOf(cible) });
  // La durée d'une pose telle que le fait la porte : ses Rounds, ou ses minutes d'horloge depuis `ctx.now` ; une pose
  // permanente ou d'aventure n'en porte aucune (l'op dit « prochaine aventure »).
  const dureeDuFait = (d: Duration | undefined): { duree?: DureeDuFait } =>
    d?.scale === 'rounds' ? { duree: { rounds: d.left } } : d?.scale === 'penitences' ? { duree: { penitences: d.left } } : d?.scale === 'clock' && ctx.now != null ? { duree: { minutes: d.until - ctx.now } } : {};
  // LA seule émission d'une op posée sur la cible (#4574) : le fait `effet` de l'op appliquée et de sa durée.
  const appliquer = (op: OpAppliquee, d?: Duration, arme?: ObjetTenu, envers?: Designe) =>
    emettre(target, { genre: 'effet', ...sur(target), op, valeur: 1, ...dureeDuFait(d), ...(arme ? { arme } : {}), ...(envers ? { envers } : {}) });
  /** Ce que la cible subit lui vient de magie : du coup, du contexte (`vientDeMagie`), ou de la suite d'un mal magique.
   *  VDM 83 l.155, l.159 */
  const subiDeMagie = (): boolean => !!ctx.magique || vientDeMagie(target, ctx, cat) || suiteDUnMalMagique(target, ctx.source, cat);
  /** Les Blessures de cette source, ou de l'État qu'elle pose, sont-elles d'une attaque magique ? LDB 85 l.134 */
  const blesseParMagie = (): boolean =>
    !!ctx.magique || ctx.sourceSpellId != null || ctx.source?.kind === 'sort' || ctx.source?.kind === 'priere' || vientDeMagie(target, ctx, cat);
  /** Ce qui inflige les Blessures de l'op `o`. LDB 85 l.134 ; DPG 34 l.149 */
  const sourceDesBlessures = (o: Extract<GameOp, { op: 'wounds' }>): SourceDeDegats => {
    const magique = blesseParMagie();
    if (o.weaponHit && ctx.weapon) return { ...sourceDuCoup(ctx.weapon, ctx.caster, cat), magique };
    const types = typesDeLaPerte(o, ctx, cat);
    if (ctx.source?.kind === 'etat') return { types, magique: pionsQuiBlessent(target, ctx.source.id, cat) > 0, provenance: 'autre', etat: ctx.source.id };
    const provenance = !ctx.sourceSpellId ? 'autre' : vientDUnSort(ctx.sourceSpellId, cat) ? 'sort' : 'priere';
    return { types, magique, provenance, ...(ctx.caster ? { attaquant: ctx.caster } : {}) };
  };
  /** Les Blessures de `source` sont-elles nullifiées sur la cible (`incomingDamageNullified`) ? Le coût de son propre
   *  Trait ne l'est jamais. LDB 85 l.134, l.199 ; LDB 42 l.78 */
  const blessuresNullifiees = (source: SourceDeDegats): boolean =>
    !(ctx.source?.kind === 'trait' && (!ctx.caster || ctx.caster.id === target.id)) && incomingDamageNullified(target, source, cat);
  /** Une maladie ou un symptôme sans prise sur la cible (`etatsDeSourceMagique`). VDM 83 l.159 */
  const malSansPrise = (): boolean => traitCapability(target.traits, 'etatsDeSourceMagique', cat) && !subiDeMagie();
  /** Pose sur `c` le modificateur `n` de la réserve `attr` ; une baisse du maximum de Blessures n'emporte que les Points courants
   *  qui le dépassent. CRB 007 l.121 ; CRB 071 l.87 */
  const varierLAttribut = (c: Combatant, attr: Extract<GameOp, { op: 'attrMod' }>['attr'], n: number, duration: Duration, borne: Pick<ActiveEffect, 'finDeRencontre'> = {}): Applique => {
    const pertes: Applique = [];
    if (attr === 'wounds' && n < 0) poserLesBlessures(c, { ...c.wounds, current: Math.min(c.wounds.max, c.wounds.current - n) });
    applyActiveEffect(c, { label: nomDeSource(ctx), bonus: 0, duration, attrMods: { [attr]: n }, ...borne }, pertes, cat);
    return pertes;
  };
  // Ce qu'une application imbriquée ou un socle d'États a dit : ses lignes ET ses faits.
  const absorber = (a: Applique) => sortie.push(...a);
  // `magique` : Sort ou Prière. LDB 16 l.107 ; LDB 18 l.15
  const soigner = (qui: Combatant, n: number, magique: boolean, vol?: true, o: { saufLeFeu?: true } = {}) => {
    applyHealWounds(qui, n, sortie, { limites: limitesDuSoin(o, ctx), ...(vol ? { vol } : {}), ...(magique ? { magique: true } : {}), source: sourceDuLot(ctx) }, cat);
  };
  // DISSIPATION (LDB 46) : on retient les ActiveEffect PRÉ-EXISTANTS (par référence) pour ne marquer,
  // en fin d'op, QUE ceux posés par CE sort source (robuste au dédoublonnage en place de `applyActiveEffect`).
  const preEffects = (ctx.sourceSpell || ctx.sourceSpellId || ctx.effectId || ctx.critiqueId || ctx.regenerable || ctx.causeDeRetenue || source) ? new Set(target.activeEffects ?? []) : null;
  // CONTEXTE des ops IMBRIQUÉES (rangée de table, seuil franchi, forme, échelon d'aggravation) —
  // DÉRIVATION UNIQUE, appelée à chaque descente. Fonction et non constante : le
  // ctx est vivant pendant la boucle (`ctx.woundsDealt`), un instantané pris ici le figerait.
  //  Les DÉS POSÉS n'y descendent pas non plus : leurs clés (`cleDeDe`) sont indexées sur le rang de
  //  l'op dans CE tableau, et le rang 0 d'une descente collisionnerait avec le rang 0 du parent.
  //  Le marquage des Blessures au total (`blessuresAuTotal`, #3060) y descend : la liste qui porte
  //  l'`attrMod` couvre ses descentes.
  const duCritique = ctx.regenerable ? { regenerable: ctx.regenerable } : {};
  const blessuresAuTotal = ctx.blessuresAuTotal ?? (ops.some((o) => o.op === 'attrMod' && o.attr === 'wounds' && o.auTotal) ? true : undefined);
  let uidsEnJeu: readonly string[] | undefined = ctx.objet === undefined ? undefined : [ctx.objet].flat();
  const mettreEnJeu = (uids: readonly string[]): void => { uidsEnJeu = uids; ctx.onDon?.(uids); };
  const imbrique = (extra?: Partial<OpsCtx>): OpsCtx => ({ ...ctx, blessuresAuTotal, objet: uidsEnJeu, onDon: mettreEnJeu, des: undefined, ...extra, catalogue: cat });
  // LE DÉ D'UNE OP (#1508), seul point de consommation du canal : la valeur POSÉE par la porte pour le
  // champ DÉCLARÉ (`DES_DUNE_OP`) ; un dé qui n'est pas tombé lève. Le
  // `case` ne connaît ni la clé ni sa graphie : il nomme son CHAMP, comme la déclaration.
  //
  // Le lecteur se FABRIQUE à partir des déclarations (`lecteurDe(rang, declares)`), et c'est ce qui
  // ferme la faute de frappe : le type des champs vient des SEULES déclarations, le nom demandé s'y
  // vérifie. Pris dans le MÊME appel, le nom et les déclarations laissent l'inférence les unifier, et
  // `'degatss'` compile : d'où les deux temps.
  const lecteurDe = <C extends string>(rang: number, declares: DeDeclare<C>[]) => (champ: C): number => {
    const d = declares.find((x) => x.champ === champ);
    if (!d) throw new Error(`op « ${ops[rang]?.op} » : dé « ${champ} » non DÉCLARÉ (DES_DUNE_OP) — la porte ne peut pas l'ouvrir, et il tomberait en silence.`);
    return deTombe(ctx, cleDeDe(rang, champ));
  };
  const objetsEnJeu = (): ItemInstance[] => (target.items ?? []).filter((it) => uidsEnJeu?.includes(it.uid));
  /** Celui des biens de qui se sert l'op `o` : l'autre combattant sous `de: 'cible'`, la cible sinon. DSLF 018 l.23 */
  const proprietaireDe = (o: OpSurUnObjet): Combatant => (o.op === 'prendreEnMain' && o.de === 'cible' ? garanti(ctx.victime, o.op, 'celui à qui l’objet se prend (`OpsCtx.victime`)') : target);
  /** Les objets de la cible que joue l'op `o` : l'instance désignée, ceux de son `cibleObjet`, sinon ceux en jeu ; aucun quand la cible, à
   *  qui le choix revient, doit encore le faire. */
  const uidsRetenus = (o: OpSurUnObjet): readonly string[] => {
    if (o.objet !== undefined) return [o.objet];
    if (!o.cibleObjet) return uidsEnJeu ?? [];
    const encMax = o.cibleObjet.encMax === undefined ? {} : { encMax: formuleDuCtx(o.cibleObjet.encMax, sujets, ctx) };
    const objets = objetsVisables(proprietaireDe(o), o.cibleObjet, cat, encMax).filter(({ lieu }) => o.op !== 'prendreEnMain' || lieu !== 'tenu');
    if (!estOpAChoix(o)) return objets.map(({ uid }) => uid);
    if (objets.length > 1 && ctx.onChoixDOp?.(target, o, objets.map(({ uid, label }) => ({ key: uid, label })), { ...ctx, objet: uidsEnJeu })) return [];
    return objets.slice(0, 1).map(({ uid }) => uid);
  };
  const auMoinsUnObjetEnJeu = (op: string): [ItemInstance, ...ItemInstance[]] => {
    const [premier, ...autres] = objetsEnJeu();
    return [garanti(premier, uidsEnJeu?.[0] ?? op, 'objet en jeu'), ...autres];
  };
  const dejaJugee = ctx.blessuresRecues !== undefined;
    return {
    ops, preEffects, target, ctx, cat, ref, sujets, auteur, source, perdre, resoudreTrapping, sortie, emettre, endommager, sur, dureeDuFait, appliquer, subiDeMagie, blesseParMagie, sourceDesBlessures, blessuresNullifiees, malSansPrise, varierLAttribut, absorber, soigner, duCritique, blessuresAuTotal, mettreEnJeu, imbrique, lecteurDe, objetsEnJeu, proprietaireDe, uidsRetenus, auMoinsUnObjetEnJeu, dejaJugee, applyOps,
    uidsEnJeu: () => uidsEnJeu,
    /** L'objet dont l'effet posé se réclame : celui en jeu, quand il est seul. */
    objetSeulEnJeu: () => (uidsEnJeu?.length === 1 ? { objetUid: uidsEnJeu[0] } : {}),
    /** Les objets que la suite d'ops `giveTrapping` en cours a donnés. */
    lot: [] as readonly string[],
  };
}
