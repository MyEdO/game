/**
 * Les Sorts dont la clause « pour chaque +N DR » donne une quantité, un palier ou un choix, joués par les verbes du jeu : la
 * fenêtre offre l'échelle ou l'option, le journal dit le nombre obtenu, le moteur choisit sans se tromper de cible.
 * LDB 47 l.17, l.192, l.471 ; LDB 42 l.13 ; VDM 09 l.414-416, l.473
 */
import { describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { makeRNG } from '../engine/dice';
import { effectiveMovement } from '../engine/encumbrance';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps, type GameOp } from '../engine/ops';
import { castCommitZone } from './combatFlow';
import { auCombat, compte, incanter, jeter, plan, pose, prendre, sort, valider, verifierLOffre } from './optionsDeSurincantation.testkit';

interface Dit { texte: string; nombre?: number }
/** Les récits du journal, dans leur ordre. */
function recits(noeud: unknown): Dit[] {
  if (Array.isArray(noeud)) return noeud.flatMap(recits);
  if (!noeud || typeof noeud !== 'object') return [];
  const o = noeud as Record<string, unknown>;
  return o.sorte === 'narration' ? [o as unknown as Dit] : Object.values(o).flatMap(recits);
}
interface Reglages { dr?: number; prises?: string[]; effet?: string; fm?: number }
/** Lance `id` avec `dr` DR sur l'échelle du Sort et les `prises` d'option ; rend le banc et ses récits. */
function lancer(id: string, { dr = 0, prises = [], effet, fm }: Reglages = {}) {
  const { banc, qui } = auCombat({ id: 'c', x: 3 });
  const l = qui('l');
  if (fm) l.characteristics['force-mentale'] = fm;
  incanter({ banc, qui }, id, sort(id).range?.kind === 'self' ? 'l' : 'c', effet);
  const regler = banc.getState().jetRegler;
  if (prises.length) prendre(banc, id, ...prises);
  if (dr) regler('incantation', 'surincantationOption', dr);
  expect(banc.getState().pendingCast?.overcast?.option ?? 0, `${id} : DR retenus`).toBe(dr);
  if (banc.getState().pendingCast?.zone) castCommitZone(banc.getState, banc.setState, { x: 3, y: 4 });
  else valider(banc);
  const { battle, pendingLogQueue } = banc.getState();
  return { banc, qui, dits: recits([battle?.log, pendingLogQueue]) };
}
/** Le nombre de chaque récit qui contient `fragment`. */
const nombres = (id: string, fragment: string, r?: Reglages) => lancer(id, r).dits.filter((d) => d.texte.includes(fragment)).map((d) => d.nombre);

describe('Le journal dit la quantité obtenue', () => {
  it.each<[string, string, number, number, number, string?]>([
    ['deplacement-d-objet', "jusqu'à une distance", 3, 4, 9],
    ['odieux-messager', 'un court message', 25, 4, 75],
    ['invitation', 'systèmes de verrouillage', 1, 4, 3],
    ['crevasse-lumiere', 'augmenter la longueur et la profondeur', 3, 4, 5],
    ['denouer-les-noeuds', 'un indice', 1, 4, 3],
    ['reproduction-de-levorg', "L'Encombrement maximum", 4, 6, 7],
    ['escalier-en-colimacon', 'dont la hauteur', 30, 6, 120],
    ['destin-eclairci', 'une question fermée', 1, 6, 4],
    ['poches-profondes', 'un Encombrement de 0 ou 1', 1, 4, 3],
    ['shyish-a-decouvert', 'au cours du dernier mois', 1, 5, 6],
    ['vaporisation-de-musc', 'Le musc subsiste', 1, 6, 4, 'asperger'],
    ['vaporisation-de-musc', 'Le musc subsiste', 1, 4, 3, 'territoire'],
    ['poids-des-annees', "L'Encombrement maximal", 2, 6, 5],
    ['coffre-en-bois', 'La cible peut peser', 1, 5, 6],
  ])('%s, « %s » : %i, puis à +%i DR %i (%s)', (id, fragment, base, dr, apres, effet) => {
    expect([nombres(id, fragment, { effet }), nombres(id, fragment, { dr, effet })]).toEqual([[base], [apres]]);
  });

  it('Crevasse et Escalier s’arrêtent au maximum du livre : 10 et 200 mètres', () => {
    const { effects } = sort('crevasse-lumiere') as unknown as { effects: { etapes: [{ effet: { ops: GameOp[] } }] } };
    const l = combattantDeTest({ id: 'l' });
    const profondeur = (drDOption: number) => recits(applyOps(l, effects.etapes[0].effet.ops, { rng: makeRNG(1), idNeuf: idsDeTest, caster: l, auteurId: 'l', drDOption })).find((d) => d.texte.includes('augmenter'))!.nombre;
    expect([profondeur(12), profondeur(14), profondeur(16)]).toEqual([9, 10, 10]);
    expect(nombres('escalier-en-colimacon', 'dont la hauteur', { dr: 4, fm: 80 })).toEqual([200]);
  });

  it('Dévoiler l’inconnu : aucun détail de plus sans DR, un tous les 2 DR', () => {
    const details = (dr: number) => nombres('devoiler-l-inconnu', 'un détail supplémentaire', { dr });
    expect([details(0), details(2), details(6)]).toEqual([[], [1], [3]]);
  });

  it('Édifice illuminé : les Dégâts à l’entrée valent le total des DR', () => {
    expect(nombres('edifice-illumine', 'un nombre de Dégâts')).toEqual([6]);
  });

  it('Comète de Cassandora : (Bonus d’Initiative) mètres par DR du Test de Perception, dit à chacun des deux occupants', () => {
    expect(nombres('comete-de-cassandora', 'nombre de mètres')).toEqual([4, 4, 4, 4]);
  });

  it('Feu spirituel : 1 point de Corruption, un de plus tous les 2 DR', () => {
    const { effects } = sort('feu-spirituel') as unknown as { effects: { etapes: [{ echec: { effet: { ops: GameOp[] } } }] } };
    const gagnee = (drDOption: number) => {
      const cible = combattantDeTest({ id: 'c', kind: 'heros' });
      applyOps(cible, effects.etapes[0].echec.effet.ops, { rng: makeRNG(1), idNeuf: idsDeTest, caster: combattantDeTest({ id: 'l' }), auteurId: 'l', drDOption });
      return cible.corruption;
    };
    expect([gagnee(0), gagnee(2), gagnee(6)]).toEqual([1, 2, 4]);
  });
});

describe('Un palier remplace le précédent', () => {
  it.each<[string, string[]]>([
    ['edifice-illumine', ["l'intérieur d'une maison", 'une tour ou un grand manoir', 'un château']],
    ['almanach', ['pas les dates exactes', 'à la semaine près', 'au jour près']],
  ])('%s : sans DR, à +2, à +4', (id, paliers) => {
    const dit = (dr: number) => { const { dits } = lancer(id, { dr }); return paliers.map((p) => dits.some((d) => d.texte.includes(p))); };
    expect([dit(0), dit(2), dit(4)]).toEqual([[true, false, false], [false, true, false], [false, false, true]]);
  });

  it('Inscription : la rune secrète à +2 DR, sur la surface gravée', () => {
    const rune = (dr: number) => nombres('inscription', 'rune secrète', { effet: 'graver', dr }).length;
    expect([rune(0), rune(2)]).toEqual([0, 1]);
  });
});

describe('Une alternative se prend option par option', () => {
  it('Pont : la longueur ou la largeur, (Bonus de Force Mentale) mètres par prise', () => {
    verifierLOffre('pont', [['longueur', 2], ['largeur', 2]]);
    const mesures = (...prises: string[]) => { const { dits } = lancer('pont', { prises }); return ['maximales', 'augmenter la longueur', "la largeur d'un"].map((f) => dits.filter((d) => d.texte.includes(f)).map((d) => d.nombre)); };
    expect([mesures(), mesures('longueur', 'longueur', 'largeur')]).toEqual([[[3], [], []], [[3], [3, 3], [3]]]);
  });

  it('Shyish à découvert : les mois et les questions se paient sur le même surplus', () => {
    const { dits } = lancer('shyish-a-decouvert', { prises: ['question', 'question'], dr: 3 });
    expect([dits.find((d) => d.texte.includes('dernier mois'))?.nombre, dits.filter((d) => d.texte.includes('lui poser une question')).length]).toEqual([4, 2]);
    const { banc, qui } = auCombat({ id: 'c', x: 3 });
    jeter({ banc, qui }, 'shyish-a-decouvert');
    prendre(banc, 'shyish-a-decouvert', 'question', 'question');
    banc.getState().jetRegler('incantation', 'surincantationOption', 4);
    expect(banc.getState().pendingCast?.overcast?.option ?? 0).toBe(0);
  });

  it('Reproduction de Levorg : 1d10 Couronnes, et 1d10 de plus par prise', () => {
    const tas = (...prises: string[]) => nombres('reproduction-de-levorg', '1d10 Couronnes', { prises });
    expect(tas()).toHaveLength(1);
    const trois = tas('couronnes', 'couronnes');
    expect(trois).toHaveLength(3);
    for (const n of trois) expect(n! >= 1 && n! <= 10).toBe(true);
  });
});

describe('Le choix du lanceur', () => {
  it('Membre flétri : un bras, une jambe, ou une sépulture à protéger', () => {
    const [bras, jambe, sepulture] = ['bras', 'jambe', 'sepulture'].map((effet) => lancer('membre-fletri', { effet }));
    const passifs = ({ qui }: typeof bras) => (qui('c').activeEffects ?? []).flatMap((e) => (e.passive ?? []).map((o) => o.op));
    expect([bras, jambe, sepulture].map(passifs)).toEqual([['maxWeaponHands'], ['moveScale', 'skillMod'], []]);
    expect(effectiveMovement(jambe.qui('c'))).toBe(Math.floor(effectiveMovement(bras.qui('c')) / 2));
    expect(bras.qui('c').activeEffects![0].duration.scale).toBe('clock');
    expect(sepulture.dits.find((d) => d.texte.includes('jours'))?.nombre).toBe(3);
  });

  it('Lumière : presque une torche sans Test ; celle d’une lanterne sur un Test de Focalisation', () => {
    const { qui, banc } = lancer('lumiere', { effet: 'torche' });
    expect([qui('l').activeEffects?.map((e) => e.light), banc.getState().pendingCascade]).toEqual([[{ radiusM: 15, tone: 'magique' }], null]);
    const lanterne = lancer('lumiere', { effet: 'lanterne' });
    const etape = lanterne.banc.getState().pendingCascade!;
    expect(etape.participants[etape.cursor].actorId).toBe('l');
    expect(lanterne.qui('l').activeEffects?.some((e) => e.light) ?? false, 'rien avant le Test').toBe(false);
  });
});

describe('Le moteur', () => {
  it('Feu spirituel : l’échelle monte pour un héros', () => {
    expect(plan('feu-spirituel', 'h1', [pose('h1', 'heros', 1), pose('allie', 'ennemi', 1)]).overcast?.option).toBe(4);
  });
  it('Shyish à découvert, Pont : aucune option dont il ne tire rien', () => {
    expect([compte(plan('shyish-a-decouvert', 'ia', [pose('h1', 'heros', 1)])), compte(plan('pont', 'h1', [pose('h1', 'heros', 1)]))]).toEqual([{}, {}]);
  });
});
