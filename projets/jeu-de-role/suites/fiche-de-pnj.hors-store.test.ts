/**
 * La fiche d'un personnage de la scène dit ce que le livre dit de son profil, d'où qu'il vienne : preset de la campagne,
 * créature du bestiaire, statbloc d'auteur ; sans texte, aucune section. #2206
 */
import { campagneDuJeu } from '../../../src/noyau/campagneLivree.testkit';
import { describe, expect, it } from 'vitest';
import type { Combatant } from '../../../src/engine/types';
import { entreeDe } from '../../../src/data/schemas/catalogue/catalogue';
import { zonesDeLaFiche } from '../../../src/hote/fiche';
import { catalogueDuBanc, ouvrirLeBanc } from '../../../src/noyau/banc.testkit';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { paquetDuJeu } from '../../../src/noyau/campagneLivree';
import { ficheDuPorteur } from '../../../src/noyau';
import { createHero, idsDeTest } from '../../../src/noyau/moteur.testkit';
import { diligenceCampaign } from '../campagnes';

const paquet = paquetDuJeu(diligenceCampaign);
const preset = (id: string) => paquet.narratif!.presetsPnj!.find((p) => p.id === id)!;
/** La scène `sceneId` de la campagne, le groupe à côté de `id` ; `ent` : ce qui change de cette entité. */
function devant(sceneId: string, id: string, ent: object = {}) {
  const banc = ouvrirLeBanc({ desFixes: false });
  banc.getState().fixerLeGroupe([{ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Un', seed: 1 }), id: 'h-1' } as Combatant]);
  expect(poserLaCampagne(banc.getState, campagneDuJeu(diligenceCampaign), sceneId)).toBeNull();
  banc.setState((s) => {
    const scene = { ...s.scene!, entities: s.scene!.entities.map((e) => (e.id === id ? { ...e, ...ent } : e)) };
    const { pos } = scene.entities.find((e) => e.id === id)!;
    return { scene, partyPos: { x: pos.x, y: pos.y + 1 }, scenarioOuverture: null } as never;
  });
  return banc.getState();
}
const description = (etat: ReturnType<typeof devant>, id: string): string | undefined => {
  const section = zonesDeLaFiche(etat, { porteur: id })['fiche.sections'].find((e) => e.id === 'section/desc');
  return section && section.elements.map((e) => (e.type === 'ligne' ? e.texte : '')).join('');
};

/** Le texte d'un profil ou d'une entrée du bestiaire, à lire au catalogue. */
const texteDe = (profil: object | undefined): unknown => (profil && 'desc' in profil ? profil.desc : undefined);

describe('la description d’un personnage, à sa fiche', () => {
  it('un preset de la campagne dit le texte de son profil', () => {
    const desc = texteDe(preset('edo-gustav-fondleburger').profil);
    expect(String(desc ?? '').length).toBeGreaterThan(40);
    expect(description(devant('la-diligence', 'gustav'), 'gustav')).toBe(desc);
  });

  it('une créature du bestiaire passe par la même section', () => {
    const etat = devant('la-diligence', 'gustav', { presetId: undefined, creature: { id: 'rat-geant' } });
    expect(description(etat, 'gustav')).toBe(texteDe(entreeDe('creatures', 'rat-geant', catalogueDuBanc())));
  });

  it('un profil sans texte ne montre aucune section', () => {
    expect(texteDe(preset('edo-fredrick').profil)).toBeUndefined();
    const etat = devant('la-diligence', 'gustav', { presetId: 'edo-fredrick' });
    expect(ficheDuPorteur(etat, 'gustav')).not.toBeNull();
    expect(description(etat, 'gustav')).toBeUndefined();
  });

  it('un statbloc d’auteur, qui n’a pas de texte, non plus', () => {
    const etat = devant('la-diligence', 'gustav', { presetId: undefined, statblock: { type: 'statblock', label: 'Portier', char: { M: 4, B: 12, 'capacite-de-combat': 30, force: 30, endurance: 30, agilite: 30, initiative: 30 } } });
    expect(ficheDuPorteur(etat, 'gustav')).not.toBeNull();
    expect(description(etat, 'gustav')).toBeUndefined();
  });
});
