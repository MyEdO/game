/**
 * LES NAISSANCES D'UNE SCÈNE (#7589) : à la première entrée du groupe, les dés de la fiche de chaque PNJ passent par la
 * porte. Sans siège qui les fixe, rien ne s'ouvre et les fiches sont celles de la graine ; sinon, une face posée est celle de
 * la fiche partout où la partie la lit. LDB 76 ; LDB 77 l.83 ; LDB 06 l.385-452
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade, draineEtapes } from './cascade.testkit';
import { ficheDuPnjDeScene, sceneNpc } from './monde/sceneNpc';
import { garderLesFichesDesPnj } from './combatPlacement';
import { sourceDeLaGraine } from './rollSeam';
import { fenetreDuJeu } from './combatAuto';
import { ciblePsy } from '../engine/psych/ciblage';
import { registerScene } from './monde/registreDesScenes';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { testScene } from '../scenes/test-fixture';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { desFixes, setDesFixes } from '../engine/fixedDie';
import type { Combatant } from '../engine/types';
import type { EntreeDuJournal } from '../engine/journal';
import type { Scene, SceneEntity } from './monde/scene';
import type { CascadeStep } from './pendings/cascade';
import { poserLesBlessures } from '../engine/characteristics';

const GARDE = 'garde-anonyme';
const RECRUE = 'recrue-nommee';
/** Un garde sans nom, aux Caractéristiques aléatoires et aux détails tirés, et une recrue que l'auteur nomme. */
const ENTITES: SceneEntity[] = [
  { id: GARDE, kind: 'personnage', creature: { id: 'humain' }, pos: { x: 12, y: 10 }, combat: { randomChars: true } } as SceneEntity,
  { id: RECRUE, kind: 'personnage', creature: { id: 'humain' }, label: 'Recrue de fixture', pos: { x: 13, y: 10 }, combat: { randomChars: true } } as SceneEntity,
];
const sceneDesPnj = (id = 'poste-de-garde', entites = ENTITES): Scene => ({
  ...testScene(), id, startMessage: { texte: 'Le poste.' } as Scene['startMessage'],
  entities: [testScene().entities.find((e) => e.kind === 'heroStart')!, ...structuredClone(entites)],
  encounters: [{ id: 'enc-garde', members: [{ entityId: { id: GARDE } }] }],
});
const AILLEURS: Scene = { ...testScene(), id: 'ailleurs', entities: testScene().entities.filter((e) => e.kind === 'heroStart'), encounters: [] };

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const s = () => banc.getState();

const aDesFixes = <T>(corps: () => T): T => {
  const avant = desFixes();
  setDesFixes(true);
  try { return corps(); } finally { setDesFixes(avant); }
};
const entrer = (scene = sceneDesPnj()): void => {
  banc.setState({ party: groupeDeScenario(idsDeTest, 'soldat') });
  s().lancerLaScene(scene);
};
const fiche = (id: string): Combatant => ficheDuPnjDeScene(s(), id, null)!;
const ficheDeLaGraine = (id: string): Combatant => sceneNpc(sceneDesPnj(), id, () => undefined, sourceDeLaGraine, undefined, s().catalogue)!;
const naissances = (): CascadeStep[] => (s().pendingCascade?.participants ?? []).filter((x) => x.kind === 'naissance');
const enAttente = (): CascadeStep | undefined => s().pendingCascade?.participants[s().pendingCascade!.cursor];
const autreFace = (x: CascadeStep): number => (x.de!.forcedRoll === x.de!.spec.n ? x.de!.spec.n + 1 : x.de!.forcedRoll! - 1);
const tirages = (): Extract<EntreeDuJournal, { sorte: 'tirages' }>[] => s().journal.flatMap((e) => (e.sorte === 'tirages' ? [e] : []));
/** Pose `face` au dé dont la clé finit par `cle`, laisse aux autres celle de la graine ; s'arrête quand plus rien ne naît. */
const poserAu = (choisi: (x: CascadeStep) => boolean, face: (x: CascadeStep) => number = autreFace): number => {
  let poses = 0;
  while (enAttente()?.kind === 'naissance') {
    const x = enAttente()!;
    const poser = choisi(x);
    if (poser) poses++;
    avanceEtapeCascade(banc.getState, () => (poser ? face(x) : undefined));
  }
  return poses;
};
/** L'entité dont l'étape `x` est un dé de naissance. */
const entiteDe = ({ meta }: CascadeStep): string | undefined => (meta?.deDeNaissance && 'entite' in meta.deDeNaissance ? meta.deDeNaissance.entite : undefined);
const premierDe = (id: string) => (x: CascadeStep): boolean => x.id === naissancesDe(id)[0];
let naissancesDe: (id: string) => string[];
beforeEach(() => {
  const connues = new Map<string, string[]>();
  naissancesDe = (id) => {
    if (!connues.has(id)) connues.set(id, naissances().filter((x) => entiteDe(x) === id).map((x) => x.id));
    return connues.get(id)!;
  };
});

describe('dés fixés éteints', () => {
  it('aucune fenêtre de naissance, les fiches de la graine, rien au registre, et une seule entrée au journal, non montrée', () => {
    entrer();
    expect(s().pendingCascade?.participants.map((x) => x.kind)).toEqual(['entreeEnScene']);
    expect(s().scenesNees).toEqual(['poste-de-garde']);
    expect(s().fichesDesPnj).toEqual([]);
    expect([fiche(GARDE), fiche(RECRUE)]).toEqual([ficheDeLaGraine(GARDE), ficheDeLaGraine(RECRUE)]);
    const [entree, ...autres] = tirages();
    expect([autres, entree.qui, entree.ailleurs, entree.deFixe]).toEqual([[], null, true, undefined]);
    expect(entree.entrees.length).toBeGreaterThan(20);
    expect(s().lignesAuJournal, 'la narration d’entrée et les tirages').toBe(2);
    expect(entree.entrees.every((e) => e.sorte === 'de' && !e.deFixe)).toBe(true);
  });

  it('la scène ne renaît pas à la seconde entrée', () => {
    entrer();
    registerScene(AILLEURS, s().catalogue);
    s().quitterLaScene('ailleurs');
    s().quitterLaScene('poste-de-garde');
    expect(s().scenesNees).toEqual(['poste-de-garde', 'ailleurs']);
    expect(tirages()).toHaveLength(1);
  });
});

describe('dés fixés allumés, le siège du monde', () => {
  it('voit chaque dé, la face de la graine d’avance, et les laisser passer ne change rien', () => aDesFixes(() => {
    entrer();
    const dues = naissances();
    expect(dues.length).toBeGreaterThan(20);
    expect(dues.every((x) => x.actorId === undefined && x.de!.forcedRoll === x.meta!.deDeNaissance!.graine)).toBe(true);
    expect(poserAu(() => false)).toBe(0);
    expect(s().fichesDesPnj).toEqual([]);
    expect([fiche(GARDE), tirages()[0].entrees.length]).toEqual([ficheDeLaGraine(GARDE), dues.length]);
  }));

  it('les résout tous d’un geste, « tout résoudre »', () => aDesFixes(() => {
    entrer();
    s().jetLancer('cascade');
    expect(enAttente(), 'le bilan').toBeUndefined();
    s().fenetreFermer('cascade');
    expect(enAttente()?.kind).toBe('entreeEnScene');
    expect([s().fichesDesPnj, tirages().length]).toEqual([[], 1]);
  }));

  it('la scène quittée pendant ses naissances renaît au retour, et n’accueille personne ailleurs (#7589)', () => aDesFixes(() => {
    entrer();
    const dues = naissances().length;
    registerScene(AILLEURS, s().catalogue);
    s().quitterLaScene('ailleurs');
    expect([s().pendingCascade, s().suspendedCascades, s().scenesNees]).toEqual([null, [], ['ailleurs']]);
    s().quitterLaScene('poste-de-garde');
    expect(naissances()).toHaveLength(dues);
  }));

  it('le dé tombé se valide d’un geste : la fenêtre le dit à l’hôte qui joue seul (#7589)', () => aDesFixes(() => {
    entrer();
    const { id } = enAttente()!;
    s().jetLancer('cascadeTirage', id);
    expect(fenetreDuJeu(s())?.drive).toEqual([{ verbe: 'jetValider', flux: 'cascade' }]);
  }));

  it('pose une face : la fiche du PNJ en change, au combat et au retour dans la scène comme sur place ; l’autre PNJ garde la sienne', () => aDesFixes(() => {
    entrer();
    expect(poserAu(premierDe(GARDE))).toBe(1);
    const nee = fiche(GARDE);
    expect(nee.characteristics).not.toEqual(ficheDeLaGraine(GARDE).characteristics);
    expect(s().fichesDesPnj.map((g) => [g.sceneId, g.fiche.id])).toEqual([['poste-de-garde', GARDE]]);
    expect(nee, 'relue telle que née').toEqual({ ...s().fichesDesPnj[0].fiche, pos: nee.pos });
    expect(tirages().map((e) => [e.deFixe, e.entrees.filter((x) => x.deFixe).length])).toEqual([[true, 1]]);
    draineCascade(banc.getState);
    registerScene(AILLEURS, s().catalogue);
    s().quitterLaScene('ailleurs');
    draineCascade(banc.getState);
    s().quitterLaScene('poste-de-garde');
    expect(fiche(GARDE).characteristics).toEqual(nee.characteristics);
    s().lancerLeCombat('enc-garde');
    expect(s().battle?.combatants.find((c) => c.id === GARDE)?.characteristics).toEqual(nee.characteristics);
  }));

  it('une face qui change la liste des jets la fait relire : le dé qu’elle retire ne se demande plus', () => aDesFixes(() => {
    const chamane: SceneEntity = { id: 'chamane', kind: 'personnage', creature: { id: 'chamane-orc-sauvage' }, pos: { x: 14, y: 10 }, combat: { randomChars: true } } as SceneEntity;
    entrer(sceneDesPnj('hutte', [chamane, ENTITES[1]]));
    const dues = naissances().map((x) => x.id);
    expect(poserAu((x) => entiteDe(x) === 'chamane' && /8\.rand/.test(String(x.meta!.opsDeCle)), (x) => x.de!.spec.n)).toBe(1);
    const { entrees } = tirages()[0];
    expect(entrees).toHaveLength(dues.length - 1);
    const faces = new Map(s().fichesDesPnj.map((g) => [g.fiche.id, g.fiche.characteristics]));
    expect([...faces.keys()], 'la recrue ne change pas').toEqual(['chamane']);
    expect(fiche('chamane').characteristics).toEqual(faces.get('chamane'));
  }));

  it('une arme naturelle chargée à la naissance l’est encore à la relecture de la fiche gardée', () => aDesFixes(() => {
    entrer(sceneDesPnj('terrier', [{ id: 'bete', kind: 'personnage', creature: { id: 'razordon' }, pos: { x: 14, y: 10 }, combat: { randomChars: true } } as SceneEntity]));
    poserAu(premierDe('bete'));
    const [gardee] = s().fichesDesPnj;
    expect(gardee.fiche.weapons.filter((w) => w.loaded)).toHaveLength(1);
    expect(fiche('bete').weapons).toEqual(gardee.fiche.weapons);
  }));

  it('pose un nom : l’entité le porte, et le garde après un aller-retour', () => aDesFixes(() => {
    entrer();
    const graine = ficheDeLaGraine(GARDE).label;
    expect(poserAu((x) => entiteDe(x) === GARDE && /nom:/.test(String(x.meta!.opsDeCle)))).toBeGreaterThan(0);
    const nom = fiche(GARDE).label;
    const alEntite = () => s().scene!.entities.find((e) => e.id === GARDE)!.label;
    expect(nom).not.toBe(graine);
    expect(alEntite()).toBe(nom);
    expect(s().scene!.entities.find((e) => e.id === RECRUE)!.label).toBe('Recrue de fixture');
    draineCascade(banc.getState);
    registerScene(AILLEURS, s().catalogue);
    s().quitterLaScene('ailleurs');
    draineCascade(banc.getState);
    s().quitterLaScene('poste-de-garde');
    expect([alEntite(), fiche(GARDE).label]).toEqual([nom, nom]);
  }));

  it('une save au milieu de la grappe se relit et finit, l’accueil après elle', () => aDesFixes(() => {
    entrer();
    const pose = enAttente()!;
    const face = autreFace(pose);
    avanceEtapeCascade(banc.getState, () => face);
    const texte = sauverLeBanc(banc);
    const reste = naissances().filter((x) => !x.committed).length;
    chargerSurLeBanc(banc, texte);
    expect([s().scenesNees, naissances().filter((x) => !x.committed).length]).toEqual([['poste-de-garde'], reste]);
    poserAu(() => false);
    expect(enAttente()?.kind).toBe('entreeEnScene');
    expect(s().fichesDesPnj.map((g) => g.fiche.id)).toEqual([entiteDe(pose)]);
  }));

  it('un combat demandé pendant la fenêtre s’ouvre à sa clôture, son convoi en jeu', () => aDesFixes(() => {
    entrer();
    const premiere = premierDe(GARDE);
    s().lancerLeCombat('enc-garde', undefined, { convoi: true });
    expect([s().battle, enAttente()?.kind, s().cargoRaid]).toEqual([null, 'naissance', false]);
    poserAu(premiere);
    expect(s().cargoRaid).toBe(true);
    expect(s().battle?.combatants.find((c) => c.id === GARDE)?.characteristics).toEqual(fiche(GARDE).characteristics);
    expect(fiche(GARDE).characteristics).not.toEqual(ficheDeLaGraine(GARDE).characteristics);
  }));

  it('la Psychologie de la rencontre vient après eux, la carte d’entrée devant elle', () => aDesFixes(() => {
    const revenant = { id: 'revenant', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 14, y: 10 }, combat: { randomChars: true, optionals: [{ id: 'mort-vivant' }] } } as unknown as SceneEntity;
    banc.setState({ party: groupeDeScenario(idsDeTest, 'soldat').map((h) => ({ ...h, psychTraits: [{ type: 'haine', cible: ciblePsy.groupe('mort-vivant') }] })) });
    s().lancerLaScene(sceneDesPnj('crypte', [revenant]));
    expect(s().suspendedCascades).toEqual([]);
    const genres = draineEtapes(banc.getState, 400).map((x) => x.kind).filter((k, i, l) => k !== l[i - 1]);
    expect(genres.slice(0, 3)).toEqual(['naissance', 'entreeEnScene', 'psychologieDeRencontre']);
  }));
});

describe('une scène construite', () => {
  it('au second abordage, sa scène de même id ne garde ni les morts ni les blessés du premier', () => {
    banc.setState({ party: groupeDeScenario(idsDeTest, 'soldat') });
    s().lancerLaScene(AILLEURS);
    const abordage = () => s().entrerDansLaScene(sceneDesPnj('abordage-generique'));
    abordage();
    const blesse = fiche(RECRUE);
    poserLesBlessures(blesse, { ...blesse.wounds, current: 1 });
    garderLesFichesDesPnj(banc.getState, banc.setState, [{ ...fiche(GARDE), dead: true }, blesse]);
    expect(s().scene!.entities.map((e) => e.id)).toEqual(['start', RECRUE]);
    abordage();
    expect(s().scene!.entities.map((e) => e.id)).toEqual(['start', GARDE, RECRUE]);
    expect([s().fichesDesPnj, fiche(RECRUE).wounds]).toEqual([[], ficheDeLaGraine(RECRUE).wounds]);
    expect(tirages(), 'ses PNJ renaissent').toHaveLength(2);
  });

  it('une scène du projet de la partie garde son état quand l’hôte y ramène le groupe', () => {
    banc.setState({ party: groupeDeScenario(idsDeTest, 'soldat') });
    s().chargerLeProjet({ scenes: [sceneDesPnj()], entryId: 'poste-de-garde', projet: null });
    garderLesFichesDesPnj(banc.getState, banc.setState, [{ ...fiche(GARDE), dead: true }]);
    s().entrerDansLaScene(sceneDesPnj());
    expect([s().scene!.entities.map((e) => e.id), tirages().length]).toEqual([['start', RECRUE], 1]);
  });
});
