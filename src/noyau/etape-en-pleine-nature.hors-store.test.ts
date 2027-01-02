/**
 * L'ÉTAPE D'UN JOUR ET SES ACTIVITÉS, HORS DES ROUTES (MyEdO/game#8014), jouées par le groupe en chemin : la durée du trajet, les
 * bandes de la navigation et ses facteurs, la hâte, l'événement dû, l'eau, les vivres, la carte, les Activités de front et le camp du
 * soir. DSLF 108 l.5 ; DSLF 113 l.5 ; DSLF 116 l.5-13 ; DSLF 118 l.7-69 ; DSLF 119 l.29-55
 */
import { stacks } from '../engine/pionsDEtat';
import { poserLEtat } from '../engine/poseDesEtats';
import { beforeEach, describe, expect, it } from 'vitest';
import { avanceEtapeCascade, poseSansEffet } from './cascade.testkit';
import { testDeRecuperation } from '../engine/rest';
import { dayIndex } from '../engine/clock';
import { expositionDeLaNuit } from './combat/meteo';
import { setCadence } from '../engine/cadence';
import { prixListeDeLObjet, unitesDuTrapping } from '../engine/items/inventaire';
import { eauAssureeParmi } from '../engine/provisions';
import type { StagePosting } from '../engine/postesDEtape';
import { garanti } from '../lib/garanti';
import { lireSave, snapshotSave } from './persistance/save';
import { testOuvert } from './testDeScene.testkit';
import { activitesSurLaRoute, groupeAuxAguets } from './travelPostes';
import { marcheursEnVue } from './rolesDeMarche';
import {
  banc,
  get,
  plan,
  partir,
  type Jouee,
  type AuPoste,
  jouerLeJour,
  egares,
  resultat,
  A_L_EAU,
  RIEN,
  hanter,
  extenues,
  GUIDE,
  CAMPER,
  VEILLER,
  RECUPERER,
  CARTO,
  AUCUN,
  UN_CHACUN,
} from './pleineNature.testkit';

beforeEach(() => { setCadence('manuel'); });

describe('une Étape est une marche, DSLF 108 l.5', () => {
  it('le trajet compte ses jours de marche, sans plafond, à la vitesse de son sol', () => {
    partir({ h: 'naviguer' });
    expect([plan().etapes, plan().etapesDeMarche, plan().kmDone]).toEqual([5, 5, 24]);
    partir({ h: 'naviguer' }, { km: 480 });
    expect([plan().etapes, plan().kmDone]).toEqual([20, 24]);
  });

  it('une route tracée garde ses Étapes et ses Activités', () => {
    partir({}, { horsPiste: undefined });
    const releve = () => [plan().etapes, plan().kmDone, plan().postes, plan().etapesDeMarche, activitesSurLaRoute(get(), 'groupe', plan(), undefined, get().catalogue).map((a) => a.id)];
    const avec = releve();
    partir({}, { horsPiste: undefined, actif: false });
    expect(releve()).toEqual(avec);
    expect(avec[3]).toBeUndefined();
    expect(avec[4]).not.toContain('naviguer');
  });

  it('un dé de péril éteint coupe la rencontre, pas les Activités', () => {
    partir({}, { perilDie: 0 });
    const jouees = jouerLeJour({ h: 1, k: 1 }, { duJour: 8 });
    expect(jouees.filter((j) => j.table?.includes('pleine-nature') || j.table?.startsWith('rencontres-en'))).toEqual([]);
    expect(plan().stage?.results.map((r) => r.activityId)).toContain('naviguer');
    expect(plan().etapes).toBe(4);
  });

  it('le Test au départ du profil ne se joue pas en plus', () => {
    partir({}, { actif: false });
    expect(testOuvert(get())).not.toBeNull();
    partir();
    expect(testOuvert(get())).toBeNull();
  });
});

describe('Naviguer, DSLF 118 l.23, l.42-50', () => {
  it.each([
    ['+3', 1, 4, 30, undefined, AUCUN], ['+2', 10, 5, 24, undefined, AUCUN], ['+0', 30, 5, 24, undefined, AUCUN],
    ['−0', 35, 6, 20, true, AUCUN], ['−2', 55, 6, 20, true, AUCUN], ['−3', 65, 6, 20, true, UN_CHACUN],
  ] as const)('%s DR', (_, de, etapes, km, evenement, egare) => {
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({ h: de });
    expect([plan().etapes, Math.round(plan().kmDone), plan().evenementDu, egares()]).toEqual([etapes, km, evenement, egare]);
  });

  it('de deux navigateurs, la meilleure issue vaut seule', () => {
    partir({ h: 'naviguer', k: 'naviguer' });
    jouerLeJour({ h: 65, k: 1 });
    expect([plan().etapes, plan().evenementDu, egares()]).toEqual([4, undefined, AUCUN]);
    partir({ h: 'naviguer', k: 'naviguer' });
    jouerLeJour({ h: 1, k: 1 });
    expect(plan().etapes).toBe(4);
  });

  it('nul à la boussole, en route ni au camp, vaut le pire, une fois', () => {
    partir({ h: A_L_EAU, k: A_L_EAU });
    jouerLeJour({}, { camp: RIEN });
    expect([plan().etapes, plan().evenementDu, egares()]).toEqual([6, true, UN_CHACUN]);
  });

  it('d’office, un marcheur navigue', () => {
    partir();
    expect(Object.values(plan().postes!).filter((p) => p.activityId === 'naviguer')).toHaveLength(1);
  });

  it('égaré, −3 DR pèsent sur la navigation jusqu’à la réussite', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({ h: 65 });
    jouerLeJour({ h: 1 });
    expect([resultat('h').sl, egares()]).toEqual([0, AUCUN]);
    expect(plan().etapes).toBe(6);
  });

  const CARTE = { trappingId: 'carte', spec: 'r1' };
  const [DE_QUALITE, TROMPEUSE] = ['raffine', 'bacle'].map((id) => ({ ...CARTE, qualities: [{ id }] }));
  it.each([
    ['les outils de navigateur', { objets: [{ trappingId: 'outils-professionnels-navigateur' }] }, 2],
    ['la carte du trajet', { objets: [CARTE] }, 1], ['la carte d’ailleurs', { objets: [{ ...CARTE, spec: 'ailleurs' }] }, 0],
    ['la carte de qualité', { objets: [DE_QUALITE] }, 3], ['la carte trompeuse', { objets: [TROMPEUSE] }, -1],
    ['la carte de qualité, sans cumul', { objets: [CARTE, DE_QUALITE, TROMPEUSE] }, 3], ['la carte ordinaire vaut mieux que la trompeuse', { objets: [TROMPEUSE, CARTE] }, 1],
    ['l’habitué du pays', { savoir: 'le-moot' }, 3], ['l’habitué d’un autre pays', { savoir: 'empire' }, 0],
    ['le beau temps', { ciel: 15 }, 1], ['le temps sec', { ciel: 5 }, 1], ['la forêt', { milieu: 'foret' }, -2], ['la forêt sous le beau temps', { ciel: 15, milieu: 'foret' }, -2],
  ] as const)('%s', (_, { ciel, ...depart }: Parameters<typeof partir>[1] & { ciel?: number }, dr) => {
    partir({ h: 'naviguer', k: A_L_EAU }, depart);
    jouerLeJour({ h: 30 }, { ciel });
    expect(resultat('h').sl).toBe(dr);
  });
});

describe('la rencontre du jour, DSLF 113 l.5', () => {
  const tirages = (jouees: Jouee[]) => jouees.flatMap((j) => (j.tirage === undefined ? [] : [j.tirage]));
  const DU_JOUR = 'route-peripetie-table';
  it('le dé du terrain est le seul tirage de rencontre', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    const jouees = jouerLeJour({ h: 90, k: 90 });
    expect(tirages(jouees)).toEqual([DU_JOUR]);
  });

  it('une route tracée tire la sienne, et elle seule, que la règle soit active ou non', () => {
    const jour = (actif: boolean) => { partir({}, { horsPiste: undefined, actif }); return jouerLeJour({ h: 90, k: 90 }); };
    const avec = jour(true);
    expect(avec).toEqual(jour(false));
    expect([tirages(avec), avec.some((j) => j.table?.includes('pleine-nature'))]).toEqual([['etape-rencontre', DU_JOUR], false]);
  });
});

describe('l’événement dû, DSLF 118 l.48-49', () => {
  const evenements = (jouees: Jouee[]) => jouees.filter((j) => j.table === 'rencontres-en-pays-decouvert').map((j) => j.id);
  it.each([[1, 1], [8, 2]])('le lendemain, le dé du jour à %i, le terrain se tire %i fois', (duJour, fois) => {
    partir({ h: 'naviguer', k: A_L_EAU });
    expect(evenements(jouerLeJour({ h: 35 }))).toEqual([]);
    const lendemain = evenements(jouerLeJour({ h: 10 }, { duJour }));
    expect([lendemain.length, lendemain.filter((id) => id.startsWith('etape-evenement-du')).length]).toEqual([fois, 1]);
    expect(plan().evenementDu).toBeUndefined();
    expect(evenements(jouerLeJour({ h: 10 }))).toEqual([]);
  });

  it('il se sauve et se relit', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({ h: 35 });
    const lue = lireSave(JSON.stringify(snapshotSave(get(), '2026-12-30T00:00:00.000Z')), null, get().catalogue);
    expect(typeof lue === 'object' && lue && [lue.data.travelPlan?.evenementDu, lue.data.travelPlan?.etapesDeMarche]).toEqual([true, 5]);
  });
});

describe('Se hâter, DSLF 118 l.11', () => {
  it('tous ensemble gagnent une Étape, et l’un navigue le soir ; qui manque son Test est Exténué', () => {
    partir({ h: 'hate', k: 'hate' });
    const jouees = jouerLeJour({ h: 1, k: 90 }, { camp: { k: 'renoncer' } });
    expect(jouees.filter((j) => j.kind === 'choixDActiviteSupplementaire').map((j) => j.defaut)).toContain('naviguer');
    expect([plan().etapes, plan().evenementDu, extenues()]).toEqual([4, undefined, [0, 1]]);
  });

  it('hâtés et sans boussole au camp, ils se perdent', () => {
    partir({ h: 'hate', k: 'hate' });
    jouerLeJour({ h: 1, k: 1 }, { camp: RIEN });
    expect([plan().etapes, plan().evenementDu, egares()]).toEqual([5, true, [true, true]]);
  });

  it('un seul ne gagne rien, et risque de s’épuiser', () => {
    partir({ h: 'hate', k: 'naviguer' });
    jouerLeJour({ h: 90, k: 10 });
    expect([plan().etapes, get().party.map((h) => stacks(h, 'extenue'))]).toEqual([5, [1, 0]]);
  });
});

describe('Chercher de l’eau, DSLF 118 l.69', () => {
  it('la réussite abreuve tout le groupe un jour, l’échec personne', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({ h: 10, k: 1 });
    expect(eauAssureeParmi(get().party)).toBe(true);
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({ h: 10, k: 65 });
    expect(eauAssureeParmi(get().party)).toBe(false);
  });

  it.each([['manquée', 90, true], ['réussie', 1, false]] as const)('à la Maladresse, la Perception %s', (_, d100, malade) => {
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({ h: 10, k: 100 }, { d100 });
    expect(get().party.some((h) => h.diseases?.some((d) => d.id === 'flux-sanglant'))).toBe(malade);
  });
});

describe('Fourrager et Chasser, DSLF 118 l.7, l.15', () => {
  it.each([
    ['cueillir-en-pleine-nature', 30, 0, 0], ['cueillir-en-pleine-nature', 20, 1, 1], ['cueillir-en-pleine-nature', 1, 3, 3],
    ['chasser-en-pleine-nature', 30, 0, 0], ['chasser-en-pleine-nature', 20, 1, 2], ['chasser-en-pleine-nature', 1, 3, 6],
  ])('%s, au dé %i, %i DR : %i personnes nourries', (activite, de, dr, nourries) => {
    partir({ h: 'naviguer', k: activite }, { milieu: activite.startsWith('cueillir') ? 'prairie' : 'colline', objets: [{ trappingId: 'canne-a-peche' }] });
    let auPlus = 0;
    const cesse = banc.subscribe((s) => { auPlus = Math.max(auPlus, unitesDuTrapping(s.party, 'ration')); });
    jouerLeJour({ h: 10, k: de });
    cesse();
    expect([resultat('k').sl, auPlus]).toEqual([dr, nourries]);
  });
});

describe('deux Activités de front, DSLF 116 l.13', () => {
  it('chacune joue son Test, à −1 DR', () => {
    const drs = (h: string | StagePosting) => { partir({ h, k: 'naviguer' }); jouerLeJour({ h: 10, k: 10 }, { camp: RIEN }); return plan().stage!.results.filter((r) => r.actorId === 'h').map((r) => [r.activityId, r.sl]); };
    const seules = [...drs('naviguer'), ...drs(CARTO)] as [string, number][];
    expect(drs(GUIDE)).toEqual(seules.map(([id, sl]) => [id, sl - 1]));
  });

  it('une paire incompatible se refuse, le rôle inchangé', () => {
    partir({ h: 'naviguer' });
    get().affecterAuRoleDeMarche('h' as never, { activityId: 'naviguer', jumeau: { activityId: 'cueillir-en-pleine-nature' } } as never);
    expect([get().refus?.raison, get().party[0].travelRole]).toEqual([{ motif: 'posteNonTenu', poste: { id: 'naviguer' } }, { activityId: 'naviguer' }]);
  });

  it('le héros trouve les paires parmi ses rôles, celle qu’il tient marquée', () => {
    partir({ h: GUIDE });
    const paires = garanti(marcheursEnVue(get())[0], 'h', 'marcheur').roles.filter((r) => r.id.includes('+'));
    expect(paires.map((r) => r.id).sort()).toEqual([`${CARTO}+naviguer`, `${A_L_EAU}+cueillir-en-pleine-nature`, `${A_L_EAU}+eclairer`, 'cueillir-en-pleine-nature+eclairer'].sort());
    expect(paires.filter((r) => r.tenu).map((r) => r.id)).toEqual([`${CARTO}+naviguer`]);
  });

  it('un rôle choisi ne se double jamais d’office, même sans navigateur ni vivres', () => {
    partir({ h: CARTO, k: A_L_EAU });
    expect(plan().postes).toEqual({ h: { activityId: CARTO }, k: { activityId: A_L_EAU } });
  });

  it('la paire se sauve et se relit', () => {
    partir({ h: GUIDE });
    const lue = lireSave(JSON.stringify(snapshotSave(get(), '2026-12-30T00:00:00.000Z')), null, get().catalogue);
    expect(typeof lue === 'object' && lue && lue.data.travelPlan?.postes?.h).toEqual(GUIDE);
  });
});

describe('Cartographier, DSLF 118 l.42, l.55', () => {
  it.each([['à 1 DR au moins', 1, 144, ['raffine'], 3], ['de justesse', 30, 72, [], 1]] as const)('la carte tracée %s se vend à l’Étape et guide sur sa route', (_, de, prix, qualites, dr) => {
    partir({ h: 'naviguer', k: CARTO }, { km: 48 });
    jouerLeJour({ h: 20, k: 1 });
    jouerLeJour({ h: 20, k: de });
    expect(get().travelPlan, 'prémisse : arrivés').toBeNull();
    const carte = garanti(get().party[1].items?.find((i) => i.trappingId === 'carte'), 'carte', 'carte tracée');
    expect([carte.spec, prixListeDeLObjet(carte, undefined, get().catalogue), carte.qualities.map((q) => q.id)]).toEqual(['r1', prix, qualites]);
    partir({ h: 'naviguer', k: A_L_EAU }, { objets: [{ trappingId: 'carte', spec: carte.spec, qualities: carte.qualities }] });
    jouerLeJour({ h: 30 });
    expect(resultat('h').sl).toBe(dr);
  });

  it('l’Étape cartographiée donne +1 DR à la navigation du lendemain', () => {
    partir({ h: 'naviguer', k: CARTO });
    jouerLeJour({ h: 10, k: 1 });
    jouerLeJour({ h: 10, k: 65 });
    expect([resultat('h').sl, plan().etapes]).toEqual([3, 4]);
    jouerLeJour({ h: 10, k: 65 });
    expect(resultat('h').sl).toBe(2);
  });
});

/** Le Test de la guérison de chacun, cette nuit. */
const nuits = () => get().party.map((h) => testDeRecuperation(h, dayIndex(get().gameTime)).difficulty);

describe('le camp du soir, DSLF 116 l.5-7 ; DSLF 119', () => {
  it('le défaut navigue si nul ne l’a fait, campe, et se valide d’un geste', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    const [h, k] = jouerLeJour({}, { pourChacun: true }).filter((j) => j.kind === 'choixDActiviteSupplementaire');
    expect([h.defaut, k.defaut].sort()).toEqual([CAMPER, 'renoncer'].sort());
    partir({ h: A_L_EAU, k: A_L_EAU });
    expect(jouerLeJour({}, { pourChacun: true }).filter((j) => j.kind === 'choixDActiviteSupplementaire').map((j) => j.defaut).sort()).toEqual([CAMPER, 'naviguer'].sort());
    expect([plan().etapes, plan().evenementDu]).toEqual([5, undefined]);
  });

  it('sur une route tracée, nul camp', () => {
    partir({}, { horsPiste: undefined });
    expect(jouerLeJour({}).filter((j) => j.kind.startsWith('etapeCamp') || j.kind === 'choixDActiviteSupplementaire')).toEqual([]);
  });

  it('la double journée se paie d’un Test de Résistance Difficile, ou d’un État Exténué ; rien pour qui se repose', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    const jouees = jouerLeJour({}, { camp: { h: CAMPER, k: 'renoncer' }, prix: { h: 90 } });
    expect(jouees.filter((j) => j.kind === 'etapeCampPrix').map((j) => [j.porteurs, j.difficultes])).toEqual([[['h'], ['difficile']]]);
    expect(extenues()).toEqual([1, 0]);
  });

  it('sans poste en route, l’Activité de camp ne coûte rien', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    banc.setState({ travelPlan: { ...plan(), postes: { h: { activityId: 'naviguer' } } } });
    expect(jouerLeJour({}, { camp: { h: 'renoncer', k: CAMPER } }).filter((j) => j.kind === 'etapeCampPrix')).toEqual([]);
  });

  it.each([
    ['réussi', 10, 'intermediaire', true], ['critique', 11, 'accessible', true], ['raté', 65, 'complexe', false],
  ] as const)('un camp %s', (_, de, difficulte, abrite) => {
    partir({ h: 'naviguer', k: A_L_EAU }, { regles: { 'voyage-attraper-froid': true } });
    jouerLeJour({}, { camp: { h: 'renoncer', k: CAMPER }, auCamp: { k: de }, ciel: 40 });
    expect([nuits(), expositionDeLaNuit(get).severite === 'clement']).toEqual([[difficulte, difficulte], abrite]);
    expect(jouerLeJour({}, { camp: RIEN }).some((j) => j.kind === 'etapeExposition')).toBe(!abrite);
  });

  it('nul ne campe : la nuit d’un camp raté', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({}, { camp: RIEN, ciel: 40 });
    expect([nuits(), expositionDeLaNuit(get).severite === 'clement']).toEqual([['complexe', 'complexe'], false]);
  });

  it.each([[[], 'intermediaire'], [[{ trappingId: 'tente' }], 'accessible']] as const)('avec %j, le camp se monte à la Difficulté %s', (objets, difficulte) => {
    partir({ h: 'naviguer', k: A_L_EAU }, { objets });
    const camp = jouerLeJour({}, { camp: { h: 'renoncer', k: CAMPER } }).find((j) => j.id === 'stage-postes-camp');
    expect(camp?.difficultes).toEqual([difficulte]);
  });

  it('à la Maladresse, un objet se perd', () => {
    partir({ h: 'naviguer', k: A_L_EAU }, { objets: [{ trappingId: 'corde' }] });
    jouerLeJour({}, { camp: { h: 'renoncer', k: CAMPER }, auCamp: { k: 99 }, defautDuCamp: 1 });
    expect([get().party.flatMap((h) => h.items ?? []).length, nuits()]).toEqual([1, ['complexe', 'complexe']]);
  });

  describe('ou des bêtes viennent au camp', () => {
    /** L'embuscade qui attend le groupe après un camp maladroit de Karl, Hilda à `poste`. */
    const embuscade = (poste: string, veille: number, eveil = 1, extenue = false, voix?: 'veiller' | 'dormir') => {
      partir({ h: 'naviguer', k: A_L_EAU }, { ambush: { scene: { id: 'plateau' }, encounter: 'rencontre' } } as never);
      if (voix) banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, corruption: 3 })) }));
      if (extenue) banc.setState((s) => ({ party: s.party.map((h) => { if (h.id === 'h') poserLEtat(h, 'extenue', 1, get().catalogue); return h; }) }));
      const tires: string[] = [];
      for (let i = 0; i < 80 && get().pendingCascade; i++) {
        const p = get().pendingCascade!;
        tires.push(p.participants[p.cursor].kind);
        avanceEtapeCascade(get, (e, r) => (e.id.startsWith('stage-postes-camp') ? { h: veille, k: 99 }[r!.id] : e.kind === 'etapeCampEpreuve' ? eveil : r || e.target != null ? 10
          : e.table?.tableId === 'defauts-du-camp' ? 2 : e.kind === 'etape-meteo' ? 15 : e.table?.tableId.startsWith('rencontre-en-pleine-nature') ? 1 : poseSansEffet(e)),
        (e) => (e.kind === 'choixDActiviteSupplementaire' ? { h: poste, k: CAMPER }[e.actorId!] : e.kind === 'etapeCampConvenu' ? 'chacun' : e.kind === 'etapeCampMurmures' ? voix : undefined));
      }
      return { tires, corruption: get().party.map((h) => h.corruption ?? 0), then: get().travelRecap?.then as { noSurprise?: unknown } | undefined };
    };
    it('un guet réussi ôte la surprise', () => {
      expect([embuscade('renoncer', 10).then?.noSurprise, embuscade(VEILLER, 10).then?.noSurprise, embuscade(VEILLER, 90).then?.noSurprise]).toEqual([false, 'groupe', false]);
    });
    it('la voix presse le guetteur corrompu de dormir : il cède, et la surprise revient contre 1 Point de Corruption (LDB 19 l.99-103)', () => {
      const issue = (poste: string, voix?: 'veiller' | 'dormir') => {
        const { tires, corruption, then } = embuscade(poste, 10, 1, false, voix);
        return [tires.filter((k) => k === 'etapeCampMurmures').length, corruption, then?.noSurprise];
      };
      expect([issue(VEILLER), issue(VEILLER, 'veiller'), issue(VEILLER, 'dormir'), issue('renoncer', 'dormir')])
        .toEqual([[0, [0, 0], 'groupe'], [1, [3, 3], 'groupe'], [1, [2, 3], false], [0, [3, 3], false]]);
    });
    it('un guetteur Exténué s’endort s’il manque sa Force Mentale', () => {
      const [endormi, eveille] = [embuscade(VEILLER, 10, 90, true), embuscade(VEILLER, 10, 1, true)];
      expect([endormi.then?.noSurprise, eveille.then?.noSurprise, endormi.tires.includes('etapeCampEpreuve')]).toEqual([false, 'groupe', true]);
    });
  });

  it('le guet du camp veille encore à l’Étape suivante, celui d’avant non', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({}, { camp: { h: VEILLER, k: 'renoncer' } });
    jouerLeJour({}, { camp: RIEN });
    expect(groupeAuxAguets(plan().stage)).toBe(true);
    jouerLeJour({}, { camp: RIEN });
    expect(groupeAuxAguets(plan().stage)).toBe(false);
  });

  it('un jour de repos : le groupe ne marche pas le lendemain, et ceux qui récupèrent se délassent', () => {
    const jours = (camp: AuPoste<string>) => {
      partir({ h: 'naviguer', k: A_L_EAU }, { objets: Array.from({ length: 3 }, () => ({ trappingId: 'ration' })) });
      hanter(get().party, get());
      jouerLeJour({}, { camp, prix: { h: 1, k: 1 } });
      const [avant, soir] = [plan().kmDone, dayIndex(get().gameTime)];
      jouerLeJour({}, { camp: RIEN });
      return [plan().kmDone - avant, dayIndex(get().gameTime) - soir, extenues()];
    };
    const [sans, un, deux] = [jours(RIEN), jours({ h: RECUPERER, k: 'renoncer' }), jours({ h: RECUPERER, k: RECUPERER })];
    expect([sans[1], un[1], deux[1]]).toEqual([1, 2, 2]);
    expect([un[0], deux[0]].every((km) => Number(km) > 0 && Number(km) <= 24), 'une seule marche en deux jours').toBe(true);
    expect([(un[2] as number[])[0], (un[2] as number[])[1] > 0, deux[2]]).toEqual([0, true, [0, 0]]);
  });

  it('naviguer en route et au camp : +1 DR, et le jet du camp compte seul', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({ h: 1 }, { camp: { h: 'naviguer', k: 'renoncer' }, auCamp: { h: 65 } });
    expect([plan().stage!.results.filter((r) => r.activityId === 'naviguer').map((r) => r.sl), plan().etapes, egares()]).toEqual([[3, -2], 6, [false, false]]);
  });

  it('une carte tracée en route et au camp ne compte qu’une Étape', () => {
    partir({ h: 'naviguer', k: CARTO });
    jouerLeJour({ h: 10, k: 1 }, { camp: { h: 'renoncer', k: CARTO }, auCamp: { k: 1 } });
    expect(plan().extendedProgress).toEqual({ [CARTO]: 1 });
    jouerLeJour({ h: 10, k: 65 }, { camp: RIEN });
    expect(resultat('h').sl, 'son bonus ne vaut qu’une fois').toBe(3);
    partir({ h: 'naviguer', k: CARTO });
    jouerLeJour({ h: 10, k: 1 }, { camp: { h: 'renoncer', k: CARTO }, auCamp: { k: 95 } });
    jouerLeJour({ h: 10, k: 95 }, { camp: RIEN });
    expect([plan().extendedProgress?.[CARTO] ?? 0, resultat('h').sl], 'manquée au camp, elle ne compte pas').toEqual([0, 2]);
  });

  it.each([
    ['mieux', 10, 1, [1, 4], 4, undefined, AUCUN], ['moins bien', 1, 65, [2, -2], 6, true, AUCUN], ['au pire', 1, 90, [2, -5], 6, true, UN_CHACUN],
  ] as const)('naviguer et cartographier de front en route, naviguer au camp %s : le camp a +1 DR sans la gêne, et compte seul', (_, enRoute, auCamp, navigation, etapes, evenement, egare) => {
    partir({ h: GUIDE, k: A_L_EAU });
    jouerLeJour({ h: enRoute }, { camp: { h: 'naviguer', k: 'renoncer' }, auCamp: { h: auCamp } });
    const drs = (activite: string) => plan().stage!.results.filter((r) => r.activityId === activite).map((r) => r.sl);
    expect([drs('naviguer'), drs(CARTO), plan().etapes, plan().evenementDu, egares(), plan().extendedProgress]).toEqual([navigation, [navigation[0]], etapes, evenement, egare, { [CARTO]: 1 }]);
  });

  it('le camp ouvert se sauve et se relit', () => {
    partir({ h: 'naviguer', k: A_L_EAU });
    jouerLeJour({}, { camp: { h: RECUPERER, k: VEILLER } });
    const lue = lireSave(JSON.stringify(snapshotSave(get(), '2026-12-30T00:00:00.000Z')), null, get().catalogue);
    expect(typeof lue === 'object' && lue?.data.travelPlan?.stage).toMatchObject({ auCamp: 2, reposAuCamp: 'du' });
  });
});
