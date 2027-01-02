// MyEdO/game#7981
import { describe, expect, it } from 'vitest';
import { AVANT_LE_CHOC_MS, ELAN_DE_CHARGE_MS, TOUCHE_LE_SOL_MS } from './figurants';
import {
  avantDeFrapper,
  CRENEAU_MS,
  ECART_DES_FLOTTANTS_MS,
  dUnEclatALAutre,
  dUnSeulJet,
  type DuDeplacement,
  dureeDeLaMarche,
  dureeDuVol,
  type Effet,
  fileDesEffets,
  finDuChemin,
  impactsDe,
  type Joues,
  peurDuCri,
  prisEnsemble,
  quandIlsCedent,
  reponseAuCri,
  resultatDe,
  sansElan,
  viseDeLaMarche,
  zoneDuCoup,
} from './tempsDesEffets';

const LOIN: Record<string, number> = { b: 1.2, c: 0.8 }, loin: Joues['loin'] = (id) => LOIN[id] ?? 1;
const jouesParLeStudio: Joues = { empreinte: () => 1, joue: () => true, rampe: () => false, sElance: () => false, avantLeTir: () => 500, loin }, figes: Joues = { ...jouesParLeStudio, joue: () => false, avantLeTir: () => 0 };
const cases = [0, 8].map((metres, x) => ({ x, y: 0, metres }));
const marche = (allure: DuDeplacement['allure'], qui = 'a'): DuDeplacement => ({ quoi: 'deplacement', qui, cases, allure, trainee: null, emportePar: null });
const geste = (de: string, kind = 'action') => ({ quoi: 'geste', de, entite: { kind, id: 'x' }, couleur: '#fff', rendu: null }) as unknown as Effet;
const coup = { quoi: 'coup', de: 'a', vers: 'b', issue: 'touche', trajet: null, depart: null, arrivee: null, couleur: '#fff', flottants: [] } as unknown as Effet;

const suivi = (sur: string, genre: string) => ({ quoi: 'flottant', sur, case: null, flottant: { texte: 'x', genre } }) as unknown as Effet;
const action = (id: string, visuel: string | null = null, vers: string | null = 'b') => ({ ...geste('a'), entite: { kind: 'action', id }, rendu: visuel && { visuel, son: null }, cause: null, vers }) as unknown as Effet;

/** Ce que prend une charge, l'élan de qui se ramasse avant de partir compris. */
const CHARGE_MS = ELAN_DE_CHARGE_MS + dureeDeLaMarche(marche('charge'), jouesParLeStudio);

describe('la file des effets d’un pas', () => {
  it('une incantation fait réagir sa cible une fois à l’arrivée et échelonne ses résultats', () => {
    const sort: Effet = { quoi: 'incantation', sort: 'comete-a-deux-queues', de: 'a', vers: 'b', reussie: true, couleur: '#fff', depart: null, arrivee: null, flottants: [] };
    const son: Effet = { quoi: 'son', son: { id: 'sort', fichiers: [], volume: 1, canal: 'effets' }, fois: 1, ecartS: 0 };
    const effets = [geste('a'), sort, son, suivi('b', 'blessures'), suivi('b', 'etat'), suivi('b', 'blessures'), suivi('c', 'blessures')];
    const { debuts, duree, sortsQuiBlessent } = fileDesEffets(effets, false, jouesParLeStudio);
    const arrivee = debuts[1] + jouesParLeStudio.avantLeTir('a') + CRENEAU_MS / 2;
    expect(impactsDe(effets, false, jouesParLeStudio).get('b')).toBe(arrivee);
    expect(debuts.slice(3, 6)).toEqual([arrivee, arrivee + ECART_DES_FLOTTANTS_MS, arrivee + 2 * ECART_DES_FLOTTANTS_MS]);
    expect([...sortsQuiBlessent]).toEqual([1]);
    expect(resultatDe(effets, 6)).toBeNull();
    expect(duree).toBeGreaterThan(debuts[5] + ECART_DES_FLOTTANTS_MS);
    for (const temoins of [[sort, suivi('b', 'soin'), suivi('b', 'etat'), suivi('c', 'blessures')], [{ ...sort, reussie: false }, suivi('b', 'blessures')], [sort, coup, suivi('b', 'blessures')], [suivi('b', 'blessures')]]) {
      expect(fileDesEffets(temoins, false, jouesParLeStudio).sortsQuiBlessent.size).toBe(0);
    }
  });

  it('la Comète à deux queues frappe avec sa nappe, sans second départ ni second son d’arrivée', () => {
    const sort = 'comete-a-deux-queues', de = 'hero-36', vers = 'hero-1', couleur = '#ffe08a', centre = { x: 10, y: 4 };
    const depart = { visuel: 'canalisation' as const, son: null }, nappe = { visuel: 'halo' as const, son: { id: 'sort', fichiers: [], volume: 0.8, canal: 'effets' as const } };
    const trajet = { projectile: 'trait-magique' as const, dureeS: 0.08, hauteurM: 0.2 };
    const zone: Effet = { quoi: 'zone', de, sort, couleur, centre, cases: [centre], depart, trajet, nappe };
    const cible: Effet = { quoi: 'incantation', de, vers, sort, couleur, reussie: true, depart, arrivee: nappe, flottants: [] };
    const effets = [zone, cible, suivi(vers, 'blessures'), suivi(vers, 'etat')], { debuts, sortsQuiBlessent } = fileDesEffets(effets, false, jouesParLeStudio);
    const arrivee = jouesParLeStudio.avantLeTir(de) + dureeDuVol(trajet, nappe.visuel);
    expect(dUnSeulJet(effets)[1]).toMatchObject({ rangZone: 0, depart: null, arrivee: { visuel: 'halo', son: null }, vers });
    expect(debuts).toEqual([0, arrivee, arrivee, arrivee + ECART_DES_FLOTTANTS_MS]);
    expect([...sortsQuiBlessent]).toEqual([1]);
    expect(impactsDe(effets, false, jouesParLeStudio).get(vers)).toBe(arrivee);
    const manoeuvre: Effet = { quoi: 'zone', de, couleur, centre, cases: [centre], depart, trajet, nappe };
    for (const autre of [manoeuvre, { ...zone, de: 'hero-18' }, { ...zone, sort: 'autre' }]) expect(dUnSeulJet([autre, cible])[1]).toBe(cible);
  });

  it('un sort de zone s’incante une fois, et prend les siens l’un après l’autre quand il arrive', () => {
    const trajet = { projectile: 'trait-magique', dureeS: 0.8, hauteurM: 1 }, zone = { quoi: 'zone', de: 'a', centre: cases[0], cases, couleur: '#fff', depart: null, trajet, nappe: null } as unknown as Effet;
    const sur = (vers: string) => ({ ...coup, vers, trajet }) as unknown as Effet, effets = [zone, sur('b'), sur('c')], { debuts } = fileDesEffets(effets, false, jouesParLeStudio), impacts = impactsDe(effets, false, jouesParLeStudio);
    expect(debuts[2]).toBe(debuts[1] + dUnEclatALAutre(null));
    expect([impacts.get('b'), impacts.get('c')]).toEqual([1300, 1300 + dUnEclatALAutre(null)]);
    expect(dUnSeulJet(effets).map((e) => 'trajet' in e && e.trajet !== null)).toEqual([true, false, false]);
    expect(prisEnsemble(effets, 0)).toEqual(['b', 'c']);
    expect(zoneDuCoup([zone, sur('b'), coup, sur('c')], 3)).toBe(0);
    expect(zoneDuCoup([zone, geste('b'), sur('c')], 2)).toBe(-1);
  });

  it('un sort qui prend aussi des cibles ailleurs ne se relance pas : la vue y va, et il les frappe l’un après l’autre', () => {
    const vole = (dureeS: number) => ({ projectile: 'trait-magique', dureeS, hauteurM: 1 }), zone = { quoi: 'zone', de: 'a', centre: cases[0], cases, couleur: '#fff', depart: null, trajet: vole(0.2), nappe: null } as unknown as Effet;
    const sur = (vers: string, dureeS: number) => ({ ...coup, vers, trajet: vole(dureeS) }) as unknown as Effet, effets = [zone, sur('b', 0.2), sur('c', 0.8), sur('d', 0.7)], { debuts } = fileDesEffets(effets, false, jouesParLeStudio);
    expect(debuts[3]).toBe(debuts[2] + dUnEclatALAutre(null));
    expect(debuts[2]).toBeGreaterThan(debuts[1] + 1000);
    expect([0, 1, 2, 3].map((i) => prisEnsemble(effets, i))).toEqual([['b'], [], ['c', 'd'], []]);
  });

  it('seul son premier coup porte l’élan de sa course : le suivant prend le temps de s’armer', () => {
    const { debuts, duree } = fileDesEffets([coup, coup, coup], false, { ...jouesParLeStudio, sElance: (de, vers) => de === 'a' && vers === 'b' });
    expect(duree - debuts[2]).toBe(debuts[2] - debuts[1]);
    expect(debuts[1]).toBeLessThan(debuts[2] - debuts[1]);
  });

  it('ne lance que le premier coup de qui finit sa course', () => {
    const lances = { ...jouesParLeStudio, sElance: () => true }, dUnAutre = { ...coup, de: 'c' } as Effet;
    expect([0, 1, 2].map((i) => sansElan([coup, coup, dUnAutre], i, lances).sElance('a', 'b'))).toEqual([true, false, true]);
  });

  it('un geste que suit la marche de son auteur se dit en bref, celui d’un autre prend son temps', () => {
    const part = (qui: string) => fileDesEffets([geste('a'), marche('charge', qui)], false, jouesParLeStudio).debuts[1];
    expect(part('a')).toBeLessThan(part('b'));
  });

  it('mène la vue au bout des déplacements qui s’enchaînent, et s’arrête au premier pas sans le sien', () => {
    const vers = (x: number, qui = 'a') => ({ effets: [{ ...marche('charge', qui), cases: [{ x, y: 0, metres: 2 }] }] });
    const pas = [vers(1), vers(2), vers(3, 'b'), vers(4)];
    expect(finDuChemin(pas, 0, 'a')?.x).toBe(2);
    expect(finDuChemin(pas, 2, 'a')).toBeNull();
  });

  it('dit le geste de qui se déplace à son départ, et le coup part quand il arrive', () => {
    const { debuts } = fileDesEffets([marche('charge'), geste('a'), coup], false, jouesParLeStudio);
    expect(debuts).toEqual([0, 0, CHARGE_MS]);
  });

  it('fait attendre son tour au geste d’un autre', () => {
    const { debuts } = fileDesEffets([marche('charge'), geste('b')], false, jouesParLeStudio);
    expect(debuts[1]).toBe(CHARGE_MS);
  });

  it('prend tous ceux qu’un même mal frappe presque ensemble, l’un gagnant l’autre, et le suivant attend', () => {
    const { debuts, duree } = fileDesEffets([geste('a'), geste('b'), geste('c'), coup], false, figes);
    expect(debuts[0]).toBe(0);
    expect(debuts[1]).toBeGreaterThan(0);
    expect(debuts[2] - debuts[1]).toBe(debuts[1]);
    expect(debuts[3]).toBeGreaterThan(2 * debuts[2]);
    expect(duree).toBeGreaterThan(debuts[3]);
  });

  it('retient jusqu’à son geste les marques de qui prend un État ou une Psychologie, pas celles de qui agit', () => {
    const impacts = impactsDe([marche('charge'), geste('a'), geste('b', 'etat')], false, jouesParLeStudio);
    expect([...impacts.keys()]).toEqual(['b']);
    expect(impactsDe([geste('b', 'psychologie')], false, jouesParLeStudio).get('b')).toBeGreaterThan(0);
  });

  it('brise les courages avant que l’ennemi n’avance, le plus proche de son arrivée d’abord', () => {
    const effets = [marche('charge'), geste('a'), geste('b', 'etat'), geste('c', 'etat')], impacts = impactsDe(effets, false, jouesParLeStudio), { debuts, duree } = fileDesEffets(effets, false, jouesParLeStudio);
    expect(impacts.get('c')).toBeLessThan(impacts.get('b')!);
    expect(impacts.get('b')).toBeLessThan(debuts[0]);
    expect(debuts[1]).toBe(debuts[0]);
    expect(duree).toBe(debuts[0] + CHARGE_MS);
  });

  it('effraie chacun quand le cri passe sur lui, le plus proche de qui le pousse d’abord', () => {
    const peur = (de: string) => ({ ...geste(de, 'psychologie'), cause: 'z' }) as unknown as Effet, impacts = impactsDe([peur('b'), peur('a'), peur('c')], false, jouesParLeStudio);
    expect(impacts.get('c')).toBeLessThan(impacts.get('a')!);
    expect(impacts.get('a')).toBeLessThan(impacts.get('b')!);
  });

  it('laisse voir l’appel de qui encourage avant de dire qu’il a manqué son Test, et une perte sans attendre', () => {
    const appel = action('encourager', 'harangue', null), debutDe = (genre: string) => fileDesEffets([appel, suivi('a', genre)], false, jouesParLeStudio).debuts[1];
    expect(debutDe('rate')).toBeGreaterThan(debutDe('degats') + 500);
    expect(fileDesEffets([appel, suivi('a', 'rate')], false, jouesParLeStudio).duree).toBeGreaterThan(debutDe('rate') + 400);
  });

  it('dit ce que fait un soin quand la plaie est pressée, sur le blessé comme sur qui le soigne, et retient jusque-là la vie du blessé', () => {
    const effets = [action('soins'), suivi('b', 'blessures'), suivi('a', 'rate'), geste('c')], { debuts } = fileDesEffets(effets, false, jouesParLeStudio);
    expect(debuts[1]).toBe(debuts[2]);
    expect(debuts[1]).toBeGreaterThan(400);
    expect(debuts[3]).toBeGreaterThan(debuts[1] + 400);
    expect(impactsDe(effets, false, jouesParLeStudio).get('b')).toBe(debuts[1]);
  });

  it('qui essuie un cri y répond : il sursaute, tient bon et le dit une fois le cri poussé, ou prend peur quand il passe', () => {
    const cri = action('intimider', 'fureur'), tenu = [cri, suivi('b', 'defense')], peur = (de: string) => ({ ...geste(de, 'psychologie'), cause: 'a', vers: null }) as unknown as Effet, gagnee = [cri, peur('b'), peur('c')];
    expect([reponseAuCri([cri], 0), reponseAuCri(tenu, 0), reponseAuCri(gagnee, 0)]).toEqual([{ qui: 'b', brave: false }, { qui: 'b', brave: true }, null]);
    expect(fileDesEffets(tenu, false, jouesParLeStudio).debuts[1]).toBeGreaterThan(1150);
    expect([peurDuCri(gagnee, 0), peurDuCri([cri], 0)]).toEqual([1, -1]);
    expect(Math.min(...fileDesEffets(gagnee, false, jouesParLeStudio).debuts.slice(1))).toBeLessThan(740);
  });

  it('dit l’État que laisse un coup quand sa victime touche le sol, et laisse le lire', () => {
    const effets = [{ ...coup, issue: 'critique' } as unknown as Effet, suivi('b', 'etat'), suivi('b', 'etat')], { debuts, duree } = fileDesEffets(effets, false, jouesParLeStudio);
    expect(debuts[1]).toBeGreaterThan(AVANT_LE_CHOC_MS + TOUCHE_LE_SOL_MS);
    expect(debuts[2]).toBeGreaterThan(debuts[1]);
    expect(duree).toBeGreaterThanOrEqual(debuts[2] + 300);
  });

  it('presse le pas sur un long chemin', () => {
    const long = (metres: number) => dureeDeLaMarche({ ...marche(null), cases: [cases[0], { x: 1, y: 0, metres }] }, jouesParLeStudio);
    expect(long(10) - long(8)).toBeLessThan(long(6) - long(4));
  });

  it('sort une arme sans attendre avant de s’en servir', () => {
    const panoplie = { ...geste('a'), entite: { kind: 'action', id: 'panoplie' } } as unknown as Effet;
    expect(fileDesEffets([panoplie], false, jouesParLeStudio).duree).toBeLessThan(fileDesEffets([geste('a')], false, jouesParLeStudio).duree);
  });

  it('ne prend un créneau pour un déplacement que si l’écran le mène point par point', () => {
    expect(fileDesEffets([marche('course'), coup], false, figes).debuts).toEqual([0, 0]);
    expect(fileDesEffets([marche('course'), coup], true, figes).debuts[1]).toBeGreaterThan(0);
  });

  it('fait son pas de côté à qui un autre déplace une fois le coup vu, jamais avant', () => {
    const suite = [coup, { ...coup, vers: 'c' } as unknown as Effet], pas = (...ids: string[]) => quandIlsCedent(suite, new Set(ids), false, jouesParLeStudio), touche = impactsDe(suite, false, jouesParLeStudio);
    expect(pas('b')('b')).toBeGreaterThan(touche.get('b')!);
    expect(pas('c')('c')).toBeGreaterThan(touche.get('c')!);
    expect(pas('a', 'c')('c')).toBe(pas('a', 'c')('a'));
    expect(pas('a')('a')).toBeGreaterThan(touche.get('b')!);
    expect(pas('d')('d')).toBe(0);
  });

  it('laisse à un trait bref le temps d’arriver avant ce qui frappe au bout', () => {
    const trait = (dureeS: number) => ({ projectile: 'trait-magique', dureeS, hauteurM: 1 }) as unknown as Parameters<typeof dureeDuVol>[0];
    expect(avantDeFrapper('poing-de-la-waaagh')).toBeGreaterThan(0);
    expect(dureeDuVol(trait(0.05), 'poing-de-la-waaagh')).toBeGreaterThan(avantDeFrapper('poing-de-la-waaagh'));
    expect(dureeDuVol(trait(0.05))).toBe(50);
    expect(dureeDuVol(trait(2), 'poing-de-la-waaagh')).toBe(2000);
  });

  it('donne le même temps aux appuis du géant et au créneau de sa marche ou de sa charge', () => {
    const geant = { ...jouesParLeStudio, empreinte: () => 2 };
    for (const e of [marche(null), marche('course'), marche('charge')]) {
      const ms = dureeDeLaMarche(e, jouesParLeStudio) * 1.6;
      expect(dureeDeLaMarche(e, geant)).toBeCloseTo(ms);
      expect(fileDesEffets([e], false, geant).duree).toBeCloseTo(ms + (e.allure === 'charge' ? ELAN_DE_CHARGE_MS : 0));
    }
  });

  it('fait charger plus vite que courir', () => {
    expect(dureeDeLaMarche(marche('charge'), jouesParLeStudio)).toBeLessThan(dureeDeLaMarche(marche('course'), jouesParLeStudio));
  });

  it('sait dès le départ de sa marche qui il va frapper au bout, dans son tour seulement', () => {
    const pas = (actif: string, ...effets: Effet[]) => ({ actif, effets });
    expect(viseDeLaMarche([pas('a', geste('a')), pas('a', marche('charge')), pas('a', coup)], 0, 'a')).toBe('b');
    expect(viseDeLaMarche([pas('a', marche('charge')), pas('b', coup)], 0, 'a')).toBeNull();
    expect(viseDeLaMarche([pas('a', coup)], 0, 'a')).toBeNull();
  });
});
