import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { charger, sauver } from '../sauvegarde';
import { installerLeStockageDuBanc } from '../../recette/noyau.testkit';
import { poserLesReglesDuRoguelite } from '../noyau';
import {
  avancerEnAuto,
  consigneDe,
  consigner,
  CONSIGNES,
  herosDuGroupe,
  nouvellePartie,
  partir,
  placer,
  rangDe,
  RANG_DU_ROLE,
  roleDe,
} from './index';

beforeAll(() => poserLesReglesDuRoguelite());
afterEach(() => { vi.unstubAllGlobals(); });

describe('le rang et la consigne de combat d’un héros (#4959)', () => {
  it('un héros que le joueur n’a pas placé entre au rang du rôle de sa carrière sans changer l’ordre du groupe', () => {
    const e = nouvellePartie(11);
    for (const h of e.roster) expect(rangDe(h), h.c.career).toBe(RANG_DU_ROLE[roleDe(h.c.career)!]);
    const ids = e.roster.map((h) => h.c.id).reverse();
    expect(partir(e, 'reikwald', ids)).toBeNull();
    expect(e.etat.party.map((c) => c.id)).toEqual(ids);
    expect(e.etat.party.map((c) => c.rangDeCombat)).toEqual(herosDuGroupe(e).map(rangDe));
  });

  it('le rang et la consigne choisis survivent à la sauvegarde et entrent au combat suivant : le noyau place les rangs, le combattant porte la doctrine', () => {
    installerLeStockageDuBanc();
    const e = nouvellePartie(11);
    const front = e.roster.find((h) => rangDe(h) === 'devant')!;
    const arriere = e.roster.find((h) => rangDe(h) === 'derriere')!;
    placer(e, front.c.id, 'derriere');
    placer(e, arriere.c.id, 'devant');
    consigner(e, front.c.id, 'tirailleurs');
    sauver(e);
    const lu = charger()!;
    expect(rangDe(lu.roster.find((h) => h.c.id === front.c.id)!)).toBe('derriere');
    expect(consigneDe(lu.roster.find((h) => h.c.id === front.c.id)!)).toBe(CONSIGNES.find((c) => c.doctrine === 'tirailleurs'));

    const autre = lu.roster.find((h) => h.c.id !== front.c.id && h.c.id !== arriere.c.id)!;
    placer(lu, autre.c.id, 'derriere');
    expect(partir(lu, 'reikwald', lu.roster.map((h) => h.c.id))).toBeNull();
    lu.expedition!.salles[0] = { type: 'combat', ennemis: ['gobelin'], faite: false };
    expect(lu.etat.party.find((h) => h.id === autre.c.id)!.rangDeCombat).toBe('derriere');
    placer(lu, autre.c.id, 'devant');
    const recit = avancerEnAuto(lu)!;
    const plateau = recit.combat!.pas[0].plateau;
    const y = (id: string) => plateau.find((c) => c.id === id)!.pos![1];
    expect(y(arriere.c.id)).toBeLessThan(y(front.c.id));
    expect(y(autre.c.id)).toBe(y(arriere.c.id));
    expect(recit.combat!.groupe.find((c) => c.id === front.c.id)!.aiDoctrine).toBe('tirailleurs');
  });

  it('« À son idée » rend la doctrine au noyau, qui la déduit du héros', () => {
    const e = nouvellePartie(11);
    const h = e.roster[0];
    consigner(e, h.c.id, 'soldats');
    consigner(e, h.c.id, null);
    expect(h.c.aiDoctrine).toBeUndefined();
    expect(consigneDe(h)).toBe(CONSIGNES[0]);
  });
});
