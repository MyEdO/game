/**
 * Les marques durables (#3834, #5876) : ce que chaque entité qui dure sur un combattant montre au-dessus de lui tant
 * qu'il la porte (un État, une Psychologie active, un effet actif, une posture ou une concentration, le tour qu'une
 * cause lui fait perdre), sa marque en donnée (`champsDeMarque`, `src/data/schemas/grammaire/marque.ts`). L'hôte
 * nomme, dessine et joue ce qu'il reçoit, sans rien décider. Aucune conséquence de règle.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { actionDuVerbe, collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { visuelDeLumiereSchema, type VisuelDeMarque } from '../data/schemas/grammaire/marque';
import { sonDEffet, type SonDEffet } from '../data/schemas/sons/registre';
import { isVehicle } from '../engine/coque';
import { mouvementDeVol } from '../engine/encumbrance';
import { afflictionsDe, isPsychAfflictionActive } from '../engine/psychology';
import type { CATEGORY_BY_SOURCE_KIND, Combatant, EffectSource } from '../engine/types';
import { renduDuSort } from './effetsDeLAppel';
import type { BattleState, ShootingStance } from './etatDeBataille';
import { aAgiCeRound } from './monde/combatants';
import type { ModeDeTouche } from '../data/schemas/grammaire/valeurs/combat';

/** Ce qu'une cause fait perdre au tour de son porteur, ce Round ou au prochain : son tour entier, son Action ou son Mouvement. */
export type PerteDuTour = 'tour' | 'action' | 'mouvement';

/**
 * Une marque durable (`vue.marques`, #3834) montre une entité qui dure sur son porteur, tant qu'il la porte : sa teinte,
 * son visuel, son son en boucle et s'il couche son porteur, en donnée (`marqueCouleur`, `marqueVisuel`, `marqueSon`,
 * `couche`). L'hôte la nomme par son entité (`id`).
 */
export interface MarqueDEtat {
  /** l'entité qui la porte ; d'une perte (`perte`), sa cause. */
  id: EffectSource;
  /** son cumul : la valeur d'un État, 1 pour toute autre entité. */
  valeur: number;
  /** ce que l'entité `id` fait perdre au prochain tour du porteur ; `null` : l'entité elle-même. */
  perte: PerteDuTour | null;
  /** sa teinte `#rrggbb`. */
  couleur: string;
  /** le visuel qui entoure le porteur ; `null` : son nom seul. */
  visuel: VisuelDeMarque | null;
  /** la famille de scènes de son visuel : `flammes` pour un visuel de lumière, `marques` pour une marque de figure ;
   *  `null` sans visuel. */
  famille: 'flammes' | 'marques' | null;
  /** le son joué en boucle sur le porteur ; `null` : aucun. */
  son: SonDEffet | null;
  /** son porteur se dessine couché tant qu'il la porte. */
  couche: boolean;
}

/** La teinte d'une marque dont l'entité n'en déclare aucune. */
export const TEINTE_DE_LA_MARQUE = '#d8d0b8';

/** Le dataset de chaque nature d'entité dont les entrées composent les champs de marque (`champsDeMarque`). */
const DATASET_DE_MARQUE = { etat: 'etats', psychologie: 'psychologies', action: 'actions', talent: 'talents', trait: 'traits' } as const satisfies Partial<typeof CATEGORY_BY_SOURCE_KIND>;

const familleDuVisuel = (visuel: VisuelDeMarque): 'flammes' | 'marques' =>
  visuelDeLumiereSchema.safeParse(visuel).success ? 'flammes' : 'marques';

/** Les champs de marque de l'entité `id`, aucun hors des datasets qui les composent. */
function champsDeLEntite(id: EffectSource, cat: Catalogue) {
  const dataset = id.kind in DATASET_DE_MARQUE ? DATASET_DE_MARQUE[id.kind as keyof typeof DATASET_DE_MARQUE] : undefined;
  return dataset && entreeDe(dataset, id.id, cat);
}

/** La teinte de l'entité `id` sans teinte de marque : celle de son sort lancé par `lanceur` au Domaine `lance`, sinon `TEINTE_DE_LA_MARQUE`. */
const teinteDeRepli = (id: EffectSource, lanceur: Combatant | undefined, lance: string | undefined, cat: Catalogue): string =>
  id.kind === 'sort' || id.kind === 'priere' ? renduDuSort(id.id, lanceur, cat, lance).couleur : TEINTE_DE_LA_MARQUE;

/** La marque de l'entité `id` à la valeur `valeur` ; `perte` : la perte qu'elle cause ; `sort` : le sort qui la teint
 *  (Focalisation, Dissipation) ; `lanceur` : celui du sort qui la teint ; `lance` : le Domaine où il l'a lancé. */
export function marqueDeLEntite(id: EffectSource, cat: Catalogue = catalogueDuProcessus(), { valeur = 1, perte = null, sort, lanceur, lance }: { valeur?: number; perte?: PerteDuTour | null; sort?: string; lanceur?: Combatant; lance?: string } = {}): MarqueDEtat {
  const champs = champsDeLEntite(id, cat);
  const visuel = perte ? undefined : champs?.marqueVisuel;
  return {
    id,
    valeur,
    perte,
    couleur: sort ? renduDuSort(sort, lanceur, cat, lance).couleur : champs?.marqueCouleur ?? teinteDeRepli(id, lanceur, lance, cat),
    visuel: visuel ?? null,
    famille: visuel ? familleDuVisuel(visuel) : null,
    son: !perte && champs?.marqueSon ? sonDEffet(champs.marqueSon.id) : null,
    couche: !perte && !!champs?.couche,
  };
}

/** Les pertes du tour de `c`, une par cause : son tour entier quand une même cause lui ôte Action et Mouvement. Celle de
 *  ce Round seul ne coûte rien à qui a déjà eu son tour (`aAgiCeRound`). */
function pertesDuTour(c: Combatant, battle: Parameters<typeof marquesDuCombattant>[1]): { cause: EffectSource; perte: PerteDuTour }[] {
  const passe = battle?.order !== undefined && battle.turn !== undefined && aAgiCeRound({ order: battle.order, turn: battle.turn }, c.id);
  const causeDue = (due: Combatant['loseNextMovement']): EffectSource | undefined => (due && !(passe && due.ceRound === 'seule') ? { kind: due.kind, id: due.id } : undefined);
  const action = causeDue(c.loseNextAction);
  const mouvement = causeDue(c.loseNextMovement);
  if (action && mouvement && action.kind === mouvement.kind && action.id === mouvement.id) return [{ cause: action, perte: 'tour' }];
  return [...(action ? [{ cause: action, perte: 'action' as const }] : []), ...(mouvement ? [{ cause: mouvement, perte: 'mouvement' as const }] : [])];
}

/** L'action que joue le verbe `run` (`actionDuVerbe`), garantie par le registre. */
const actionJouee = (cat: Catalogue, run: string): EffectSource => ({ kind: 'action', id: actionDuVerbe(cat, run)! });

/** Les actions qui basculent les postures de tir armées `stance` (`actions.json › stance`). */
const posturesDeTir = (stance: ShootingStance | undefined, cat: Catalogue): EffectSource[] =>
  collectionDuCatalogue('actions', cat).flatMap((a) => (a.stance && stance?.[a.stance] ? [{ kind: 'action' as const, id: a.id }] : []));

/** Les actions qui basculent le mode de touche armé `mode` (`actions.json › modeDeTouche`). */
const modeDeTouche = (mode: ModeDeTouche | undefined, cat: Catalogue): EffectSource[] =>
  collectionDuCatalogue('actions', cat).flatMap((a) => (mode && a.modeDeTouche === mode ? [{ kind: 'action' as const, id: a.id }] : []));

/** La clé d'une marque, l'entité et sa perte. */
export const cleDeLaMarque = (m: MarqueDEtat): string => `${m.id.kind}:${m.id.id}:${m.perte ?? ''}`;

/** Les marques durables que porte `c`, une par entité, ses postures de tir lues au combat `battle`, dans l'ordre : ses
 *  États, ses Psychologies actives, ses effets actifs nommés par le symptôme qu'ils octroient ou par leur source, ses postures et concentrations, les Sorts `soins` dont il tient le soin ou la prière (`sourcesDesSoinsTenus`), le vol d'une
 *  coque ou de qui vole de ses ailes (`altitude`), puis les pertes de son prochain tour ; mort, aucune. `porteur` rend un combattant par son id : le lanceur du sort qui teint
 *  la marque. */
export function marquesDuCombattant(c: Combatant, battle: Pick<BattleState, 'stances'> & Partial<Pick<BattleState, 'order' | 'turn'>> | null | undefined, porteur: (id: string) => Combatant | undefined, cat: Catalogue = catalogueDuProcessus(), soins: readonly EffectSource[] = []): MarqueDEtat[] {
  if (c.dead) return [];
  const marques = [
    ...c.conditions.map((e) => marqueDeLEntite({ kind: 'etat', id: e.id }, cat, { valeur: e.value })),
    ...afflictionsDe(c, cat).filter((p) => isPsychAfflictionActive(p, cat)).map((p) => marqueDeLEntite({ kind: 'psychologie', id: p.type }, cat)),
    ...(c.activeEffects ?? []).flatMap((e) => {
      const entite: EffectSource | undefined = e.grantedSymptom ? { kind: 'symptome', id: e.grantedSymptom.symptom } : e.source;
      return entite ? [marqueDeLEntite(entite, cat, { lanceur: e.spell && porteur(e.spell.casterId), lance: e.spell?.domaine })] : [];
    }),
    ...(c.aiming ? [marqueDeLEntite(actionJouee(cat, 'prendreLaVisee'), cat)] : []),
    ...(c.defensiveStance ? [marqueDeLEntite(actionJouee(cat, 'prendreLaDefensive'), cat)] : []),
    ...modeDeTouche(c.modeDeTouche, cat).map((id) => marqueDeLEntite(id, cat)),
    ...posturesDeTir(battle?.stances?.[c.id], cat).map((id) => marqueDeLEntite(id, cat)),
    ...(c.focus ? [marqueDeLEntite(actionJouee(cat, 'focaliserLeSort'), cat, { sort: c.focus.spell, lanceur: c })] : []),
    ...(c.dispel ? [marqueDeLEntite(actionJouee(cat, 'dissiperLeSort'), cat, { sort: c.dispel.spellId, lanceur: porteur(c.dispel.spellCasterId) })] : []),
    ...soins.map((id) => marqueDeLEntite(id, cat, { lanceur: c })),
    ...((c.altitude ?? 0) > 0 && (isVehicle(c) || mouvementDeVol(c, cat) !== null) ? [marqueDeLEntite({ kind: 'trait', id: 'vol' }, cat)] : []), // LDB 85 l.437
    ...pertesDuTour(c, battle).map(({ cause, perte }) => marqueDeLEntite(cause, cat, { perte })),
  ];
  const vues = new Set<string>();
  return marques.filter((m) => !vues.has(cleDeLaMarque(m)) && !!vues.add(cleDeLaMarque(m)));
}
