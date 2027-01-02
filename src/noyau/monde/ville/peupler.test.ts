import { describe, expect, it } from 'vitest';
import type { Peuplement } from '../../../data/schemas/defs-scenes/peuplement';
import type { LocalDeVille } from './gens';
import { defautsDesGens, peupler, type LiensDeFiche, type VilleAPeupler } from './peupler';

const sorties = { taverne: ['auberge'], temple: ['temple'], marche: ['place'], promenade: ['place'], jeu: ['place'], aumone: ['temple'] };
const vie = (id: string, habitants: Record<string, number>, reste: object = {}) => ({ id, label: id, habitants: Object.entries(habitants).map(([quartier, count]) => ({ quartier, count })), journees: ['jour'], ...reste });
const metier = (id: string, habitants: Record<string, number>, ou: object[], reste: object = {}) => vie(id, habitants, { famille: 'Essai', career: { id: 'artisan' }, ou, ...reste });
const peuplement = {
  quartiers: [{ id: 'haut', secteurs: ['h'], sorties }, { id: 'bas', secteurs: ['b'], sorties }, { id: 'fort', secteurs: ['f'], sorties, postes: { garnison: ['bastion', 'poterne'] } }],
  metiers: [
    metier('forgeron', { bas: 6 }, [{ ateliers: ['forgeron'] }]),
    metier('etameur', { bas: 1 }, [{ ateliers: ['chaudronnier'] }, { adresses: ['guilde'] }]),
    metier('fileuse', { bas: 3 }, [{ domicile: true }]),
    metier('debardeur', { bas: 20 }, [{ adresses: ['quai', 'grenier'] }]),
    metier('servante', { haut: 6 }, [{ maitre: true }], { journees: ['domestique'] }),
    metier('veilleur', { bas: 2 }, [{ tournee: ['place', 'quai', 'guilde'] }], { journees: ['nuit'] }),
    metier('pretre', { haut: 3 }, [{ adresses: ['temple'] }], { loge: 'sur-place', journees: ['matin', 'soir'] }),
    metier('mendiant', { bas: 4 }, [{ adresses: ['place', 'quai'] }], { loge: 'dehors' }),
    metier('hallebardier', {}, [{ armes: 'garnison', part: 0.7 }]), metier('arbaletrier', {}, [{ armes: 'garnison', part: 0.3 }]), metier('garde', {}, [{ armes: 'guet', part: 1 }], { journees: ['releve-du-matin', 'releve-du-soir', 'releve-de-nuit'] }),
  ],
  situations: [
    vie('rentier', { haut: 2 }, { gens: true }), vie('conjoint', { bas: 8, haut: 2 }, { menage: 'conjoint' }), vie('enfant', { bas: 18, haut: 3 }, { menage: 'enfant' }),
    vie('ancien', { bas: 4 }, { menage: 'ancien' }), vie('voyageur', { haut: 2, bas: 1 }, { loge: 'auberge' }), vie('apprenti', { bas: 3 }, { menage: 'apprenti', ou: [{ ateliers: ['forgeron'] }] }),
  ],
} as unknown as Peuplement;
const local = (id: string, quartier: string, personnes: number, reste: Partial<LocalDeVille> = {}): LocalDeVille => ({ id, maison: id, quartier, metier: 'logis', train: 'modeste', personnes, assises: 4, postes: 0, acces: { x: Number(id.replace(/\D/g, '')) || 0, z: 0 }, niveau: 0, ...reste });
const locaux = [
  ...Array.from({ length: 40 }, (_, i) => local(`b${i}`, 'bas', 2 + (i % 5))), ...Array.from({ length: 10 }, (_, i) => local(`h${i}`, 'haut', 6, { train: 'aise' })),
  local('forge1', 'bas', 5, { metier: 'forgeron', postes: 6, tenant: 'Otto' }), local('forge2', 'bas', 5, { metier: 'forgeron', postes: 3 }), local('logis-otto', 'bas', 7, { tenant: 'Otto' }),
  local('presbytere', 'haut', 4, { adresse: 'temple' }), local('caserne', 'fort', 20, { train: 'garde', metier: 'garde' }), local('gite', 'bas', 4, { metier: 'logeur', postes: 1 }), local('taverne', 'bas', 3, { metier: 'traiteur', postes: 2 }),
];
const ville: VilleAPeupler = {
  peuplement, locaux, fiches: [], effectifs: [{ lieu: 'fort', poste: 'garnison', count: 10 }, { lieu: 'bas', poste: 'guet', count: 3 }],
  adresses: new Map([['auberge', 'bas'], ['temple', 'haut'], ['place', 'haut'], ['quai', 'bas'], ['grenier', 'bas'], ['guilde', 'bas']].map(([id, quartier]) => [id, { quartier, x: 0, z: 0 }])),
};
const { gens, sansToit, sansAtelier } = peupler(ville), parId = new Map(gens.map((g) => [g.id, g])), parLocal = new Map(locaux.map((l) => [l.id, l]));
const dans = (id: string, qui = gens) => qui.filter((g) => 'local' in g.logis && g.logis.local === id);
const de = (v: string) => gens.filter((g) => g.vie === v);

describe('peupler', () => {
  it('loge chacun, et nul local au-delà de ce qu’il couche', () => {
    expect([gens.length, sansToit, sansAtelier]).toEqual([101, [], []]);
    for (const l of locaux) expect(dans(l.id).length, l.id).toBeLessThanOrEqual(l.personnes);
  });

  it('ne laisse aucun enfant sans un adulte, et un logis n’a qu’un ménage', () => {
    for (const enfant of de('enfant')) expect(gens.some((g) => g.menage === enfant.menage && g.vie !== 'enfant' && g.vie !== 'apprenti')).toBe(true);
    for (const l of locaux) if (l.train !== 'garde' && !l.adresse) expect(new Set(dans(l.id).filter((g) => g.vie !== 'voyageur').map((g) => g.menage)).size).toBeLessThanOrEqual(1);
  });

  it('ouvre chaque atelier de son quartier avant d’en remplir un', () => {
    const huit = { ...peuplement, metiers: [metier('forgeron', { bas: 8 }, [{ ateliers: ['forgeron'] }])], situations: [] } as unknown as Peuplement, forges = Array.from({ length: 8 }, (_, i) => local(`f${i}`, 'bas', 4, { metier: 'forgeron', postes: 4 }));
    expect(new Set(peupler({ ...ville, peuplement: huit, effectifs: [], locaux: forges }).gens.map((g) => JSON.stringify(g.emploi))).size).toBe(8);
  });

  it('donne au riche la maison trois fois trop grande, et serre plusieurs ménages dans un taudis', () => {
    const seuls = { ...peuplement, metiers: [], situations: [vie('rentier', { haut: 1 }, { gens: true }), vie('fileuse', { bas: 6 })] } as unknown as Peuplement;
    const { gens: logees } = peupler({ ...ville, peuplement: seuls, effectifs: [], locaux: [local('h1', 'haut', 1, { train: 'aise' }), local('h2', 'haut', 3, { train: 'aise' }), local('t1', 'bas', 6, { train: 'misere' })] });
    expect(dans('h2', logees).map((g) => g.vie)).toEqual(['rentier']);
    expect(dans('t1', logees)).toHaveLength(6);
    expect(new Set(dans('t1', logees).map((g) => g.menage)).size).toBeGreaterThan(1);
  });

  it('remplit l’atelier à ses postes, puis la guilde, et loge l’apprenti chez un maître', () => {
    const tenu = (id: string) => gens.filter((g) => g.vie !== 'fileuse' && g.emploi && 'ou' in g.emploi && 'local' in g.emploi.ou[0] && g.emploi.ou[0].local === id).length;
    expect([tenu('forge1'), tenu('forge2')]).toEqual([6, 3]);
    expect(de('etameur')[0].emploi).toEqual({ ou: [{ adresse: 'guilde' }] });
    expect(de('forgeron').filter((g) => g.niveau === 3)).toHaveLength(2);
    for (const a of de('apprenti')) expect(gens.some((g) => g.menage === a.menage && g.niveau === 3)).toBe(true);
  });

  it('met les domestiques chez leur maître, les prêtres au presbytère, les soldats à la caserne, le mendiant à son coin, les voyageurs au gîte', () => {
    expect(dans('gite').map((g) => g.vie)).toEqual(['voyageur', 'voyageur', 'voyageur']);
    const logisDesMaitres = de('rentier').map((g) => JSON.stringify({ ou: [g.logis] }));
    for (const s of de('servante')) expect(logisDesMaitres).toContain(JSON.stringify(s.emploi));
    expect(dans('presbytere').map((g) => g.vie)).toEqual(['pretre', 'pretre', 'pretre']);
    expect(dans('caserne').map((g) => g.vie).sort()).toEqual([...Array(3).fill('arbaletrier'), ...Array(3).fill('garde'), ...Array(7).fill('hallebardier')]);
    for (const m of de('mendiant')) expect({ ou: [m.logis] }).toEqual(m.emploi);
  });

  it('place aussi les domestiques de qui loge sur son lieu d’exercice', () => {
    const { metiers, situations } = peuplement, seuls = peupler({ ...ville, peuplement: {
      ...peuplement, metiers: metiers.map((m) => (m.id === 'pretre' ? { ...m, gens: true } : m)), situations: situations.filter((s) => s.id !== 'rentier'),
    } });
    expect(new Set(seuls.gens.filter((g) => g.vie === 'servante').map((g) => JSON.stringify(g.emploi)))).toEqual(new Set([JSON.stringify({ ou: [{ local: 'presbytere' }] })]));
  });

  it('répartit une garnison entre ses postes, et fait la ronde de son quartier au guet, une équipe après l’autre', () => {
    expect(['bastion', 'poterne'].map((a) => [...de('hallebardier'), ...de('arbaletrier')].filter((g) => JSON.stringify(g.emploi).includes(`"adresse":"${a}"`)).length)).toEqual([5, 5]);
    expect(de('garde').map((g) => g.equipe)).toEqual([0, 1, 2]);
    for (const { emploi } of de('garde')) expect(emploi).toMatchObject({ armes: { lieu: 'bas', poste: 'guet' }, tournee: expect.arrayContaining([{ adresse: 'quai' }, { adresse: 'guilde' }]) });
  });

  it('partage un poste entre les équipes', () => {
    expect(de('pretre').map((g) => g.equipe)).toEqual([0, 1, 0]);
  });

  it('ne dépend pas de l’ordre des maisons, et un logis retiré ne déplace qu’une poignée de gens', () => {
    expect(peupler({ ...ville, locaux: [...locaux].reverse() }).gens).toEqual(gens);
    const habite = gens.find((g) => g.vie === 'enfant' && 'local' in g.logis)!.logis as { local: string };
    const apres = peupler({ ...ville, locaux: locaux.filter((l) => l !== parLocal.get(habite.local)) }).gens;
    const deplaces = apres.filter((g) => JSON.stringify(g.logis) !== JSON.stringify(parId.get(g.id)!.logis));
    expect(deplaces.length).toBeGreaterThan(0);
    expect(deplaces.length).toBeLessThan(gens.length / 4);
  });

  it('fait jouer l’enfant devant chez lui ou devant chez un autre enfant, avant la place du quartier', () => {
    const enfants = de('enfant'), logis = new Set(enfants.map((g) => JSON.stringify(g.logis))), premiers = enfants.map((g) => ({ g, premier: JSON.stringify(g.habitudes.jeu![0]) }));
    expect(premiers.filter(({ premier }) => !logis.has(premier))).toEqual([]);
    expect(premiers.some(({ g, premier }) => premier === JSON.stringify(g.logis))).toBe(true);
    expect(premiers.some(({ g, premier }) => premier !== JSON.stringify(g.logis))).toBe(true);
    for (const { habitudes } of enfants) expect(habitudes.jeu!.slice(-1)).toEqual([{ adresse: 'place' }]);
  });

  it('une fiche compte pour un dans son métier et garde les liens qu’elle dit', () => {
    const avec = peupler({ ...ville, fiches: [{ id: 'hanna', vie: 'forgeron', quartier: 'bas', logis: { local: 'b9' }, habitudes: { taverne: [{ adresse: 'auberge' }] } }] }).gens;
    expect(avec).toHaveLength(gens.length);
    expect(avec.find((g) => g.id === 'hanna')).toMatchObject({ logis: { local: 'b9' }, habitudes: { taverne: [{ adresse: 'auberge' }], temple: [{ adresse: 'temple' }] } });
    expect(() => peupler({ ...ville, fiches: [{ id: 'x', vie: 'dragon', quartier: 'bas' }] })).toThrow('Vie inconnue');
  });

  describe('un poste de relève', () => {
    const poste = { ou: [{ place: 'guerite' }] }, postes = [{ id: 'otto', vie: 'pretre', quartier: 'haut', emploi: poste }, { id: 'kurt', vie: 'garde', quartier: 'haut', emploi: { armes: { lieu: 'bas', poste: 'guet' }, ...poste } }] satisfies LiensDeFiche[];
    const tenants = (fiches: readonly LiensDeFiche[], vie: string) => peupler({ ...ville, fiches }).gens.filter((g) => g.vie === vie && JSON.stringify(g.emploi).includes('guerite')).map((g) => [g.id, g.equipe]);
    it('se tient à toute heure, par les anonymes du compte ou de l’effectif', () => {
      expect([tenants(postes, 'pretre'), tenants(postes, 'garde')]).toEqual([[['haut/pretre/0', 0], ['otto', 1]], [['bas/garde/0', 0], ['bas/garde/1', 1], ['kurt', 2]]]);
      expect(peupler({ ...ville, fiches: postes }).gens).toHaveLength(gens.length);
    });
    it('reçoit ses équipiers en plus quand le compte n’y suffit pas', () => {
      expect(tenants([{ ...postes[0], quartier: 'bas' }], 'pretre').map(([id]) => id)).toEqual(['bas/pretre/0', 'otto']);
    });
    it('n’a pas de relève quand sa fiche dit sa journée', () => {
      expect(tenants([{ ...postes[0], journees: ['matin'] }], 'pretre')).toEqual([['otto', 0]]);
    });
    it('dit de deux journées, reçoit la troisième ; en tournée aussi', () => {
      const ronde = { tournee: [{ place: 'guerite' }], armes: { lieu: 'bas', poste: 'guet' } } satisfies LiensDeFiche['emploi'];
      for (const emploi of [postes[1].emploi, ronde]) {
        const fiches = [['jour', 'releve-du-matin'], ['nuit', 'releve-de-nuit']].map(([id, journee]): LiensDeFiche => ({ ...postes[1], id, emploi, journees: [journee] })), peuplee = peupler({ ...ville, fiches }).gens;
        expect(peuplee.filter((g) => JSON.stringify(g.emploi ?? {}).includes('guerite')).map((g) => [g.id, g.journees])).toEqual([['bas/garde/0', ['releve-du-soir']], ['jour', ['releve-du-matin']], ['nuit', ['releve-de-nuit']]]);
        expect(peuplee).toHaveLength(gens.length);
      }
    });
  });

  it('couche au lit de l’adresse que dit une fiche tant qu’il en reste, et les autres en ville', () => {
    const cinq = Array.from({ length: 5 }, (_, i): LiensDeFiche => ({ id: `f${i}`, vie: 'pretre', quartier: 'haut', logis: { adresse: 'temple' } })), plein = { ...ville, fiches: [...cinq, { id: 'g', vie: 'veilleur', quartier: 'bas', logis: { adresse: 'quai' } }] };
    const peuplee = peupler(plein), chez = peuplee.gens.filter((g) => /^[fg]\d?$/.test(g.id)).map(({ logis }) => ('local' in logis ? logis.local : undefined));
    expect(dans('presbytere', peuplee.gens)).toHaveLength(4);
    expect([chez.filter((l) => l === 'presbytere').length, chez.includes(undefined)]).toEqual([4, false]);
    expect(defautsDesGens(plein, peuplee)).toEqual([]);
  });

  it('nomme les défauts d’une ville : sans toit, sans lit, lits trop peu, poste sans relève', () => {
    const fiches: LiensDeFiche[] = [{ id: 'otto', vie: 'pretre', quartier: 'haut', emploi: { ou: [{ place: 'guerite' }] } }], deux = dans('forge1').length, avec = peupler({ ...ville, fiches }).gens;
    expect(defautsDesGens(ville, { gens, sansToit })).toEqual([]);
    expect(defautsDesGens({ ...ville, locaux: [] }, peupler({ ...ville, locaux: [] })).every((d) => d.startsWith('sans toit : '))).toBe(true);
    expect(defautsDesGens(ville, { gens: gens.map((g) => (g.id === 'bas/forgeron/0' ? { ...g, logis: { adresse: 'guilde' } } : g)), sansToit })).toEqual(['sans lit : bas/forgeron/0']);
    expect(defautsDesGens({ ...ville, locaux: locaux.map((l) => (l.id === 'forge1' ? { ...l, personnes: deux - 1 } : l)) }, { gens, sansToit })[0]).toContain(`${deux} dormeurs pour ${deux - 1} lits à forge1 : `);
    expect(defautsDesGens({ ...ville, fiches }, { gens: avec.filter((g) => g.id !== 'haut/pretre/0').map((g) => (g.id === 'otto' ? { ...g, equipe: 0 } : g)), sansToit })).toEqual(['poste sans relève : otto, soir']);
  });

  it('envoie manger où l’on donne', () => {
    for (const m of de('mendiant')) expect(m.habitudes.aumone).toEqual([{ adresse: 'temple' }]);
  });
});
