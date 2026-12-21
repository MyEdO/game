/**
 * Les quêtes de la partie, successives, en étapes qui mènent le joueur aux écrans : d'abord le tutoriel d'une partie
 * neuve (le hameau, puis la première expédition), puis une quête par route, l'ouvrir au Cartographe et en vaincre le
 * maître, jusqu'à la dernière, abattre l'Autel du Chaos. Quêtes, étapes, ordre et textes : valeurs d'adaptation,
 * MyEdO/game#5129.
 *
 * Les étapes sont les objectifs du noyau (`setObjective`, #5213) : posées en pile à la partie neuve, l'étape en cours au
 * sommet. Une étape à `quand` se solde par le noyau quand ses drapeaux de fait sont posés ; une étape à paliers se solde
 * par le paiement de l'offre qui développe l'établissement jusqu'à eux (`ameliorer`).
 */
import { drapeauDuBoss, objectifsDeLaPartie, type ConditionCondCtx, type FlowDeScene, type IdEtablissement, type Prix } from '../noyau';
import type { PartieDuRoguelite } from './etat';
import { DESTINATIONS } from './valeurs';
import { auComptoir, noter } from './outils';

/** L'écran qu'une étape mène : un établissement, ou le départ préparé au Cartographe. */
export type EcranDeQuete = IdEtablissement | 'depart';

/** Le niveau `niveau` de l'établissement `etablissement`, atteint par l'offre qui le développe. */
export interface Palier { etablissement: IdEtablissement; niveau: number }

/** `quete` : le nom de la quête dont l'étape fait partie ; `mene` : l'écran que le geste de l'étape ouvre, sans lui
 *  l'étape se joue sur l'écran où l'on est ; `quand` : les drapeaux de fait qui la soldent ; `seSoldeAuPalier` : les
 *  paliers dont l'un, atteint, la solde. */
export interface Etape {
  id: string; quete: string; titre: string; consigne: string; mene?: EcranDeQuete; quand?: ConditionCondCtx;
  seSoldeAuPalier?: readonly Palier[];
}

/** Les drapeaux de fait d'histoire que les gestes posent (`constater`). */
export const FAIT = {
  vivres: 'vu-vivres',
  expeditionPartie: 'expedition-partie',
  salleFranchie: 'salle-franchie',
  expeditionRentree: 'expedition-rentree',
} as const;
/** Le drapeau de l'écran `ecran` ouvert. */
export const faitDeLEcran = (ecran: EcranDeQuete): string => `vu-${ecran}`;

const fait = (expr: string): ConditionCondCtx => ({ kind: 'flag', expr });
const lUnDe = (...drapeaux: string[]): ConditionCondCtx => ({ kind: 'any', of: drapeaux.map(fait) });

/** Le nom de la quête de la route `d`, la `i`-ième : la dernière abat l'Autel. */
const quete = (d: (typeof DESTINATIONS)[number], i: number): string => (i === DESTINATIONS.length - 1 ? `Abattre l’${d.nom}` : d.nom);

/** La première quête d'une partie neuve, le tutoriel. */
const RELEVER_GRISEFOSSE = 'Relever Grisefosse';
export const TUTORIEL: readonly Etape[] = ([
  { id: 'auberge', titre: 'Le hameau en ruine', mene: 'relais',
    consigne: 'Seuls l’Auberge, la Forge et le Cartographe tiennent debout. L’auberge engage et loge vos héros.',
    quand: fait(faitDeLEcran('relais')) },
  { id: 'forge', titre: 'S’équiper', mene: 'forge',
    consigne: 'La Forge vend armes et armures : comparez-les à ce que porte chaque héros.',
    quand: fait(faitDeLEcran('forge')) },
  { id: 'route', titre: 'Choisir une route', mene: 'cartographe',
    consigne: 'Le Cartographe connaît la lisière du Reikwald : préparez-y le départ.',
    quand: lUnDe(faitDeLEcran('depart'), FAIT.expeditionPartie) },
  { id: 'vivres', titre: 'Emporter des vivres', mene: 'depart',
    consigne: 'Sans vivres, un héros ne guérit plus et la faim l’affaiblit : achetez-lui des rations, une par jour de route.',
    quand: lUnDe(FAIT.vivres, FAIT.expeditionPartie) },
  { id: 'partir', titre: 'Partir', mene: 'depart',
    consigne: 'Choisissez quatre héros par rôle : front, tireur, soigneur, lanceur. Puis partez.',
    quand: fait(FAIT.expeditionPartie) },
  { id: 'salle', titre: 'Franchir une salle',
    consigne: 'Avancez. Dans une salle à choix, le héros que vous désignez tente l’action et en subit l’échec.',
    quand: lUnDe(FAIT.salleFranchie, FAIT.expeditionRentree) },
  { id: 'rentrer', titre: 'Rentrer à temps',
    consigne: 'Rentrez avant que le groupe ne tombe : l’or, les trophées et les PX reviennent avec lui.',
    quand: fait(FAIT.expeditionRentree) },
  { id: 'batir', titre: 'Relever une ruine', mene: 'hospice',
    consigne: 'L’or rapporté relève les ruines : l’Hospice soigne, la Salle d’armes fait progresser.',
    seSoldeAuPalier: [{ etablissement: 'hospice', niveau: 1 }, { etablissement: 'salle', niveau: 1 }] },
] satisfies Omit<Etape, 'quete'>[]).map((q) => ({ ...q, quete: RELEVER_GRISEFOSSE }));

/** Les quêtes des routes, une par route jusqu'à l'Autel, qui porte la dernière : la route fermée s'ouvre au
 *  Cartographe, puis son maître se vainc. */
export const ROUTES: readonly Etape[] = DESTINATIONS.flatMap((d, i): Etape[] => [
  ...(d.palier ? [{ id: `ouvrir-${d.id}`, quete: quete(d, i), titre: 'Ouvrir la route', mene: 'cartographe' as const,
    consigne: 'Le Cartographe ouvre la route suivante contre de l’or et des trophées rapportés.',
    seSoldeAuPalier: [{ etablissement: 'cartographe' as const, niveau: d.palier }] }] : []),
  { id: `maitre-${d.id}`, quete: quete(d, i), titre: 'Vaincre son maître', mene: 'depart',
    consigne: d.recit,
    quand: fait(drapeauDuBoss(d.id)) },
]);

const ETAPES: readonly Etape[] = [...TUTORIEL, ...ROUTES];

/** L'étape en cours : l'objectif au sommet de la pile de la partie (`objectifsDeLaPartie`) ; `null` une fois l'Autel
 *  abattu. Sa quête est la quête en cours. MyEdO/game#7017 */
export function etapeCourante(e: PartieDuRoguelite): Etape | null {
  const partie = objectifsDeLaPartie(e.etat.objectives);
  const sommet = partie[partie.length - 1];
  return sommet ? ETAPES.find((q) => q.id === sommet.id)! : null;
}

/** Le tutoriel court tant qu'une de ses étapes reste dans la pile. */
export const tutorielEnCours = (e: PartieDuRoguelite): boolean => objectifsDeLaPartie(e.etat.objectives).some((o) => TUTORIEL.some((q) => q.id === o.id));

/** Pose les quêtes d'une partie neuve, la première étape au sommet de la pile. */
export function poserLesQuetes(e: PartieDuRoguelite): void {
  const flow: FlowDeScene = { kind: 'sequence', etapes: [...ETAPES].reverse().map((q) => ({
    kind: 'effet', effet: { type: 'setObjective', id: q.id, titre: q.titre, desc: q.titre, ...(q.quand ? { quand: q.quand } : {}) },
  })) };
  const { refus } = auComptoir(e, flow);
  if (refus) throw new Error(refus);
}

/** Les étapes encore dans la pile que le niveau `niveau` de l'établissement `etablissement` solde. */
export function etapesQueSoldeLePalier(e: PartieDuRoguelite, etablissement: IdEtablissement, niveau: number): Etape[] {
  return ETAPES.filter((q) => q.seSoldeAuPalier?.some((p) => p.etablissement === etablissement && p.niveau <= niveau)
    && objectifsDeLaPartie(e.etat.objectives).some((o) => o.id === q.id));
}

/** Joue au comptoir le Flow d'un geste qui solde des étapes ; le tutoriel qu'il achève se dit à la chronique. */
export function jouerLeFait(e: PartieDuRoguelite, flow: FlowDeScene, label?: string, prix?: Prix): string | null {
  const courait = tutorielEnCours(e);
  const { refus } = auComptoir(e, flow, label, prix);
  if (refus) return refus;
  if (courait && !tutorielEnCours(e)) noter(e, 'La compagnie connaît le métier : à elle de relever Grisefosse.');
  return null;
}

/** Le Flow qui pose le drapeau de fait `drapeau`. */
export const flowDuFait = (drapeau: string): FlowDeScene => ({ kind: 'effet', effet: { type: 'setFlag', flag: drapeau, value: true } });

/** Pose le drapeau de fait `drapeau`, s'il ne l'est pas ; rend le refus de son Flow. */
export const constater = (e: PartieDuRoguelite, drapeau: string): string | null => (e.etat.flags[drapeau] ? null : jouerLeFait(e, flowDuFait(drapeau)));

/** Le Flow qui solde les étapes `etapes`. */
export const flowDuSolde = (etapes: readonly Etape[]): FlowDeScene => ({
  kind: 'sequence', etapes: etapes.map((q) => ({ kind: 'effet', effet: { type: 'clearObjective', id: q.id } })),
});

/** Passe le tutoriel, depuis les réglages : ses étapes encore dans la pile la quittent. */
export function passerLeTutoriel(e: PartieDuRoguelite): void {
  const { refus } = auComptoir(e, flowDuSolde(TUTORIEL.filter((q) => objectifsDeLaPartie(e.etat.objectives).some((o) => o.id === q.id))));
  if (refus) throw new Error(refus);
}
