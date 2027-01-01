import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { describe, it, expect } from 'vitest';
import { crewRoleAsPoste, reposAsPoste, postesOccupes, type Poste } from './poste';
import { BENCHED } from './shipCrew';
import type { Combatant } from '../engine/types';
import { crewRoles } from '../data';

describe('poste — adaptateurs de projection (donnée-vue commune)', () => {

  it('crewRoleAsPoste projette un rôle d’équipage en Poste', () => {
    const r = entreeDe('crewRoles', 'capitaine', catalogueDuProcessus())!;
    expect(r).toBeTruthy();
    const p = crewRoleAsPoste(r);
    expect(p.id).toBe('capitaine');
    expect(p.label).toBe(r.label);
    expect(p.icon).toBe(r.icon);
  });

  it('tous les rôles d’équipage se projettent sans exception (id/label stables)', () => {
    const postes: Poste[] = crewRoles.map(crewRoleAsPoste);
    expect(postes.length).toBe(crewRoles.length);
    for (const p of postes) {
      expect(p.id).toBeTruthy();
      expect(p.label).toBeTruthy();
    }
  });
});

/** Deux héros nus : `postesOccupes` ne lit qu'un id de poste, jamais une caractéristique. */
const h = (id: string, label: string): Combatant => ({ id, label, camp: 'groupe' } as Combatant);

describe('reposAsPoste — « Repos » est une LIGNE ÉPINGLABLE du roster', () => {
  it('son id EST la constante de résolution (source unique de la valeur)', () => {
    expect(reposAsPoste().id).toBe(BENCHED);
  });

  it('il reste HORS du catalogue MDG 71-77 : aucun rôle du livre ne porte son id', () => {
    expect(crewRoles.map((r) => r.id), 'le dataset d’un livre ne reçoit pas d’entrée maison').not.toContain(BENCHED);
  });

  it('son libellé est « Repos »', () => {
    expect(reposAsPoste().label).toBe('Repos');
  });
});

describe('postesOccupes — INVERSION héros→poste (PURE, sans DOM)', () => {
  const postes: Poste[] = [
    { id: 'pont', label: 'Pont' },
    { id: 'cale', label: 'Cale' },
  ];

  it('range chaque héros dans la ligne de SON poste, et garde les lignes VIDES', () => {
    const { parPoste, sansPoste } = postesOccupes([h('a', 'Ansmann'), h('b', 'Brenner')], postes, (x) => (x.id === 'a' ? 'pont' : null));
    expect([...parPoste.keys()], 'toutes les lignes du catalogue, dans son ORDRE').toEqual(['pont', 'cale']);
    expect(parPoste.get('pont')!.map((c) => c.id)).toEqual(['a']);
    expect(parPoste.get('cale'), 'une ligne vide EXISTE — rien ne glisse').toEqual([]);
    expect(sansPoste.map((c) => c.id)).toEqual(['b']);
  });

  it('le BANC naît de la MESURE : sans poste épinglé, le héros n’est sur aucune ligne', () => {
    const { parPoste, sansPoste } = postesOccupes([h('a', 'Ansmann')], postes, () => undefined);
    expect([...parPoste.values()].flat()).toEqual([]);
    expect(sansPoste.map((c) => c.id)).toEqual(['a']);
  });

  it('PLUSIEURS héros sur la même ligne (MDG 72 l.5 « plusieurs Personnages peuvent contribuer »)', () => {
    const { parPoste } = postesOccupes([h('a', 'A'), h('b', 'B')], postes, () => 'pont');
    expect(parPoste.get('pont')!.map((c) => c.id)).toEqual(['a', 'b']);
  });

  it('un poste HORS catalogue ne PERD pas son porteur : il tombe au banc', () => {
    const { sansPoste } = postesOccupes([h('a', 'A')], postes, () => 'poste-inconnu');
    expect(sansPoste.map((c) => c.id)).toEqual(['a']);
  });
});
