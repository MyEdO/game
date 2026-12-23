/**
 * Le terrain d'élection d'un Trait (« Striding Gait (Terrain) ») : le +1 DR y vaut, et là seulement ; où se tient le porteur
 * se lit à la scène, à la région de la carte et au sol de sa case. Porteurs, terrains et milieux de fixture. CRB 115 l.292
 */
import { describe, it, expect } from 'vitest';
import { transitionDuJeu } from './transitionDuJeu';
import { etatInitialDuJeu, type EtatDeJeu } from './etat';
import { emptyScene, type Scene } from './monde/scene';
import { carteEcrite } from './worldMap';
import { drPassifs } from '../engine/conditions';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { CONIFERES, FORET, LIVRE_DES_MILIEUX, PRAIRIE } from '../engine/milieuxDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { sceneSchema } from '../data/schemas/defs-scenes/scene';
import { humanizeOp } from './codex/humanize';
import { traitPassiveMods } from '../engine/traits/dispatch';
import type { Combatant } from '../engine/types';

const MARCHEUR = 'marcheur-du-banc';
const BOIS = 'bois-du-banc';
const SOL = 'sol-du-banc';
const source = { book: 'core-rulebook-5e', page: 1 };
const SOL_VIVANT = (BIBLIOTHEQUE['terrains.json'] as { id: string }[]).find((t) => t.id === emptyScene('s', 1, 1).layers[0].tiles[0])!;
const CAT = catalogueAvec({
  ...LIVRE_DES_MILIEUX,
  'milieux.json': LIVRE_DES_MILIEUX['milieux.json'].filter((m) => !(BIBLIOTHEQUE['milieux.json'] as { id: string }[]).some((v) => v.id === m.id)),
  'terrains-d-election.json': [{ id: BOIS, type: 'terrains-d-election', label: 'Bois du banc', source, milieux: [FORET] }],
  'terrains.json': [{ ...SOL_VIVANT, id: SOL, milieux: [CONIFERES] }],
  'traits.json': [{ id: MARCHEUR, type: 'traits', label: 'Marcheur du banc', source, specsSource: 'terrainsDElection',
    passive: [{ op: 'testMod', skills: [{ id: 'athletisme' }, { id: 'discretion' }], amount: 1, unite: 'dr', terrain: { choix: true } }] }],
} as never);

const porteur = (id: string, arg: string | undefined = BOIS, over: Partial<Combatant> = {}) => combattantDeTest({ id, label: id, kind: 'heros', traits: [{ id: MARCHEUR, ...(arg ? { arg } : {}) }] as never, ...over });
const scene = (champs: Partial<Scene> = {}, sol = false): Scene => {
  const s = emptyScene('clairiere', 4, 4);
  if (sol) s.layers[0].tiles[1] = SOL;
  return { ...s, ...champs };
};
const carte = (milieu: typeof FORET) => carteEcrite({
  id: 'carte', label: 'Carte', regions: [{ id: 'fief', label: 'Fief', milieux: [milieu], provenanceDesMilieux: { maison: 'fixture' } }],
  places: [{ id: 'hameau', label: 'Hameau', pos: { x: 1, y: 1 }, scene: { id: 'clairiere' }, region: { id: 'fief' } }, { id: 'bourg', label: 'Bourg', pos: { x: 9, y: 1 }, scene: { id: 'bourg' } }],
  routes: [{ id: 'sentier', a: { id: 'hameau' }, b: { id: 'bourg' }, km: 1, modes: ['pied'], region: { id: 'fief' } }],
} as never);
const initial = () => ({ ...etatInitialDuJeu(), catalogue: CAT, partyPos: { x: 0, y: 0 } }) as EtatDeJeu;
const auLieu = (s: EtatDeJeu) => ({ ...s, compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, position: { lieu: lieuDeTest('hameau') } } : c)) }) as EtatDeJeu;
/** L'état après la transition de l'écriture `patch`. */
const apres = (patch: Partial<EtatDeJeu>, base = initial()): EtatDeJeu => {
  const s = { ...base, party: [porteur('a')], ...patch } as EtatDeJeu;
  return { ...s, ...transitionDuJeu(base, s) };
};
const dr = (c: Combatant, skill = 'athletisme') => drPassifs(c, { skill } as never, CAT).map((l) => [l.label, l.dr]);
const GAGNE = [['Marcheur du banc', 1]];

describe('Le +1 DR du terrain d’élection (CRB 115 l.292)', () => {
  it('vaut dans la scène qui déclare un de ses milieux, à l’Athlétisme et à la Discrétion, et à aucun autre Test', () => {
    const [a] = apres({ scene: scene({ milieux: [CONIFERES] }) }).party;
    expect([dr(a), dr(a, 'discretion'), dr(a, 'esquive')]).toEqual([GAGNE, GAGNE, []]);
  });

  it('ne vaut ni ailleurs, ni sans milieu, ni sans argument, et n’ajoute aucune pénalité', () => {
    expect([dr(apres({ scene: scene({ milieux: [PRAIRIE] }) }).party[0]), dr(apres({ scene: scene() }).party[0])]).toEqual([[], []]);
    expect(dr(apres({ scene: scene({ milieux: [FORET] }), party: [porteur('a', '')] }).party[0])).toEqual([]);
  });

  it('à défaut de milieu déclaré, la scène a ceux de sa région ; le milieu déclaré les remplace', () => {
    const base = auLieu(initial());
    expect(dr(apres({ worldMap: carte(FORET), scene: scene() }, base).party[0])).toEqual(GAGNE);
    expect(dr(apres({ worldMap: carte(FORET), scene: scene({ milieux: [PRAIRIE] }) }, base).party[0])).toEqual([]);
    expect(dr(apres({ worldMap: carte(PRAIRIE), scene: scene() }, base).party[0])).toEqual([]);
  });

  it('en route, le milieu de la route, sans la scène quittée', () => {
    const quittee = scene({ milieux: [PRAIRIE] });
    expect(dr(apres({ worldMap: carte(FORET), scene: quittee, travelPlan: { routeId: 'sentier' } as never }).party[0])).toEqual(GAGNE);
    expect(dr(apres({ worldMap: carte(PRAIRIE), scene: scene({ milieux: [FORET] }), travelPlan: { routeId: 'sentier' } as never }).party[0])).toEqual([]);
  });

  it('le sol de la case compte : au combat chacun à la sienne, hors carte', () => {
    const ici = porteur('a', BOIS, { pos: { x: 1, y: 0 } });
    const la = porteur('b', BOIS, { pos: { x: 2, y: 2 } });
    const s = apres({ scene: scene({}, true), battle: { combatants: [ici, la], order: [], turn: 0, round: 1, log: [] } as never });
    expect(s.battle!.combatants.map((c) => dr(c))).toEqual([GAGNE, []]);
    expect(s.battle!.combatants[0], 'le combattant tenu par un flux garde son objet').toBe(ici);
    ici.pos = { x: 3, y: 3 };
    const parti = { ...s, battle: { ...s.battle! } };
    expect(dr({ ...parti, ...transitionDuJeu(s, parti) }.battle!.combatants[0])).toEqual([]);
  });

  it('hors du combat, le groupe a le sol de sa case ; rejouée, l’observation ne rend rien', () => {
    const s = apres({ scene: scene({}, true), partyPos: { x: 1, y: 0 } });
    expect(dr(s.party[0])).toEqual(GAGNE);
    expect(transitionDuJeu(s, { ...s, party: [...s.party] })?.party).toBeUndefined();
  });
});

describe('Le terrain dit et le terrain écrit', () => {
  it('l’op dit le terrain de l’instance ; au Trait seul, le sien', () => {
    const [mod] = traitPassiveMods([{ id: MARCHEUR, arg: BOIS }] as never, CAT);
    expect(humanizeOp(mod.op as never, CAT)).toContain('dans son terrain (Bois du banc)');
  });

  it('les milieux d’une scène portent leur provenance', () => {
    const lue = (champs: object) => parserSousCatalogue(sceneSchema, { ...scene(), ...champs }, CAT).error?.issues.map((i) => i.path.join('.')) ?? [];
    expect(lue({ milieux: [FORET], provenanceDesMilieux: { maison: 'fixture' } })).toEqual(lue({}));
    expect(lue({ milieux: [FORET] })).toEqual([...lue({}), 'provenanceDesMilieux']);
  });
});
