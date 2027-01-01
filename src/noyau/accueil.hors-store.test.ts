/**
 * L'accueil d'un établissement selon le Statut (MyEdO/game#7489) : les Traits de ses gens envers chaque héros, leur Calme à
 * l'entrée, et ce qu'ils refusent. GMB 33 l.19-43 ; LDB 21 l.9, l.19-21, l.39, l.45-50. Les deux tables d'accueil sont celles
 * que ce fichier déclare ; les carrières des héros et des gens se prennent au Statut (`auStatut`).
 */
import { refusDuRepos } from './ouvertureDuRepos';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { auStatut } from '../engine/auStatut.testkit';
import { groupesDe } from '../engine/groups';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { StatusTier } from '../engine/money';
import { nomDe } from '../engine/nom';
import { applyOps } from '../engine/ops';
import { ciblePsy } from '../engine/psych/ciblage';
import { TABLE_D_ACCUEIL, TALENT_D_ETIQUETTE } from '../engine/ruleRefs';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { accueilDuGroupe, haisDeLInterlocuteur, refusDInteragir, visiteursEnVue } from './accueil';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { imposerLesD100 } from './battleRng.testkit';
import { retenirLesParticipants } from './cascade.testkit';
import { EFFECT_HANDLERS } from './effets/effets';
import { finalizeBattle } from './combat/victoire';
import { touchActors } from './combatOrParty';
import { garderLesFichesDesPnj } from './combatPlacement';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { ficheDuPorteur } from './ficheDuPorteur';
import { refusDeMarchandage } from './inspectionDeLEtal';
import { soigneurDuSoinPayant } from './effets/soinPayant';
import { refusDuServiceFerme } from './lieuFlow';
import { inBattleId } from './monde/combatants';
import { estDeLAccueil } from './monde/accueil';
import type { Scene, SceneEntity } from './monde/scene';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { validateScene } from './validateScene';
import { carteEcrite, type CarteEcrite, type PlaceService } from './worldMap';

afterEach(() => { vi.restoreAllMocks(); });

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const envers = (id: string) => [{ op: 'grantPsychTrait', psychType: { id }, envers: 'porteur' }];
const table = (id: string, ...rangees: [min: number, max: number | null, psy: string][]) => ({
  id, type: 'tables', kind: 'parValeur', nature: 'accueil', label: id, borneHauteOuverte: true, source: SOURCE,
  entries: rangees.map(([min, max, psy]) => ({ id: `rangee-${min}`, min, max, label: `${min}`, ops: envers(psy) })),
});
const SECONDE = idDeFixture('table', 'accueil-de-fixture', 'accueil');
const sous = (coeur: '4e' | '5e'): Catalogue => composer({
  ...BIBLIOTHEQUE,
  'tables.json': [
    ...(BIBLIOTHEQUE['tables.json'] as { id: string }[]).filter((t) => t.id !== TABLE_D_ACCUEIL),
    table(TABLE_D_ACCUEIL, [1, 1, 'prejuge'], [2, 2, 'animosite'], [3, null, 'haine']),
    table(SECONDE, [1, null, 'haine']),
  ],
}, { regles: {}, coeur });
const CAT = sous('4e');
const CRB = sous('5e');

const ETIQUETTE = 'nobles';
const SALON = 'scene-salon';
const LIEU = 'bourg';

/** Un héros à l'Échelon `tier`, qui a ou non l'étiquette du salon. */
const visiteur = (id: string, tier: StatusTier, { etiquette = false, cat = CAT }: { etiquette?: boolean; cat?: Catalogue } = {}): Combatant => ({
  ...auStatut({ tier, standing: 1 }, cat), id, label: id, activeEffects: [],
  ...(etiquette ? { talents: [{ talentId: TALENT_D_ETIQUETTE, spec: ETIQUETTE, times: 1 }] as never } : {}),
});

/** Une personne du salon, à l'Échelon `tier` par sa carrière. */
const personne = (id: string, tier: StatusTier, over: Partial<SceneEntity> = {}, cat = CAT): SceneEntity => {
  const { career, careerLevel } = auStatut({ tier, standing: 1 }, cat);
  return { id, kind: 'personnage', label: id, creature: { id: 'humain' }, carrieres: { [career!]: careerLevel }, pos: { x: 2, y: 2 }, ...over } as SceneEntity;
};

const depart = () => testScene().entities.find((e) => e.kind === 'heroStart')!;
const scene = (id: string, gens: SceneEntity[]): Scene => ({ ...testScene(), id, entities: [depart(), ...gens], encounters: gens.map((g) => ({ id: `enc-${g.id}`, members: [{ entityId: { id: g.id } }] })) });
const AILLEURS = scene('ailleurs', []);

type Service = NonNullable<CarteEcrite['places'][number]['services']>[number];
const [DUCHE, VAL, AUTRE] = ['duche', 'val', 'autre'];
const carte = (lieu: Partial<PlaceService>): CarteEcrite => ({
  id: 'carte', label: 'Carte', routes: [], regions: [{ id: DUCHE, label: 'Duché' }, { id: VAL, label: 'Val', parent: { id: DUCHE } }, { id: AUTRE, label: 'Autre' }],
  places: [{ id: LIEU, label: 'Bourg', region: { id: VAL }, pos: { x: 0, y: 0 }, scene: { id: AILLEURS.id }, services: [{ kind: { id: 'demeure' }, scene: { id: SALON }, echelon: 'or', ...lieu, id: 'salon' } as Service] }],
});

interface Entree { lieu?: Partial<PlaceService>; gens?: SceneEntity[]; cat?: Catalogue; des?: number[] }

/** Le groupe `party` entre au salon, les dés du Calme de ses gens à `des`. */
function entrer(party: Combatant[], { lieu = {}, cat = CAT, gens = [personne('dame', 'or', {}, cat)], des = [] }: Entree = {}): Banc {
  const banc = ouvrirLeBanc({ catalogue: cat, etat: { party } });
  const { compagnies } = banc.getState();
  banc.setState({
    worldMap: carteEcrite(carte(lieu)),
    compagnies: compagnies.map((c) => (c.id === ID_DE_LA_COMPAGNIE_DU_GROUPE ? { ...c, position: { lieu: lieuDeTest(LIEU) } } : c)),
  });
  if (des.length) imposerLesD100(...des);
  banc.getState().entrerDansLaScene(scene(SALON, gens));
  return banc;
}

const fiche = (banc: Banc, id = 'dame'): Combatant => ficheDuPnjDeScene(banc.getState(), id, accueilDuGroupe(banc.getState()))!;
/** Les Traits d'accueil de la personne `id`, par héros visé. */
const accueil = (banc: Banc, id = 'dame'): Record<string, string> => Object.fromEntries((fiche(banc, id).psychTraits ?? []).filter(estDeLAccueil)
  .map((p) => [banc.getState().party.find((h) => ciblePsy.individu(h.id) === p.cible)?.id ?? '?', p.type]));
const gestes = (banc: Banc) => banc.getState().journal.flatMap((e) => (e.sorte === 'geste' && 'cible' in e.geste && ['insulter', 'toiser'].includes(e.geste.verbe) ? [[e.geste.verbe, e.geste.cible!.id]] : []));

describe('l’écart fait le Trait (GMB 33 l.23-31, l.39-43)', () => {
  const groupe = (cat = CAT) => [visiteur('noble', 'or', { cat }), visiteur('bourgeois', 'argent', { cat }), visiteur('gueux', 'bronze', { cat })];

  it('4e : 0 cran, rien ; 1, Préjugé ; 2, Animosité', () => {
    expect(accueil(entrer(groupe()))).toEqual({ bourgeois: 'prejuge', gueux: 'animosite' });
  });

  it('l’écart compte dans les deux sens : un noble dans un bouge', () => {
    expect(accueil(entrer(groupe(), { lieu: { echelon: 'bronze' }, gens: [personne('dame', 'bronze')] }))).toEqual({ noble: 'animosite', bourgeois: 'prejuge' });
  });

  it('l’étiquette manquante ajoute un cran, à écart nul aussi ; 3 crans, la Haine (GMB 33 l.25)', () => {
    const lieu = { savoirVivre: ETIQUETTE } as Partial<PlaceService>;
    expect(accueil(entrer(groupe(), { lieu }))).toEqual({ noble: 'prejuge', bourgeois: 'animosite', gueux: 'haine' });
    const poli = [visiteur('noble', 'or', { etiquette: true }), visiteur('gueux', 'bronze', { etiquette: true })];
    expect(accueil(entrer(poli, { lieu }))).toEqual({ gueux: 'animosite' });
  });

  it('5e : sans Préjugé, un cran ne vaut rien ; deux, l’Animosité', () => {
    expect(accueil(entrer(groupe(CRB), { cat: CRB }))).toEqual({ gueux: 'animosite' });
  });

  it('une autre table, nommée par l’établissement, joue ses effets par la seule donnée', () => {
    expect(accueil(entrer(groupe(), { lieu: { accueil: { id: SECONDE } } }))).toEqual({ bourgeois: 'haine', gueux: 'haine' });
  });

  it('un établissement sans Échelon n’accueille personne ainsi', () => {
    expect(accueil(entrer(groupe(), { lieu: { echelon: undefined } }))).toEqual({});
  });
});

describe('qui réagit, et à qui', () => {
  it('seuls les gens dont la carrière donne le Statut du lieu ; sans carrière, personne', () => {
    const gens = [personne('dame', 'or'), personne('valet', 'bronze', { pos: { x: 3, y: 2 } }), { ...personne('ombre', 'or', { pos: { x: 4, y: 2 } }), carrieres: undefined } as SceneEntity];
    const banc = entrer([visiteur('gueux', 'bronze')], { gens });
    expect(['dame', 'valet', 'ombre'].map((id) => accueil(banc, id))).toEqual([{ gueux: 'animosite' }, {}, {}]);
  });

  it('on connaît l’habitué : la Condition se juge sur chaque visiteur (GMB 33 l.35)', () => {
    const connu = { ...visiteur('connu', 'bronze'), species: 'halflings' };
    const inconnu = visiteur('inconnu', 'bronze');
    expect(accueil(entrer([connu, inconnu], { lieu: { habitue: { kind: 'species', id: 'halflings' } } }))).toEqual({ inconnu: 'animosite' });
  });

  it('le Statut est celui qu’il montre : emprunté devant ces gens, il efface l’écart', () => {
    const gueux = visiteur('gueux', 'bronze');
    const banc = entrer([gueux]);
    const [groupe] = groupesDe(fiche(banc), CAT);
    const deguise = { ...gueux, activeEffects: [{ label: 'habits', bonus: 0, duration: { scale: 'permanent' as const }, passive: [{ op: 'statusMod' as const, amount: 0, plancher: { tier: 'or' as const, standing: 1 }, groupes: [groupe as 'humain'] }] }] };
    banc.setState({ party: [deguise] });
    expect(accueil(banc)).toEqual({});
  });

  it('une identité d’emprunt compte à l’accueil, là où elle est établie et au plus petit écart (LDB 10 l.568)', () => {
    const sous = (tier: StatusTier, region: string) => ({
      ...visiteur('gueux', 'bronze'), activeEffects: [{ label: 'papiers', bonus: 0, duration: { scale: 'permanent' as const }, identite: { region: region as never, statut: { tier, standing: 1 } } }],
    });
    expect([sous('or', DUCHE), sous('argent', VAL), sous('or', AUTRE)].map((h) => accueil(entrer([h])))).toEqual([{}, { gueux: 'prejuge' }, { gueux: 'animosite' }]);
    const enNoble = { ...sous('bronze', DUCHE), ...auStatut({ tier: 'or', standing: 1 }, CAT), id: 'gueux', label: 'gueux', activeEffects: sous('bronze', DUCHE).activeEffects };
    expect(accueil(entrer([enNoble])), 'un emprunt plus lointain ne nuit pas').toEqual({});
  });

  it('un effet qui suspend les Psychologies suspend l’accueil (LDB 43 l.70)', () => {
    const banc = entrer([visiteur('gueux', 'bronze')]);
    const dame = fiche(banc);
    garderLesFichesDesPnj(banc.getState, banc.setState, [{ ...dame, activeEffects: [...(dame.activeEffects ?? []), { label: 'paix', bonus: 0, duration: { scale: 'permanent' }, suppressedPsych: [] }] }]);
    expect(accueil(banc)).toEqual({});
  });
});

describe('l’accueil est dérivé : rien n’en reste', () => {
  const combat = (banc: Banc, pendant: () => void = () => {}) => {
    seedBattleRng(777);
    banc.getState().lancerLeCombat('enc-dame', undefined, { noSurprise: true });
    banc.abandonner();
    applyOps(inBattleId(banc.getState().battle, 'dame')!, [{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }], { auteurId: null, idNeuf: banc.getState().forgerUnId });
    banc.setState(touchActors(banc.getState()));
    pendant();
    finalizeBattle(banc.getState, banc.setState);
  };
  const gardee = (banc: Banc) => banc.getState().fichesDesPnj.find((g) => g.fiche.id === 'dame')?.fiche;

  it('combattre, sortir, revenir en règle : la fiche gardée ne porte plus ni Trait ni affliction', () => {
    const banc = entrer([visiteur('gueux', 'bronze')], { des: [99] });
    combat(banc);
    expect(gardee(banc)?.wounds.current, 'la fiche du combat est gardée').toBeLessThan(gardee(banc)!.wounds.max);
    expect(accueil(banc)).toEqual({ gueux: 'animosite' });
    banc.getState().entrerDansLaScene(AILLEURS);
    expect(accueilDuGroupe(banc.getState())).toBeNull();
    banc.setState({ party: [{ ...visiteur('gueux', 'or') }] });
    banc.getState().entrerDansLaScene(scene(SALON, [personne('dame', 'or')]));
    expect(accueil(banc)).toEqual({});
    expect((fiche(banc).psychState ?? []).filter((p) => p.active)).toEqual([]);
  });

  it('un Statut changé après le combat change l’accueil aussitôt', () => {
    const banc = entrer([visiteur('gueux', 'bronze')], { des: [99] });
    combat(banc);
    banc.setState({ party: [visiteur('gueux', 'argent')] });
    expect(accueil(banc)).toEqual({ gueux: 'prejuge' });
    banc.setState({ party: [visiteur('gueux', 'or')] });
    expect(accueil(banc)).toEqual({});
    expect((fiche(banc).psychState ?? []).filter((p) => p.active)).toEqual([]);
  });

  it('le combat joue sur l’accueil de sa pose', () => {
    const banc = entrer([visiteur('gueux', 'bronze')], { des: [1] });
    let pris: string[] = [];
    combat(banc, () => { pris = (inBattleId(banc.getState().battle, 'dame')!.psychTraits ?? []).filter(estDeLAccueil).map((p) => p.type); });
    expect(pris).toEqual(['animosite']);
  });

  it('une sauvegarde relue ne fige pas l’accueil', () => {
    const banc = entrer([visiteur('gueux', 'bronze')], { des: [99] });
    const texte = exporterLaSauvegarde(snapshotSave(banc.getState(), 'x'));
    const lue = lireSave(texte, null);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const autre = ouvrirLeBanc({ catalogue: CAT, etat: chargerLaSave(lue, CAT).etat });
    expect(accueil(autre)).toEqual({ gueux: 'animosite' });
    autre.setState({ party: [visiteur('gueux', 'or')] });
    expect(accueil(autre)).toEqual({});
  });
});

describe('à l’entrée, chaque personne touchée jette son Calme (LDB 21 l.9)', () => {
  it('raté, elle insulte et son affliction est active ; réussi, elle toise et se tait', () => {
    const rate = entrer([visiteur('gueux', 'bronze')], { des: [99] });
    expect(gestes(rate)).toEqual([['insulter', 'gueux']]);
    expect((fiche(rate).psychState ?? []).filter((p) => p.active).map((p) => p.type)).toEqual(['animosite']);
    const reussi = entrer([visiteur('gueux', 'bronze')], { des: [1] });
    expect(gestes(reussi)).toEqual([['toiser', 'gueux']]);
    expect((fiche(reussi).psychState ?? []).filter((p) => p.active)).toEqual([]);
  });

  it('un Test par personne et par héros visé, chacun par la porte des jets ; l’hébergement se dénoue avec eux', () => {
    const gens = [personne('dame', 'or'), personne('sire', 'or', { pos: { x: 3, y: 2 } })];
    const banc = entrer([visiteur('gueux', 'bronze'), visiteur('bourgeois', 'argent'), visiteur('noble', 'or')], { gens, des: [99, 1, 1, 99] });
    expect(gestes(banc)).toHaveLength(4);
    expect(banc.getState().journal.filter((e) => e.sorte === 'jet')).toHaveLength(4);
    expect(banc.getState().pnjsHeberges).toEqual([]);
    expect(['dame', 'sire'].map((id) => accueil(banc, id))).toEqual([{ gueux: 'animosite', bourgeois: 'prejuge' }, { gueux: 'animosite', bourgeois: 'prejuge' }]);
  });

  it('au MJ, la personne hébergée garde l’accueil du moment jusqu’à son jet', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT, etat: { party: [visiteur('gueux', 'bronze')] } });
    const { compagnies, net } = banc.getState();
    banc.setState({
      net: { ...net, mode: 'hote', mySeat: 0, gmSeat: 0 }, worldMap: carteEcrite(carte({})),
      compagnies: compagnies.map((c) => (c.id === ID_DE_LA_COMPAGNIE_DU_GROUPE ? { ...c, position: { lieu: lieuDeTest(LIEU) } } : c)),
    });
    banc.getState().entrerDansLaScene(scene(SALON, [personne('dame', 'or')]));
    expect(banc.getState().pendingCascade?.participants[0]?.participants?.map((r) => [r.id, r.result])).toEqual([['dame', null]]);
    expect(banc.getState().pnjsHeberges.map((h) => h.fiche.id)).toEqual(['dame']);
    expect(accueil(banc)).toEqual({ gueux: 'animosite' });
  });
});

describe('la Haine refuse de parler et de commercer (LDB 21 l.39)', () => {
  const lieu = { accueil: { id: SECONDE } };
  const dialogue = { id: 'd', start: { id: 'n' }, nodes: [{ id: 'n', desc: 'Oui ?', choix: [] }] };
  const parler = { type: 'startDialogue', dialogue: { id: 'd' }, speakerId: { id: 'dame' } } as const;
  const enDialogue = (banc: Banc) => banc.setState({ dialogue: { nodeId: 'n', session: 1, speakerId: 'dame', dialogue: dialogue as never } });

  it('chaque héros présent haï : le geste se refuse, sa raison dite', () => {
    const banc = entrer([visiteur('gueux', 'bronze'), visiteur('bourgeois', 'argent')], { lieu });
    const raison = { motif: 'refuseDInteragir', qui: nomDe(fiche(banc)), psychologie: { id: 'haine' } };
    expect(refusDInteragir(banc.getState(), 'dame')).toEqual(raison);
    expect(EFFECT_HANDLERS.startDialogue.refusDOuverture!(parler as never, banc.getState())).toEqual(raison);
  });

  it('un compagnon qu’on ne hait pas ouvre la conversation, et le haï n’y jette rien', () => {
    const banc = entrer([visiteur('gueux', 'bronze'), visiteur('noble', 'or')], { lieu });
    expect(refusDInteragir(banc.getState(), 'dame')).toBeNull();
    expect([...haisDeLInterlocuteur(banc.getState())], 'hors dialogue').toEqual([]);
    enDialogue(banc);
    expect([...haisDeLInterlocuteur(banc.getState())]).toEqual(['gueux']);
  });

  it('l’évité de tous n’ouvre rien et n’y jette rien ; un compagnon, si (VDM 78 l.117)', () => {
    const evite = (id: string) => {
      const h = visiteur(id, 'or');
      applyOps(h, [{ op: 'effetDurable', effet: 'puanteur-maudite', durationHours: 24, passive: [{ op: 'restriction', gating: { interlocuteurs: 'perdus' } }] }] as never, { catalogue: CAT, auteurId: null, now: 0 } as never);
      return h;
    };
    const [seul, suivi] = [entrer([evite('puant')]), entrer([evite('puant'), visiteur('noble', 'or')])];
    expect(refusDInteragir(seul.getState(), 'dame')).toEqual({ motif: 'refuseDInteragir', qui: nomDe(fiche(seul)), source: 'Puanteur maudite' });
    expect(refusDInteragir(suivi.getState(), 'dame')).toBeNull();
    enDialogue(suivi);
    expect([...haisDeLInterlocuteur(suivi.getState())]).toEqual(['puant']);
  });

  it('nul de ceux qui tiennent un service du lieu ne sert les évités de tous, la place publique les laisse passer (VDM 78 l.117)', () => {
    const evite = visiteur('puant', 'or');
    applyOps(evite, [{ op: 'effetDurable', effet: 'puanteur-maudite', durationHours: 24, passive: [{ op: 'restriction', gating: { interlocuteurs: 'perdus' } }] }] as never, { catalogue: CAT, auteurId: null, now: 0 } as never);
    const refus = (party: Combatant[], kind: string) => {
      const s = entrer(party, { lieu: { kind: { id: kind as never }, scene: undefined } }).getState();
      return [refusDuServiceFerme(s, 'salon'), refusDuRepos(s, 'salon')].map((r) => r?.motif);
    };
    expect([refus([evite], 'auberge'), refus([evite], 'temple')].map(([ferme]) => ferme)).toEqual(['refuseDInteragir', 'refuseDInteragir']);
    expect(refus([evite], 'auberge')[1], 'la nuit à l’auberge').toBe('refuseDInteragir');
    expect(refus([evite, visiteur('noble', 'or')], 'auberge')).toEqual([undefined, undefined]);
    expect(refus([evite], 'place')[0]).toBeUndefined();
  });

  it('le soigneur ne soigne pas les évités de tous (VDM 78 l.117)', () => {
    const evite = visiteur('puant', 'or');
    applyOps(evite, [{ op: 'effetDurable', effet: 'puanteur-maudite', durationHours: 24, passive: [{ op: 'restriction', gating: { interlocuteurs: 'perdus' } }] }] as never, { catalogue: CAT, auteurId: null, now: 0 } as never);
    const soin = (party: Combatant[]) => { const r = soigneurDuSoinPayant(entrer(party).getState(), { type: 'medicalAid', entityId: { id: 'dame' }, acts: [] } as never); return 'refus' in r ? r.refus.motif : null; };
    expect([soin([evite]), soin([evite, visiteur('noble', 'or')])]).toEqual(['refuseDInteragir', 'sansCompetenceDeSoin']);
  });

  it('un compagnon mort n’ouvre rien', () => {
    const banc = entrer([visiteur('gueux', 'bronze'), { ...visiteur('noble', 'or'), dead: true }], { lieu });
    expect(refusDInteragir(banc.getState(), 'dame')).toMatchObject({ motif: 'refuseDInteragir' });
  });

  it('l’Animosité et le Préjugé ne refusent rien', () => {
    expect(refusDInteragir(entrer([visiteur('gueux', 'bronze')]).getState(), 'dame')).toBeNull();
  });
});

describe('ce qu’un Trait d’accueil fait aux Tests des gens (LDB 21 l.19, l.45)', () => {
  const drapeau = (flag: string) => ({ kind: 'effet', effet: { type: 'setFlag', flag } }) as const;
  /** La réponse `r` du dialogue de la dame, qui joue le Test `test`, ou l'effet `test` s'il en est un ; rend les jets
   *  qu'elle écrit. */
  const repondre = (banc: Banc, test: object, de: number) => {
    const flow = 'type' in test ? { kind: 'effet', effet: test } : { kind: 'test', test: { difficulty: 'intermediaire', ...test }, reussite: drapeau('oui'), echec: drapeau('non') };
    const node = { id: 'n', desc: 'Oui ?', choix: [{ id: 'r', label: 'R', flow }] };
    const avant = banc.getState().journal.length;
    banc.setState({ dialogue: { nodeId: 'n', session: 1, speakerId: 'dame', dialogue: { id: 'd', start: { id: 'n' }, nodes: [node] } as never } });
    imposerLesD100(de);
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'r');
    return banc.getState().journal.slice(avant).flatMap((e) => (e.sorte === 'jet' ? [{ nom: e.camp.nom, cible: e.camp.cible }] : []));
  };
  const social = { skill: { id: 'charme' }, interlocuteur: true };
  const cible = (party: Combatant[], test: object, lieu: Partial<PlaceService> = {}) => repondre(entrer(party, { lieu, des: [1] }), test, 50).map((j) => j.cible);

  it('l’interlocuteur au Calme gardé : son Test social envers le visiteur perd 20 sous Animosité, 10 sous Préjugé ; un autre Test, rien', () => {
    const [nu] = cible([visiteur('noble', 'or')], social);
    expect(cible([visiteur('gueux', 'bronze')], social)).toEqual([nu! - 20]);
    expect(cible([visiteur('bourgeois', 'argent')], social)).toEqual([nu! - 10]);
    expect(cible([visiteur('noble', 'or'), visiteur('gueux', 'bronze')], social), 'à plusieurs, envers celui qui le gêne le plus').toEqual([nu! - 20]);
    const vu = { skill: { id: 'perception' }, interlocuteur: true };
    expect(cible([visiteur('gueux', 'bronze')], vu)).toEqual(cible([visiteur('noble', 'or')], vu));
  });

  it('un héros haï ne jette pas le Test du groupe, et n’y soutient personne', () => {
    const fort = { ...visiteur('gueux', 'bronze'), characteristics: { ...visiteur('gueux', 'bronze').characteristics, sociabilite: 90 } };
    const candidats = (lieu: Partial<PlaceService>) => {
      const banc = entrer([fort, visiteur('noble', 'or')], { lieu });
      repondre(banc, { characteristic: 'sociabilite' }, 50);
      const etape = banc.getState().pendingCascade?.participants[0];
      return JSON.stringify(etape ?? null);
    };
    const sansHaine = candidats({});
    expect(sansHaine).toContain('"gueux"');
    const haine = candidats({ accueil: { id: SECONDE } });
    expect(haine).toContain('"noble"');
    expect(haine).not.toContain('"gueux"');
  });

  describe('un héros haï ne jette ni ne soutient, quelle que soit la forme du Test (LDB 21 l.39)', () => {
    const HAINE = { accueil: { id: SECONDE } };
    const DEUX = [visiteur('gueux', 'bronze'), visiteur('noble', 'or')];
    /** Les héros que nomme ce qu'ouvre le Test `test`, le `gueux` haï ou non. */
    const nommes = (test: object, lieu: Partial<PlaceService>) => {
      const banc = entrer(structuredClone(DEUX), { lieu });
      repondre(banc, test, 50);
      const { pendingCascade, journal } = banc.getState();
      const ecrit = JSON.stringify([pendingCascade, journal.filter((e) => e.sorte === 'jet')]);
      return DEUX.map((h) => h.id).filter((id) => ecrit.includes(`"${id}"`));
    };

    it.each([
      ['étendu', { type: 'extendedTest', characteristic: 'force', difficulty: 'intermediaire', label: 'Tenir', drCible: 3, flag: 'tenu' }, ['gueux', 'noble']],
      ['opposé', { skill: { id: 'calme' }, stake: { authored: 'Tenir son regard.' }, opposed: { attacker: 'force-mentale', attackerSkill: { id: 'calme' }, adversaire: { id: 'humain' } } }, ['gueux']],
      ['de chacun', { characteristic: 'force', chacun: 'pourSoi' }, ['gueux', 'noble']],
    ])('Test %s : le noble seul', (_, test, sansHaine) => {
      expect(nommes(test, {}), 'sans Haine').toEqual(sansHaine);
      expect(nommes(test, HAINE)).toEqual(['noble']);
    });
  });

  describe('le marchand', () => {
    const echoppe = personne('dame', 'or', { merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } } as Partial<SceneEntity>);
    const ouvrir = (party: Combatant[], lieu: Partial<PlaceService> = {}) => {
      const banc = entrer(party.map((h) => ({ ...h, skills: [{ id: 'marchandage', advances: 20 }] as never })), { lieu, gens: [echoppe], des: [1] });
      banc.getState().ouvrirLeMarchand('dame');
      return banc;
    };
    const oppose = (banc: Banc) => {
      banc.getState().fenetreChoisir('marchand', 'marchander', 'achat');
      return banc.getState().pendingCascade!.participants[0].meta!.opposed!.aT.target;
    };

    it('au Calme gardé, son jet opposé perd 20 sous Animosité envers le marchandeur', () => {
      expect(oppose(ouvrir([visiteur('gueux', 'bronze')]))).toBe(oppose(ouvrir([visiteur('noble', 'or')]))! - 20);
    });

    it.each([['4e', CAT, { cible: -20 }], ['5e', CRB, { solde: -1 }]])('%s : le marchandeur choisi fait le jet qui lui fait face, au même dé (LDB 21 l.19)', (_, cat, ecart) => {
      const banc = entrer(['bronze', 'or'].map((tier, i) => ({ ...visiteur(i ? 'noble' : 'gueux', tier as StatusTier, { cat }), skills: [{ id: 'marchandage', advances: i ? 40 : 5 }] as never })), { gens: [{ ...echoppe, ...personne('dame', 'or', {}, cat), merchant: echoppe.merchant } as SceneEntity], des: [1], cat });
      banc.getState().ouvrirLeMarchand('dame');
      imposerLesD100(52);
      banc.getState().fenetreChoisir('marchand', 'marchander', 'achat');
      const face = () => { const { aT } = banc.getState().pendingCascade!.participants[0].meta!.opposed!; return { de: aT.deNaturel ?? aT.roll, cible: aT.target!, solde: aT.soldeDAvantage ?? 0 }; };
      const noble = face();
      retenirLesParticipants(banc.getState, ['gueux'] as never);
      expect(banc.getState().pendingCascade!.participants[0].actorId).toBe('gueux');
      expect(face()).toEqual({ de: noble.de, cible: noble.cible + ('cible' in ecart ? ecart.cible : 0), solde: noble.solde + ('solde' in ecart ? ecart.solde : 0) });
      retenirLesParticipants(banc.getState, ['noble'] as never);
      expect(face()).toEqual(noble);
    });

    it('il ne marchande pas avec qui il hait : l’autre héros marchande, sans le soutien du haï ; seul, l’échoppe reste close', () => {
      const lieu = { accueil: { id: SECONDE } };
      const banc = ouvrir([visiteur('gueux', 'bronze'), visiteur('noble', 'or')], lieu);
      expect(refusDeMarchandage(banc.getState(), banc.getState().merchant!, 'achat')).toBeNull();
      oppose(banc);
      expect(JSON.stringify(banc.getState().pendingCascade)).not.toContain('"gueux"');
      const seul = entrer([visiteur('gueux', 'bronze')], { lieu, gens: [echoppe] });
      seul.getState().jouerAction('dame', 'commercer');
      expect(seul.getState().merchant).toBeNull();
    });
  });
});

describe('la partie et la fiche du lieu', () => {
  /** La partie du groupe `party` commence dans la scène `entree` du projet, le salon à l'établissement `lieu`. */
  const commencer = (party: Combatant[], entree: string, { lieu = {}, cat = CAT, gens = [personne('dame', 'or', {}, cat)], des = [] }: Entree = {}): Banc => {
    const banc = ouvrirLeBanc({ catalogue: cat, etat: { party } });
    if (des.length) imposerLesD100(...des);
    banc.getState().chargerLeProjet({ scenes: [AILLEURS, scene(SALON, gens)], entryId: entree, projet: null, worldMap: carteEcrite(carte(lieu)) });
    return banc;
  };
  const vus = (banc: Banc) => visiteursEnVue(banc.getState(), banc.getState().worldMap!.places[0].services![0]).map(({ id, traits, ecart, etiquette }) => [id, traits, ecart, etiquette]);
  const TROIS = (cat = CAT) => [visiteur('noble', 'or', { cat }), visiteur('bourgeois', 'argent', { cat }), visiteur('gueux', 'bronze', { cat })];

  it('une partie qui commence chez une personne du lieu joue son Calme (LDB 21 l.9)', () => {
    expect(gestes(commencer([visiteur('gueux', 'bronze')], SALON, { des: [99] }))).toEqual([['insulter', 'gueux']]);
  });

  it('avant d’entrer : chaque héros touché, son Trait, son écart ; rien de qui n’y vaut rien', () => {
    expect(vus(commencer(TROIS(), AILLEURS.id))).toEqual([['bourgeois', ['Préjugé'], 1, null], ['gueux', ['Animosité'], 2, null]]);
    expect(vus(commencer(TROIS(CRB), AILLEURS.id, { cat: CRB }))).toEqual([['gueux', ['Animosité'], 2, null]]);
  });

  it('l’étiquette manquante se dit quand elle change le Trait (GMB 33 l.25)', () => {
    const party = [visiteur('noble', 'or'), visiteur('poli', 'argent', { etiquette: true })];
    expect(vus(commencer(party, AILLEURS.id, { lieu: { savoirVivre: ETIQUETTE } }))).toEqual([['noble', ['Préjugé'], 1, expect.any(String)], ['poli', ['Préjugé'], 1, null]]);
    expect(vus(commencer([visiteur('bourgeois', 'argent')], AILLEURS.id, { lieu: { savoirVivre: ETIQUETTE, accueil: { id: SECONDE } } }))).toEqual([['bourgeois', ['Haine'], 2, null]]);
  });

  it('rien de l’habitué, ni d’un lieu où personne n’est de son Échelon', () => {
    expect(vus(commencer(TROIS(), AILLEURS.id, { lieu: { habitue: { kind: 'flag', expr: '!inconnus' } } }))).toEqual([]);
    expect(vus(commencer(TROIS(), AILLEURS.id, { gens: [personne('valet', 'bronze')] }))).toEqual([]);
    const banc = commencer(TROIS(), AILLEURS.id);
    banc.setState({ sceneInstances: { [SALON]: { removedEntityIds: ['dame'], flags: {} } } });
    expect(vus(banc), 'la dame partie, plus personne n’accueille').toEqual([]);
  });

  it('la fiche inspectée d’une personne du lieu montre son Trait envers le héros, nommé', () => {
    const banc = entrer([visiteur('gueux', 'bronze')]);
    const envers = () => ficheDuPorteur(banc.getState(), 'dame')?.traits.map((x) => x.libelle).filter((l) => l.includes('gueux'));
    expect(envers()).toEqual(['Animosité (gueux)']);
    banc.setState({ party: [visiteur('gueux', 'or')] });
    expect(envers()).toEqual([]);
  });
});

describe('la validation (GMB 33 l.23)', () => {
  const avis = (gens: SceneEntity[]) => validateScene([scene(SALON, gens), AILLEURS], carteEcrite(carte({})), undefined, CAT).filter((w) => w.refId === LIEU && w.message.includes('personne n’y accueille'));

  it('un établissement à Échelon dont aucun personnage n’a ce Statut est signalé, sans bloquer', () => {
    expect(avis([personne('valet', 'bronze')])).toMatchObject([{ level: 'warn', scope: 'worldMap' }]);
    expect(avis([personne('dame', 'or')])).toEqual([]);
  });
});
