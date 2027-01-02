import { maxBy } from '../../engine/pick';
import type { IncantationEnCours, RituelEnCours } from '../pendings/incantation';
import type { SortJoue, SupportDuSort } from '../pendings/coup';
import type { Combatant } from '../../engine/types';
import { isMagicMissile, parUnBienDeLaCible, portDeLaForme, reprouve } from '../../engine/magic';
import { coutDuPasDeSurincantation } from '../../engine/testDeMagie';
import type { SpellLike } from '../../engine/canauxDeMagie';
import type { OvercastAxis, OvercastSpell, AuxValeursInitiales } from '../../engine/overcast';
import { overcastAxesFor, drRestantsDeSurincantation } from '../../engine/overcast';
import { optionsDuLancement, optionsPrises } from '../../engine/optionsDuLancement';
import type { OptionDuLancement } from '../../engine/optionsDuLancement';
import { optionDesignee } from '../../engine/optionsDuChoix';
import {
  spellOps,
  type Flow as FlowDe,
} from '../../engine/flowCore';
import { reecrireLesOps, avecLArgument } from '../../engine/marcheDuFlux';
import type { faitsDuLieu } from '../faitsDuLieu';
import type { Formula, FormuleSansTirage } from '../../engine/ops/formules';
import { formesAuChoix } from '../../engine/formesAuChoix';
import { auDomaineDuLancement, carriedGrimoire, niModsAuLivre } from '../../engine/grimoire';
import { politiqueDIncantation } from '../../engine/politiqueDIncantation';
import { effectiveCastingNumber } from '../../engine/castingNumber';
import { sortInscrit } from '../reglagesDIncantation';
import { garanti } from '../../lib/garanti';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { HORIZON_DE_BENEFICE } from '../monde/pesees';
import { spellActionValue } from '../monde/valeurDUneManoeuvre';
import { choixDuLancement } from '../../engine/spellRange';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { SpellData } from './arme';
import { lierLesDesDuSort } from './lancer';

/** Axes de Surincantation OUVERTS au lancement `pc` : ceux de CE sort (`overcastAxesFor`), tant que
 *  le gabarit de zone n'est pas posé (`LDB 47 l.15`, `l.28`), aucun pour un Sort lu au grimoire (`CRB 070 l.123`). Lu par la modale et les réglages `incantation.surincantation…`. */
export function castOvercastAxes(pc: Pick<IncantationEnCours, 'zone' | 'support' | 'tempete'>, spell: OvercastSpell & SpellLike, cat: Catalogue = catalogueDuProcessus()): OvercastAxis[] {
  return surincantationFermee(pc, cat) ? [] : overcastAxesFor(spell, isMagicMissile(spell), cat);
}

/** Le Sort est-il lu au grimoire ? */
const luAuGrimoire = (support: SupportDuSort | undefined): boolean => !!support && 'grimoire' in support && support.grimoire;

/** Le lancement `pc` ne se surincante-t-il plus : gabarit de zone posé (`LDB 47 l.15`, `l.28`), Sort déjà gonflé par la
 *  Tempête (`VDM 85 l.105`), ou lecture au grimoire quand
 *  la règle l'interdit (`CRB 070 l.123`) ? */
export const surincantationFermee = (pc: Pick<IncantationEnCours, 'zone' | 'support' | 'tempete'>, cat: Catalogue): boolean =>
  !!pc.zone?.center || pc.tempete?.dr !== undefined || (!!luAuGrimoire(pc.support) && !politiqueDIncantation('grimoireSurincante', cat));

/** Un geste a changé le budget de Surincantation après une allocation (effet d'Incantation Critique,
 *  jet relancé ou choisi, Contre-sort) : l'allocation retombe à zéro, options comprises, avec ce qui en dérive (cibles
 *  supplémentaires, jets au Tableau ; la forme de la ZdE suit, dérivée de l'allocation). Décision #3059. */
export function overcastReset(): Partial<IncantationEnCours> {
  return { overcast: undefined, optionsDeSurincantation: undefined, extraTargetIds: undefined, chosenTableRolls: undefined };
}

/** L'op dont `effects` poserait plus d'une, au-delà de celles que le Sort pose sans option (`propres`) : une zone ou un rebond
 *  par Sort. LDB 47 l.28, l.338 ; VDM 27 l.124-131 */
function poseEnDouble(effects: Flow | undefined, propres: Flow | undefined): 'zone' | 'chain' | null {
  const nombre = (flow: Flow | undefined, op: 'zone' | 'chain') => spellOps(flow, 'caster').filter((o) => o.op === op).length;
  return (['zone', 'chain'] as const).find((op) => nombre(effects, op) > Math.max(1, nombre(propres, op))) ?? null;
}

/** Ce que les options `prises` jouent en trop, les effets du Sort sous elles en main : deux à remplacer l'effet du Sort, sinon
 *  `poseEnDouble`. HEPG 42 l.163 */
export const optionsEnTrop = (prises: readonly OptionDuLancement[], effects: Flow | undefined, propres: Flow | undefined): 'remplace' | 'zone' | 'chain' | null =>
  (prises.filter((o) => o.remplace).length > 1 ? 'remplace' : poseEnDouble(effects, propres));

/** Les DR que l'incantation `pc` de `lanceur` dépense en Surincantation : pas des axes, échelle et options prises, sans ceux de la Tempête. HEPG 39 l.13 */
export const drDeSurincantation = (lanceur: Combatant, pc: Pick<IncantationEnCours, 'overcast' | 'optionsDeSurincantation' | 'tempete'>, spell: SpellData, cat: Catalogue): number =>
  -(pc.tempete?.dr ?? 0) - drRestantsDeSurincantation(coutDuPasDeSurincantation(lanceur, spell, cat), 0, pc.overcast ?? {}, optionsPrises(optionsDuLancement(lanceur, spell, cat), pc.optionsDeSurincantation));

/** La forme que le moteur retient pour le lanceur qu'il conduit : hors celles que son dieu réprouve tant qu'il lui en reste
 *  (`reprouve`), celle qui vaut le plus (`spellActionValue`), la première à valeur égale. LDB 40 l.25-31 ; LDB 48 l.23 ; CRB 070 l.415 ; CRB 071 l.27 */
export function formeDuMoteur(caster: Combatant, spell: SpellData, cat: Catalogue, lieu: ReturnType<typeof faitsDuLieu>): string | undefined {
  const formes = formesAuChoix(spell, caster, cat);
  const permises = formes.filter((f) => f.de !== 'trappings' || !reprouve(caster, portDeLaForme({ weapon: f.id, group: f.groupe }), cat));
  return maxBy(permises.length ? permises : formes, ({ id }) =>
    spellActionValue(caster, spell, { kind: 'self' }, { landProb: 1, refEnemy: null, horizon: HORIZON_DE_BENEFICE, catalogue: cat, formeChoisie: id, lieu }))?.item.id;
}

/** La sorte que `rituel` a choisie parmi celles du Rituel `spell`. VDM 12 l.86-103 */
export const sorteDuRituel = (spell: Pick<SpellData, 'ritual'>, rituel: Pick<RituelEnCours, 'sorte'> | undefined) =>
  (rituel?.sorte === undefined ? undefined : spell.ritual?.sortes?.find((x) => x.id === rituel.sorte));

/** Le Rituel `spell` sous les choix de `rituel` : au NI que lui donne sa créature, quand il n'en imprime pas, à la durée, aux effets et aux
 *  composants de sa sorte. VDM 12 l.76-103, l.207, l.260, l.350 */
export function rituelAuxChoix<S extends SpellData>(spell: S, rituel: Pick<RituelEnCours, 'cn' | 'sorte'> | undefined): S {
  const { duration, effects, composants } = sorteDuRituel(spell, rituel) ?? {};
  const cn = spell.cn === null ? rituel?.cn : undefined;
  return duration === undefined && effects === undefined && composants === undefined && cn === undefined ? spell
    : { ...spell, ...(cn === undefined ? {} : { cn }), ...(duration === undefined ? {} : { duration }), ...(effects === undefined ? {} : { effects }), ...(composants && spell.ritual ? { ritual: { ...spell.ritual, composants } } : {}) };
}

/** Le Flow `flow` d'un Rituel, son Domaine et la créature qu'il nomme pour arguments. VDM 73 l.11 ; VDM 12 l.260 */
export const sousLeRituel = <E>(flow: FlowDe<E>, { domaine, creature }: Pick<RituelEnCours, 'domaine' | 'creature'> = {}): FlowDe<E> =>
  (domaine === undefined && creature === undefined ? flow : avecLArgument(flow, { ...(domaine === undefined ? {} : { domaine }), ...(creature === undefined ? {} : { arg: creature }) }));

/** Le Sort `spell` sous les choix du lanceur, joués une fois pour tout le lancer : l'option de son choix de
 *  lancement (`choixDuLancement`) qu'il retient (`effetAuChoix`, la première par défaut ; VDM 57 l.74), les options de Surincantation prises (`options`, une fois par
 *  prise : leurs valeurs, puis ce qu'elles y ajoutent, sur les valeurs imprimées gardées en `initiales`, et leurs effets, ceux d'une épreuve réussie (`dAbord`) avant
 *  ceux du sort ;
 *  LDB 47 l.15-17 ; HEPG 42 l.35), le cap de ses poussées au
 *  choix (`directionDePoussee`, à l'opposé du lanceur par défaut ; VDM 39 l.186), le Domaine de l'objet que lie son Rituel
 *  (`RituelEnCours.domaine`, que lit aussi `domaineDeLObjet` ; VDM 73 l.11, VDM 77 l.7-16), le familier ou l'invoqué qu'il crée, aux Traits choisis (`RituelEnCours.familier`, `traits` ; VDM 12 l.112-133, l.147-173). */
export function choixDuLanceur<S extends SpellData>(spell: S, choix: Pick<IncantationEnCours, 'effetAuChoix' | 'directionDePoussee' | 'rituel'> = {}, options: readonly (OptionDuLancement & { dAbord?: SpellData['effects'] })[] = []): S & AuxValeursInitiales {
  const e = spell.effects;
  type Effets = NonNullable<SpellData['effects']>;
  const auLancement = choixDuLancement(e);
  const retenu = (auLancement ? auLancement.sous((optionDesignee(auLancement.noeud.options, choix.effetAuChoix) ?? auLancement.noeud.options[0]).flow) : e) as Effets | undefined;
  const joues: Effets[] = [...options.map((o) => o.dAbord), options.some((o) => o.remplace) ? undefined : retenu, ...options.map((o) => o.effects)].flatMap((f) => f ?? []);
  const compose: Effets | undefined = joues.length > 1 ? { kind: 'sequence', etapes: joues.flatMap((f) => (f.kind === 'sequence' ? f.etapes : [f])) } : joues[0];
  const cap = choix.directionDePoussee !== 'loin' ? choix.directionDePoussee : undefined;
  const dirige = compose && cap ? reecrireLesOps(compose, (o) => (o.op === 'push' && o.direction === 'auChoix' ? { ...o, direction: cap } : o)) : compose;
  const { domaine, familier, traits = [] } = choix.rituel ?? {};
  const effects = dirige && (domaine || traits.length) ? reecrireLesOps(sousLeRituel(dirige, choix.rituel), (o) => {
    if (domaine && o.op === 'giveTrapping' && o.objet && !o.objet.spec) return { ...o, objet: { ...o.objet, spec: domaine } };
    if (domaine && o.op === 'naitreLeFamilier' && familier?.creature) return { ...o, creation: { creature: { id: familier.creature }, domain: { id: domaine }, traits } };
    if (o.op === 'summon' && traits.length) return { ...o, facultatifs: traits };
    return o;
  }) : dirige && sousLeRituel(dirige, choix.rituel);
  if (!options.length) return effects === e ? spell : { ...spell, effects };
  const change: S = Object.assign({ ...spell, effects }, ...options.map((o) => o.valeursDuSort));
  const plus = <F extends Formula>(valeur: F, quoi: keyof NonNullable<OptionDuLancement['ajoute']>): F | { sum: (F | FormuleSansTirage)[] } => {
    const ajouts = options.flatMap((o) => o.ajoute?.[quoi] ?? []);
    return ajouts.length ? { sum: [valeur, ...ajouts] } : valeur;
  };
  const { target, duration } = change;
  const dimensions = (['longueurM', 'largeurM', 'hauteurM', 'courbeDeg', 'ouvertures'] as const).filter((quoi) => options.some(({ ajoute }) => ajoute?.[quoi] !== undefined));
  return {
    ...change,
    ...(dimensions.length && effects ? { effects: reecrireLesOps(effects, (o) => (o.op !== 'zone' ? o : {
      ...o, ...(o.hauteurM ? { hauteurM: { ...o.hauteurM, metres: plus(o.hauteurM.metres, 'hauteurM') } } : {}),
      ...(o.shape !== 'wall' ? {} : { longueurM: plus(garanti(o.longueurM, 'longueurM', 'longueur du mur'), 'longueurM') }),
      ...(o.largeurM === undefined ? {} : { largeurM: plus(o.largeurM, 'largeurM') }),
      ...(dimensions.includes('courbeDeg') ? { courbeDeg: plus(o.courbeDeg ?? 0, 'courbeDeg') } : {}), ...(dimensions.includes('ouvertures') ? { ouvertures: plus(o.ouvertures ?? 0, 'ouvertures') } : {}),
    })) } : {}),
    ...(target?.kind === 'area' ? { target: { ...target, metres: plus(target.metres, 'zone') } } : {}),
    ...(target?.kind === 'count' ? { target: { ...target, n: plus(target.n, 'targets') } } : {}),
    ...(duration?.kind === 'rounds' || duration?.kind === 'clock' ? { duration: { ...duration, value: plus(duration.value, 'duration') } } : {}),
    initiales: { range: spell.range, target: spell.target, duration: spell.duration },
    ...(options.some((o) => o.attribut) ? { attributs: options.flatMap((o) => o.attribut ?? []) } : {}),
  };
}

/** Sort effectif d'une incantation : au Domaine où `lanceur` le lance (`domaine`, `domaineDuLancement`), sous les choix de `lanceur` (`choixDuLanceur`), les options de Surincantation prises dans
 *  son offre (`optionsDuLancement`) comprises, NI d'une lecture au grimoire (`niModsAuLivre` ; LDB 47 l.21 ; `VDM 76 l.23`,
 *  `VDM 12 l.11` ; `CRB 070 l.123`), NI réduit compris (`VDM 12 l.40`), lu sur
 *  son parchemin (ADE II 21 l.418), sans cible ni effet quand il s'inscrit sur un écrit (VDM 74 l.27). */
export function effectiveSpellOf(
  pc: Pick<IncantationEnCours, 'spellId' | 'support' | 'domaine' | 'effetAuChoix' | 'directionDePoussee' | 'optionsDeSurincantation' | 'formeChoisie' | 'rituel' | 'desDuSort' | 'epreuvesDesOptions'> & Partial<Pick<IncantationEnCours, 'targetId'>>, lanceur: Combatant | undefined, cat: Catalogue = catalogueDuProcessus(),
): SortJoue | undefined {
  const auCatalogue = entreeDe('spells', pc.spellId, cat);
  if (!auCatalogue) return auCatalogue;
  const entree = rituelAuxChoix(auCatalogue, pc.rituel);
  const sympathie = lanceur && pc.targetId ? parUnBienDeLaCible(entree, lanceur, pc.targetId) : null;
  const imprime = sympathie ? { ...entree, ...sympathie } : entree;
  const lu = lanceur ? auDomaineDuLancement(lanceur, pc.domaine ? { ...imprime, domain: { id: pc.domaine } as SpellData['domain'] } : imprime, cat) : imprime;
  const { support } = pc;
  const cles = pc.optionsDeSurincantation;
  const joue: SortJoue = { ...choixDuLanceur(lu, pc, lanceur && cles?.length ? optionsPrises(optionsDuLancement(lanceur, lu, cat, pc.formeChoisie), cles).map((o) => sousSonEpreuve(o, pc.epreuvesDesOptions?.[o.cle])) : []), ...(pc.desDuSort ? { desDuSort: pc.desDuSort } : {}), ...(pc.rituel?.lancement ? { lancement: pc.rituel.lancement } : {}) };
  if (lanceur) lierLesDesDuSort(joue, lanceur, cat);
  if (support && !('grimoire' in support)) return { ...joue, lecture: support };
  const spell = support?.inscription ? sortInscrit(lu, support.uid) : joue;
  if (!support?.grimoire || spell.cn == null) return spell;
  const subject = { id: spell.id, domain: spell.domain?.id, kind: spell.isRitual ? ('rituel' as const) : ('sort' as const) };
  const reduit = spell.ritual?.reduced;
  const grimoire = support.inscription ? lanceur && carriedGrimoire(lanceur, pc.spellId, cat)?.uid : support.uid;
  const auLivre = niModsAuLivre(lanceur?.items?.find((i) => i.uid === grimoire), cat);
  const auGrimoire = (cn: number): number => effectiveCastingNumber(cn, subject, auLivre);
  return { ...spell, ...(grimoire ? { grimoire } : {}), cn: auGrimoire(spell.cn), ...(spell.ritual && reduit ? { ritual: { ...spell.ritual, reduced: { ...reduit, cn: auGrimoire(reduit.cn) } } } : {}) };
}

/** Le Rituel `sort` tel que le lit `lanceur` : à son grimoire, au NI de sa créature. VDM 12 l.11, l.207 */
export const sortLu = (lanceur: Combatant, sort: SpellData, rituel: RituelEnCours, cat: Catalogue) =>
  garanti(effectiveSpellOf({ spellId: sort.id, rituel, ...(rituel.grimoire ? { support: { uid: carriedGrimoire(lanceur, sort.id, cat)?.uid ?? '', grimoire: true as const } } : {}) }, lanceur, cat), sort.id, 'Rituel');

/** L'option `o` une fois son Test tranché : les valeurs et les effets de sa réussite, ou ceux de son échec. HEPG 42 l.247 ; TOS 28 l.97 */
const sousSonEpreuve = (o: OptionDuLancement, reussie: boolean | undefined): OptionDuLancement & { dAbord?: SpellData['effects'] } => (!o.epreuve || reussie === undefined ? o
  : reussie ? { ...o, valeursDuSort: { ...o.valeursDuSort, ...o.epreuve.valeursDuSort }, dAbord: o.epreuve.effects } : { ...o, dAbord: o.epreuve.echec });

/** La première option prise par l'incantation `pc` dont le Test reste à jeter. HEPG 42 l.95, l.247 */
export function epreuveDue(pc: IncantationEnCours, caster: Combatant, cat: Catalogue): OptionDuLancement | undefined {
  const sort = pc.optionsDeSurincantation?.length ? effectiveSpellOf({ spellId: pc.spellId, domaine: pc.domaine }, caster, cat) : undefined;
  return sort && optionsPrises(optionsDuLancement(caster, sort, cat, pc.formeChoisie), pc.optionsDeSurincantation).find((o) => o.epreuve && pc.epreuvesDesOptions?.[o.cle] === undefined);
}
