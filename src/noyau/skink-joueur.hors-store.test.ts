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
import { optionsOffertes, sujetDesOptions } from '../engine/optionsDeCreation';
import type { Combatant } from '../engine/types';
import { applyEffects } from './effets/effets';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { especesOffertes, newDraft, quotasDEspece, withSpecies } from './creation/brouillon';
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

describe('les Carrières d’un Skink', () => {
  it('le Cavalier et l’Ingénieur tirent à la sarbacane au lieu de la poudre, se battent au corps à corps ordinaire ; un Humain garde ses armes (l.115-116)', () => {
    const armes = (espece: string, carriere: string) => [1, 2, 3, 4].flatMap((n) => nommees(niveau(espece, carriere, n).skills)).flatMap((s) => (['corps-a-corps', 'projectiles'].includes(s.id) && s.spec !== undefined ? [s.spec] : []));
    expect(armes('humains-reiklander', 'cavalier')).toContain('poudre-noire');
    for (const carriere of ['cavalier', 'ingenieur']) {
      const siennes = armes(SKINK, carriere);
      expect([siennes.includes('sarbacane'), siennes.every((a) => ['base', 'armes-d-hast', 'arc', 'sarbacane', 'lancer'].includes(a))], `${carriere} : ${siennes.join(', ')}`).toEqual([true, true]);
    }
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

  it('l’achèvement n’exige que les Compétences que son espèce lui laisse, et le plan le dit (LDB 07 l.124)', () => {
    const h = heros(SKINK, 'soldat');
    const { skillSlots } = contexteDeCarriere(h, 'soldat', 1, cat);
    const interdits = [{ options: [{ optionId: 'savoir', spec: 'empire' }] }, { options: [{ optionId: 'chevaucher', spec: 'cheval' }] }] as unknown as typeof skillSlots;
    expect(competencesExigees(h, [...skillSlots.slice(0, 5), ...interdits], cat)).toBe(5);
    expect(competencesExigees({ ...h, species: 'humains-reiklander' }, [...skillSlots.slice(0, 5), ...interdits], cat)).toBe(7);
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
  it('n’attrape que les maladies des sangs froids, qu’un Humain n’attrape pas (l.95)', () => {
    const touche = (espece: string, maladie: string) => contractionSansObjet(heros(espece, 'eclaireur'), maladie, cat) === null;
    expect([touche(SKINK, 'courante-galopante'), touche(SKINK, 'fievre-du-crane-jaune')]).toEqual([false, true]);
    expect([touche('humains-reiklander', 'courante-galopante'), touche('humains-reiklander', 'fievre-du-crane-jaune')]).toEqual([true, false]);
  });

  it('porte la maille au double de son poids, le cuir au sien (l.127)', () => {
    const poids = (espece: string, objet: string) => encombrementPorte(gabaritDObjet(objet, undefined, undefined, cat)!, heros(espece, 'eclaireur'), cat);
    expect(poids(SKINK, 'chemise-de-mailles')).toBe(2 * poids('humains-reiklander', 'chemise-de-mailles'));
    expect(poids(SKINK, 'veste-de-cuir')).toBe(poids('humains-reiklander', 'veste-de-cuir'));
  });
});

describe('ce qu’une colonne offre à la place d’une Carrière tirée', () => {
  it('un Skink tiré Érudit peut être Interprète, un Ogre tiré Mendiant pilleur de plages, un Humain non (l.64 ; 82 l.374-384)', () => {
    const autres = (espece: string, tiree: string) => substitutionsDe(tiree, entreeDe('species', espece, cat)!, cat);
    expect([autres(SKINK, 'erudit').includes('interprete'), autres('ogres', 'mendiant').includes('ratisseur-de-plages'), autres('humains-reiklander', 'mendiant').includes('ratisseur-de-plages')]).toEqual([true, true, false]);
  });
});
