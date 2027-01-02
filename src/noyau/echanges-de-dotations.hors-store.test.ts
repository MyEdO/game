/** Les échanges de dotations et de Compétences d'armes d'une race, de la création au semis des Possessions, par la donnée
 *  du dépôt. DPG 20 l.31-45 ; MDG 35 l.49-51 */
import { describe, expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { ligneDuHeros } from '../data/schemas/catalogue/porteurs';
import { contexteDeCarriere } from '../engine/advancement';
import { adresseDeCreation } from '../engine/adresseDeCreation';
import { candidatsDuSlot } from '../engine/careerSlots';
import { cocherLaDotation } from '../engine/casesDeCarriere';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { dotationsDuHeros, emplacementsDeDotation, type ChoixDeDotation } from '../engine/trappingChoices';
import type { Combatant } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { seedStartingPossessions } from './possessionsFlow';

const cat = catalogueDuBanc();
const sansLaRegle = catalogueDuBanc({ 'carrieres-naines-dpg': false });
const NAIN = { species: 'nains' };

/** Le rang, parmi les dotations de `carriere` au Niveau `niveau`, de celle qui donne `id`. */
const rangDe = (carriere: string, id: string, niveau = 1): number =>
  dotationsDuHeros({}, carriere, niveau, cat).findIndex((r) => 'id' in r && r.id === id);
/** Le choix de la branche `branche` pour la dotation qui donne `id`. */
const prend = (carriere: string, id: string, branche: number, niveau = 1): ChoixDeDotation => ({ [adresseDeCreation.dotation([rangDe(carriere, id, niveau)])]: branche });

const nain = (careerId: string, trappingChoices: ChoixDeDotation = {}, careerLevel = 1, catalogue: Catalogue = cat): Combatant =>
  createHero({ idNeuf: idsDeTest, speciesId: 'nains', careerId, careerLevel, label: 'N', seed: 7, trappingChoices }, catalogue);
const sac = (h: Combatant, ids: readonly string[]) => ids.map((id) => (h.items ?? []).filter((i) => i.trappingId === id).reduce((n, i) => n + (i.qty ?? 1), 0));

describe('Les dotations échangeables d’un Nain (DPG 20 l.31-43)', () => {
  it('chaque dotation garde son rang et reste le choix par défaut ; un Humain, ou la règle fermée, n’échange rien', () => {
    const imprimees = dotationsDuHeros({}, 'archer', 1, cat);
    const duNain = dotationsDuHeros(NAIN, 'archer', 1, cat);
    expect(duNain).toHaveLength(imprimees.length);
    expect(duNain.map((r) => ('pick' in r ? r.of[0] : r))).toEqual(imprimees);
    expect(emplacementsDeDotation(duNain, cat).filter((e) => e.sorte === 'branches').map((e) => e.chemin[0])).toEqual([rangDe('archer', 'arme-simple'), rangDe('archer', 'arc'), rangDe('archer', 'fleche')]);
    expect(dotationsDuHeros({ species: 'humains-reiklander' }, 'archer', 1, cat)).toEqual(imprimees);
    expect(dotationsDuHeros(NAIN, 'archer', 1, sansLaRegle)).toEqual(imprimees);
  });

  it('sans choix, un Archer nain reçoit son arc et ses flèches ; échangé, l’arc emporte ses flèches', () => {
    const LISTE = ['arc', 'fleche', 'arbalete-naine', 'carreau', 'arquebuse-naine', 'balle-et-poudre'];
    const bilan = (branche?: number) => sac(nain('archer', branche === undefined ? {} : prend('archer', 'arc', branche)), LISTE);
    expect([bilan(), bilan(1), bilan(2)]).toEqual([[1, 10, 0, 0, 0, 0], [0, 0, 1, 12, 0, 0], [0, 0, 0, 0, 1, 12]]);
  });

  it('une arme simple s’échange contre une hache ou un marteau nain, une arme d’escrime contre un bouclier ou un pistolet', () => {
    expect(sac(nain('soldat', prend('soldat', 'arme-simple', 2)), ['arme-simple', 'hache-naine', 'marteau-nain'])).toEqual([0, 0, 1]);
    const choixDuNoble = dotationsDuHeros(NAIN, 'noble', 1, cat).flatMap((r) => ('pick' in r ? [r.of.map((b) => ('lot' in b ? b.lot.map((x) => ('id' in x ? x.id : '')).join('+') : 'id' in b ? b.id : ''))] : []));
    expect(choixDuNoble).toEqual([['fleuret', 'miroir-a-main', 'bouclier', 'pistolet+balle-et-poudre']]);
  });

  it('un cheval s’échange contre l’armure de plates et le heaume, et le semis des Possessions suit ce choix', () => {
    const plates = ['plastron', 'brassards', 'jambieres-d-acier', 'heaume'];
    const joue = (choix: ChoixDeDotation) => {
      const h = nain('messager', choix, 2);
      const banc = ouvrirLeBanc();
      banc.setState({ party: [h], possessions: [], battle: null });
      seedStartingPossessions(banc.getState, banc.setState, banc.getState().party);
      return [sac(h, plates), banc.getState().possessions.filter((p) => p.ownerId === h.id).length];
    };
    expect([joue({}), joue(prend('messager', 'cheval-de-monte', 1, 2))]).toEqual([[[0, 0, 0, 0], 1], [[1, 1, 1, 1], 0]]);
  });

  it('la case de la dotation suivante se coche de ce que l’échange donne', () => {
    const coche = (species: string) => {
      const h: Combatant = { ...nain('chasseur'), species, progression: '5e' };
      return cocherLaDotation(h, { id: 'arbalete-naine' }, cat);
    };
    expect([coche('nains'), coche('humains-reiklander')]).toEqual([true, false]);
  });
});

describe('Les Compétences d’armes échangeables d’un Nain (DPG 20 l.45)', () => {
  it('l’emplacement de l’arc s’ouvre à l’arbalète et à la poudre noire, et reste un seul emplacement', () => {
    const emplacements = (h: Combatant, catalogue = cat) => contexteDeCarriere(h, 'archer', 1, catalogue).skillSlots;
    const duNain = emplacements(nain('archer')), sans = emplacements(nain('archer', {}, 1, sansLaRegle), sansLaRegle);
    expect(duNain).toHaveLength(sans.length);
    const tir = duNain.find((s) => candidatsDuSlot(s, cat).includes('projectiles|arc'))!;
    expect(candidatsDuSlot(tir, cat)).toEqual(['projectiles|arc', 'projectiles|arbalete', 'projectiles|poudre-noire']);
    expect(sans.find((s) => candidatsDuSlot(s, cat).includes('projectiles|arc'))!.needsChoice).toBe(false);
  });

  it('les Niveaux d’un Humain sont ceux du livre', () => {
    expect(ligneDuHeros({ species: 'humains-reiklander' }, 'archer', cat)).toEqual(ligneDuHeros({}, 'archer', cat));
  });
});

describe('Les échanges d’un Norse (MDG 35 l.49-51)', () => {
  const NORSE = 'humains-sarl-norse';
  const offertes = (species: string, carriere: string, niveau = 1) => dotationsDuHeros({ species }, carriere, niveau, cat)
    .flatMap((r) => ('pick' in r ? [r.of.map((b) => ('id' in b ? b.id : ''))] : []));

  it('le fleuret du Noble s’échange contre une arme à deux mains, l’armure de plates du Chevalier contre ses pièces de mailles', () => {
    expect(offertes(NORSE, 'noble')).toEqual([['fleuret', 'miroir-a-main', 'grande-hache', 'epee-batarde']]);
    const avecHeaume = offertes(NORSE, 'chevalier', 2);
    expect(avecHeaume).toEqual(expect.arrayContaining([['plastron', 'chemise-de-mailles'], ['heaume', 'coiffe-de-mailles']]));
  });

  it('les autres Humains n’échangent rien', () => {
    expect(offertes('humains-reiklander', 'noble')).toEqual([['fleuret', 'miroir-a-main']]);
  });

  it('une Compétence de Projectiles à poudre s’offre aussi en Lancer', () => {
    const projectiles = (species: string) => JSON.stringify(ligneDuHeros({ species }, 'artilleur-de-navire', cat).flatMap((n) => n.skills).filter((r) => JSON.stringify(r).includes('"projectiles"')));
    expect(projectiles(NORSE)).toContain('"spec":"lancer"');
    expect(projectiles('humains-reiklander')).not.toContain('"spec":"lancer"');
  });
});
