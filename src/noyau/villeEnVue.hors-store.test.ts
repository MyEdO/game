/**
 * LA VILLE À GOUVERNER, EN VUE (MyEdO/game#7769) : ce que le groupe lit au conseil est ce que ses gestes jouent, refus compris ; hors d'une
 * ville gouvernée, rien. EERC 100 l.63 ; MSR 04 l.327
 */
import { describe, expect, it } from 'vitest';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant } from '../engine/types';
import type { Gouvernement } from '../data/schemas/grammaire/gouvernement';
import { GUILDE } from '../engine/factionsDeTest.testkit';
import type { EtatDeVille } from './etat';
import { deJours, enSaison, fermer, garnison, groupeDe, guet, milice, partie, sousLesFactionsDeTest, veille } from '../bancDeLaGarde.testkit';
import { heros } from './herosDeRencontre.testkit';
import { A, B, jouerLesOps } from './tourDeCampagne.testkit';
import { villeEnVue, type CompositionAuConseil } from './villeEnVue';

sousLesFactionsDeTest();

const CONSEIL: Gouvernement = { label: 'Conseil', habitants: 8000, sieges: [
  { id: 'marchands', label: 'Les marchands', poids: 3, pourvu: 'election', penchants: { commerce: 2 } },
  { id: 'temple', label: 'Le temple', pourvu: 'fonction', penchants: { foi: 2, humbles: 1 } },
  { id: 'heraut', label: 'Le héraut', sansVote: true, veto: true, penchants: { ordre: 2 } },
] };
const SEMAINE = deJours(8);
const AFFAIRES = { 'regler-le-guet': { echeance: 1e9 } };

/** Ce que le groupe voit d'une ville à l'état `ville`, sous le gouvernement `g`, son Guet à `hommes` hommes, ses deux héros marchands en `ou`, tels que `plus` les change, le second au siège 1, sauf `seuls`. */
function vue(ville: EtatDeVille, compose: CompositionAuConseil = {}, { ou = A, g = CONSEIL, mySeat = 0, hommes = 10, seuls = false, plus = (h) => h }: { ou?: typeof A; g?: Gouvernement; mySeat?: number; hommes?: number; seuls?: boolean; plus?: (h: Combatant) => Combatant } = {}) {
  const party = ['mira', 'bjorn'].map((id) => plus({ ...heros(id, 40, []), career: 'marchand', careerLevel: 2 } as never) as never);
  const o = enSaison(partie({ [A]: milice(40, guet(hommes, garnison(4))) }, { sous: SEMAINE, tenants: { [A]: GUILDE }, guets: { [A]: veille(10) }, gouvernements: { [A]: g }, party }), 'ete', SEMAINE);
  return fermer(o, () => {
    jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: groupeDe(o) }, vers: { lieu: { id: ou } } } as never);
    const s = o.partie.etat();
    return villeEnVue({ ...s, villes: { [A]: ville }, net: { ...s.net, mySeat, ownership: { bjorn: Number(!seuls) } } }, compose);
  });
}

describe('villeEnVue', () => {
  it('hors d’une ville gouvernée, rien', () => {
    expect(vue({ caisse: 0 }, {}, { ou: B })).toBeNull();
  });

  it('chaque issue dit ses voix, son coût, ses effets et qui s’y oppose ; sans siège, le vote est refusé', () => {
    const { vue: lue } = vue({ caisse: 1e6, affaires: AFFAIRES }, { deliberation: 'regler-le-guet', issue: 'moins-d-hommes' })!;
    const [plus, moins] = lue!.issues;
    expect(plus).toMatchObject({ id: 'plus-d-hommes', effets: { guet: 20 }, oppose: null });
    expect(plus.cout).toBeGreaterThan(0);
    expect(moins).toMatchObject({ voix: 4, cout: 0, oppose: 'Le héraut' });
    expect(lue!.choisie).toBe(moins);
    expect(moins.voter.refus).toEqual({ motif: 'sansVoixAuConseil' });
  });

  it('un couvre-feu que les hommes du lieu ne tiennent pas s’annonce pour ce qu’il fera (EERC 108 l.39)', () => {
    const effetDe = (hommes: number) => vue({ caisse: 0, affaires: { 'habitants-mecontents': { echeance: 1e9 } } }, {}, { hommes })!.vue!.issues.find((i) => i.id === 'couvre-feu')!.effets!.humeur!.effet.sign;
    expect([effetDe(6), effetDe(5)]).toEqual([1, -1]);
  });

  it('l’élu vote, sa voix dite ne se redit pas ; les voix à gagner viennent d’abord', () => {
    const tenus = { marchands: [{ id: 'mira' }] };
    const dite = vue({ caisse: 0, tenus, affaires: { 'regler-le-guet': { echeance: 1e9, dites: { mira: 'moins-d-hommes' } } } }, { issue: 'moins-d-hommes', deliberation: 'regler-le-guet' })!;
    expect(dite.assis).toEqual([{ id: 'mira', nom: expect.any(String), siege: 'Les marchands' }]);
    expect(dite.vue!.choisie.voter.refus).toEqual({ motif: 'voixAcquise' });
    expect(dite.voix!.tous.map((x) => x.id)).toEqual(['heraut', 'marchands', 'mira', 'temple']);
    expect(dite.voix!.peser.map((p) => [p.facon, p.refus])).toEqual([['charme', null], ['intimidation', null], ['subornation', null], ['mensonge', null]]);
    expect(dite.voix!.parler).toMatchObject({ facon: 'discours', contre: null, refus: { motif: 'salleAcquise' } });
    expect(vue({ caisse: 1e6, affaires: AFFAIRES }, { issue: 'plus-d-hommes', deliberation: 'regler-le-guet' })!.voix!.parler).toMatchObject({ contre: { valeur: 35 }, refus: null });
  });

  it('à prix dit, le Suborneur qui peut payer passe devant une bourse plus grosse (LDB 11 l.63)', () => {
    const [soudoyer] = vue({ caisse: 1e6, affaires: AFFAIRES, percees: { temple: { integrite: 'pliable', revenu: 180 } } }, { voix: 'temple', issue: 'plus-d-hommes', deliberation: 'regler-le-guet' }, {
      seuls: true, plus: (h) => ({ ...withBourseMoney(h, { gold: h.id === 'mira' ? 11 : 10, silver: 0, brass: 0 }, idsDeTest), talents: h.id === 'mira' ? [] : [{ talentId: 'suborneur', times: 3 }] }),
    })!.voix!.peser.filter((p) => p.facon === 'subornation');
    expect(soudoyer).toMatchObject({ prix: 180 * 3 * 0.7, sansTest: true, refus: null, geste: { args: expect.arrayContaining(['bjorn']) } });
  });

  it('un siège en élection se lit avec ses voix pour et contre, avant ceux à prendre et ceux qui ne se briguent pas', () => {
    const { charges } = vue({ caisse: 0, scrutins: { marchands: { echeance: 1e9, candidat: { id: 'mira' }, dites: { temple: 'elire' } } } })!;
    expect(charges!.sieges.map((x) => [x.id, x.libre])).toEqual([['marchands', true], ['temple', false], ['heraut', false]]);
    expect(charges!.vu.election).toMatchObject({ pour: 1, contre: 0, total: 4 });
  });

  it('en coop, le joueur agit par ses seuls héros (EERC 102 l.17)', () => {
    const tenus = { marchands: [{ id: 'mira' }, { id: 'bjorn' }] };
    const args = (mySeat: number) => vue({ caisse: 0, tenus, affaires: AFFAIRES }, {}, { mySeat })!.vue!.choisie.voter.geste.args[1];
    expect([args(0), args(1)]).toEqual(['mira', 'bjorn']);
  });
});
