import { relireLaPartie } from './partie.testkit';
import { beforeAll, describe, expect, it } from 'vitest';
import { poserLesReglesDuRoguelite } from '../noyau';
import {
  agirDansLaSalle,
  avancer,
  avancerEnAuto,
  CAMP,
  DESTINATIONS,
  EPREUVES,
  herosDuGroupe,
  nouvellePartie,
  partir,
  RENCONTRES,
  salleAChoisir,
} from './index';
import { devant, enRoute, recit } from './salles.testkit';
import { couronnes, gagnerEnRoute, gainEnCouronnes } from './bourse.testkit';
import { poserLeNiveau } from './hameau.testkit';

beforeAll(() => poserLesReglesDuRoguelite());

describe('le camp, salle à choix', () => {
  it('entrer ouvre le camp sans repos d’office ; se reposer le lève', () => {
    const e = devant('camp', 1);
    expect(salleAChoisir(e)).toBe(true);
    const r = recit(agirDansLaSalle(e, 'reposer'));
    expect(r.lignes[0]).toBe(CAMP.reposer.recit);
    expect(e.expedition!.index).toBe(1);
    expect(salleAChoisir(e)).toBe(false);
  });
});

describe('les journées de l’expédition, jouées par le noyau (MyEdO/game#5121)', () => {
  it('la journée d’une salle passe quand le groupe repart ; le camp la passe à dormir, une seule : la convalescence perd un jour par jour (LDB 18 l.202-222)', () => {
    const vide = (type: 'tresor' | 'camp') => ({ type, ennemis: [], faite: false });
    const e = enRoute(1, [vide('tresor'), vide('camp'), vide('tresor')]);
    const blesse = herosDuGroupe(e)[0];
    blesse.c.traumas = [{ id: 'plaie-de-test', label: 'Plaie', recoveryDays: 10, recoveryTotal: 10 } as never];
    const reste = () => herosDuGroupe(e).find((h) => h.c.id === blesse.c.id)!.c.traumas![0].recoveryDays;
    expect(avancer(e)).toBeNull();
    recit(agirDansLaSalle(e, 'passer'));
    expect(reste(), 'la salle franchie, le groupe n’est pas reparti').toBe(10);
    expect(avancer(e)).toBeNull();
    expect(reste(), 'reparti vers le camp').toBe(9);
    recit(agirDansLaSalle(e, 'reposer'));
    expect(reste(), 'la nuit au camp').toBe(8);
    expect(avancer(e)).toBeNull();
    expect(reste(), 'reparti du camp : sa journée est passée à dormir').toBe(8);
  });
});

describe('la rencontre, salle à choix', () => {
  const reikwald = DESTINATIONS.find((d) => d.id === 'reikwald')!;

  it('parlementer : le Test de Charme du héros choisi ; réussi, une bourse ; raté, une part de l’or de l’expédition perdue', () => {
    const issues = new Set<boolean>();
    for (let g = 1; g <= 30 && issues.size < 2; g++) {
      const e = devant('rencontre', g);
      gagnerEnRoute(e, 100);
      const choisi = e.engages[1].c.id;
      const r = recit(agirDansLaSalle(e, 'parlementer', choisi)).epreuve!;
      issues.add(r.reussite);
      expect([r.testeur, r.competence]).toEqual([choisi, 'Charme']);
      if (r.reussite) expect(r.or).toBeGreaterThan(0);
      else expect(r.or).toBe(-Math.round(0.5 * reikwald.or));
      expect(gainEnCouronnes(e)).toBe(100 + r.or);
      expect(r.dit).toBe(r.reussite ? EPREUVES.rencontre.actions.parlementer.reussite : EPREUVES.rencontre.actions.parlementer.echec);
      expect(e.expedition!.index).toBe(1);
    }
    expect(issues).toEqual(new Set([true, false]));
  });

  for (const gain of [0, 5]) {
    it(`parlementer raté, ${gain} CO gagnés en route : la perte ne prend que le gain de l’expédition, jamais la bourse apportée du hameau`, () => {
      let rate = false;
      for (let g = 1; g <= 40 && !rate; g++) {
        const e = devant('rencontre', g);
        gagnerEnRoute(e, gain);
        const avant = couronnes(herosDuGroupe(e));
        const r = recit(agirDansLaSalle(e, 'parlementer', e.engages[1].c.id)).epreuve!;
        if (r.reussite) continue;
        rate = true;
        expect(r.or).toBe(gain ? -gain : 0);
        expect(couronnes(herosDuGroupe(e))).toBe(avant - gain);
        expect(gainEnCouronnes(e)).toBe(0);
      }
      expect(rate).toBe(true);
    });
  }

  it('intimider : le Test d’Intimidation ; raté, il se raconte d’abord, puis « avancer » livre le combat contre ceux que la rencontre déclare', () => {
    const intimider = EPREUVES.rencontre.actions.intimider;
    if (intimider.consequence.type !== 'combat') throw new Error('intimider : une conséquence de combat');
    const declares = [...intimider.consequence.adversaires].sort();
    const issues = new Set<boolean>();
    // Graines mesurées : le premier Test raté, puis le premier réussi, de 1 à 60.
    for (const g of [1, 46]) {
      const e = devant('rencontre', g);
      const choisi = e.engages[0].c.id;
      const r = recit(agirDansLaSalle(e, 'intimider', choisi));
      issues.add(r.epreuve!.reussite);
      expect([r.epreuve!.testeur, r.epreuve!.competence]).toEqual([choisi, 'Intimidation']);
      expect(r.epreuve!.or > 0).toBe(r.epreuve!.reussite);
      expect(!!r.combatAVenir).toBe(!r.epreuve!.reussite);
      if (r.epreuve!.reussite) { expect(e.expedition!.index).toBe(1); continue; }
      expect([e.expedition!.index, salleAChoisir(e)]).toEqual([0, false]);
      expect(agirDansLaSalle(e, 'intimider', choisi)).toBe('Aucune action en attente.');
      const combat = recit(avancerEnAuto(relireLaPartie(e))!).combat!;
      expect(combat.pas[0].plateau.filter((c) => c.camp === 'ennemi').map((c) => c.creature).sort()).toEqual(declares);
    }
    expect(issues).toEqual(new Set([true, false]));
  }, 60_000);

  it('ignorer : ni Test, ni or, la salle franchie', () => {
    const e = devant('rencontre', 5);
    expect(recit(agirDansLaSalle(e, 'passer'))).toEqual({ titre: EPREUVES.rencontre.titre, lignes: [EPREUVES.rencontre.passer.recit], franchie: true });
    expect(gainEnCouronnes(e)).toBe(0);
    expect(e.expedition!.index).toBe(1);
  });

  it('le tirage des salles : un combat d’abord, un camp avant le maître, une rencontre (`RENCONTRES`) au plus par expédition, chacune tirée', () => {
    const vues = new Set<string>();
    const e = nouvellePartie(1);
    poserLeNiveau(e, 'cartographe', 3);
    for (let g = 1; g <= 60; g++) {
      for (const d of DESTINATIONS) {
        expect(partir(e, d.id, [e.roster[0].c.id])).toBeNull();
        const types = e.expedition!.salles.map((s) => s.type);
        const rencontres = types.filter((t) => (RENCONTRES as readonly string[]).includes(t));
        expect(rencontres.length).toBeLessThanOrEqual(1);
        expect([types[0], types[types.length - 2], types[types.length - 1]], `départ ${g}, ${d.id}`).toEqual(['combat', 'camp', 'boss']);
        rencontres.forEach((t) => vues.add(t));
        e.modifierContenu((contenu) => { contenu.expedition = null; });
      }
    }
    expect(vues).toEqual(new Set(RENCONTRES));
  });
});
