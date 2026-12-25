/** L'entente des factions en partie (`src/noyau/ententes.ts`). MyEdO/game#7194 */
import { describe, expect, it } from 'vitest';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { scoreDeLAttitude } from '../engine/entente';
import { cranEntre, relationsDe } from '../engine/factions';
import type { PartieAuGroupe } from '../hote/partie';
import { faits, fermer, garnison, groupeDe, guet, partie, rouverteAuLieu, seigneurDeA, sousLesFactionsDeTest, tour, veille } from '../bancDeLaGarde.testkit';
import { gardeDuLieu } from './garde';
import { A, B, D } from './tourDeCampagne.testkit';

sousLesFactionsDeTest();

const score = (a: Parameters<typeof scoreDeLAttitude>[0]) => scoreDeLAttitude(a, catalogueDuProcessus());
const etat = (o: PartieAuGroupe) => o.partie.etat();
/** Une entente au score `s`, les constats de facteurs `notes` à compter. */
const note = (o: PartieAuGroupe, s: number, ...notes: string[]) => ({ score: s, depuis: etat(o).gameTime, ...(notes.length ? { notes } : {}) }) as never;
const envers = (de: string, vers: string, e: unknown) => ({ [de]: { [vers]: e } }) as never;

describe('la compagnie d’un joueur, jugée pour elle-même', () => {
  it('ses actes valent à elle seule, et le journal dit l’attitude qui change', () => {
    const avant = seigneurDeA(LIGUE);
    const o = rouverteAuLieu(avant, () => ({ reputations: envers(groupeDe(avant), GUILDE, note(avant, score('hostile'), 'captifs-rendus', 'combat-commun')) }));
    fermer(o, () => {
      const monde = () => relationsDe(etat(o));
      expect(cranEntre(monde(), { faction: GUILDE }, { faction: LIGUE })).toBe('hostile');
      tour(o, groupeDe(o));
      expect(etat(o).reputations[groupeDe(o)]?.[GUILDE]?.score).toBeGreaterThan(score('hostile'));
      expect(etat(o).ententes[GUILDE]?.[LIGUE]).toBeUndefined();
      expect(faits(o, 'entente').every((f) => f.envers.id === groupeDe(o))).toBe(true);
    });
  });

  it('la réputation d’une compagnie disparue s’efface', () => {
    const avant = seigneurDeA(LIGUE);
    const o = rouverteAuLieu(avant, () => ({ reputations: envers('compagnie-disparue', GUILDE, note(avant, 5)) }));
    fermer(o, () => {
      tour(o, groupeDe(o));
      expect(etat(o).reputations).toEqual({});
    });
  });

  it('un lieu qu’elle tient en son nom, sans faction, compte une garde qui se bat pour elle', () => {
    const avant = seigneurDeA(LIGUE);
    const o = rouverteAuLieu(avant, (s) => ({
      compagnies: s.compagnies.map(({ faction: _sans, ...c }) => c),
      reputations: envers(groupeDe(avant), GUILDE, note(avant, score('guerre'))),
    }));
    fermer(o, () => {
      const garde = gardeDuLieu(etat(o), A as never)!;
      expect([garde.sert, garde.faction]).toEqual([groupeDe(o), undefined]);
      expect(cranEntre(relationsDe(etat(o)), garde, { faction: GUILDE })).toBe('guerre');
    });
  });
});

describe('l’entente de deux factions', () => {
  const compte = (ville: boolean) => {
    const hommes = ville ? guet(1, garnison(3)) : garnison(3);
    const avant = partie({ [B]: hommes, [D]: hommes }, { tenants: { [D]: LIGUE }, guets: ville ? { [B]: veille(1), [D]: veille(1) } : {} });
    const o = rouverteAuLieu(avant, () => ({ ententes: envers(LIGUE, GUILDE, note(avant, 11, 'lieu-pris', 'hommes-combattus')) }));
    return fermer(o, () => {
      tour(o, groupeDe(o));
      return cranEntre(relationsDe(etat(o)), { faction: LIGUE }, { faction: GUILDE });
    });
  };

  it('leurs actes la mènent à la guerre, sauf dans une même ville', () => {
    expect([compte(false), compte(true)]).toEqual(['guerre', 'hostile']);
  });
});
