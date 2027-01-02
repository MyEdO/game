/** Une petite ville de toutes les journées types, minute par minute. MyEdO/game#8168 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import { estUneSortie } from '../../../data/schemas/grammaire/journee-type';
import journeesTypes from '../../../data/journees-types.json';
import { fromDate, MINUTES_PER_DAY } from '../../../engine/clock';
import type { HabitantDeVille, LocalDeVille, MomentTenu, Ou, RefDeTenue } from './gens';
import { momentsDuJour } from './journees';
import { journeeDeLaVille, tenuA, type VilleHabitee } from './presences';

const CAT = catalogueDuProcessus();
const RELEVES = ['releve-du-matin', 'releve-du-soir', 'releve-de-nuit'];
const local = (id: string, x: number, n: Partial<LocalDeVille> = {}): LocalDeVille => ({ id, maison: id, quartier: 'q', metier: 'logis', train: 'modeste', personnes: 4, assises: 3, postes: 0, acces: { x, z: 0 }, niveau: 0, ...n });
const LOCAUX = new Map([
  ...Array.from({ length: 20 }, (_, i) => local('logis-' + i, i * 40)),
  local('atelier', 100, { postes: 12, assises: 2 }), local('porte', 900, { postes: 1, assises: 0 }), local('ours', 300, { assises: 5, postes: 2 }), local('lune', 700, { assises: 4 }),
].map((l) => [l.id, l] as const));
const HABITUDES: HabitantDeVille['habitudes'] = {
  taverne: [{ local: 'ours' }, { local: 'lune' }], temple: [{ adresse: 'temple' }], marche: [{ adresse: 'halle' }], promenade: [{ place: 'pont' }, { adresse: 'quai' }], jeu: [{ place: 'pre' }],
};
const ETALS: RefDeTenue[] = [{ place: 'drapier' }, { place: 'potier' }];
const POINTS: Record<string, number> = { temple: 500, halle: 350, pont: 800, quai: 820, pre: 50, puits: 200, drapier: 360, potier: 380 };

const habitant = (id: string, logis: number, h: Partial<HabitantDeVille>): HabitantDeVille =>
  ({ id, quartier: 'q', vie: 'v', logis: { local: 'logis-' + logis }, menage: 'm' + logis, journees: ['jour'], equipe: 0, habitudes: HABITUDES, ...h });
const emploiDe = (type: string, i: number): HabitantDeVille['emploi'] => {
  if (type === 'crepuscule-et-aube') return { tournee: [{ place: 'pont' }, { adresse: 'temple' }, { place: 'puits' }] };
  if (type === 'cherche-du-travail') return { ou: [{ adresse: 'halle' }] };
  if (type === 'mendiant') return { ou: [{ adresse: 'temple' }] };
  if (['enfant', 'tient-la-maison', 'ancien', 'rentier', 'sans-logis', 'voyageur'].includes(type)) return undefined;
  return i === 2 && type === 'jour' ? { hors: true } : { ou: [{ local: type === 'midi-et-soir' || type === 'soir' ? 'ours' : 'atelier' }] };
};
const GENS: HabitantDeVille[] = [
  ...journeesTypes.flatMap(({ id }, t) => [0, 1, 2].map((i) => {
    const r = RELEVES.indexOf(id), rang = t * 3 + i, emploi = r < 0 ? emploiDe(id, i) : { ou: [{ local: 'porte' }], armes: { lieu: 'ville', poste: 'guet' as const } };
    return habitant(`${id}-${i}`, rang % 20, {
      ...(emploi && { emploi }), ...(r < 0 ? { journees: [id] } : { journees: RELEVES, equipe: r }), ...(id === 'sans-logis' && { logis: { place: 'porche-' + i } }),
    });
  })),
  ...[57, 58, 59].map((rang) => habitant('bal-' + rang, rang % 20, {})),
];
const VILLE: VilleHabitee = {
  gens: GENS, locaux: LOCAUX, cat: CAT,
  point: (ref) => 'local' in ref ? LOCAUX.get(ref.local)?.acces : { x: POINTS['adresse' in ref ? ref.adresse : ref.place] ?? 0, z: 30 },
  etals: (adresse) => (adresse === 'halle' ? ETALS : []),
  evenements: [{ id: 'cortege', adresse: 'quai', debut: 960, fin: 1020, tournee: [{ adresse: 'quai' }, { place: 'pont' }], gens: new Map([['bal-59', undefined], ['bal-58', undefined], ['bal-57', undefined]]) }],
};
const INTERCALAIRE = fromDate({ annee: 2513, intercalaire: 'mitterfruhl', heure: 0, minute: 0 }, CAT) / MINUTES_PER_DAY;
const JOURS = Array.from({ length: 9 }, (_, i) => INTERCALAIRE - 4 + i);
const SEMAINE = JOURS.map((jour) => [jour, journeeDeLaVille(VILLE, jour)] as const);
const placeComptee = (ou: Ou) => 'local' in ou ? `${ou.local} ${ou.usage} ${ou.rang}` : 'devant' in ou ? `${JSON.stringify(ou.devant)} ${ou.rang}` : undefined;

describe('Les présences d’une ville', () => {
  it('donnent à chacun une place ou un trajet à chaque minute de neuf jours, dont un intercalaire', () => {
    expect(GENS).toHaveLength(60);
    for (const [jour, gens] of SEMAINE) {
      expect(gens.size).toBe(60);
      for (const [id, tenus] of gens) {
        let minute = jour * MINUTES_PER_DAY + 300;
        for (const { debut, fin } of tenus) {
          expect([id, debut, fin > debut]).toEqual([id, minute, true]);
          minute = fin;
        }
        expect([id, minute]).toEqual([id, (jour + 1) * MINUTES_PER_DAY + 300]);
      }
    }
  });

  it('font dormir et manger chacun chaque jour, et sortir chacun dans la semaine', () => {
    for (const h of GENS) {
      const roles = JOURS.map((jour) => momentsDuJour(h, jour, CAT).map(({ role }) => role!));
      for (const jour of roles) expect([h.id, jour.includes('dormir'), jour.some((r) => r === 'repas' || r === 'repasALEmploi')]).toEqual([h.id, true, true]);
      expect([h.id, roles.slice(0, 8).flat().some(estUneSortie)]).toEqual([h.id, true]);
      const dehors = SEMAINE.slice(0, 8).some(([, gens]) => gens.get(h.id)!.some(({ ou }) => ('local' in ou && ['ours', 'lune'].includes(ou.local) && ou.usage === 'asseoir') || 'devant' in ou));
      expect([h.id, dehors]).toEqual([h.id, true]);
      if ('local' in h.logis) for (const [, gens] of SEMAINE) expect([h.id, gens.get(h.id)!.some(({ ou }) => 'usage' in ou && ou.usage === 'dormir')]).toEqual([h.id, true]);
    }
  });

  it('ne laissent veiller à 3 h que les postes de nuit et d’aube', () => {
    const veillent = new Set(SEMAINE.flatMap(([jour, gens]) => [...gens].filter(([id, tenus]) => {
      const { ou } = tenuA(tenus, (jour + 1) * MINUTES_PER_DAY + 180)!;
      return !('usage' in ou && ou.usage === 'dormir') && !('place' in ou && ou.place === 'porche-' + id.slice(-1));
    }).map(([id]) => id.replace(/-\d+$/, ''))));
    expect([...veillent].sort()).toEqual(['aube', 'nuit', 'releve-de-nuit']);
  });

  it('ne donnent jamais à deux la même place comptée', () => {
    for (const [, gens] of SEMAINE) {
      const tenues = new Map<string, MomentTenu[]>();
      for (const moments of gens.values()) for (const m of moments) {
        const cle = placeComptee(m.ou);
        if (cle) tenues.set(cle, [...tenues.get(cle) ?? [], m]);
      }
      for (const [cle, moments] of tenues) {
        moments.sort((a, b) => a.debut - b.debut).forEach((m, i) => { if (i) expect([cle, m.debut >= moments[i - 1].fin]).toEqual([cle, true]); });
      }
    }
  });

  it('ne dépendent pas de l’ordre des gens', () => {
    const [jour, gens] = SEMAINE[2];
    expect([...journeeDeLaVille({ ...VILLE, gens: [...GENS].reverse() }, jour)]).toEqual([...gens]);
  });

  it('tiennent le poste d’une relève à toute minute', () => {
    for (const [, gens] of SEMAINE) {
      const gardes = [...gens].flatMap(([id, tenus]) => id.endsWith('-0') && id.startsWith('releve') ? tenus.filter(({ ou }) => 'local' in ou && ou.local === 'porte') : []);
      expect(gardes.reduce((n, { debut, fin }) => n + fin - debut, 0)).toBe(MINUTES_PER_DAY);
    }
  });

  it('vont d’un étal à l’autre au marché, et jouent devant le lieu du jeu', () => {
    const devants = (id: string) => new Set(SEMAINE.flatMap(([, gens]) => gens.get(id)!.flatMap(({ ou }) => ('devant' in ou ? [Object.values(ou.devant)[0]] : []))));
    expect([...devants('tient-la-maison-0')]).toEqual(expect.arrayContaining(['drapier', 'potier', 'halle', 'pont', 'quai']));
    expect(devants('enfant-0')).toContain('pre');
    const [jour, gens] = SEMAINE[2], auMarche = gens.get('tient-la-maison-0')!.filter(({ debut, ou }) => debut < jour * MINUTES_PER_DAY + 660 && 'devant' in ou);
    expect(auMarche.length).toBeGreaterThan(4);
    for (const { debut, fin } of auMarche) expect(fin - debut).toBeLessThanOrEqual(4);
  });

  it('suivent l’événement auquel on prend part, en tournée ou en file', () => {
    const [jour, gens] = SEMAINE[2], ou = (id: string) => tenuA(gens.get(id)!, jour * MINUTES_PER_DAY + 1018)!.ou;
    expect([ou('bal-58'), ou('bal-59')]).toEqual([{ derriere: 'bal-57', rang: 0 }, { derriere: 'bal-57', rang: 1 }]);
    const arrets = gens.get('bal-57')!.filter(({ debut, fin }) => debut >= jour * MINUTES_PER_DAY + 960 && fin <= jour * MINUTES_PER_DAY + 1020);
    expect(new Set(arrets.map(({ ou }) => 'de' in ou ? 'chemin' : Object.keys(ou)[0]))).toEqual(new Set(['chemin', 'devant', 'place']));
  });
});

describe('Une taverne pleine', () => {
  const TAVERNES = new Map([local('ours', 0, { assises: 2 }), local('lune', 100, { assises: 1 }), ...[1, 2, 3, 4].map((i) => local('logis-' + i, 200 + 200 * i))].map((l) => [l.id, l] as const));
  const ville = (ids: readonly string[]): VilleHabitee => ({
    gens: ids.map((id, i) => habitant(id, i + 1, { journees: RELEVES })), locaux: TAVERNES, cat: CAT,
    point: (ref) => 'local' in ref ? TAVERNES.get(ref.local)?.acces : undefined, etals: () => [], evenements: [],
  });
  it('envoie le dernier arrivé à son habitude suivante, puis chez lui', () => {
    const marktag = JOURS.find((jour) => momentsDuJour(ville(['a']).gens[0], jour, CAT).some(({ role }) => role === 'taverne'))!;
    const gens = journeeDeLaVille(ville(['d', 'c', 'b', 'a']), marktag), a16h = (id: string) => tenuA(gens.get(id)!, marktag * MINUTES_PER_DAY + 960)!.ou;
    expect(['d', 'c', 'b', 'a'].map(a16h)).toEqual([
      { local: 'ours', usage: 'asseoir', rang: 0 }, { local: 'ours', usage: 'asseoir', rang: 1 }, { local: 'lune', usage: 'asseoir', rang: 0 }, { local: 'logis-4', usage: 'asseoir', rang: 0 },
    ]);
    const chemins = gens.get('a')!.flatMap(({ ou }) => 'de' in ou ? [[ou.de, ou.vers]] : []);
    expect(chemins).toEqual([[{ local: 'logis-4' }, { local: 'ours' }], [{ local: 'ours' }, { local: 'lune' }], [{ local: 'lune' }, { local: 'logis-4' }]]);
  });
});

describe('Une adresse que sert un local', () => {
  it('donne au local ceux qui y travaillent, y logent ou y sortent', () => {
    const jour = JOURS[2], locaux = new Map([local('salle', 0, { adresse: 'ours', postes: 1, assises: 9 }), local('chambres', 0, { adresse: 'ours', personnes: 8, assises: 1 })].map((l) => [l.id, l] as const));
    const gens = journeeDeLaVille({ gens: [habitant('a', 0, { logis: { adresse: 'ours' }, emploi: { ou: [{ adresse: 'ours' }] }, habitudes: { taverne: [{ adresse: 'ours' }] } })], locaux, cat: CAT, point: () => ({ x: 0, z: 0 }), etals: () => [], evenements: [] }, jour);
    expect(new Set(gens.get('a')!.map(({ ou }) => 'usage' in ou ? ou.local + ' ' + ou.usage : ou))).toEqual(new Set(['chambres asseoir', 'salle travailler', 'chambres dormir']));
  });
});
