/**
 * Les gardes d'op qui ne révèlent leur absence qu'à l'application la disent par une raison typée (`RaisonSansObjet`),
 * jouées par le flux réel : l'usure de l'armure à la Localisation touchée sans Localisation, le Martyr sans lanceur. Sondes S1
 * et S2 de #6733 ; la S3d (`deityBan`) vit avec la Colère 41-45 (`colere-cibles-et-penitence.hors-store.test.ts`). #4574
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { nomDe } from '../engine/nom';

const source = { book: 'livre-de-base', page: 1 } as const;
const ACIDE = 'acide-de-fixture';
/** Un Sort qui ôte 1 PA à la Localisation touchée de sa cible (patron d'Inscription, VDM 33). */
const CAT = catalogueAvec({
  'spells.json': [{
    id: ACIDE, type: 'spells', label: 'Acide de fixture', desc: 'Sort de la fixture.',
    famille: 'arcane', ecole: 'Magie des Arcanes', subType: null, cn: 2, source,
    range: { kind: 'distance', value: 1, unite: 'm' }, target: { kind: 'special', texte: 'Spécial' }, duration: { kind: 'instant' },
    effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'damageArmour', atHitLocation: true }] } },
  }],
} as never);

describe('les gardes d’op révélées à l’application disent leur raison typée (#6733)', () => {
  /** MUTATION : rétablir la ligne de texte de la garde `damageArmour` (`applyOps`, `engine/ops/objets.ts`) — l'entrée typée manque. */
  it('S1 : un Sort à la Localisation touchée lancé de force, sans coup ni Localisation, reste sans objet', () => {
    const lanceur = combattantDeTest({ id: 'lanceur', label: 'Lanceur', camp: 'groupe' });
    const cible = combattantDeTest({ id: 'cible', label: 'Cible', camp: 'groupe' });
    const banc = ouvrirLeBanc({ catalogue: CAT, etat: { party: [lanceur, cible], battle: null, journal: [] } });
    applyEffects(banc.getState, banc.setState, [{ type: 'castSpell', caster: { kind: 'entite', entityId: { id: lanceur.id } }, spell: { id: ACIDE }, target: { kind: 'entite', entityId: { id: cible.id } }, mode: 'forcerLaReussite' }]);
    expect(banc.getState().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([{ sorte: 'sansObjet', nom: nomDe(cible), raison: { op: 'damageArmour', loc: null } }]);
    expect(banc.getState().party.find((h) => h.id === cible.id)!.activeEffects ?? []).toEqual([]);
  });

  /** MUTATION : rétablir la ligne de texte de la garde `martyr` (`applyOps`, `engine/ops/blessures.ts`) — l'entrée typée manque. */
  it('S2 : un Martyr écrit à l’atelier, sans lanceur pour recevoir les Dégâts, reste sans objet', () => {
    const heros = combattantDeTest({ id: 'heros', label: 'Héros', camp: 'groupe' });
    const banc = ouvrirLeBanc({ etat: { party: [heros], battle: null, journal: [] } });
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'groupe', ops: [{ op: 'martyr', ajoutAuBE: { bonusOf: 'endurance' } }] }]);
    expect(banc.getState().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([{ sorte: 'sansObjet', nom: nomDe(heros), raison: { op: 'martyr' } }]);
  });
});
