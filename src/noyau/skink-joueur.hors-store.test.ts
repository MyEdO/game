/** Le Skink joueur, par la donnée du dépôt : sa création, les Compétences que ses Carrières lui changent, la Carrière de sa vie,
 *  ses maladies et le poids du métal ; et ce que la colonne d'une espèce offre à la place d'une Carrière tirée. Lustria 67 ;
 *  Lustria 82 l.374-384 */
import { describe, expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { colonneDeCarrieres, substitutionsDe } from '../data/schemas/catalogue/carrieresAleatoires';
import { ligneDuHeros } from '../data/schemas/catalogue/porteurs';
import { interditALEspece } from '../engine/acquisitionTalents';
import { competencesExigees, contexteDeCarriere, niveauAcheve } from '../engine/advancement';
import { createHero } from '../engine/character';
import { tableDesEspecesTirables } from '../engine/creation';
import { contractionSansObjet } from '../engine/disease';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { encombrementPorte } from '../engine/items/charge';
import { gabaritDObjet } from '../engine/items/gabarit';
import { effectiveChar } from '../engine/characteristics';
import { appliquerLesOptions, optionsOffertes, priseDeLOption, sujetDesOptions } from '../engine/optionsDeCreation';
import { fortuneMax } from '../engine/talentEffects';
import { effectiveTalents } from '../engine/talentsPossedes';
import { CHAR_KEYS, type Combatant } from '../engine/types';
import { applyEffects } from './effets/effets';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { careerSkillEntries } from './creation/brouillon';
import { withOption } from './creation/choixDuBrouillon';
import { especesOffertes, newDraft, quotasDEspece, withCareer, withSpecies } from './creation/tiragesDuBrouillon';
import { refusDeChangerDeCarriere } from './depenseDePx';
import { exigenceDuNiveau } from './monde/planDuNiveau';

const cat = catalogueDuBanc({ 'creation-skink-jouable': true });
const SKINK = 'skinks-joueurs';
const CAMELEON = 'cameleons-joueurs';
const heros = (speciesId: string, careerId: string, careerLevel = 1, c: Catalogue = cat): Combatant =>
  createHero({ idNeuf: idsDeTest, speciesId, careerId, careerLevel, label: 'S', seed: 8116 }, c);
const niveau = (species: string, carriere: string, n: number) => ligneDuHeros({ species }, carriere, cat).find((l) => l.niveau === n)!;
/** Les Compétences que nomme chaque Niveau, options comprises. */
const nommees = (skills: ReturnType<typeof niveau>['skills']) => skills.flatMap((s) => ('id' in s ? [s] : 'of' in s ? s.of.flatMap((o) => ('id' in o ? [o] : [])) : []));
const carrieresDe = (espece: string) => {
  const colonne = colonneDeCarrieres(entreeDe('species', espece, cat)!.refCareer!.id, cat);
  return [...new Set([...colonne.entries.map((e) => e.id), ...(colonne.auChoix ?? []).map((c) => c.offerte.id)])];
};

describe('la création d’un Skink', () => {
  it('s’offre sous sa règle seule, sans rangée au tableau des races (l.7)', () => {
    const offertes = (c: Catalogue) => especesOffertes(newDraft(1, c), c);
    expect(offertes(catalogueDuBanc()).some((s) => s.id === SKINK || s.id === CAMELEON)).toBe(false);
    const ouvertes = offertes(cat);
    expect([SKINK, CAMELEON].every((id) => ouvertes.some((s) => s.id === id))).toBe(true);
    expect(tableDesEspecesTirables(ouvertes, cat)).toEqual(tableDesEspecesTirables(ouvertes.filter((s) => s.refChar.id !== 'skink'), cat));
  });

  it('prend deux Compétences à +5 et deux à +3 (l.17)', () => {
    expect(quotasDEspece(withSpecies(newDraft(1, cat), SKINK, cat), cat)).toMatchObject({ plus5: 2, plus3: 2 });
  });

  it('porte la marque d’un Ancien s’il n’est pas caméléon (l.85)', () => {
    const marques = (speciesId: string) => optionsOffertes(sujetDesOptions({ speciesId, careerId: 'eclaireur' }, cat), cat).map((o) => o.id);
    expect(marques(SKINK)).toContain('marque-d-un-ancien');
    expect([marques(CAMELEON), marques('humains-reiklander')].flat()).not.toContain('marque-d-un-ancien');
  });
});

describe('ce que donne la marque d’un Ancien', () => {
  /** Un Skink éclaireur sous la marque `rangee`, et le même sans elle. */
  const marque = (rangee: string) => {
    const [avec, sans] = [heros(SKINK, 'eclaireur'), heros(SKINK, 'eclaireur')];
    const prise = priseDeLOption({ id: 'marque-d-un-ancien', rangee }, sujetDesOptions({ speciesId: SKINK, careerId: 'eclaireur' }, cat), cat)!;
    appliquerLesOptions(avec, [prise], false, idsDeTest, cat);
    return { avec, sans };
  };
  const traits = (h: Combatant) => [...h.traits!, ...h.traits!.flatMap(({ id }) => {
    const { psychType, psychCible } = entreeDe('traits', id, cat)?.capabilities ?? {};
    return psychType ? [{ id: psychType, arg: psychCible, value: undefined }] : [];
  })].map((t) => [t.id, t.arg ?? t.value ?? null].join(' ').trim());
  const talents = (h: Combatant) => effectiveTalents(h, cat).map((t) => [t.talentId, t.spec ?? ''].join(' ').trim());

  // Lustria 62 l.17-33
  it.each([
    ['chotec', { initiative: 10, agilite: 10 }, [], ['combat-instinctif']],
    ['huanchi', { initiative: 5, agilite: 10 }, ['infravision', 'furtif'], ['discret']],
    ['itzl', { agilite: 5, sociabilite: 5 }, [], ['affinite-avec-les-animaux']],
    ['quetzl', { endurance: 5 }, ['armure 2', 'endurant'], ['endurci']],
    ['sotek', { 'capacite-de-combat': 10, force: 5 }, ['haine skaven', 'immunite poison'], ['charge-berserk']],
    ['tepok', { initiative: 5, intelligence: 15 }, ['resistance-a-la-magie 1'], ['sixieme-sens']],
    ['tlazcotl', { 'force-mentale': 10 }, [], ['sans-peur mort-vivant', 'sans-peur sangs-chauds']],
    ['tzunki', { 'capacite-de-tir': 5, agilite: 5 }, ['amphibie'], ['sens-aiguise vue']], // il l’était déjà,
    ['anciens', { 'force-mentale': 10, sociabilite: 15 + 10 }, ['meneur'], ['chanceux']], // et les dix points du Trait Meneur
  ] as const)('%s : ses Caractéristiques, ses Traits, ses Talents', (nom, chars, sesTraits, sesTalents) => {
    const { avec, sans } = marque(nom === 'anciens' ? 'marque-des-anciens' : nom === 'itzl' ? 'marque-d-itzl' : `marque-de-${nom}`);
    const gains = Object.fromEntries(CHAR_KEYS.flatMap((k) => { const g = effectiveChar(avec, k, cat) - effectiveChar(sans, k, cat); return g ? [[k, g]] : []; }));
    expect(gains).toEqual(chars);
    expect(traits(avec)).toEqual(expect.arrayContaining([...sesTraits]));
    expect(talents(avec)).toEqual(expect.arrayContaining([...sesTalents]));
    expect(avec.traits!.map((t) => t.id).filter((id, i, tous) => tous.indexOf(id) !== i), 'un Trait en double').toEqual([]);
    expect(avec.fortune, 'part avec toute sa Chance').toBe(fortuneMax(avec, cat));
  });

  it('celle d’Itzl ouvre dès la création la monte d’un Sang-froid au premier Niveau de l’Émissaire (Lustria 67 l.117)', () => {
    const brouillon = withCareer(withSpecies(newDraft(1, cat), SKINK, cat), 'emissaire');
    const monte = (d: typeof brouillon) => careerSkillEntries(d, cat).some((c) => c.ref.id === 'chevaucher');
    expect([monte(brouillon), monte(withOption(brouillon, 'marque-d-un-ancien', 'marque-d-itzl', cat))]).toEqual([false, true]);
  });
});

describe('les Carrières d’un Skink', () => {
  it('le Cavalier et l’Ingénieur tirent à la sarbacane au lieu de la poudre, se battent au corps à corps ordinaire ; un Humain garde ses armes (l.115-116)', () => {
    const armes = (espece: string, carriere: string) => [1, 2, 3, 4].flatMap((n) => nommees(niveau(espece, carriere, n).skills)).flatMap((s) => (['corps-a-corps', 'projectiles'].includes(s.id) && s.spec !== undefined ? [s.spec] : []));
    expect(armes('humains-reiklander', 'cavalier')).toContain('poudre-noire');
    for (const carriere of ['cavalier', 'ingenieur']) {
      const siennes = armes(SKINK, carriere);
      expect([siennes.includes('sarbacane'), siennes.every((a) => ['base', 'armes-d-hast', 'arc', 'sarbacane', 'lancer'].includes(a))], `${carriere} : ${siennes.join(', ')}`).toEqual([true, true]);
    }
  });

  it('le Savoir de l’Empire devient celui d’une région au choix ; un Humain garde le sien (l.114)', () => {
    const savoir = (espece: string) => nommees(niveau(espece, 'hors-la-loi', 4).skills).filter((s) => s.id === 'savoir');
    expect([savoir(SKINK), savoir('humains-reiklander')]).toEqual([[{ id: 'savoir', choix: { groupe: 'region' } }], [{ id: 'savoir', spec: 'empire' }]]);
  });

  it('chaque Carrière s’ouvre sur Corps à corps (Base) et une arme de jet ou de tir (l.89)', () => {
    for (const carriere of carrieresDe(SKINK)) {
      const refs = nommees(niveau(SKINK, carriere, 1).skills);
      expect(refs.some((s) => s.id === 'corps-a-corps') && refs.some((s) => s.id === 'projectiles'), carriere).toBe(true);
    }
  });

  it.each([SKINK, CAMELEON, 'ogres'])('%s : chaque Carrière de sa colonne s’achève à ses quatre Niveaux', (espece) => {
    const c = catalogueDuBanc({ 'creation-skink-jouable': true, 'creation-ogre-jouable': true });
    for (const carriere of carrieresDe(espece)) for (const n of [2, 3, 4]) expect(niveauAcheve(heros(espece, carriere, n, c), carriere, n - 1, c), `${carriere} ${n}`).toBe(true);
  });

  it('un Ogre apprend tout ce que donne sa seule Carrière à lui, celle de Boucher (ADE II 16)', () => {
    const interdites = [1, 2, 3, 4].flatMap((n) => nommees(niveau('ogres', 'boucher-ogre', n).skills)).filter((s) => interditALEspece({ species: 'ogres' }, 'skill', s as never, cat));
    expect(interdites).toEqual([]);
    expect(interditALEspece({ species: 'ogres' }, 'skill', { id: 'art', spec: 'calligraphie' }, cat)).toBe(true);
  });

  it('l’achèvement n’exige que les Compétences que son espèce lui laisse, et le plan le dit (LDB 07 l.124)', () => {
    const h = heros(SKINK, 'soldat');
    const { skillSlots } = contexteDeCarriere(h, 'soldat', 1, cat);
    const interdits = [{ options: [{ optionId: 'savoir', spec: 'empire' }] }, { options: [{ optionId: 'chevaucher', spec: 'cheval' }] }] as unknown as typeof skillSlots;
    expect(competencesExigees(h, [...skillSlots.slice(0, 5), ...interdits], cat)).toBe(5);
    expect(competencesExigees({ ...h, species: 'humains-reiklander' }, [...skillSlots.slice(0, 5), ...interdits], cat)).toBe(7);
    expect(competencesExigees(h, [], cat), 'un Niveau qui ne donne aucune Compétence ne s’achève pas de lui-même').toBe(8);
    expect(exigenceDuNiveau(h, cat)).toMatchObject({ competences: competencesExigees(h, skillSlots, cat) });
  });

  it('seul le marqué d’Itzl monte un Sang-froid (l.117)', () => {
    const monte = (traits: Combatant['traits']) => !interditALEspece({ species: SKINK, traits }, 'skill', { id: 'chevaucher', spec: 'sang-froid' }, cat);
    expect([monte([]), monte([{ id: 'marque-de-sotek' }]), monte([{ id: 'marque-d-itzl' }])]).toEqual([false, false, true]);
    expect(interditALEspece({ species: SKINK, traits: [{ id: 'marque-d-itzl' }] }, 'skill', { id: 'chevaucher', spec: 'cheval' }, cat)).toBe(true);
  });

  it('il garde sa Carrière toute sa vie : ni PX, ni maître, ni rencontre ne l’en sort (l.57)', () => {
    const banc = (h: Combatant) => ouvrirLeBanc({ catalogue: cat, etat: { party: [{ ...h, xp: 5000 }] } });
    const ailleurs = (espece: string) => {
      const b = banc(heros(espece, 'eclaireur'));
      const lui = () => b.getState().party[0];
      const refus = refusDeChangerDeCarriere(b.getState(), lui(), 'chasseur', 1, true);
      applyEffects(b.getState, b.setState, [{ type: 'ops', on: 'heros', heroId: lui().id, ops: [{ op: 'entrerEnCarriere', carrieres: ['chasseur'] }] }]);
      return [refus === null, lui().career];
    };
    expect([ailleurs(SKINK), ailleurs('humains-reiklander')]).toEqual([[false, 'eclaireur'], [true, 'chasseur']]);
  });
});

describe('le corps d’un Skink', () => {
  it('est de petite Taille, ses Blessures aussi (l.33, l.45)', () => {
    for (const espece of [SKINK, CAMELEON]) {
      const h = heros(espece, 'eclaireur');
      const [be, bfm] = [effectiveChar(h, 'endurance', cat), effectiveChar(h, 'force-mentale', cat)].map((v) => Math.floor(v / 10));
      expect([h.size, h.wounds.max], espece).toEqual(['petite', 2 * be + bfm]);
    }
  });

  it('n’attrape que les maladies des sangs froids, qu’un Humain n’attrape pas (l.95)', () => {
    const touche = (espece: string, maladie: string) => contractionSansObjet(heros(espece, 'eclaireur'), maladie, cat) === null;
    expect([touche(SKINK, 'courante-galopante'), touche(SKINK, 'fievre-du-crane-jaune')]).toEqual([false, true]);
    expect([touche('humains-reiklander', 'courante-galopante'), touche('humains-reiklander', 'fievre-du-crane-jaune')]).toEqual([true, false]);
  });

  it('porte la maille au double de son poids, la garde à son poids au sac, et le cuir comme un autre (l.127)', () => {
    const poids = (espece: string, objet: string) => [true, false].map((equipped) => encombrementPorte({ ...gabaritDObjet(objet, undefined, undefined, cat)!, equipped }, heros(espece, 'eclaireur'), cat));
    expect([poids(SKINK, 'heaume-ouvert'), poids('humains-reiklander', 'heaume-ouvert')]).toEqual([[2, 1], [0, 1]]);
    expect([poids(SKINK, 'chemise-de-mailles'), poids('humains-reiklander', 'chemise-de-mailles')]).toEqual([[4, 2], [1, 2]]);
    expect(poids(SKINK, 'veste-de-cuir')).toEqual(poids('humains-reiklander', 'veste-de-cuir'));
  });
});

describe('ce qu’une colonne offre à la place d’une Carrière tirée', () => {
  it('un Skink tiré Érudit peut être Interprète, un Ogre tiré Mendiant pilleur de plages, un Humain non (l.64 ; Lustria 82 l.374-384)', () => {
    const autres = (espece: string, tiree: string) => substitutionsDe(tiree, entreeDe('species', espece, cat)!, cat);
    expect([autres(SKINK, 'erudit').includes('interprete'), autres('ogres', 'mendiant').includes('ratisseur-de-plages'), autres('humains-reiklander', 'mendiant').includes('ratisseur-de-plages')]).toEqual([true, true, false]);
  });
});
