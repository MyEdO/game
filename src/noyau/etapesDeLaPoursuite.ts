/** Les étapes d’une poursuite complexe : obstacles, rattrapage, création, épuisement et rupture. */
import { valeursDeLaPoursuite } from '../engine/pursuit';
import { objetsAuMonde } from '../engine/capabilities';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef, derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import type { CourseComplexe, ObstacleDeCourse } from '../data/schemas/grammaire/poursuite';
import type { RoleDansLaPoursuite } from '../data/schemas/grammaire/valeurs/poursuite';
import { catalogueDu } from '../engine/catalogueDu';
import { conditionGating } from '../engine/porteeDUnTest';
import { isConditionLocked, estTerrasse } from '../engine/poseDesEtats';
import { environnementDe, epreuveDEpuisement, obstacleDevant, type ObstaclePose } from '../engine/courseComplexe';
import { itemLabel } from '../engine/items/don';
import { nomDe } from '../engine/nom';
import { testDeRegle } from '../engine/reglesChiffrees';
import { type TestDesigne } from '../engine/skills';
import type { Combatant, Difficulty, EffectSource, ItemInstance, LigneDeDR, ModLine } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import {
  CONTEXTE_DE_LA_COURSE,
  competenceDe,
  drDePoursuite,
  milieuxDeLaCourse,
  monture,
  mouvementDeCourse,
  mouvementPar,
  porteurs,
  roleDansLaPoursuite,
  type CampsDePoursuite,
  type JeuLu,
} from './coureurs';
import { type CourseEnPoints } from './courseEnPoints';
import type { Get } from './flowTypes';
import { porteurParId } from './monde/combatants';
import { choiceStep, idDansLaSequence, monoStep } from './rollSeam';
import { groupeDUnSeul } from './jetDeGroupe';
import { type SequenceState } from './sequenceContract';
import { cielSubiPar } from './meteoDuLieu';
import { jetSurfaced, siegeDe } from './sieges';
import type { BuiltCascadeStep } from './stepBrand';
import { POURSUITE_COMPLEXE } from './poursuiteComplexe';
import { type CascadeStep } from './pendings/cascade';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  'courseAttelage', 'courseAllure', 'courseRupture', 'courseRound', 'courseRelevement', 'courseLiberation', 'courseEtreinte', 'courseCalme', 'courseNoyade', 'courseVehicule', 'courseControle',
  'coursePerception', 'courseDevantLObstacle', 'courseFranchir', 'courseEpreuve', 'courseCasse', 'courseRattrapage', 'courseCreer', 'courseChercher', 'coursePoser', 'courseEpuisement',
  'courseRelancer', 'courseObstacle', 'courseDistance', 'courseTrouver',
] as const;

/** La règle qui exige les Tests de la course. */
export const REGLE: EffectSource = { kind: 'regle', id: 'poursuite' };

/** La course de la règle lue, `undefined` quand la poursuite se joue autrement. */
export const regleDeLaCourse = (cat: Catalogue): CourseComplexe | undefined => entreeDe('regles', 'poursuite', cat)?.courseComplexe;

export const regleLue = (s: JeuLu): CourseComplexe => garanti(regleDeLaCourse(catalogueDu(s)), 'poursuite', 'règle de la poursuite complexe');

/** La poursuite complexe en cours, ou `undefined`. */
export function courseEnPointsOf(s: Pick<JeuLu, 'sequence'>): CourseEnPoints | undefined {
  const seq = s.sequence as SequenceState<CourseEnPoints> | null;
  return seq?.definition === POURSUITE_COMPLEXE ? seq.chargeUtile : undefined;
}

export const laCourse = (get: Get): CourseEnPoints => garanti(courseEnPointsOf(get()), 'poursuite', 'poursuite complexe en cours');

// ── LES COUREURS ─────────────────────────────────────────────────────────────────────────────────

/** Un coureur de la course : son rôle, sa Compétence de Mouvement, ses `betes`, sa monture ou son attelage, et le corps
 *  qui porte la course : la plus mal en point d'entre elles, sinon lui. AA 83 l.25, AA 83 l.99-112 */
export interface Coureur { h: Combatant; role: RoleDansLaPoursuite; allure: 'aPied' | 'enSelle' | 'attele'; skill: string; betes: Combatant[]; corps: Combatant; teste?: TestDesigne }

export function coureurDe(s: JeuLu, p: CourseEnPoints, h: Combatant): Coureur {
  const base = p.aPied.includes(h.id) ? competenceDe(s, 'a-pied') : p.skill;
  const skill = mouvementPar(s, h, base);
  const allure = skill === competenceDe(s, 'en-selle') ? 'enSelle' : skill === competenceDe(s, 'a-l-attelage') ? 'attele' : 'aPied';
  const cat = catalogueDu(s);
  const montee = monture(s, h, base);
  const betes = montee ? [montee] : p.attelage?.cocher === h.id ? p.attelage.betes.flatMap((id) => porteurParId(s, id) ?? []) : [];
  const coureur = [...p.fuyards, ...p.poursuivants].find((c) => c.id === h.id);
  return {
    h, skill, allure, role: p.fuyards.some((c) => c.id === h.id) ? 'fleeing' : 'pursuing', betes,
    corps: betes.find((b) => estTerrasse(b, cat)) ?? betes.find((b) => entraves(b, cat).length) ?? betes[0] ?? h,
    ...(coureur?.teste ? { teste: coureur.teste } : {}),
  };
}

export const camp = (s: JeuLu, p: CourseEnPoints, role: RoleDansLaPoursuite): Coureur[] => porteurs(s, p, role === 'fleeing' ? p.fuyards : p.poursuivants).map((h) => coureurDe(s, p, h));

export const tous = (s: JeuLu, p: CourseEnPoints): Coureur[] => [...camp(s, p, 'fleeing'), ...camp(s, p, 'pursuing')];

/** Le coureur `id`, dans l'état tel qu'il est. */
export const coureur = (get: Get, id: string | undefined): Coureur => coureurDe(get(), laCourse(get), garanti(porteurParId(get(), id ?? ''), id ?? '', 'coureur'));

/** Les États de `c` qui l'empêchent de se déplacer librement : au sol, sur place, ou sans Action. AA 83 l.47-49 ;
 *  LDB 16 l.35, l.66, l.125, l.135 ; EDOC 043 l.45 */
export const entraves = (c: Combatant, cat: Catalogue): Combatant['conditions'][number][] =>
  c.conditions.filter((e) => { const g = entreeDe('etats', e.id, cat)?.gating; return g?.action === 'none' || g?.movement === 'crawl' || g?.movement === 'none'; });

/** `c` ne se déplace plus librement : un État l'entrave, chez lui ou sous lui. AA 83 l.47-49 */
export const gene = ({ h, corps }: Coureur, cat: Catalogue): boolean =>
  [h, corps].some((c) => entraves(c, cat).length > 0);

/** `c` ne peut plus reprendre la course : terrassé, ou entravé par un État qu'aucun geste ne lève, ou par un effet qui le
 *  prive d'Action ou de Mouvement (`conditionGating`, États écartés). LDB 18 l.15 ; AA 83 l.47-49 */
export const horsDeCourse = ({ h, corps }: Coureur, cat: Catalogue): boolean =>
  [h, corps].some((c) => {
    const { noAction, movement } = conditionGating(c, cat, () => true);
    return estTerrasse(c, cat) || noAction || movement === 'crawl' || movement === 'none' || entraves(c, cat).some((e) => isConditionLocked(e, c, cat));
  });

export const libre = (c: Coureur, cat: Catalogue): boolean => !horsDeCourse(c, cat) && !gene(c, cat);

/** Les coureurs libres de leur Mouvement. */
export const libres = (s: JeuLu, p: CourseEnPoints, role?: RoleDansLaPoursuite): Coureur[] => (role ? camp(s, p, role) : tous(s, p)).filter((c) => libre(c, catalogueDu(s)));

/** L'écart d'un poursuivi au plus proche des poursuivants qui ne l'ont pas dépassé, `Infinity` quand ils l'ont tous fait.
 *  AA 83 l.7, l.42 */
export const ecartAuPlusProche = (p: CourseEnPoints, proie: string): number =>
  Math.min(Infinity, ...p.poursuivants.filter((x) => !p.depasses[x.id]?.includes(proie)).map((x) => p.positions[proie] - p.positions[x.id]));

export const obstacleDe = (s: JeuLu, rangee: string): ObstacleDeCourse => garanti(regleLue(s).obstacles.find((o) => o.id === rangee), rangee, 'Obstacle');

export const milieux = (s: JeuLu, p: CampsDePoursuite): readonly string[] => milieuxDeLaCourse(s, porteurs(s, p, roleDansLaPoursuite(s, p) === 'fleeing' ? p.fuyards : p.poursuivants)[0]);

/** Le Test imposé au seul `actor`, sous le temps qu'il subit (`cielSubiPar`), sa `ligne` jointe. EDOC 052 l.33 */
export const testDe = <L extends object>(get: Get, actor: Combatant, ligne?: L) =>
  ({ groupe: groupeDUnSeul(actor), ligne: { ciel: (h: Combatant) => cielSubiPar(get(), h.id), ...ligne } });

// ── LES FENÊTRES D'UN ROUND ──────────────────────────────────────────────────────────────────────

/** La carte que tient une étape : son id, unique dans la séquence, l'icône des courses, et `subi` pour qui fuit. VDM 75 l.211 */
export const carte = (get: Get, kind: (typeof GENRES_D_ETAPE)[number], id: string, meta: NonNullable<CascadeStep['meta']> = {}) =>
  ({ id: idDansLaSequence(get, `${kind}-${id}`), kind, icon: 'voyage/a-pied' as const, meta: { coureur: id, ...(laCourse(get).fuyards.some((c) => c.id === id) ? { subi: true as const } : {}), ...meta } });

/** L'enjeu d'un Test que la règle de la poursuite exige. */
export const enjeu = (cat: Catalogue) => derivedStake(REGLE, cat);

/** La Difficulté de course de `c` : celle de la règle, à pied celle de son Mouvement quand il est lent. AA 83 l.25-27 */
export function difficulteDeCourse(s: JeuLu, c: Coureur, mouvement: number): Difficulty {
  const regle = regleLue(s);
  const lent = c.allure === 'aPied' ? [...regle.allures].sort((a, b) => a.movement - b.movement).find((a) => mouvement <= a.movement) : undefined;
  return lent?.difficulty ?? garanti(testDeRegle('poursuite', c.allure === 'aPied' ? 'a-pied' : c.allure === 'enSelle' ? 'en-selle' : 'a-l-attelage', catalogueDu(s)).difficulty, 'poursuite', 'Difficulté de la course');
}

export const mouvementDe = (s: JeuLu, c: Coureur): number => mouvementDeCourse(s, c.h, c.role, c.skill);

/** Les coureurs arrivés devant un Obstacle qu'ils n'ont pas derrière eux. AA 83 l.56 */
export const devantUnObstacle = (s: JeuLu, p: CourseEnPoints): { c: Coureur; pose: ObstaclePose }[] =>
  libres(s, p).filter((c) => !p.arretes.includes(c.h.id)).flatMap((c) => { const pose = obstacleDevant(p, c.h.id); return pose ? [{ c, pose }] : []; });

/** Le Test qui négocie l'Obstacle `pose` ; en selle ou à l'attelage, la Compétence de Mouvement y tient lieu de la sienne.
 *  AA 83 l.58, l.82-96 */
export function etapeQuiNegocie(get: Get, c: Coureur, pose: ObstaclePose, percu: boolean): BuiltCascadeStep | undefined {
  const s = get();
  const cat = catalogueDu(s);
  const o = obstacleDe(s, pose.rangee);
  const surLeDR = drDePoursuite(s, c.h, c.role, c.skill);
  return monoStep({
    ...carte(get, 'courseFranchir', c.h.id, { obstacle: pose.uid }), label: t('step.course.negocier', { nom: nomDe(c.h), obstacle: dataLabel(o.label) }), ...testDe(get, c.h, { surLeDR: () => surLeDR }), contexte: CONTEXTE_DE_LA_COURSE[c.role],
    test: { skill: c.allure === 'aPied' ? o.skill : { id: c.skill } }, difficulty: percu ? o.difficulty : o.inapercu ?? o.difficulty,
    stake: combatStakeRef('poursuite-negocier', { values: { obstacle: o.label } }, cat),
  }, cat);
}

/** Ce que fait le coureur `c` de l'Obstacle qu'il voit : le négocier, le contourner où les lieux s'y prêtent, ou s'arrêter ;
 *  qu'aucun siège ne tient, il le négocie. Inaperçu, il le négocie. AA 83 l.54-56 */
export function etapeDevantLObstacle(get: Get, p: CourseEnPoints, c: Coureur, pose: ObstaclePose, percu: boolean): BuiltCascadeStep | undefined {
  const s = get();
  if (!percu || !jetSurfaced(s, c.h)) return etapeQuiNegocie(get, c, pose, percu);
  return choiceStep({
    ...carte(get, 'courseDevantLObstacle', c.h.id, { obstacle: pose.uid }), actorId: c.h.id,
    label: t('step.course.devantLObstacle', { nom: nomDe(c.h), obstacle: dataLabel(obstacleDe(s, pose.rangee).label) }),
    options: [
      { key: 'negocier', label: t('opt.course.negocier') },
      ...(p.evasion >= regleLue(s).contournerDes ? [{ key: 'contourner', label: t('opt.course.contourner'), detail: t('opt.course.contournerDetail') }] : []),
      { key: 'arreter', label: t('opt.course.arreter'), detail: t('opt.course.arreterDetail') },
    ],
    defaultChoice: 'negocier', stakeRule: { category: 'regles', id: 'poursuite' },
  });
}

export function etapesDesObstacles(get: Get, p: CourseEnPoints): (BuiltCascadeStep | undefined)[] {
  const s = get();
  const cat = catalogueDu(s);
  return devantUnObstacle(s, p).map(({ c, pose }) => {
    const { perception } = obstacleDe(s, pose.rangee);
    return perception ? monoStep({
      ...carte(get, 'coursePerception', c.h.id, { obstacle: pose.uid }), label: t('step.course.percevoir', { nom: nomDe(c.h) }), ...testDe(get, c.h),
      test: { skill: { id: 'perception' } }, difficulty: perception, stake: enjeu(cat),
    }, cat) : etapeDevantLObstacle(get, p, c, pose, true);
  });
}

/** Les poursuivis que `id` a rejoints et n'a pas dépassés. AA 83 l.42 */
export const rejointsPar = (p: CourseEnPoints, id: string): string[] =>
  p.fuyards.filter((f) => p.positions[f.id] <= p.positions[id] && !p.depasses[id]?.includes(f.id)).map((f) => f.id);

/** Les poursuivants libres qui ont rejoint un poursuivi. */
export const auContact = (s: JeuLu, p: CourseEnPoints): Coureur[] => libres(s, p, 'pursuing').filter((c) => rejointsPar(p, c.h.id).length);

/** Chaque poursuivant qui rejoint un poursuivi le charge, ou le dépasse pour un autre plus loin. Qu'aucun siège ne tient, il
 *  charge une proie que personne n'a encore chargée, une cible prioritaire de préférence, et dépasse les autres s'il en
 *  court une plus loin (valeur maison, #451). AA 83 l.42 */
export function etapesDuRattrapage(get: Get, p: CourseEnPoints): (BuiltCascadeStep | undefined)[] {
  const s = get();
  const pris: string[] = [];
  const voulues = p.policy.prioritaires ?? [];
  return auContact(s, p).map((c) => {
    const proies = rejointsPar(p, c.h.id);
    const plusLoin = p.fuyards.filter((f) => p.positions[f.id] > p.positions[c.h.id]).map((f) => f.id);
    const utile = (id: string) => !pris.includes(id) && (!voulues.length || voulues.includes(id) || !plusLoin.some((x) => voulues.includes(x)));
    const visee = proies.find((id) => utile(id) && voulues.includes(id)) ?? proies.find(utile) ?? (plusLoin.length ? undefined : proies[0]);
    if (visee !== undefined) pris.push(visee);
    return choiceStep({
      ...carte(get, 'courseRattrapage', c.h.id), actorId: c.h.id, label: t('step.course.rattrapage', { nom: nomDe(c.h) }),
      options: [
        ...proies.map((id) => ({ key: `charger:${id}`, label: t('opt.course.charger', { nom: nomDe(coureur(get, id).h) }), detail: t('opt.course.chargerDetail') })),
        ...(plusLoin.length ? [{ key: 'depasser', label: t('opt.course.depasser'), detail: t('opt.course.depasserDetail') }] : []),
      ],
      defaultChoice: visee === undefined ? 'depasser' : `charger:${visee}`, stakeRule: { category: 'regles', id: 'poursuite' },
    });
  });
}

/** Les objets de `h` dont la règle fait un Obstacle. AA 83 l.62-64 */
const objetsALacher = (s: JeuLu, h: Combatant): ItemInstance[] =>
  objetsAuMonde(h).filter((i) => i.trappingId !== undefined && regleLue(s).obstacles.some((o) => o.objets?.some((id) => id === i.trappingId)));

/** La Difficulté de trouver sur place de quoi faire un Obstacle, `undefined` où c'est impossible. AA 83 l.62-67 */
export const trouverUnObstacle = (s: JeuLu, p: CourseEnPoints): Difficulty | undefined => environnementDe(regleLue(s), milieux(s, p), catalogueDu(s)).trouver;

/** Les poursuivis que nul n'a rejoints et qui peuvent jeter un Obstacle sur la route des leurs ; qu'aucun siège ne tient,
 *  celui que l'on serre à un point (valeur maison, #451). AA 83 l.62-64 */
export const quiPeutCreer = (s: JeuLu, p: CourseEnPoints): Coureur[] =>
  libres(s, p, 'fleeing').filter((c) => ecartAuPlusProche(p, c.h.id) > 0 && (trouverUnObstacle(s, p) || objetsALacher(s, c.h).length) && (jetSurfaced(s, c.h) || ecartAuPlusProche(p, c.h.id) <= 1));

/** La fenêtre où un siège choisit qui des siens crée un Obstacle, `faits` ceux qui l'ont tenté ce Round. AA 83 l.62-64 */
export function etapeQuiCree(get: Get, p: CourseEnPoints, siens: readonly Coureur[], faits: readonly string[]): BuiltCascadeStep | undefined {
  const s = get();
  const restants = siens.filter((c) => !faits.includes(c.h.id));
  if (!restants.length) return undefined;
  const cat = catalogueDu(s);
  const offres = restants.flatMap(({ h }) => [
    ...objetsALacher(s, h).map((i) => ({ key: `lacher:${h.id}:${i.uid}`, label: t('opt.course.lacher', { nom: nomDe(h), objet: itemLabel(i, cat) }) })),
    ...(trouverUnObstacle(s, p) ? [{ key: `chercher:${h.id}`, label: t('opt.course.chercher', { nom: nomDe(h) }) }] : []),
  ]);
  return choiceStep({
    ...carte(get, 'courseCreer', restants[0].h.id, { siens: siens.map((c) => c.h.id), faits: [...faits] }), actorId: restants[0].h.id, label: t('step.course.creer'),
    options: [{ key: 'rien', label: t('opt.course.rien') }, ...offres], defaultChoice: jetSurfaced(s, restants[0].h) ? 'rien' : offres[0].key,
    stakeRule: { category: 'regles', id: 'poursuite' },
  });
}

export function etapesDeCreation(get: Get, p: CourseEnPoints): (BuiltCascadeStep | undefined)[] {
  const s = get();
  const parSiege = new Map<number | string, Coureur[]>();
  for (const c of quiPeutCreer(s, p)) {
    const cle = jetSurfaced(s, c.h) ? siegeDe(s, c.h.id) : c.h.id;
    parSiege.set(cle, [...(parSiege.get(cle) ?? []), c]);
  }
  return [...parSiege.values()].map((siens) => etapeQuiCree(get, p, siens, []));
}

/** Les coureurs dont ce Round de course exige un Test de Résistance, de chaque bête qu'ils mènent ou d'eux-mêmes à pied. AA 83 l.74-112 */
export const essouffles = (s: JeuLu, p: CourseEnPoints) => libres(s, p).flatMap((c) => {
  const epreuve = epreuveDEpuisement(regleLue(s).epuisement[c.allure], p.foulees[c.h.id] ?? 0);
  return epreuve ? (c.allure === 'aPied' ? [c.h] : c.betes).map((corps) => ({ c, corps, epreuve })) : [];
});

export function etapesDEpuisement(get: Get, p: CourseEnPoints): (BuiltCascadeStep | undefined)[] {
  const s = get();
  const cat = catalogueDu(s);
  return essouffles(s, p).map(({ c, corps, epreuve }) => {
    const pire: ModLine[] = epreuve.mod ? [{ label: t('ecran.jet.longueCourse'), value: epreuve.mod, famille: 'circonstance', ref: { category: 'regles', id: 'poursuite' } }] : [];
    return monoStep({
      ...carte(get, 'courseEpuisement', c.h.id, { subi: true, ...(corps === c.h ? {} : { beteLiee: corps.id }) }), ...(c.betes.length > 1 ? { id: idDansLaSequence(get, `courseEpuisement-${corps.id}`) } : {}),
      label: t('step.course.epuisement', { nom: nomDe(corps) }), ...testDe(get, corps, { surLaCible: pire }),
      test: { skill: { id: 'resistance' } }, difficulty: epreuve.difficulty, stake: enjeu(cat),
    }, cat);
  });
}

/** Le Test de la Fuite, qui dit l'avance du fuyard ; le coup reçu l'y aide. AA 83 l.123 */
export function etapesDeLaRupture(get: Get, p: CourseEnPoints): (BuiltCascadeStep | undefined)[] {
  const s = get();
  const cat = catalogueDu(s);
  const { id, coup } = garanti(p.rompu, 'poursuite', 'fuyard au départ');
  const c = coureur(get, id);
  const surLeDR: LigneDeDR[] = [
    ...drDePoursuite(s, c.h, c.role, c.skill),
    ...(coup ? [{ label: t('ecran.jet.coupRecu'), dr: valeursDeLaPoursuite(cat).drDuCoupRecu, famille: 'circonstance' as const, ref: { category: 'regles' as const, id: 'poursuite' } }] : []),
  ];
  return [monoStep({
    ...carte(get, 'courseRupture', id), label: t('step.course.rupture', { nom: nomDe(c.h) }), ...testDe(get, c.h, { surLeDR: () => surLeDR }), contexte: CONTEXTE_DE_LA_COURSE[c.role], test: { skill: { id: c.skill } },
    difficulty: difficulteDeCourse(s, c, mouvementDe(s, c)), stake: enjeu(cat),
  }, cat)];
}
