/**
 * Les options d'un nœud `choix`, communes à ses deux exécuteurs (`resolveFlowChoice` en combat, `ouvrirLeChoixDuFlow` en
 * scène) : celles qui s'ouvrent au décideur, l'étape qui les offre, celle qu'il a prise.
 */
import { t } from '../i18n';
import { dataLabel } from '../data/schemas/dataLabel';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Effect, Flow } from '../data/schemas/defs-scenes/effets';
import type { CoutChiffre } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { Flow as CoreFlow } from '../engine/flowCore';
import { formatMoney, toBrass } from '../engine/money';
import { deployerLesOptions } from '../engine/optionsDuChoix';
import type { Combatant } from '../engine/types';
import { libelleDuCout } from './codex/mots/flux';
import { metaDuPrix, refusDuPrix, resoudreLePrix, type MetaDuPrix, type PrixResolu } from './bourseFlow';
import type { CascadeStep } from './pendings/cascade';

export type NoeudDeChoix = Extract<Flow, { kind: 'choix' }>;
export type OptionDuNoeud = NoeudDeChoix['options'][number];

/** Le coût `cout` une fois ses points chiffrés ; rien d'un gabarit. */
export const coutChiffre = (cout: OptionDuNoeud['cout']): CoutChiffre | undefined =>
  (cout && typeof cout.points === 'number' ? { en: cout.en, points: cout.points } : undefined);

/** L'option prise telle que l'étape la porte, sérialisable : son prix résolu à l'offre (`prixDeLEtape`).
 *  MyEdO/game#5468 ; MyEdO/game#5480 */
export type OptionPortee = Pick<OptionDuNoeud, 'id' | 'flow'> & { cout?: CoutChiffre } & MetaDuPrix;

/** Une option qui s'ouvre, son prix résolu. */
export interface OptionOuverte { option: OptionDuNoeud; prix?: PrixResolu }

/** Les réponses « Oui », qui joue `flow`, et « Non » d'un choix dont l'invite porte la question. */
export const ouiOuNon = <E = Effect>(flow: CoreFlow<E> | undefined, sinon?: CoreFlow<E>): Extract<CoreFlow<E>, { kind: 'choix' }>['options'][number][] => [
  { id: 'oui', label: t('valeur.oui'), ...(flow ? { flow } : {}) },
  { id: 'non', label: t('valeur.non'), ...(sinon ? { flow: sinon } : {}) },
];

/** Le nœud `noeud`, ses sources d'options lues sur `cible` (`deployerLesOptions`). */
export const choixDeploye = (noeud: NoeudDeChoix, cible: Combatant | undefined, cat: Catalogue, drDOption?: number, duMonde?: Parameters<typeof deployerLesOptions>[4]): NoeudDeChoix =>
  (noeud.options.some((o) => o.parmi) ? { ...noeud, options: deployerLesOptions(noeud.options, cible, cat, drDOption, duMonde) } : noeud);

/** Le prix `prix` en mots : son montant, s'il en a un ou ne prend rien d'autre, puis ses objets. */
const prixDit = ({ montant, objets }: PrixResolu, cat: Catalogue): string[] => [
  ...(toBrass(montant) || !objets.length ? [formatMoney(montant)] : []),
  ...objets.map(({ objet, nombre }) => t('opt.auCout.objet', { nombre, objet: refLabel('trappings', { id: objet }, undefined, cat) })),
];

/** Les options de `noeud` qui s'ouvrent au décideur : celles que retient `ouverte`, dont les payeurs couvrent le `prix`
 *  (`refusDuPrix`, le décideur payant un prix `heros`). MyEdO/game#5468 */
export const optionsOuvertes = (s: Parameters<typeof resoudreLePrix>[0] & Parameters<typeof refusDuPrix>[0], noeud: NoeudDeChoix, decideurId: string | undefined, ouverte: (o: OptionDuNoeud) => boolean): OptionOuverte[] =>
  noeud.options.filter(ouverte).flatMap((option) => {
    if (!option.price) return [{ option }];
    const prix = resoudreLePrix(s, option.price, decideurId);
    return refusDuPrix(s, prix) ? [] : [{ option, prix }];
  });

/** Ce que l'étape offre pour `ouvertes`, chaque libellé disant son coût, et ce qu'elle en porte à son applier. */
export function offreDesOptions(ouvertes: readonly OptionOuverte[], cat: Catalogue) {
  return {
    options: ouvertes.map(({ option: { id, label, cout }, prix }) => {
      const couts = [cout ? libelleDuCout(cout, 'cout', cat) : undefined, ...(prix ? prixDit(prix, cat) : [])].filter(Boolean).join(t('opt.auCout.separateur'));
      return { key: id, label: couts ? t('opt.auCout', { reponse: label, cout: couts }) : dataLabel(label) };
    }),
    optionsDuChoix: ouvertes.map(({ option: { id, flow, cout }, prix }): OptionPortee => {
      const chiffre = coutChiffre(cout);
      return { id, ...(flow ? { flow } : {}), ...(chiffre ? { cout: chiffre } : {}), ...(prix ? metaDuPrix(prix) : {}) };
    }),
  };
}

/** Un choix DÛ : chaque option a son effet, aucune ne coûte. VDM 12 l.254 */
export const choixDu = (options: readonly OptionPortee[]): boolean =>
  options.every((o) => o.flow && o.cout === undefined && o.prixDuChoix === undefined);

/** L'option que l'étape `step` a retenue. */
export const optionPrise = (step: Pick<CascadeStep, 'chosen' | 'meta'>): OptionPortee | undefined => step.meta?.optionsDuChoix?.find((o) => o.id === step.chosen);
