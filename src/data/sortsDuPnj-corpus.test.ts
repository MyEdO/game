import { describe, expect, it, vi } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { makeRNG } from '../engine/dice';
import { groupesDe } from '../engine/groups';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import { listesDeSorts } from '../engine/sortsDuPnj';
import { CAT_DE_SORTS } from '../engine/grimoireCatalogue.testkit';
import { resoudreLeChoixDOp } from '../engine/opAChoix';
import { choixDuTrait } from '../engine/traitOctroye';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { findEffectTableById } from './index';
import { rangee } from './schemas/defs/regles/tables';
import { gameOpSchema, passifsDe } from './schemas/grammaire/mecanique/opsRecursives';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { catalogueDeTest, livreDe } from './schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from './schemas/catalogue/catalogue';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';

const pnj = () => combattantDeTest({ id: 'pnj', porteurDeFiche: { ref: 'humain' } });

describe('le choix du Domaine d’un Trait octroyé', () => {
  const choix = { op: 'grantTrait', trait: { id: 'lanceur-de-sorts' }, choix: true } as const;

  it('la grammaire réserve le choix au seul octroi direct d’une rangée', () => {
    const tzeentch = findEffectTableById('allure-demoniaque-tzeentch').entries.find((r) => r.min === 10)!;
    expect(parserSousCatalogue(rangee, tzeentch, catalogueDuProcessus()).success).toBe(true);
    expect(tzeentch.ops).toEqual([choix]);
    expect(parserSousCatalogue(gameOpSchema, choix, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(passifsDe(), [choix], catalogueDuProcessus()).success).toBe(false);

    const candidatsRefuses = [
      [{ ...choix, trait: { ...choix.trait, arg: 'feu' } }],
      [{ ...choix, trait: { id: 'peur', value: 3 } }],
      [choix, { op: 'removeTrait', trait: { id: 'lanceur-de-sorts' } }],
      [{ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [choix] }] }],
    ];
    for (const ops of candidatsRefuses) expect(parserSousCatalogue(rangee, { ...tzeentch, ops }, catalogueDuProcessus()).success).toBe(false);
  });

  it('le registre propose des identifiants de Domaines et réserve la Gueule aux Ogres', () => {
    const clefs = choixDuTrait(choix.trait.id, pnj()).map((o) => o.key);
    expect(clefs).toHaveLength(17);
    expect(new Set(clefs).size).toBe(17);
    expect(clefs).toEqual(expect.arrayContaining(['feu', 'demonologie', 'tzeentch', 'nurgle', 'slaanesh']));
    expect(clefs).not.toEqual(expect.arrayContaining(['gueule']));
    expect(clefs).not.toContain('khorne');
    expect(clefs).not.toContain('arcane');
    expect(clefs).not.toContain('mineure');
    expect(choixDuTrait(choix.trait.id, combattantDeTest({ groups: ['ogre'] }))).toContainEqual({ key: 'gueule', label: 'Gueule' });
  });

  it('un Domaine réservé ne s’offre et ne s’octroie qu’à ses Groupes', () => {
    const base = catalogueDuBanc();
    const catalogue = catalogueDeTest({
      ...livreDe(base),
      'domains.json': [{ ...entreeDe('domains', 'bete', base)!, onlyGroups: ['gobelins'] }, entreeDe('domains', 'feu', base)!] as never,
      'gods.json': [],
    });
    const lire = (groups: string[]) => {
      const porteur = combattantDeTest({ groups });
      const offres = choixDuTrait(choix.trait.id, porteur, catalogue).map((o) => o.key).sort();
      applyOps(porteur, [choix], { auteurId: null, idNeuf: idsDeTest, defaultDurationRounds: 2, catalogue });
      return [offres, porteur.traits?.[0]?.arg];
    };
    expect([lire(['gobelins-et-snotlings']), lire(['humains'])]).toEqual([[['bete', 'feu'], 'bete'], [['feu'], 'feu']]);
  });

  it('transmet au choix et à l’octroi le catalogue du contexte', () => {
    const base = catalogueDuBanc();
    const selon = (cle: 'feu' | 'bete') => catalogueDeTest({
      ...livreDe(base),
      'domains.json': [entreeDe('domains', cle, base)!],
      'gods.json': [],
    });
    const lire = (catalogue: ReturnType<typeof selon>) => {
      const porteur = pnj();
      const offres = choixDuTrait(choix.trait.id, porteur, catalogue).map((offre) => offre.key);
      applyOps(porteur, [choix], { auteurId: null, idNeuf: idsDeTest, defaultDurationRounds: 2, catalogue });
      return [offres, porteur.traits?.[0]?.arg];
    };
    const a = selon('feu');
    const b = selon('bete');

    expect([lire(a), lire(b), lire(a)]).toEqual([[['feu'], 'feu'], [['bete'], 'bete'], [['feu'], 'feu']]);
  });

  it('le moteur seul choisit de façon stable sans consommer de dé', () => {
    const a = pnj();
    const b = pnj();
    const rng = makeRNG(73);
    const tirer = vi.spyOn(rng, 'int');
    opsAuxDes(a, [choix], { auteurId: null, idNeuf: idsDeTest, defaultDurationRounds: 2 }, rng);
    opsAuxDes(b, [choix], { auteurId: null, idNeuf: idsDeTest, defaultDurationRounds: 2 }, rng);
    expect(a.traits).toEqual([{ id: 'lanceur-de-sorts', arg: choixDuTrait(choix.trait.id, a)[0].key }]);
    expect(b.traits).toEqual(a.traits);
    expect(tirer).not.toHaveBeenCalled();
  });

  it('le Domaine temporaire est nommé sans ajouter d’allégeance', () => {
    const c = combattantDeTest({ talents: [{ talentId: 'magie-du-chaos', spec: 'tzeentch', times: 1 }] });
    const ctx = { idNeuf: idsDeTest, auteurId: null, defaultDurationRounds: 1, catalogue: CAT_DE_SORTS };
    applyOps(c, [resoudreLeChoixDOp(choix, 'slaanesh')], ctx);
    expect(listesDeSorts(c, catalogueDuProcessus()).find((liste) => liste.cle === 'lanceur-de-sorts:slaanesh')?.libelle).toBe('Lanceur de Sorts (Slaanesh)');
    expect(groupesDe(c)).toContain('tzeentch');
    expect(groupesDe(c)).not.toContain('slaanesh');
  });
});
