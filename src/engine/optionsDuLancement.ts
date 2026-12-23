/**
 * L'offre d'options de Surincantation d'un lancement : les groupes que le Sort écrit et ceux que les Talents du lanceur
 * ouvrent à son Domaine, lus par la fenêtre, le réglage, l'IA et la résolution. LDB 47 l.17
 */
import type { SpellData } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { buildActorView } from './actorView';
import { evalCondition } from './flowCore';
import { domaineDuLancement } from './grimoire';
import { effectiveTalents } from './talentEffects';
import type { Combatant } from './types';

type GroupeDeSurincantation = NonNullable<SpellData['surincantation']>[number];

/** L'identité STABLE d'une option : la catégorie et l'id de son porteur, puis son id. */
export type CleDOption = `${'spells' | 'talents'}:${string}:${string}`;

/** Une option offerte, sous sa clé. */
export type OptionDuLancement = NonNullable<GroupeDeSurincantation['options']>[number] & { cle: CleDOption };

/** Un groupe offert : `ouvert` dit sa condition tenue par le lanceur, `prix` se paie une fois pour tout le groupe,
 *  `echelle` dit que condition et prix valent aussi pour l'option « par +N DR » du Sort (`cransDOption`). */
export interface GroupeDuLancement extends Omit<GroupeDeSurincantation, 'options'> {
  ouvert: boolean;
  options: OptionDuLancement[];
}

/** Les groupes d'options offerts à `lanceur` pour `sort`, ceux du Sort d'abord, puis par Talent. */
export function optionsDuLancement(
  lanceur: Combatant, sort: Pick<SpellData, 'id' | 'domainId' | 'surincantation'>, cat: Catalogue = catalogueDuProcessus(),
): GroupeDuLancement[] {
  const domaine = domaineDuLancement(lanceur, sort, cat);
  const talents = [...new Set(effectiveTalents(lanceur, cat).filter((t) => (t.times ?? 1) >= 1).map((t) => t.talentId))];
  const porteurs = [
    { porteur: `spells:${sort.id}` as const, groupes: sort.surincantation ?? [] },
    ...talents.map((id) => {
      const offre = entreeDe('talents', id, cat)?.surincantation;
      return { porteur: `talents:${id}` as const, groupes: offre && offre.domaine.id === domaine ? offre.groupes : [] };
    }),
  ];
  const caster = porteurs.some((p) => p.groupes.length) ? buildActorView(lanceur, cat) : undefined;
  return porteurs.flatMap(({ porteur, groupes }) => groupes.map(({ options = [], ...groupe }) => ({
    ...groupe,
    ouvert: !groupe.condition || evalCondition(groupe.condition, { flags: {}, gameTime: 0, caster }, cat),
    options: options.map((option) => ({ ...option, cle: `${porteur}:${option.id}` as const })),
  })));
}
