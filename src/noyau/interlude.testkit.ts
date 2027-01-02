/**
 * Pratiquer une Activité d'interlude comme un siège (LDB 23 l.5) : la composer par `fenetreChoisir('interlude', axe,
 * valeur, héros)` — l'Activité, puis ses cibles, son option d'Entraînement, son ouvrage, sa structure, les apports de ses
 * associés et son créancier, et ses qualités —, puis la
 * pratiquer. Le premier choix refusé se dit, et rien ne se joue après lui ; le dé du prix d'un tuteur se pose
 * (`Composee.tuteur`). Puis le banc d'un interlude ouvert
 * (`bancDeLInterlude`) et celui d'un mercenaire de scène qui sert l'interlude suivant (`auMercenaire`).
 */
import { type ExpertConnu } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { lesDesA } from './battleRng.testkit';
import type { IdDeLieu } from '../lib/idDeLieu';
import { avecLaPosition } from './compagnies';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { ArgumentsDuChoix } from './choixDesFenetres';
import type {
  CleDEtablissement,
  IdDObjet,
  IdDeCreancier,
  IdDeDieu,
  IdDeHeros,
  IdDeSort,
  IdDeSorteDEtablissement,
  IdDePossessionDuCatalogue,
  IdDeCompetenceDAtelier,
  IdDeSorteDeContact,
} from './designations';
import { refusDuChoix } from './choixDeFenetre';
import type { CiblesChoisies } from './verdictsDInterlude/cibles';
import { preJetDeLOuvrage, voiesDuTest } from './verdictsDInterlude/voiesDuTest';
import { flowDeLActivite } from './verdictsDInterlude/cibles';
import { periodeDuFlow } from './verdictsDInterlude/periode';
import { brouillonDe, type CompositionDActivite } from './verdictsDInterlude/composition';
import { preparerLeTestDuPorteur } from './effets/testDuFlux';
import { seJoueParSonFlow, testAComposer } from '../engine/effetsDActivite';
import { conditionCtxDe } from './bourseFlow';
import { candidatsDuTest } from './jetDeGroupe';
import type { SensDuStatut } from '../engine/social';
import type { InterludeState } from './interlude/etat';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import type { Combatant, ItemInstance, OuvrageEnCours } from '../engine/types';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { contexteDeNaissanceDObjet } from '../engine/items/naissance';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { trappingsInstanciables } from '../data/schemas/catalogue/trappingsInstanciables';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';
import { withBourseMoney } from '../engine/bourse';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { walkFlow } from '../engine/flowCore';
import type { FlowTest } from '../engine/flowCore';
import type { ActivityDef } from '../engine/equipageDEtape';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { avanceEtapeCascade, draineCascade, poseSansEffet, poseSurDeNonTombe, type ChoisitCle } from './cascade.testkit';
import { desFixes, setDesFixes } from '../engine/fixedDie';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { estJete } from '../engine/tests';
import { etapeDActivite, type ActiviteEnCours } from './interlude/activite';
import type { CascadeRoll, CascadeStep } from './pendings/cascade';
import { engage } from './creation/engagement.testkit';
import { placeDuHeros } from './compagnies';
import { ecrireActeur, porteurParId } from './monde/combatants';
import { runFlow } from './effets/effets';
import { texteOuNomDe } from '../engine/journal.testkit';
import { bourseOf } from '../engine/bourse';
import { cleDeLaCible } from '../engine/cibleDesignee';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { etapeDuTest, idDuTest, testAvec, testOuvert } from './testDeScene.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

/** Ce que compose l'Activité : ses cibles, l'option d'Entraînement (`cleDEntrainement`), l'ouvrage à engager et ses
 *  Atouts, Défauts et capacités magiques, l'ouvrage à poursuivre (`chantier`) et les options d'un travail à DR fixe, l'associé de l'artefact (`associe`) et l'ingrédient de sa séance (`ingredient`), la structure à bâtir et sa Bénédiction, l'établissement visé, le bateau et le montant, l'apport de
 *  chaque associé à l'Entreprise financée (héros, sous de cuivre), son créancier, la Compétence de son atelier et sa Source de revenu, la phrase de sa rune ; `tuteur`, la valeur posée sur chaque
 *  dé du prix de son tuteur qui s'ouvre à la porte. */
export type Composee = Omit<CiblesChoisies, 'depotId'> & {
  entrainement?: string; ouvrage?: string; batiment?: IdDeSorteDEtablissement; contact?: IdDeSorteDeContact; vise?: IdDeHeros; sens?: SensDuStatut; dieu?: IdDeDieu; benediction?: IdDeSort; etablissement?: CleDEtablissement; possession?: IdDePossessionDuCatalogue; montant?: number;
  apports?: readonly (readonly [IdDeHeros, number])[]; creancier?: IdDeCreancier; competence?: IdDeCompetenceDAtelier; qualites?: readonly string[]; associe?: IdDeHeros; ingredient?: IdDObjet; options?: readonly string[]; phrase?: string; tuteur?: number;
};

export function pratiquer(get: () => Jeu & Pick<ActionsDuNoyau, 'fenetreChoisir'>, heroId: string, activite: string, c: Composee = {}): void {
  const choix: ArgumentsDuChoix[] = [
    ['interlude', 'activite', activite, heroId],
    ...(c.chantier === undefined ? [] : [['interlude', 'chantier', c.chantier, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.options ?? []).map((o): ArgumentsDuChoix => ['interlude', 'ajouterLOption', o, heroId]),
    ...(c.talentId === undefined ? [] : [['interlude', 'talent', c.talentId, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.itemUid === undefined ? [] : [['interlude', 'objet', c.itemUid, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.traitPsy === undefined ? [] : [['interlude', 'traitPsychologique', c.traitPsy, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.animalUid === undefined ? [] : [['interlude', 'animal', c.animalUid, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.disciplineId === undefined ? [] : [['interlude', 'discipline', c.disciplineId, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.entrainement === undefined ? [] : [['interlude', 'entrainement', c.entrainement, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.ouvrage === undefined ? [] : [['interlude', 'ouvrage', c.ouvrage, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.batiment === undefined ? [] : [['interlude', 'batiment', c.batiment, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.contact === undefined ? [] : [['interlude', 'contact', c.contact, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.cible === undefined ? [] : [['interlude', 'cible', c.cible, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.vise === undefined ? [] : [['interlude', 'vise', c.vise, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.sens === undefined ? [] : [['interlude', 'sens', c.sens, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.identite === undefined ? [] : [['interlude', 'identite', c.identite, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.parTalent === undefined ? [] : [['interlude', 'parTalent', c.parTalent, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.dieu === undefined ? [] : [['interlude', 'dieu', c.dieu, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.benediction === undefined ? [] : [['interlude', 'benediction', c.benediction, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.etablissement === undefined ? [] : [['interlude', 'etablissement', c.etablissement, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.possession === undefined ? [] : [['interlude', 'possession', c.possession, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.montant === undefined ? [] : [['interlude', 'montant', c.montant, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.apports ?? []).flatMap(([associe, apport]): ArgumentsDuChoix[] => [['interlude', 'associe', associe, heroId], ['interlude', 'apport', apport, heroId]]),
    ...(c.creancier === undefined ? [] : [['interlude', 'creancier', c.creancier, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.competence === undefined ? [] : [['interlude', 'competence', c.competence, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.sourceId === undefined ? [] : [['interlude', 'source', c.sourceId, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.qualites ?? []).map((q): ArgumentsDuChoix => ['interlude', 'ajouterLaQualite', q, heroId]),
    ...(c.associe === undefined ? [] : [['interlude', 'associe', c.associe, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.spellId === undefined ? [] : [['interlude', 'sort', c.spellId, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.groupId === undefined ? [] : [['interlude', 'groupe', c.groupId, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.phrase === undefined ? [] : [['interlude', 'phrase', c.phrase, heroId]] satisfies ArgumentsDuChoix[]),
    ...(c.ingredient === undefined ? [] : [['interlude', 'ingredient', c.ingredient, heroId]] satisfies ArgumentsDuChoix[]),
    ['interlude', 'pratiquer', true, heroId],
  ];
  for (const args of choix) {
    const [fenetre, axe, valeur, pid] = args;
    const refuse = refusDuChoix(get(), fenetre, axe, valeur, pid) !== null;
    get().fenetreChoisir(...args);
    if (refuse) return;
  }
  const { tuteur } = c;
  if (tuteur === undefined) return;
  sousDesFixes(() => {
    const enAttente = () => { const p = get().pendingCascade; return p?.participants[p.cursor]?.kind === 'valeurLieeDe'; };
    while (enAttente()) avanceEtapeCascade(get, poseSurDeNonTombe(tuteur));
  });
}

/** Fait connaître un lieu à la partie du banc, et rend la clé qui le désigne à l'axe `cible`. LDB 23 l.213 */
export function faireConnaitreUnLieu(banc: Pick<Banc, 'setState'>): string {
  const lieu = lieuDeTest('altdorf');
  banc.setState({ worldMap: { id: 'carte-de-test', label: 'Carte', places: [{ id: lieu, label: 'Altdorf', pos: { x: 0, y: 0 }, scene: { id: 'altdorf-centre' } }], routes: [] } });
  return cleDeLaCible({ lieu: { id: lieu } });
}

/** L'ouvrage que mène `h`, le premier s'il en mène plusieurs. */
export const ouvrageDe = (h: Pick<Combatant, 'ouvrages'>): OuvrageEnCours | undefined => h.ouvrages?.[0];

/** Un ouvrage de l'objet `id`, engagé par l'Artisanat. */
export const ouvrageDObjet = (id: NonNullable<OuvrageEnCours['objet']>['id'], objet: Partial<NonNullable<OuvrageEnCours['objet']>> = {}, dr: Partial<Pick<OuvrageEnCours, 'uid' | 'activite' | 'fait' | 'cible'>> = {}): OuvrageEnCours =>
  ({ uid: `ouvrage-${id}`, activite: 'craft', fait: 0, cible: 5, ...dr, objet: { id, atouts: [], defauts: [], difficulty: 'intermediaire', ...objet } });

/** Mène chaque ouvrage du groupe à `manque` DR de sa cible. */
export const approcherLesOuvrages = (banc: Pick<Banc, 'setState'>, manque = 1): void =>
  banc.setState((s) => ({ party: s.party.map((h) => (h.ouvrages ? { ...h, ouvrages: h.ouvrages.map((o) => ({ ...o, fait: o.cible - manque })) } : h)) }));

/** L'interlude sans le brouillon des compositions : ce que pratiquer une Activité refusée laisse intact. */
export function horsComposition(i: InterludeState | null | undefined): InterludeState | null | undefined {
  if (!i) return i;
  return { ...i, perHero: Object.fromEntries(Object.entries(i.perHero).map(([id, st]) => {
    const copie = { ...st };
    delete copie.composition;
    return [id, copie];
  })) };
}

/** Donne à `h` les outils (`role`) qui servent tout Métier, à la spécialisation `spec` s'il en est, et le rend. LDB 69 l.5-30 */
export function outiller<T extends Combatant>(h: T, role: 'outils' | 'atelier' = 'outils', spec?: string): T {
  const { id } = garanti(trappingsInstanciables(catalogueDuProcessus()).find((x) => x.outillage?.role === role && !x.outillage.metiers), role, 'outillage générique');
  poserLInventaire(h, [...(h.items ?? []), { ...garanti(itemFromTrappingById(id, idsDeTest, undefined, contexteDeNaissanceDObjet(h)), id, 'objet d’outillage'), ...(spec === undefined ? {} : { spec }) }]);
  return h;
}

/** Le banc d'un interlude d'une semaine ouvert, ses dés d'Événement posés, et l'id de son héros nain « Forgeron » de
 *  carrière `carriere`, Métier (forgeron) appris et outillé, 10 CO en bourse. */
export function bancDeLInterlude(carriere = 'artisan') {
  const h = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'nains', careerId: carriere, label: 'Forgeron', seed: 1602 }), { gold: 10, silver: 0, brass: 0 }, idsDeTest);
  if (!h.skills.some((s) => s.id === 'metier')) h.skills.push({ id: 'metier', spec: 'forgeron', characteristic: 'dexterite', advances: 10 });
  const banc = ouvrirLeBanc({ graine: 7, desFixes: false, etat: { party: [outiller(h)], screen: 'interlude' } });
  banc.actions.ouvrirLInterlude(1);
  tirerSansEffet(banc.getState);
  return { banc, id: h.id };
}

/** Draine le tirage de l'interlude ouvert, chaque dé de table posé sur la rangée sans effet de sa table (`poseSansEffet`),
 *  l'option « Dés fixés » allumée le temps du tirage puis rendue à son état. */
export function tirerSansEffet(get: () => Jeu): void {
  sousDesFixes(() => draineCascade(get, 200, poseSansEffet));
}

/** Un interlude de `semaines` semaines au lieu `ici`, ses Événements tirés sans effet, ses achats clos. */
export function interludeAuLieu(banc: Banc, ici: IdDeLieu, semaines: number): void {
  banc.setState((s) => ({ ...avecLaPosition(s, { lieu: ici }), screen: 'interlude' }));
  banc.actions.ouvrirLInterlude(semaines);
  tirerSansEffet(banc.getState);
  if (banc.getState().interlude!.phase === 'achats') banc.actions.fenetreValider('interlude');
}

/** Joue `geste` l'option « Dés fixés » allumée, puis la rend à son état. */
function sousDesFixes(geste: () => void): void {
  const avant = desFixes();
  setDesFixes(true);
  try {
    geste();
  } finally {
    setDesFixes(avant);
  }
}

/** Lance le Test que pose le Flow d'une entrée d'offre, le pose (`success`, `sl`, d100 `roll`), puis le confirme. */
export function confirmerLeTestDuFlow(banc: Banc, success: boolean, sl: number, roll = success ? 10 : 95): void {
  banc.actions.jetLancer('cascade', idDuTest(banc.getState()));
  banc.setState((s) => ({ pendingCascade: testAvec(s, { roll, success: verdictFixe(success), sl: drFixe(sl) }) }));
  banc.actions.jetValider('cascade');
}

/** Un expert connu de fixture (`Combatant.expertConnu`), `pour` par-dessus. */
export const expertDeTest = (pour: Partial<ExpertConnu> = {}): ExpertConnu =>
  ({ profil: { id: 'humain' }, carriere: { id: 'erudit' }, niveau: 3, nom: 'Ilse Kessler', sex: 'F', ...pour });

/** Le héros `heroId` cherche un expert par l'Activité `activite`, son Test secret réussi (d100 à 1) ou raté (99), le dé de la
 *  table des experts posé à `de`, et l'expert `convaincu` de recevoir ou non là où un Test en décide ; rend les étapes jouées. */
export function chercherUnExpert(banc: Banc, heroId: string, activite: string, reussi: boolean, de = 1, convaincu = true): string[] {
  lesDesA(1, reussi ? 1 : 99, () => pratiquer(banc.getState, heroId, activite));
  let etapes: string[] = [];
  sousDesFixes(() => { etapes = draineCascade(banc.getState, 20, (etape) => (etape.target != null ? (convaincu ? 1 : 99) : poseSurDeNonTombe(de)(etape))); });
  return etapes;
}

/** L'entrée d'offre `a` joue-t-elle l'op `op` dans son Flow ? Une entrée se lit par sa FORME, jamais par son id. */
export function offreALOp(a: Pick<ActivityDef, 'flow'>, op: GameOp['op']): boolean {
  return !!a.flow && !walkFlow(a.flow, (n) => (n.kind === 'effet' && n.effet.type === 'ops' && n.effet.ops.some((o) => o.op === op) ? 'stop' : undefined));
}

/** Valide l'interlude ouvert (`fenetreValider('interlude')`), puis draine le repos de clôture : ses issues différées
 *  (`closeOps`) sont posées, chaque choix tranché par `choisir`, sinon par son défaut. Rend les sortes des étapes jouées. */
export function clore(banc: Banc, choisir?: ChoisitCle): string[] {
  banc.actions.fenetreValider('interlude');
  const etapes = draineCascade(banc.getState, 200, poseSansEffet, choisir);
  if (banc.getState().interlude) throw new Error('interlude non clos');
  return etapes;
}

/** Les pièces de créature que porte le héros `id`. */
export const piecesDe = (get: Banc['getState'], id: string): ItemInstance[] =>
  (get().party.find((h) => h.id === id)?.items ?? []).filter((i) => entreeDe('trappings', i.trappingId, get().catalogue)?.specsSource === 'creatures');

/** Le héros `pour` reçoit les pièces fraîches de `creature`, dépecée à l'écran de victoire. */
export function depecer(banc: Banc, creature: string, pour: string): void {
  banc.setState({ screen: 'campaign', pendingVictory: { xp: 0, gold: { gold: 0, silver: 0, brass: 0 }, gear: [], defeated: [{ nom: creature, count: 1, creatureId: creature, enVue: true }], harvested: [] } } as never);
  banc.actions.fenetreChoisir('victoire', 'depecer', creature);
  banc.actions.jetLancer('cascade', idDuTest(banc.getState()));
  if (!testOuvert(banc.getState())?.success) throw new Error(`Dépeçage de ${creature} raté`);
  banc.actions.jetValider('cascade');
  const [ligne] = banc.getState().pendingLoot!.gear!;
  banc.actions.fenetreChoisir('butin', 'ligne', ligne.uid, pour);
  banc.setState({ pendingVictory: null, pendingLoot: null });
}

/** Le mercenaire de scène de `auMercenaire`, son prix et la bourse de chaque héros, en sous. */
export const MERCENAIRE = 'Espion de louage';
export const PRIX = 12;
export const BOURSE = 100_000;

export const drapeau = (flag: string): FlowDeScene => ({ kind: 'effet', effet: { type: 'setFlag', flag } });
export const ops = (...o: GameOp[]): FlowDeScene => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: o } }) as FlowDeScene;
export const differe = (flow: FlowDeScene, cancelFlag?: string): FlowDeScene =>
  ({ kind: 'effet', effet: { type: 'delayedEffect', auProchainInterlude: true, flow, ...(cancelFlag ? { cancelFlag } : {}) } });

/** `a`, puis `b`, meneur désigné, riches, d'édition `coeur`, devant le mercenaire qui vend `flow` au prix de `PRIX` sous. */
export function auMercenaire(flow: FlowDeScene, coeur: '4e' | '5e' = '4e'): Banc {
  const catalogue = coeur === '5e' ? catalogueDuJeu5e() : undefined;
  const banc = ouvrirLeBanc({ graine: 7489, desFixes: false, ...(catalogue ? { catalogue } : {}), etat: { tailleDuGroupe: 2 } });
  const g = banc.getState;
  g().creerLaCompagnie('Candidats');
  g().recruterLeHeros(engage('a', undefined, catalogue));
  g().recruterLeHeros(engage('b', undefined, catalogue));
  const scene = emptyScene('taverne', 6, 6);
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 2, y: 2 } });
  scene.entities.push({
    id: 'mercenaire', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 3, y: 2 }, label: MERCENAIRE,
    usable: { actions: [{ id: 'engager', label: 'Engager', flow, price: { montant: { brass: PRIX }, payeur: 'heros' } }] },
  });
  g().chargerLeProjet({ scenes: [scene], entryId: 'taverne', projet: null });
  banc.setState((s) => ({ meneurChoisi: 'b', ...ecrireActeur(s, ['a', 'b'], (h) => withBourseMoney(h, fromBrass(BOURSE), idsDeTest)) }));
  return banc;
}
/** La bourse du héros placé `id`, en sous. */
export const bourse = (banc: Banc, id: string): number => toBrass(bourseOf(garanti(placeDuHeros(banc.getState(), id), id, 'héros placé').heros));
/** L'intermède du héros `id`. */
export const participant = (banc: Banc, id: string) => garanti(banc.getState().interlude, id, 'interlude ouvert').perHero[id];
export const journal = (banc: Banc): string => banc.getState().journal.map((e) => texteOuNomDe(e)).join('\n');
/** Joue `flow` sous le héros `heroId`, au libellé du mercenaire. */
export const jouer = (banc: Banc, flow: FlowDeScene, heroId: string) => runFlow(banc.getState, banc.setState, flow, MERCENAIRE, { heroId });

/** Ce qu'un Test d'Activité ouvert dit de l'Activité : qui la pratique, laquelle, ce qu'il y compose, et l'ouvrage de sa séance. */
interface ActiviteDuBanc extends Omit<CiblesChoisies, 'chantier'> { heroId: string; activityId: string; composition?: CompositionDActivite; chantier?: ActiviteEnCours['chantier'] }

/** Le Test d'Activité ouvert de la partie `s` : une séance d'ouvrage (`etapeDActivite`), ou le Test que porte le Flow de l'Activité pratiquée ;
 *  son étape et ce que l'Activité en dit. */
function testDActivite(s: Pick<Jeu, 'pendingCascade'>): { etape: CascadeStep; activite: ActiviteDuBanc } | undefined {
  const ouvrage = etapeDActivite(s);
  if (ouvrage) return ouvrage;
  const etape = etapeDuTest(s);
  const porteur = etape?.meta?.testDeScene?.porteur;
  if (!etape || porteur?.activite === undefined) return undefined;
  const { heroId, activite: activityId, composition } = porteur;
  return { etape, activite: { ...composition?.cibles, chantier: undefined, heroId, activityId, composition } };
}

/** Le Test d'Activité ouvert de la partie `s`, à plat : son étape, ce qu'elle porte et son issue ; `null` sans lui. */
export function activiteOuverte(s: Pick<Jeu, 'pendingCascade'>) {
  const ouverte = testDActivite(s);
  if (!ouverte) return null;
  const { etape, activite } = ouverte;
  const { result, teste } = etape;
  if (!teste || 'puissance' in teste) throw new Error(`${etape.id} : Test d’Activité sans Compétence ni Caractéristique`);
  return { ...etape, ...activite, teste, mods: etape.mods ?? [], target: garanti(etape.target, etape.id, 'cible du Test'), roll: estJete(result) ? result.roll : null, success: result?.success, sl: result?.sl };
}

/** La cascade de la partie `s`, le Test d'Activité ouvert à l'issue `issue`, son dé jeté ou non. */
export function issueDActivite(s: Pick<Jeu, 'pendingCascade'>, issue: Pick<CascadeRoll, 'roll' | 'success' | 'sl'>): Pick<Jeu, 'pendingCascade'> {
  const { etape } = garanti(testDActivite(s), 'pendingCascade', 'Test d’Activité ouvert');
  const cascade = garanti(s.pendingCascade, etape.id, 'cascade');
  return { pendingCascade: { ...cascade, participants: cascade.participants.map((e) => (e.id === etape.id && e.target !== undefined ? { ...e, result: { target: e.target, ...e.result, ...issue } } : e)) } };
}

/** L'étape du Test d'Activité ouvert de la partie `s`, que nomment ses verbes de jet. */
export const idDeLActivite = (s: Pick<Jeu, 'pendingCascade'>): string => garanti(testDActivite(s), 'pendingCascade', 'Test d’Activité ouvert').etape.id;

/** Le premier Test du Flow que joue l'Activité `def` prise par `h` sous les cibles `cibles`, `undefined` s'il se réussit d'office. */
function testDuFlowDActivite(s: Jeu & CatalogueDeLaPartie, h: Combatant, def: ActivityDef, cibles: CiblesChoisies): FlowTest | undefined {
  if (!seJoueParSonFlow(def)) return undefined;
  const voies = voiesDuTest(s, h, def, cibles);
  if (!voies && testAComposer(def)) return undefined;
  let test: FlowTest | undefined;
  walkFlow(flowDeLActivite(def, undefined, undefined, { periode: periodeDuFlow(s, h.id, def.id), ...(voies ? { voies } : {}) }, s.catalogue), (n) => (n.kind === 'test' ? (test = n.test, 'stop') : undefined));
  return test;
}

/** Le Test que la porte propose au pré-jet de l'Activité `def` du héros `heroId` : sa voie, sa valeur, sa Difficulté, sa cible et ses
 *  modificateurs ; `undefined` sans pré-jet. */
export function preJetPropose(s: Jeu & CatalogueDeLaPartie, heroId: string, def: ActivityDef, cibles: CiblesChoisies = {}) {
  const h = garanti(porteurParId(s, heroId), heroId, 'héros du pré-jet');
  const test = testDuFlowDActivite(s, h, def, cibles);
  const ouvrage = def.ouvrage ? preJetDeLOuvrage(s, heroId, def, cibles) : undefined;
  if (ouvrage && 'refus' in ouvrage) return undefined;
  const jeu = ouvrage ? candidatsDuTest(ouvrage.groupe, ouvrage.test, { ...ouvrage.ligne, difficulty: ouvrage.difficulty }, s.catalogue)
    : test && preparerLeTestDuPorteur(s, test, conditionCtxDe(s), { porteur: { heroId, activite: def.id, composition: { ...brouillonDe(undefined, def.id), cibles } } }, s.catalogue, { impose: h });
  if (!jeu) return undefined;
  const { propose: { teste, difficulty, target, base: value, mods = [] } } = jeu;
  return { test: garanti(teste, def.id, 'sujet du pré-jet'), value, difficulty, target, mods };
}
