/** Le grief d'un peuple contre qui porte son œuvre : sa visite à l'ouverture de l'interlude, l'objet rendu ou gardé, et
 *  l'attitude des siens. ADE II 04 l.160, l.361, l.363 ; MyEdO/game#738 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items';
import type { Combatant, ItemInstance, QualityInstance } from '../engine/types';
import { desFixes, setDesFixes } from '../engine/fixedDie';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade, poseSansEffet } from './cascade.testkit';
import { visitesDesGriefs } from './griefs';
import { battleRng } from './battleRng';
import { emitCombatEvent } from './combatEvents';
import { ciblePsy } from '../engine/psych/ciblage';
import { testScene } from '../scenes/test-fixture';
import { humanizeOp } from './codex/humanize';
import { CODEX } from './codex/registry';
import type { BattleState } from './etat';

const source = { book: 'livre-du-banc', page: 1 };
/** Un autre peuple, une visite certaine : le mécanisme est de la donnée. */
const cat = catalogueAvec({
  'qualities.json': [
    { id: 'oeuvre-elfe', type: 'qualities', label: 'Œuvre elfe', polarite: 'defaut', subType: 'particularite', source, grief: { peuple: { id: 'elfe' }, visite: { id: 'visite-elfe' }, sauf: ['solide'] } },
  ] as unknown as LivreDeTest['qualities.json'],
  'trappings.json': [{ id: 'relique', type: 'trappings', accord: 'feminin', label: 'Relique', categorie: 'trapping', subType: null, enc: 0, availability: null, price: null, qualities: [], source }] as never,
  'tables.json': [{
    id: 'visite-elfe', type: 'tables', kind: 'parValeur', label: 'Visite elfe', source,
    entries: [{ id: 'elfe-a-la-porte', min: 1, max: 1, label: 'Un elfe à la porte', ops: [{ op: 'objetPerdu', tirage: 'reclames', peuple: { id: 'elfe' } }] }],
  }] as never,
});

const objet = (uid: string, qualities: QualityInstance[], champs: Partial<ItemInstance> = {}, trapping = 'dague'): ItemInstance =>
  ({ ...itemFromTrappingById(trapping, idsDeTest, undefined, undefined, cat)!, uid, qualities, ...champs });
const RUNES = objet('runes', [{ id: 'runes-naines' }]);
const TEMOIN = objet('temoin', []);

/** L'interlude ouvert pour un héros qui porte `items`, le dé de la venue du nain posé à `de`, le choix `rendre`. */
function interlude(items: ItemInstance[], de: number, rendre: boolean): { banc: Banc; restent: string[]; etapes: string[] } {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Porteur', seed: 3 });
  const banc = ouvrirLeBanc({ catalogue: cat, graine: 7, desFixes: false, etat: { party: [{ ...h, items: items.map((i) => ({ ...i })) }], screen: 'interlude' } });
  banc.actions.ouvrirLInterlude(1);
  const avant = desFixes();
  setDesFixes(true);
  let etapes: string[];
  try {
    etapes = draineCascade(banc.getState, 200, (s) => (s.de ? de : poseSansEffet(s)), (s) => (s.kind === 'choixDeFlux' ? (rendre ? 'non' : 'oui') : undefined));
  } finally { setDesFixes(avant); }
  return { banc, restent: banc.getState().party[0].items!.map((i) => i.uid), etapes };
}

describe('à l’ouverture de l’interlude, le peuple lésé peut venir', () => {
  it('le nain vient à 10, l’objet rendu est perdu, le reste demeure', () => {
    const { restent, etapes } = interlude([RUNES, TEMOIN], 10, true);
    expect(etapes).toContain('choixDeFlux');
    expect(restent).toEqual(['temoin']);
  });
  it('un objet sans prix se rend aussi', () => {
    expect(interlude([objet('relique', [{ id: 'runes-naines' }], {}, 'relique')], 1, true).restent).toEqual([]);
  });
  it('gardé, l’objet reste, et son grief avec lui', () => {
    const { banc, restent, etapes } = interlude([RUNES, TEMOIN], 10, false);
    expect(etapes).toContain('choixDeFlux');
    expect(restent).toEqual(['runes', 'temoin']);
    expect(visitesDesGriefs(banc.getState().party, cat).map((v) => v.visite)).toEqual(['reclamation-du-nain']);
  });
  it('à 11, il ne vient pas', () => {
    const { restent, etapes } = interlude([RUNES], 11, true);
    expect(etapes).toContain('suiteDEvenement');
    expect(etapes).not.toContain('choixDeFlux');
    expect(restent).toEqual(['runes']);
  });
  it('sans grief, aucune visite', () => {
    expect(interlude([TEMOIN], 1, true).etapes).not.toContain('suiteDEvenement');
  });
  it('un autre peuple, une autre table', () => {
    const { restent } = interlude([objet('elfique', [{ id: 'oeuvre-elfe' }]), RUNES], 90, true);
    expect(restent).toEqual(['runes']);
  });
});

describe('les visites que valent les objets portés', () => {
  const visites = (...items: ItemInstance[]) => visitesDesGriefs([combattantDeTest({ id: 'h', items })], cat).map((v) => v.visite);
  it('une par table, l’armure de gromril sauf offerte, la magie endormie comprise', () => {
    expect(visites(RUNES, objet('g', [{ id: 'armure-en-gromril' }]))).toEqual(['reclamation-du-nain']);
    expect(visites(objet('g', [{ id: 'armure-en-gromril' }, { id: 'armure-offerte' }]))).toEqual([]);
    expect(visites(objet('g', [{ id: 'armure-en-gromril' }], { magieEndormie: 'mot-de-commande' }))).toEqual(['reclamation-du-nain']);
    expect(visites(objet('e', [{ id: 'oeuvre-elfe' }, { id: 'solide' }]), objet('f', [{ id: 'oeuvre-elfe' }]))).toEqual(['visite-elfe']);
  });
});

describe('les nains tiennent le porteur pour un voleur', () => {
  it('à l’ouverture du combat, un nain qui le voit prend un Préjugé envers lui, un humain non', () => {
    const h = combattantDeTest({ id: 'h', label: 'Porteur', kind: 'heros', pos: { x: 1, y: 1 }, items: [RUNES], wounds: blessuresDeBase(10) });
    const e = (id: string, groupe: string): Combatant => combattantDeTest({ id, label: id, kind: 'ennemi', pos: { x: 3, y: id === 'nain' ? 1 : 2 }, wounds: blessuresDeBase(10), groups: [groupe] } as never);
    const banc = ouvrirLeBanc({ catalogue: cat });
    const combatants = [h, e('nain', 'nain'), e('humain', 'humain')];
    const ids = combatants.map((c) => c.id);
    banc.setState({
      party: [h], mode: 'battle', scene: testScene(),
      battle: { combatants, order: ids, baseOrder: ids, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
    });
    emitCombatEvent('onCombatStart', { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, sink: () => {}, audience: combatants, triggerCtx: { rng: battleRng() } } as never);
    expect(banc.getState().battle!.combatants.map((c) => (c.psychTraits ?? []).map((p) => [p.type, p.cible]))).toEqual([[], [['prejuge', ciblePsy.individu('h')]], []]);
  });
});

describe('ce que le Codex en dit', () => {
  it('la fiche de la Qualité nomme le peuple, la visite et ce qui en délie ; l’op, le peuple à qui l’on rend', () => {
    const { items } = CODEX.find((c) => c.key === 'qualities')!;
    const fiche = (id: string) => JSON.stringify(items.find((i) => i.id === id)!.meta);
    expect(fiche('runes-naines')).toContain('Nain (Réclamation du nain)');
    expect(fiche('armure-en-gromril')).toContain('Nain (Réclamation du nain), sauf : Armure offerte');
    expect(humanizeOp({ op: 'objetPerdu', tirage: 'reclames', peuple: { id: 'nain' } }, cat)).toBe('rend les objets que ce peuple réclame : Nain');
  });
});
