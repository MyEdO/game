/**
 * L'offre d'options de Surincantation d'un lancement : les groupes que le Sort écrit et ceux que les Talents du lanceur
 * ou son Domaine ouvrent, lus par la fenêtre, le réglage, l'IA et la résolution. LDB 47 l.17 ; TT 11 l.124
 */
import type { SpellData } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { buildActorView } from './actorView';
import { evalCondition } from './conditionsDuFlux';
import { domaineQuiRegit } from './canauxDeMagie';
import { sortInfligeDesDegats } from './testDeMagie';
import { opsDeFormeDuSort } from './formesAuChoix';
import { valeurSansTirage } from './formule';
import { domaineDuLancement } from './grimoire';
import { politiqueDIncantation } from './politiqueDIncantation';
import { traitsFacultatifsDeLaForme } from './polymorph';
import { traitLisible } from './traits/dispatch';
import { effectiveTalents } from './talentEffects';
import type { Combatant, EffectSource } from './types';

type GroupeDeSurincantation = NonNullable<SpellData['surincantation']>[number];

/** L'identité STABLE d'une option : la catégorie et l'id de son porteur, puis son id. */
export type CleDOption = `${'spells' | 'talents' | 'domains'}:${string}:${string}`;

/** Une option offerte, sous sa clé. */
export type OptionDuLancement = NonNullable<GroupeDeSurincantation['options']>[number] & { cle: CleDOption };

/** Un groupe offert : `source` nomme son porteur, `ouvert` dit sa condition tenue par le lanceur et sa cible, `price` se paie une fois pour tout le groupe,
 *  `echelle` dit que condition et prix valent aussi pour l'option « par +N DR » du Sort (`cransDOption`). */
export interface GroupeDuLancement extends Omit<GroupeDeSurincantation, 'options'> {
  source: EffectSource;
  ouvert: boolean;
  options: OptionDuLancement[];
}

/** Les Traits facultatifs qu'une métamorphose de `sort` met à prix pour `lanceur` sous la forme `forme`, en options. LDB 48 l.23 ; VDM 69 l.228 ; CRB 071 l.27 */
const traitsEnOptions = (lanceur: Combatant, sort: Pick<SpellData, 'effects'>, forme: string | undefined, cat: Catalogue): GroupeDeSurincantation[] => {
  const options = opsDeFormeDuSort(sort, lanceur, cat).flatMap((op) => (op.op === 'polymorph' ? traitsFacultatifsDeLaForme(op, forme, cat) : [])).map(({ dr, trait }) => ({
    id: [trait.id, trait.arg].filter(Boolean).join('-'),
    label: traitLisible(trait, undefined, cat),
    dr,
    effects: { kind: 'effet' as const, effet: { type: 'ops' as const, on: 'target' as const, ops: [{ op: 'grantTrait' as const, trait }] } },
  }));
  return options.length ? [{ options }] : [];
};

/** Les effets d'attribut d'une option, tamponnés de leur porteur, sous les Blessures infligées quand son groupe les exige. TOS 28 l.5 */
const attributDeLOption = (attribut: NonNullable<OptionDuLancement['attribut']>, source: EffectSource, siDegats: true | undefined): OptionDuLancement['attribut'] =>
  attribut.map((e) => ({ ...e, source, ...(siDegats ? { flow: { kind: 'si' as const, condition: { kind: 'woundsDealt' as const, op: '>' as const, value: 0 }, alors: e.flow } } : {}) }));

/** Les groupes d'options offerts à `lanceur` pour `sort` sous la forme `forme` (`formesAuChoix`), visant `cible`, ceux du Sort d'abord, puis du Domaine qui le régit (`domaineQuiRegit`), puis par Talent ; aucun quand sa famille ne se
 *  surincante pas (`magieMineureSimple`, CRB 071 l.63). */
export function optionsDuLancement(
  lanceur: Combatant, sort: Pick<SpellData, 'id' | 'domain' | 'surincantation'> & Parameters<typeof sortInfligeDesDegats>[0] & Pick<SpellData, 'famille' | 'effects'>, cat: Catalogue = catalogueDuProcessus(), forme?: string, cible?: Combatant,
): GroupeDuLancement[] {
  if (sort.famille === 'mineure' && politiqueDIncantation('magieMineureSimple', cat)) return [];
  const domaine = domaineDuLancement(lanceur, sort, cat);
  const regissant = domaineQuiRegit(lanceur, sort, cat);
  const talents = [...new Set(effectiveTalents(lanceur, cat).filter((t) => (t.times ?? 1) >= 1).map((t) => t.talentId))];
  const porteurs = [
    { porteur: `spells:${sort.id}` as const, source: { kind: 'sort', id: sort.id } as const, groupes: [...sort.surincantation ?? [], ...traitsEnOptions(lanceur, sort, forme, cat)] },
    ...(regissant === undefined ? [] : [{ porteur: `domains:${regissant}` as const, source: { kind: 'domaine', id: regissant } as const, groupes: entreeDe('domains', regissant, cat)?.surincantation ?? [] }]),
    ...talents.map((id) => {
      const offre = entreeDe('talents', id, cat)?.surincantation;
      return { porteur: `talents:${id}` as const, source: { kind: 'talent', id } as const, groupes: offre && offre.domain.id === domaine ? offre.groupes : [] };
    }),
  ];
  const caster = porteurs.some((p) => p.groupes.length) ? buildActorView(lanceur, cat) : undefined;
  const inflige = sortInfligeDesDegats(sort);
  return porteurs.flatMap(({ porteur, source, groupes }) => groupes.filter((g) => inflige || !g.siDegats).map(({ options = [], ...groupe }) => ({
    ...groupe,
    source,
    ouvert: !groupe.when || evalCondition(groupe.when, { flags: {}, gameTime: 0, caster, target: buildActorView(cible, cat) }, cat),
    options: options.map((option) => ({ ...option, ...(option.attribut ? { attribut: attributDeLOption(option.attribut, source, groupe.siDegats) } : {}), cle: `${porteur}:${option.id}` as const })),
  })));
}

/** Combien de fois `cles` prend l'option de clé `cle`. LDB 47 l.17 */
export const nombreDePrises = (cles: readonly string[], cle: string): number => cles.filter((c) => c === cle).length;

/** Les prises que `o` admet au plus : une, ou, sous « chaque », son `max` lu sur `lanceur`. LDB 47 l.17 ; LDB 43 l.20 */
export const prisesAuPlus = (o: Pick<OptionDuLancement, 'chaque' | 'max'>, lanceur: Combatant, cat: Catalogue): number =>
  (!o.chaque ? 1 : o.max === undefined ? Infinity : valeurSansTirage(o.max, lanceur, cat));

/** Les options de `groupes` que `cles` retient, dans l'ordre de l'offre, chacune une fois par prise. */
export const optionsPrises = (groupes: readonly GroupeDuLancement[], cles: readonly string[] = []): OptionDuLancement[] =>
  groupes.flatMap((g) => g.options).flatMap((o) => cles.filter((c) => c === o.cle).map(() => o));

/** Les options `cles` en prennent-elles une d'un groupe exclusif avec une autre, ou, `horsOptions`, avec un pas d'axe ? TT 11 l.124 */
export const exclusionRompue = (groupes: readonly GroupeDuLancement[], cles: readonly string[] = [], horsOptions = false): boolean =>
  (horsOptions || cles.length > 1) && groupes.some((g) => g.exclusif && g.options.some((o) => cles.includes(o.cle)));

/** Les groupes dont le prix est dû : une de leurs options est prise, ou des DR vont à l'échelle qu'ils gouvernent. */
export const groupesPris = (groupes: readonly GroupeDuLancement[], cles: readonly string[] = [], drDOption = 0): GroupeDuLancement[] =>
  groupes.filter((g) => (g.echelle && drDOption > 0) || g.options.some((o) => cles.includes(o.cle)));
