/** Ce qu'une partie change aux gens d'une petite ville. MyEdO/game#8169 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import type { Peuplement } from '../../../data/schemas/defs-scenes/peuplement';
import { MINUTES_PER_DAY } from '../../../engine/clock';
import { jusquAuBout } from '../../../lib/jusquAuBout';
import { deroulerLaJourneeChangee, villeA, type EcartsDHabitants, type VillePeuplee } from './changements';
import type { HabitantDeVille, LocalDeVille } from './gens';
import { journeeDeLaVille, tenuA } from './presences';

const JOUR = 10, H = (heure: number) => JOUR * MINUTES_PER_DAY + heure * 60;
const local = (id: string, x: number, personnes: number, n: Partial<LocalDeVille> = {}): LocalDeVille => ({ id, maison: id, quartier: 'q', metier: 'logis', train: 'modeste', personnes, assises: personnes, postes: 0, acces: { x, z: 0 }, niveau: 0, ...n });
const LOCAUX = [local('leur', 0, 4), local('voisin', 20, 5), local('loin', 300, 6), local('vide', 60, 2), local('forge', 100, 0, { postes: 3 }), local('four', 200, 0, { postes: 2 })];
const habitant = (id: string, menage: string, logis: string, h: Partial<HabitantDeVille> = {}): HabitantDeVille => ({ id, quartier: 'q', vie: 'forgeron', logis: { local: logis }, menage, journees: ['jour'], equipe: 0, habitudes: {}, emploi: { ou: [{ local: 'forge' }] }, ...h });
const ENFANT = { vie: 'enfant', journees: ['enfant'], emploi: undefined };
const ARMES = { emploi: { ou: [{ adresse: 'porte' }], armes: { lieu: 'q', poste: 'guet' as const } }, vie: 'guet' };
const VILLE: VillePeuplee = {
  etals: () => [],
  cat: catalogueDuProcessus(), locaux: new Map(LOCAUX.map((l) => [l.id, l])), evenements: [{ id: 'ronde', adresse: 'porte', debut: 480, fin: 720, tournee: [{ adresse: 'porte' }, { adresse: 'pont' }], gens: new Map([['garde-a', undefined], ['garde-b', undefined]]) }],
  point: (ref) => ('local' in ref ? LOCAUX.find(({ id }) => id === ref.local)?.acces : 'adresse' in ref && ['porte', 'pont', 'hopital'].includes(ref.adresse) ? { x: 150, z: 40 } : undefined),
  gens: [
    habitant('ada', 'ada', 'leur'), habitant('odo', 'ada', 'leur'), habitant('bea', 'ada', 'leur', ENFANT), habitant('uwe', 'ada', 'leur', ENFANT),
    habitant('marta', 'marta', 'voisin'), habitant('klaus', 'klaus', 'loin'), habitant('garde-a', 'garde-a', 'vide', ARMES), habitant('garde-b', 'garde-b', 'loin', ARMES),
  ],
  peuplement: {
    metiers: [{ id: 'forgeron', journees: ['jour'] }, { id: 'boulanger', journees: ['aube'] }, { id: 'guet', journees: ['jour'] }],
    situations: [{ id: 'enfant', menage: 'enfant', age: 'enfant', journees: ['enfant'] }, { id: 'apprenti', menage: 'apprenti', journees: ['jour'] }, { id: 'pupille', age: 'enfant', loge: 'sur-place', journees: ['enfant'], ou: [{ adresses: ['hopital'] }] }],
  } as unknown as Peuplement,
};
const qui = (ecarts: EcartsDHabitants, minute = H(12)) => new Map(villeA(VILLE, ecarts, minute).gens.map((h) => [h.id, h]));
const mort = (heure = 6) => ({ fin: { depuis: H(heure), mort: true as const } });

describe('Ce que la partie change à une ville', () => {
  it('ôte le garde tué, lui et lui seul, et sa file suit le suivant', () => {
    const ville = villeA(VILLE, { 'garde-a': mort() }, H(12));
    expect(VILLE.gens.filter(({ id }) => !ville.gens.some((h) => h.id === id)).map(({ id }) => id)).toEqual(['garde-a']);
    expect([...ville.evenements[0].gens.keys()]).toEqual(['garde-b']);
    const garde = journeeDeLaVille(ville, JOUR).get('garde-b')!;
    expect(tenuA(garde, H(10))!.ou).not.toHaveProperty('derriere');
  });

  it('les deux parents morts, les enfants vont au plus proche foyer du quartier qui a les lits, sinon là où l’on recueille les enfants', () => {
    const orphelins = qui({ ada: mort(), odo: mort() });
    for (const id of ['bea', 'uwe']) expect(orphelins.get(id)).toMatchObject({ logis: { local: 'voisin' }, menage: 'marta', vie: 'enfant' });
    const avecUnApprenti = villeA({ ...VILLE, gens: [...VILLE.gens, habitant('lea', 'ada', 'leur', { vie: 'apprenti' })] }, { ada: mort(), odo: mort() }, H(12)).gens;
    expect(avecUnApprenti.filter((h) => ['bea', 'lea', 'uwe'].includes(h.id)).map((h) => [h.id, h.menage])).toEqual([['bea', 'marta'], ['uwe', 'marta'], ['lea', 'ada']]);
    const seuls = qui({ ada: mort(), odo: mort(), marta: mort(), klaus: mort(), 'garde-a': mort(), 'garde-b': mort() });
    for (const id of ['bea', 'uwe']) expect(seuls.get(id)).toMatchObject({ logis: { adresse: 'hopital' }, vie: 'pupille' });
  });

  it('un parent mort, les siens restent ; celui qui part seul avec les enfants les emmène', () => {
    expect(qui({ ada: mort() }).get('bea')).toBe(VILLE.gens[2]);
    const partis = qui({ ada: mort(), odo: { logis: { depuis: H(6), ou: { local: 'loin' } } } });
    expect(['odo', 'bea', 'uwe'].map((id) => [partis.get(id)!.logis, partis.get(id)!.menage])).toEqual(Array(3).fill([{ local: 'loin' }, 'odo']));
  });

  it('embauché ou promu, il change de journée et d’ouvrage ; un logis plein mène au plus proche qui soit vide', () => {
    expect(qui({ marta: { ouvrage: { depuis: H(6), vie: 'boulanger', niveau: 3, emploi: { ou: [{ local: 'four' }] } } } }).get('marta')).toMatchObject({ vie: 'boulanger', niveau: 3, journees: ['aube'], emploi: { ou: [{ local: 'four' }] } });
    expect(qui({ marta: { ouvrage: { depuis: H(6), vie: 'boulanger' } } }).get('marta')).not.toHaveProperty('emploi');
    expect(qui({ klaus: { logis: { depuis: H(6), ou: { local: 'leur' } }, }, 'garde-a': mort() }).get('klaus')!.logis).toEqual({ local: 'vide' });
  });

  it('ignore une vie, un lieu ou un habitant que la ville n’a plus', () => {
    const avant = villeA(VILLE, {}, H(12)).gens;
    expect(villeA(VILLE, {
      personne: mort(), marta: { ouvrage: { depuis: H(6), vie: 'sorcier' } }, klaus: { logis: { depuis: H(6), ou: { local: 'rase' } }, ouvrage: { depuis: H(6), vie: 'boulanger', emploi: { ou: [{ local: 'rase' }] } } },
    }, H(12)).gens).toEqual(avant);
  });

  it('un écart à 14 h ne change rien avant 14 h, et la journée reste sans trou', () => {
    const avant = journeeDeLaVille(VILLE, JOUR), { journees, ville } = jusquAuBout(deroulerLaJourneeChangee(VILLE, { ada: mort(14), marta: { ouvrage: { depuis: H(14), vie: 'boulanger', emploi: { ou: [{ local: 'four' }] } } } }, JOUR));
    for (const { id } of VILLE.gens) for (let m = H(5); m < H(14); m += 7) expect(tenuA(journees.get(id)!, m)?.ou, id).toEqual(tenuA(avant.get(id)!, m)?.ou);
    expect(tenuA(journees.get('ada')!, H(14))).toBeUndefined();
    expect(ville.gens.some(({ id }) => id === 'ada')).toBe(false);
    for (const [id, moments] of journees) if (id !== 'ada') moments.forEach((m, i) => expect([id, m.debut], id).toEqual([id, i ? moments[i - 1].fin : H(5)]));
    expect(journees.get('garde-b')).toEqual(avant.get('garde-b'));
    expect(jusquAuBout(deroulerLaJourneeChangee(VILLE, { ada: mort(14) }, JOUR + 1)).journees.has('ada')).toBe(false);
  });
});
