/**
 * Les Sorts qui prennent, prêtent ou abritent : l'objet désigné, la somme et l'objet repris au terme de la Durée, les Rounds de
 * concentration d'une option, les places d'un abri. MyEdO/game#7548
 */
import { describe, expect, it } from 'vitest';
import { bourseBrass } from '../engine/bourse';
import { applyOps } from '../engine/ops';
import { opSansObjet } from '../engine/ops/sansObjet';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { isWeatherWarded } from '../engine/exposure';
import { damageArmour, endommagerLArmeTenue } from '../engine/items/usure';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import type { Combatant, ItemInstance } from '../engine/types';
import { auCombat, CAT, incanter, jeter, poserUnDecor, prendre, repondre, valider } from './optionsDeSurincantation.testkit';
import { plusGrandeDimensionM } from './monde/decorVise';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import type { Banc } from './banc.testkit';
import { findTrappingById } from '../data';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { sellRefusal } from './merchantFlow';
import { idDeLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { optionsDeTroc } from './troc';

const objet = (id: string, plus: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: id, ...plus });
const porteur = (...items: ItemInstance[]): Partial<Combatant> => ({ items });
const cles = (banc: Banc) => { const c = banc.getState().pendingCascade; return c?.participants[c.cursor]?.options?.map((o) => o.key) ?? []; };
const uids = (c: Combatant) => (c.items ?? []).map((i) => i.uid);
const dr = (banc: Banc, n: number) => { banc.getState().jetRegler('cascade', 'surincantationOption', n, idDeLIncantation(banc.getState())); expect(incantationEnCours(banc.getState())?.overcast?.option ?? 0).toBe(n); };

describe('Malédiction de la rouille (VDM 33 l.179-181)', () => {
  const cible = () => auCombat({ id: 'c', x: 3, camp: 'groupe', plus: porteur(objet('dague'), objet('hallebarde'), objet('veste-de-cuir'), objet('epee', { qualities: [{ id: 'magique' }] }), objet('marteau-de-guerre', { qualities: [{ id: 'incassable' }], enc: 1 })) });

  it('offre les seuls objets en métal, sans magie, d’Encombrement 1 au plus ; un point de plus tous les 2 DR ; l’objet part', () => {
    const { banc, qui } = cible();
    jeter({ banc, qui }, 'malediction-de-la-rouille', 'c');
    valider(banc);
    expect(cles(banc)).toEqual(['objet/dague', 'aucun']);
    repondre(banc, 'objet/dague');
    expect(uids(qui('c'))).toEqual(['hallebarde', 'veste-de-cuir', 'epee', 'marteau-de-guerre']);
    const large = cible();
    jeter(large, 'malediction-de-la-rouille', 'c');
    dr(large.banc, 4);
    valider(large.banc);
    expect(cles(large.banc)).toEqual(['objet/dague', 'objet/hallebarde', 'aucun']);
  });

  it('à +4 DR, un objet non métallique devient fragile (Bonus de Force Mentale) minutes : son premier Dégât le détruit', () => {
    const { banc, qui } = cible();
    jeter({ banc, qui }, 'malediction-de-la-rouille', 'c');
    prendre(banc, 'malediction-de-la-rouille', 'non-metallique');
    valider(banc);
    repondre(banc, 'aucun');
    expect(cles(banc)).toEqual(['objet/veste-de-cuir', 'aucun']);
    repondre(banc, 'objet/veste-de-cuir');
    const c = qui('c');
    const veste = c.items!.find((i) => i.uid === 'veste-de-cuir')!;
    expect(veste.enchants).toEqual([expect.objectContaining({ fragile: true })]);
    expect(c.activeEffects?.find((e) => e.enchantRef)?.duration).toEqual({ scale: 'clock', until: banc.getState().gameTime + 3 });
    veste.equipped = true;
    recomputeLoadout(c, CAT);
    damageArmour(c, 'corps', CAT);
    expect(veste.destroyed).toBe(true);
  });

  it('une arme fragile casse au premier Dégât, une arme saine s’use', () => {
    const casse = (fragile: boolean) => {
      const c = combattantDeTest({ id: 'c', items: [objet('epee')], loadouts: [{ id: 's', main: 'epee' }], activeLoadoutId: 's' } as Partial<Combatant>);
      recomputeLoadout(c, CAT);
      if (fragile) applyOps(c, [{ op: 'augmentWeapon', objet: 'epee', fragile: true }], { idNeuf: idsDeTest, auteurId: null, defaultDurationRounds: 3 });
      return endommagerLArmeTenue(c, c.weapons![0], CAT);
    };
    expect([casse(false), casse(true)]).toEqual(['usee', 'brisee']);
  });

  it('un objet que la cible n’a pas laisse l’op sans objet, l’arme tenue hors de cause', () => {
    const c = combattantDeTest({ id: 'c', items: [objet('epee')], loadouts: [{ id: 's', main: 'epee' }], activeLoadoutId: 's' } as Partial<Combatant>);
    recomputeLoadout(c, CAT);
    expect(opSansObjet(c, { op: 'augmentWeapon', objet: 'absent', fragile: true }, { catalogue: CAT })).toEqual({ op: 'augmentWeapon' });
  });
});

describe('Reproduction de Levorg (VDM 33 l.270-276)', () => {
  const lance = (option: number) => {
    const combat = auCombat({ id: 'c', x: 3 });
    jeter(combat, 'reproduction-de-levorg');
    if (option) dr(combat.banc, option);
    valider(combat.banc);
    return combat;
  };
  const finir = (banc: Banc) => banc.getState().avancerLeTemps(11 * 60);

  it('l’objet au choix, d’Encombrement 4 au plus et un de plus tous les 2 DR, ni magique, ni nourriture, ni explosif, ni potion', () => {
    const court = cles(lance(0).banc);
    const enc = (k: string) => CAT['trappings.json'].find((t) => `objet/${t.id}` === k)?.enc as number;
    expect(court).toEqual(expect.arrayContaining(['objet/epee', 'couronnes']));
    for (const id of ['bombe', 'ration', 'potion-de-guerison', 'composant-d-incantation', 'balle-et-poudre', 'biere-pinte']) expect(court).not.toContain(`objet/${id}`);
    const max = (l: string[]) => Math.max(...l.filter((k) => k !== 'couronnes').map(enc));
    expect(max(court)).toBeLessThanOrEqual(4);
    expect(max(cles(lance(6).banc))).toBeGreaterThan(4);
  });

  it('l’objet reste le temps du Sort, puis disparaît', () => {
    const { banc, qui } = lance(0);
    repondre(banc, 'objet/epee');
    expect(qui('l').items?.map((i) => i.trappingId)).toEqual(['epee']);
    const l = qui('l');
    banc.setState({ battle: null, mode: 'exploration', party: [l] });
    finir(banc);
    expect(banc.getState().party[0].items?.filter((i) => i.trappingId === 'epee')).toEqual([]);
  });

  it('le marchand dont c’est la marchandise reconnaît la réplique, à la vente comme au Troc ; un autre la prend, et le premier prend l’original', () => {
    const { banc, qui } = lance(0);
    repondre(banc, 'objet/epee');
    const l: Combatant = { ...qui('l'), loadouts: [], weapons: [], items: qui('l').items!.map((i) => ({ ...i, equipped: false })) };
    const chez = (archetype: string) => {
      banc.setState({ battle: null, mode: 'exploration', party: [l], merchant: { entityId: 'p', compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, archetype, settlement: 'ville', resaleRate: 0.5, stock: [], cart: [], bargainLocked: false } });
      const s = banc.getState();
      return [
        sellRefusal(s.party[0].items![0], findTrappingById, { s, m: s.merchant! }, s.catalogue)?.motif,
        optionsDeTroc(s, s.merchant!, findTrappingById, s.catalogue).map((o) => o.refus?.motif),
        gainDuPanier(banc),
      ];
    };
    const gainDuPanier = (b: Banc) => { b.getState().fenetreChoisir('marchand', 'ajouterALaVente', b.getState().party[0].items![0].uid); return b.getState().merchant!.sellCart?.length ?? 0; };
    expect([chez('armurier'), chez('taverniere')]).toEqual([['repliqueReconnue', ['repliqueReconnue'], 0], [undefined, [undefined], 1]]);
    delete l.items![0].replique;
    expect(chez('armurier')).toEqual([undefined, [undefined], 1]);
  });

  it('1d10 Couronnes, 1d10 de plus tous les 2 DR, versées à la bourse du lanceur et reprises au terme', () => {
    const { banc, qui } = lance(6);
    repondre(banc, 'couronnes');
    const somme = bourseBrass(qui('l'));
    expect([somme % 240, somme >= 4 * 240, somme <= 40 * 240]).toEqual([0, true, true]);
    const l = qui('l');
    banc.setState({ battle: null, mode: 'exploration', party: [l] });
    finir(banc);
    expect(bourseBrass(banc.getState().party[0])).toBe(0);
  });
});

describe('Croissance vitale (VDM 39 l.106)', () => {
  const pousser = (fiche: string, ...prises: string[]) => {
    const { banc, qui } = auCombat({ id: 'c', x: 9 });
    poserUnDecor(banc, 'plante', fiche);
    jeter({ banc, qui }, 'croissance-vitale', 'plante');
    prendre(banc, 'croissance-vitale', ...prises);
    valider(banc);
    return { banc, qui };
  };
  const plante = (banc: Banc) => banc.getState().scene!.entities.find((e) => e.id === 'plante')!;

  it('doubler, tripler, quadrupler prennent l’Action de 1, 2, 3 Rounds de plus', () => {
    const rounds = (...prises: string[]) => (pousser('buisson', ...prises).qui('l').activeEffects ?? []).filter((e) => e.opsPerRound).map((e) => [e.duration, e.opsPerRound]);
    const perdue = [{ op: 'loseTurn', what: 'action', cause: 'prise' }];
    expect([rounds(), rounds('doubler'), rounds('quadrupler')]).toEqual([[], [[{ scale: 'rounds', left: 1 }, perdue]], [[{ scale: 'rounds', left: 3 }, perdue]]]);
  });

  it('la plante visée garde sa taille accrue, rendue à cette échelle, après la sauvegarde', () => {
    const { banc } = pousser('buisson', 'tripler');
    expect(plante(banc).echelle).toBe(3);
    const taille = () => plusGrandeDimensionM(banc.getState().scene!, 'plante', CAT);
    const accrue = taille();
    banc.setState((s) => ({ scene: { ...s.scene!, entities: s.scene!.entities.map((e) => ({ ...e, echelle: undefined })) } }));
    expect(accrue).toBeCloseTo(3 * taille());
    const relue = lireSave(exporterLaSauvegarde(snapshotSave({ ...pousser('buisson', 'tripler').banc.getState(), battle: null, mode: 'exploration' }, '2026-12-26T00:00:00Z')), null, CAT);
    if (typeof relue === 'string') throw new Error(relue);
    expect(chargerLaSave(relue, CAT).etat.scene!.entities.find((e) => e.id === 'plante')?.echelle).toBe(3);
  });

  it('ne fait pousser qu’une plante', () => {
    const { banc, qui } = auCombat({ id: 'c', x: 9 });
    poserUnDecor(banc, 'plante', 'tonneau');
    expect(incanter({ banc, qui }, 'croissance-vitale', 'plante')).toBe(0);
    expect(incantationEnCours(banc.getState())).toBeNull();
  });
});

describe('Abri de Rhya (LDB 43 l.9)', () => {
  it('abrite son lanceur des intempéries jusqu’au matin, et un individu de plus par prise', () => {
    const abrites = (...designes: string[]) => {
      const { banc, qui } = auCombat({ id: 'a', x: 3, camp: 'groupe' }, { id: 'b', x: 1, camp: 'groupe' });
      jeter({ banc, qui }, 'abri-de-rhya');
      if (designes.length) {
        prendre(banc, 'abri-de-rhya', ...designes.map(() => 'individu'));
        banc.getState().jetRegler('cascade', 'ciblesSupplementaires', designes, idDeLIncantation(banc.getState()));
      }
      valider(banc);
      expect(qui('l').activeEffects?.find((e) => e.weatherImmune)?.duration).toMatchObject({ scale: 'clock' });
      return ['l', 'a', 'b'].filter((id) => isWeatherWarded(qui(id), 'froid', banc.getState().catalogue));
    };
    expect([abrites(), abrites('a'), abrites('a', 'b')]).toEqual([['l'], ['l', 'a'], ['l', 'a', 'b']]);
  });
});
