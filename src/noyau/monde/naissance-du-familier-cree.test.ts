/**
 * Un familier créé naît en Personnage par la même `naitreEnPersonnage` que l'animal : 3 Compétences à +5, 3 à +3, tous ses
 * Talents, chaque « A ou B » au choix du joueur, son Vent imposé par sa création. VDM 83 l.23-81, l.173 ; VDM 13 l.24 ; #7465
 */
import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { parseRefKey, refKey } from '../../engine/careerSlots';
import { bonus } from '../../engine/characteristics';
import { neAuxFaces } from '../naissances.testkit';
import { sourceDeLaGraine } from '../rollSeam';
import { choixDesEmplacements, choixProposes, emplacementDeNaissance, naitreEnPersonnage, type ChoixDeNaissance } from '../../engine/naissanceDuFamilier';
import type { Possession } from '../../engine/possession';
import { catalogueDuBanc } from '../banc.testkit';
import { projeterLaBete } from './spawn';
import { tableTotale } from '../../lib/tableTotale';

type Bete = Possession & { nature: 'bete' };

const cat = catalogueDuBanc();

/** Le Domaine d'un maître du Domaine du Feu. VDM 83 l.27 */
const FEU = { domaine: 'feu' };
const AQSHY = { id: 'focalisation', spec: FEU.domaine };
const beteDe = (id: string): Bete => ({ uid: 'pos-cree', nature: 'bete', ownerId: 'maitre', location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id } });
const especeDe = (id: string) => entreeDe('species', entreeDe('creatures', id, cat)!.especeDeNaissance!.id, cat)!;
const naitre = (id: string, choix: Partial<ChoixDeNaissance> = {}, des = sourceDeLaGraine) =>
  naitreEnPersonnage(beteDe(id), { ...choixProposes(beteDe(id), cat, FEU), ...choix }, des, cat, FEU);
const talentsDe = (b: Bete) => b.corps!.talents!.map((t) => refKey(t.talentId, t.spec));

/** Variations du livre, dans l'ordre CC, CT, F, E, I, Ag, Dex, Int, FM, Soc : `[d10, part fixe]`. VDM 83 l.42-56 */
const SORTS = [[2, 10], [2, 10], [2, 10], [2, 10], [2, 20], [2, 20], [2, 20], [1, 30], [1, 30], [2, 10]];
const LIVRE = {
  'familier-de-combat': {
    variations: [[1, 30], [2, 10], [1, 30], [2, 20], [2, 20], [2, 20], [2, 20], [2, 10], [2, 10], [2, 10]], fate: 1, resilience: 2,
    alternatives: [['reflexes-foudroyants', 'tres-fort'], ['tres-resistant', 'guerrier-ne']],
    talents: ['sans-peur|taille-grande-ou-plus-petite', 'reflexes-foudroyants', 'petit', 'costaud', 'empreint-d-aqshy', 'tres-resistant'], competences: 12,
    interdits: { skills: ['focalisation|*', 'langue|magick'], talents: ['magie-mineure', 'magie-des-arcanes|*', 'beni|*', 'invocation|*', 'ame-pure'] },
  },
  'familier-de-sorts': {
    variations: SORTS, fate: 2, resilience: 1, alternatives: [['perspicace', 'imperturbable']],
    talents: ['magie-mineure', 'lire-ecrire', 'seconde-vue', 'perspicace', 'petit', 'empreint-d-aqshy'], competences: 12,
    interdits: { skills: [], talents: ['beni|*', 'invocation|*', 'ame-pure'] },
  },
  'familier-de-pouvoir': {
    variations: SORTS, fate: 2, resilience: 1, alternatives: [['perspicace', 'imperturbable']],
    talents: ['lire-ecrire', 'seconde-vue', 'perspicace', 'petit', 'empreint-d-aqshy', 'assistant-magique'], competences: 10,
    interdits: { skills: ['focalisation|*', 'langue|magick'], talents: ['magie-mineure', 'magie-des-arcanes|*', 'beni|*', 'invocation|*', 'ame-pure'] },
  },
};
const CARS = ['capacite-de-combat', 'capacite-de-tir', 'force', 'endurance', 'initiative', 'agilite', 'dexterite', 'intelligence', 'force-mentale', 'sociabilite'];

describe.each(Object.entries(LIVRE))('%s : naissance en Personnage', (id, livre) => {
  it('tire les Caractéristiques, le Destin et la Résilience du livre (VDM 83 l.42-59)', () => {
    for (const face of [1, 10])
      expect(neAuxFaces(() => face, (des) => naitre(id, {}, des)).charsRolled).toEqual(tableTotale(CARS, (_, i) => livre.variations[i][0] * face + livre.variations[i][1]));
    const nee = naitre(id);
    expect(nee.corps).toMatchObject({ fate: livre.fate, resilience: livre.resilience, careerLevel: 1 });
    expect(projeterLaBete(nee, undefined, cat).characteristics).toEqual(nee.charsRolled);
  });

  it('a trois Compétences à +5, trois à +3, et tous ses Talents, le Vent compris (VDM 83 l.65-81)', () => {
    const nee = naitre(id);
    expect(especeDe(id).skills).toHaveLength(livre.competences);
    expect(nee.corps!.skills!.map((s) => s.advances)).toEqual([5, 5, 5, 3, 3, 3]);
    expect(talentsDe(nee)).toEqual(livre.talents);
  });

  it('offre chaque « A ou B », une alternative à la fois, et naît de l’autre option (VDM 83 l.65)', () => {
    const pris: string[] = [];
    const offertes: string[][] = [];
    for (let s = emplacementDeNaissance(beteDe(id), pris, cat, FEU); s; s = emplacementDeNaissance(beteDe(id), pris, cat, FEU)) {
      if (s.emplacement === 'talents') offertes.push(s.options);
      expect(s.options).toContain(s.defaut);
      pris.push(s.options[s.options.length - 1]);
    }
    expect(offertes).toEqual(livre.alternatives);
    const choix = choixDesEmplacements(beteDe(id), pris, cat, FEU);
    expect([choix.plus5.length, choix.plus3.length]).toEqual([3, 3]);
    const premieres = livre.alternatives.map(([a]) => a);
    const secondes = livre.alternatives.map(([, b]) => b);
    expect(talentsDe(naitre(id, choix))).toEqual(livre.talents.map((t) => secondes[premieres.indexOf(t)] ?? t));
  });

  it('refuse d’autres quotas, un « A ou B » laissé, tenu deux fois ou hors liste, et un Talent acquis donné pour choix', () => {
    const d = choixProposes(beteDe(id), cat, FEU);
    const [[a, b]] = livre.alternatives;
    const autres = d.talents.slice(1);
    const refuses: [string, Partial<ChoixDeNaissance>][] = [
      ['deux à +5, quatre à +3', { plus5: d.plus5.slice(1), plus3: [...d.plus3, d.plus5[0]] }],
      ['cinq Compétences', { plus3: d.plus3.slice(1) }],
      ['aucun choix de Talent', { talents: [] }],
      ['les deux options d’un même « A ou B »', { talents: [{ id: a }, { id: b }] }],
      ['hors liste', { talents: [{ id: 'chanceux' }, ...autres] }],
      ['un Talent acquis', { talents: [{ id: 'petit' }, ...autres] }],
      ['un autre Vent', { talents: [{ id: 'empreint-de-hysh' }, ...autres] }],
    ];
    for (const [cas, choix] of refuses) expect(() => naitre(id, choix), cas).toThrow(/Naissance du familier/);
  });

  it('n’offre que la Focalisation de son Vent (VDM 83 l.27)', () => {
    const options = emplacementDeNaissance(beteDe(id), [], cat, FEU)!.options.map(parseRefKey);
    expect(options.filter((r) => r.id === 'focalisation')).toEqual(especeDe(id).interdits!.skills.some((r) => r.id === 'focalisation') ? [] : [AQSHY]);
  });

  it('s’interdit ce que le livre lui refuse, et n’en reçoit rien à sa naissance (VDM 83 l.81, VDM 83 l.173 ; VDM 13 l.24)', () => {
    const { interdits, skills, talents } = especeDe(id);
    const cle = (r: { id: string; spec?: string; choix?: unknown }) => (r.choix === 'toutes' ? `${r.id}|*` : refKey(r.id, r.spec));
    const cles = { skills: interdits!.skills.map(cle), talents: interdits!.talents.map(cle) };
    expect(cles).toEqual(livre.interdits);
    const vise = (r: { id: string; spec?: string }, x: object) => 'id' in x && x.id === r.id && (r.spec === undefined || ('spec' in x && x.spec === r.spec));
    expect([...interdits!.skills.filter((r) => skills.some((a) => vise(r, a))), ...interdits!.talents.filter((r) => talents.some((a) => vise(r, a)))]).toEqual([]);
  });

  it('est Petit, à (2 × BE) + BFM Blessures (VDM 83 l.54)', () => {
    const c = projeterLaBete(naitre(id), undefined, cat);
    expect(c.size).toBe('petite');
    expect(c.wounds.max).toBeGreaterThan(0);
    const { endurance, 'force-mentale': fm } = c.characteristics;
    const plus = (t: string) => (c.talents.some((x) => x.talentId === t) ? 5 : 0);
    expect(c.wounds.max).toBe(2 * bonus(endurance + plus('tres-resistant')) + bonus(fm + plus('imperturbable')));
  });
});

it('l’animal garde ses quotas : deux à +5, deux à +3, deux Talents (ADE3 68 l.41)', () => {
  const animales = collectionDuCatalogue('species', cat).filter((e) => e.source.book === 'archives-de-l-empire-3' && e.naissance);
  expect(animales.length).toBeGreaterThan(0);
  for (const e of animales) expect(e.naissance, e.id).toEqual({ plus5: 2, plus3: 2, talents: 2 });
});
