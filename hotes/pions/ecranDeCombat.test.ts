// @vitest-environment jsdom
import { tableTotale } from '../../src/lib/tableTotale';
import { SLOTS } from '../../src/lib/palette';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { jouerLeCombat, type Pas } from '../../src/hote/combat';
import { teteDeLaFigurine } from './figures';
import { poserLEcranDeJsdom } from './ecranDeJsdom.testkit';
import { partieDuScenario } from './partie.testkit';
import { ouvrirLesOptions, cliquer, fermerLesOptions, GESTE_DU_RECIT, passer, piedAuChamp, reglerLaReglette } from './ecranDeCombat.testkit';
import { t } from '../../src/i18n';
import { fermerLeCombat, ouvrirLeCombat } from './ecranDeCombat';
import { estJoue } from './figurant';
import { AVANT_LE_CHOC_MS, avantLeTir } from './figurants';
import * as figurants from './figurants';
import type { CombatDuProjet } from './figurinesDuCombat';
import { aLaMesure, coeurDe, echelleDe, piedDe, pionsDu } from './mesuresDesPions';
import { jouerLesEffets, poserLePas, dureeDesEffets } from './animationDuCoup';
import { gisant } from './pionCouche';
import { LE_CHAMP_SE_POSE_MS } from './tempsDesEffets';
import { combatOuvert } from './combatALEcran';
import { ECHELLE_DES_FIGURINES } from './piecesDuPlateau';
import { ouvertureDuPlateau, PIED_DU_PION, poserALEchelle, TETE } from './plateau';
import { TH, TW } from '../../src/geometry/iso';
import { PROJECTILES, TRAINEES, VISUELS } from '../kit/effets';
import { MARQUES, type NomDeMarque } from '../kit/etats';
import { toileEnregistree } from '../kit/toileEnregistree.testkit';
import { libelleDeLaSource } from '../../src/hote/desAuJournal';
import { texteDeLaMarque } from '../../src/hote/journal';
import { chargerLesPreferences, gainDuSon, reglerUnePreference } from '../../src/hote/preferences';
import { stockageEnMemoire } from '../../src/lib/stockage.testkit';
import { audioEnregistre } from '../kit/audioEnregistre.testkit';
import type { Son } from '../kit/sons';
import { VIE_DE_LA_PAGE } from './page';
import type { CombattantProjete } from '../../src/hote/formesDeLaProjection';

describe('le combat de « La salle et le réduit » posé pas à pas sur le plateau des pions (#5200)', () => {
  const o = partieDuScenario('salle-et-reduit', 7, 'auto');
  const issue = jouerLeCombat(o, [o.lancement]);
  o.partie.fermer();
  const conteneur = document.createElement('div');

  it('se joue jusqu’à son issue, jamais l’impasse', () => {
    expect(issue.issue).not.toBe('impasse');
  });

  it('chaque pas relève ce que ses coups donnent à voir (`effetsDeLAppel`) : chaque coup rendu est un coup relevé du même pas', () => {
    const rendus = issue.pas.flatMap((p) => p.effets.filter((e) => e.quoi === 'coup').map((e) => ({ p, e })));
    expect(rendus.length, 'le combat donne des coups à voir').toBeGreaterThan(0);
    for (const { p, e } of rendus) {
      expect(p.coups.some((c) => c.vers === e.vers && (e.de === null || c.de === e.de)), `${e.de} → ${e.vers}`).toBe(true);
    }
  });

  it('chaque pas montre le plateau de son terrain et exactement ses pions, chacun à sa case', () => {
    for (const pas of issue.pas) {
      const plateau = poserLePas(conteneur, pas);
      expect(plateau.terrain).toBe(pas.terrain);
      expect(conteneur.querySelectorAll('.case')).toHaveLength(pas.terrain.cases.filter(Boolean).length);
      const poses = [...conteneur.querySelectorAll<HTMLElement>('.pion')].map((el) => [el.dataset.id, Number(el.dataset.px), Number(el.dataset.py)]);
      const attendus = pionsDu(pas).map((c) => [c.id, ...plateau.centre(c.pos![0], c.pos![1], c.empreinte, c.pos![2])]);
      expect(poses.sort()).toEqual(attendus.sort());
    }
  });

  it('un terrain neuf repose le sol sans reposer ce qui n’a pas changé : le sol posé est le dessin du terrain neuf, et chaque nœud inchangé reste le même', () => {
    const pas = issue.pas[0];
    const k = pas.terrain.cases.findIndex((c) => c?.vue === 2);
    const neuf = { ...pas.terrain, cases: pas.terrain.cases.map((c, i) => (i === k ? { ...c!, vue: 1 as const } : c)) };
    const racine = document.createElement('div');
    poserLePas(racine, pas);
    const sol = racine.querySelector('svg.plateau-sol')!;
    const avant = new Set(sol.querySelectorAll('*'));
    poserLePas(racine, { ...pas, terrain: neuf });
    const temoin = document.createElement('div');
    poserLePas(temoin, { ...pas, terrain: neuf });
    expect(racine.querySelector('svg.plateau-sol'), 'le même sol').toBe(sol);
    const solTemoin = temoin.querySelector('svg.plateau-sol')!;
    const sansCle = (svg: Element) => svg.outerHTML.replace(/plateau-p\d+-/g, '');
    expect(sansCle(sol), 'le dessin du terrain neuf').toBe(sansCle(solTemoin));
    const ids = (svg: Element) => [...svg.querySelectorAll('[id]')].map((e) => e.id);
    expect(ids(sol).filter((id) => ids(solTemoin).includes(id)), 'deux plateaux de la page ne se prêtent ni motif ni filtre').toEqual([]);
    const apres = [...sol.querySelectorAll('*')];
    expect(apres.filter((e) => !avant.has(e)).length, 'quelques nœuds neufs').toBeGreaterThan(0);
    expect(apres.filter((e) => avant.has(e)).length / apres.length, 'presque tous gardés').toBeGreaterThan(0.9);
  });

  it('chaque figure pose toute la palette et ses ombres, à sa couleur ou `initial`, pour qu’aucune variable de la page n’y entre (#6433)', () => {
    poserLePas(conteneur, issue.pas[0]);
    const figures = [...conteneur.querySelectorAll<SVGGElement>('.pion .corps > g')];
    expect(figures).toHaveLength(pionsDu(issue.pas[0]).length);
    for (const g of figures) {
      for (const variable of SLOTS.flatMap((slot) => [`--${slot}`, `--${slot}-ombre`])) {
        expect(g.style.getPropertyValue(variable), variable).toMatch(/^(initial|#[0-9a-f]{6})$/);
      }
    }
  });

  it('chaque pas porte, par combattant de son plateau, ses marques durables, celles de ses États telles que le noyau les donne', () => {
    for (const p of issue.pas) {
      expect(Object.keys(p.marques).sort()).toEqual(p.plateau.map((c) => c.id).sort());
      for (const c of p.plateau) expect(p.marques[c.id].filter((m) => m.id.kind === 'etat').map((m) => m.id.id)).toEqual(c.etats.map((e) => e.id));
    }
  });

  it('le même pion change de figurine entre deux pas et garde sa jauge', () => {
    const racine = document.createElement('div');
    const pas = issue.pas[0];
    const c = pionsDu(pas).find((q) => q.camp === 'groupe' && q.portee)!;
    const portee = c.portee!;
    const avecArme = (id: 'epee' | 'arc'): Pas => ({
      ...pas,
      plateau: pas.plateau.map((q) => q.id === c.id ? { ...q, portee: {
        ...portee,
        portees: [
          { cle: { champ: 'apparence', id }, point: 'main', mains: 1, label: id },
          ...portee.portees.filter((p) => p.point !== 'main'),
        ],
      } } : q),
    });
    const pion = () => racine.querySelector<HTMLElement>(`.pion[data-id="${CSS.escape(c.id)}"]`)!;
    const epee = avecArme('epee');
    const arc = avecArme('arc');
    poserLePas(racine, epee);
    const el = pion();
    const svg = el.querySelector('svg.figurine')!;
    const jauge = el.querySelector('.pv-fig');

    poserLePas(racine, arc);
    const nouveauSvg = pion().querySelector('svg.figurine')!;
    expect(pion()).toBe(el);
    expect(el.querySelector('.pv-fig')).toBe(jauge);
    expect(nouveauSvg.outerHTML).not.toBe(svg.outerHTML);
    poserLePas(racine, arc);
    expect(pion().querySelector('svg.figurine')).toBe(nouveauSvg);
  });

  it('le pion porte l’enseigne du scénario, son compte dès deux, la perd avec lui (MyEdO/game#5215)', () => {
    const racine = document.createElement('div');
    const pas = issue.pas[0], [{ id }] = pionsDu(pas);
    const lire = (insigne: CombattantProjete['insigne']) => {
      poserLePas(racine, { ...pas, plateau: pas.plateau.map((q) => (q.id === id ? { ...q, insigne } : q)) });
      const el = racine.querySelector(`.pion[data-id="${CSS.escape(id)}"] > .insigne`);
      return el && [el.className, !!el.querySelector('svg'), el.querySelector('b')?.textContent ?? null];
    };
    expect(lire({ icone: 'objet/cristal', nombre: 2, meneur: null })).toEqual(['insigne', true, '2']);
    expect(lire({ icone: 'objet/couronne', nombre: 1, meneur: 'groupe' })).toEqual(['insigne mene-par-groupe', true, null]);
    expect(lire(null)).toBeNull();
  });

  it('un pion sorti de la rencontre est dessiné sorti et debout, un pion tombé est dessiné gisant (MyEdO/game#5203)', () => {
    const racine = document.createElement('div');
    const pas = issue.pas[0];
    const [sorti, tombe] = pionsDu(pas);
    poserLePas(racine, { ...pas, plateau: pas.plateau.map((c) => (
      c.id === sorti!.id ? { ...c, horsCombat: true, horsDAction: true, sorti: true } : c.id === tombe!.id ? { ...c, horsCombat: true, horsDAction: true, sorti: false } : c)) });
    const dessin = (id: string) => racine.querySelector(`.pion[data-id="${CSS.escape(id)}"]`)!.classList;
    expect([sorti!.id, tombe!.id].map((id) => [dessin(id).contains('sorti'), dessin(id).contains('gisant')])).toEqual([[true, false], [false, true]]);
  });

  it('un pion hors de combat sans être retiré du combat (Inconscient) puis sorti de la rencontre est dessiné gisant et couché, puis sorti, debout et plus gisant (MyEdO/game#5216)', () => {
    const racine = document.createElement('div');
    const pas = issue.pas[0];
    const [p] = pionsDu(pas);
    const avec = (sorti: boolean): Pas => {
      const plateau = pas.plateau.map((c) => (c.id === p!.id ? { ...c, horsCombat: sorti, horsDAction: true, sorti } : c));
      return { ...pas, plateau };
    };
    const dessin = () => racine.querySelector(`.pion[data-id="${CSS.escape(p!.id)}"]`)!.classList;
    const pose = () => ['gisant', 'couche', 'sorti'].map((k) => dessin().contains(k));
    poserLePas(racine, avec(false));
    const tombe = pose();
    poserLePas(racine, avec(true));
    expect([tombe, pose()]).toEqual([[true, true, false], [false, false, true]]);
  });

  it('au dernier pas, tout le camp vaincu est tombé (mort ou Inconscient) et dessiné gisant, ou sorti de la rencontre et dessiné sorti', () => {
    const dernier = issue.pas[issue.pas.length - 1];
    poserLePas(conteneur, dernier);
    const vaincus = dernier.plateau.filter((c) => (issue.issue === 'victoire' ? c.camp !== 'groupe' : c.camp === 'groupe'));
    expect(vaincus.length).toBeGreaterThan(0);
    for (const c of vaincus) {
      const pion = conteneur.querySelector(`.pion[data-id="${c.id}"]`)!;
      expect([gisant(c) !== c.sorti, pion.classList.contains('gisant'), pion.classList.contains('sorti')], c.id).toEqual([true, gisant(c), c.sorti]);
    }
  });
});

describe('l’ouverture du plateau de l’écran de combat (#6549)', () => {
  const E = ECHELLE_DES_FIGURINES;
  const pieds: [number, number][] = [[100, 200], [300, 260], [180, 230]];
  const emprise = { x: 100 - TW, y: 200 - TH - TETE, largeur: 200 + 2 * TW, hauteur: 60 + 2 * TH + TETE };
  const dans = (l: number, h: number) => ouvertureDuPlateau(pieds, { largeur: l, hauteur: h });

  it('l’emprise est la boîte des pieds, une case de marge autour et la tête d’une figurine au-dessus', () => {
    expect(dans(1000, 1000).emprise).toEqual(emprise);
  });

  it('l’échelle fait tenir l’emprise dans le champ, par son côté le plus serré', () => {
    expect(dans(emprise.largeur * (1.2 / E), emprise.hauteur * 3 / E).k).toBeCloseTo(1.2 / E);
    expect(dans(emprise.largeur * 3 / E, emprise.hauteur * (1.4 / E)).k).toBeCloseTo(1.4 / E);
  });

  it('elle ne descend pas sous la taille dessinée des figurines, ni ne monte au-delà de 1,8 fois', () => {
    expect([dans(10, 10).k, dans(1e6, 1e6).k]).toEqual([1 / E, 1.8 / E]);
  });
});

describe('la pose à l’échelle d’un dessin cadré (`poserALEchelle`, #6789)', () => {
  it('le cadre prend la taille de la fenêtre fois l’échelle, le contenu l’échelle et le coin de la fenêtre', () => {
    const cadre = document.createElement('div');
    const contenu = document.createElement('div');
    poserALEchelle(cadre, contenu, { x: -40, y: 12, largeur: 300, hauteur: 150 }, 1.5);
    expect([cadre.style.width, cadre.style.height, contenu.style.transform]).toEqual(['450px', '225px', 'scale(1.5) translate(40px, -12px)']);
  });
});

describe('l’écran de combat joue les effets d’un pas tels que le noyau les donne (`effetsDeLAppel`, #5784)', () => {
  const o = partieDuScenario('salle-et-reduit', 7, 'auto');
  const issue = jouerLeCombat(o, [o.lancement]);
  o.partie.fermer();
  const base = issue.pas[0];
  const [a, b] = pionsDu(base);
  type Effet = Pas['effets'][number];
  type DuCoup = Extract<Effet, { quoi: 'coup' }>;
  const pasAvec = (effets: Effet[]): Pas => ({ ...base, effets, coups: [] });
  const blessures = { genre: 'blessures', texte: '-4', couleur: '#ff5a5a', critique: false } as const;
  const coup = (o: Partial<DuCoup> = {}): DuCoup => ({ quoi: 'coup', de: a.id, vers: b.id, issue: 'touche', couleur: '#d8d8e0', depart: null, trajet: null, arrivee: null, flottants: [blessures], ...o });
  let ecran: HTMLElement;
  const ouvrir = (effets: Effet[]) => {
    ecran = document.createElement('section');
    document.body.append(ecran);
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue: { ...issue, pas: [pasAvec(effets), pasAvec([]), pasAvec([])] }, suite: '', fin: () => {}, gloser: () => {} });
  };
  const pion = (id: string) => ecran.querySelector<HTMLElement>(`.pion[data-id="${CSS.escape(id)}"]`)!;
  const repere = (id: string) => ecran.querySelector<HTMLElement>(`.repere[data-de="${CSS.escape(id)}"]`);
  const textes = (el: ParentNode | null) => [...el?.querySelectorAll('.flottant') ?? []].map((f) => f.textContent);

  poserLEcranDeJsdom();
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    fermerLeCombat();
    fermerLeCombat();
    ecran.remove();
    vi.useRealTimers();
  });

  it.each([[null, true], [null, false], ['invisible', true]] as const)('le dernier coup ne garde que son auteur déjà visible (inaperçu : %s, fuite : %s)', (inapercu, fuite) => {
    const auteur = { ...a, camp: 'ennemis' as const, inapercu }, cible = { ...b, camp: 'groupe' as const };
    const avant = { ...pasAvec([]), actif: a.id, plateau: [auteur, cible] };
    const sorti = { ...cible, sorti: fuite, horsCombat: true, horsDAction: true };
    const fin = { ...pasAvec([]), actif: null, plateau: [sorti], marques: { [b.id]: base.marques[b.id] } };
    const effet = coup({ de: null });
    const frappe: Pas = { ...fin, effets: [effet], coups: [{ de: a.id, vers: b.id, allie: false, genre: 'melee', touche: true, blessures: 4 }] };
    ecran = document.createElement('section');
    document.body.append(ecran);
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue: { ...issue, pas: [avant, frappe, fin] }, suite: '', fin: () => {}, gloser: () => {} });
    for (let i = 0; i < 500 && !pion(b.id).classList.contains('cible'); i++) vi.advanceTimersByTime(16);
    expect(pion(b.id).classList.contains('cible')).toBe(true);
    if (inapercu) expect(pion(a.id)).toBeNull();
    else expect(pion(a.id).classList.contains('en-vedette')).toBe(true);
    expect(frappe.plateau).toEqual([sorti]);
    expect(effet.de).toBeNull();
    expect(passer(ecran)).toBe(true);
    expect(pion(a.id)).toBeNull();
    expect(pion(b.id).classList.contains(fuite ? 'sorti' : 'gisant')).toBe(true);
  });

  it('le coup met sa cible au sol dès l’impact et les sorties suivantes la gardent couchée, sans coucher son voisin', () => {
    const sortis = [a, b].map((c) => ({ ...c, sorti: true, horsDAction: true, horsCombat: true }));
    const fin = { ...pasAvec([]), actif: null, plateau: sortis };
    const frappe = { ...fin, effets: [coup({ de: null, flottants: [blessures, { ...blessures, genre: 'horsDeCombat' as const }] })] };
    ecran = document.createElement('section');
    document.body.append(ecran);
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue: { ...issue, pas: [pasAvec([]), frappe, { ...fin }, fin] }, suite: '', fin: () => {}, gloser: () => {} });
    for (let i = 0; i < 500 && !pion(b.id).classList.contains('cible'); i++) vi.advanceTimersByTime(16);
    expect(pion(b.id).matches('.cible:not(.couche)')).toBe(true);
    for (let i = 0; i < 500 && !pion(b.id).classList.contains('gisant'); i++) vi.advanceTimersByTime(16);
    const poses = () => [pion(a.id).matches('.sorti:not(.couche)'), pion(b.id).matches('.gisant.couche:not(.sorti)')];
    expect(poses()).toEqual([true, true]);
    expect(passer(ecran)).toBe(true);
    expect(poses()).toEqual([true, true]);
    expect(sortis.every((c) => c.sorti)).toBe(true);
  });

  it.each([true, false])('une invocation entre au contact du sort, y compris si on passe (passer : %s)', (saut) => {
    const avant = { ...pasAvec([]), plateau: [a] };
    const appel = pasAvec([{ quoi: 'incantation', sort: 'cauteriser', de: a.id, vers: a.id, reussie: true, couleur: '#6fae6f', depart: null, arrivee: null, flottants: [] }]);
    appel.plateau = [a, { ...b, invoquePar: a.id }];
    ecran = document.createElement('section');
    document.body.append(ecran);
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue: { ...issue, pas: [avant, appel, { ...appel, effets: [] }] }, suite: '', fin: () => {}, gloser: () => {} });
    for (let i = 0; i < 500 && !pion(b.id); i++) vi.advanceTimersByTime(16);
    expect(pion(b.id).hidden).toBe(true);
    expect(pion(a.id).hidden).toBe(false);
    if (saut) expect(passer(ecran)).toBe(true);
    else for (let i = 0; i < 200 && pion(b.id).hidden; i++) vi.advanceTimersByTime(16);
    expect(pion(b.id).hidden).toBe(false);
  });

  it('ce qu’un coup fait à sa cible se montre à son arrivée, et ses textes montent l’un sous l’autre', () => {
    const tombee = { ...base, effets: [coup({ trajet: { projectile: 'fleche', dureeS: 0.9, hauteurM: 1 }, flottants: [blessures, { ...blessures, texte: 'hors de combat' }] })], coups: [], plateau: base.plateau.map((c) => (c.id === b.id ? { ...c, horsDAction: true, pb: [0, c.pb[1]] as typeof c.pb } : c)) };
    ecran = document.createElement('section');
    document.body.append(ecran);
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue: { ...issue, pas: [pasAvec([]), tombee, tombee] }, suite: '', fin: () => {}, gloser: () => {} });
    while (!pion(b.id).classList.contains('cible')) vi.advanceTimersToNextTimer();
    vi.advanceTimersByTime(850);
    expect([pion(b.id).classList.contains('gisant'), pion(b.id).querySelector<HTMLElement>('.pv-fig i')!.style.width]).not.toContain('0%');
    while (textes(repere(b.id)).length < 2) vi.advanceTimersToNextTimer();
    expect([pion(b.id).classList.contains('gisant'), pion(b.id).querySelector<HTMLElement>('.pv-fig i')!.style.width]).toEqual([true, '0%']);
    expect([...repere(b.id)!.querySelectorAll<HTMLElement>('.flottant')].map((f) => f.dataset.rang)).toEqual(['0', '1']);
  });

  it('la jauge de qui prend deux coups dans le pas en perd un à la fois', () => {
    const coups = [2, 3].map((pris) => ({ de: a.id, vers: b.id, allie: false, genre: 'melee' as const, touche: true, blessures: pris }));
    const frappe = { ...base, effets: [coup({ flottants: [{ ...blessures, texte: '-2' }] }), coup({ flottants: [{ ...blessures, texte: '-3' }] })], coups, plateau: base.plateau.map((c) => (c.id === b.id ? { ...c, pb: [5, 10] as [number, number] } : c)) };
    const avant = { ...pasAvec([]), plateau: base.plateau.map((c) => (c.id === b.id ? { ...c, pb: [10, 10] as [number, number] } : c)) };
    ecran = document.createElement('section');
    document.body.append(ecran);
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue: { ...issue, pas: [avant, frappe, frappe] }, suite: '', fin: () => {}, gloser: () => {} });
    const vues = new Set<string>(), jauge = pion(b.id).querySelector<HTMLElement>('.pv-fig i')!;
    for (let i = 0; i < 400; i++) { vues.add(jauge.style.width); vi.advanceTimersByTime(16); }
    expect([...vues]).toEqual(['100%', '80%', '50%']);
  });

  it('l’écran recadre son plateau quand la fenêtre change de taille, sans que le projet qui l’ouvre s’en charge (#6603)', () => {
    ouvrir([]);
    const cadre = ecran.querySelector<HTMLElement>('.plateau-cadre')!;
    const cadrage = [cadre.style.width, cadre.style.height];
    cadre.style.width = cadre.style.height = '';
    dispatchEvent(new Event('resize'));
    expect([cadre.style.width, cadre.style.height]).toEqual(cadrage);
    expect(cadrage.every((v) => /^\d+(\.\d+)?px$/.test(v)), cadrage.join(' × ')).toBe(true);
  });

  it('la molette rapproche et éloigne le plateau d’un cran du joueur, que le recadrage garde, jusqu’à sa borne ; un combat neuf s’ouvre sans cran (#6549)', () => {
    ouvrir([]);
    const E = ECHELLE_DES_FIGURINES;
    const k = () => Number(ecran.querySelector<HTMLElement>('.plateau-cadre')!.style.getPropertyValue('--k')) * E;
    const presser = (pas: string) => ecran.querySelector('.champ-de-bataille')!.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 * Number(pas), cancelable: true }));
    expect(k(), 'jsdom ne donne aucune taille au champ : l’ouverture est la taille dessinée').toBeCloseTo(1);
    presser('1');
    expect(k()).toBeCloseTo(1.25);
    dispatchEvent(new Event('resize'));
    expect(k(), 'le recadrage garde le cran').toBeCloseTo(1.25);
    presser('1');
    presser('1');
    expect(k()).toBeCloseTo(1.8);
    for (let n = 0; n < 5; n++) presser('-1');
    expect(k()).toBeCloseTo(0.62);
    fermerLeCombat();
    fermerLeCombat();
    ecran.remove();
    ouvrir([]);
    expect(k()).toBeCloseTo(1);
  });

  it('une flèche au bord du champ montre chaque but au sol qu’il ne montre pas, à la teinte de qui le tient, et y mène la vue (MyEdO/game#5215)', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
    const vers = vi.spyOn(Element.prototype, 'scrollTo').mockImplementation(() => {});
    const but = (cases: [number, number, number][], nom: string, camp: 'groupe' | null = null) => ({ cases, camp, banniere: null, nom, objets: [] });
    const terrain = { ...base.terrain, buts: [but([[...b.pos!]], 'Ici'), but([[b.pos![0] < base.terrain.w / 2 ? base.terrain.w - 1 : 0, b.pos![1], 0]], 'Le coffre', 'groupe')] };
    ecran = document.createElement('section');
    document.body.append(ecran);
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue: { ...issue, pas: [{ ...base, terrain }] }, suite: '', fin: () => {}, gloser: () => {} });
    const fleches = () => [...ecran.querySelectorAll<HTMLElement>('.fleche-du-repere')];
    const champ = ecran.querySelector<HTMLElement>('.champ-de-bataille')!;
    expect(fleches().filter((f) => f.dataset.bulle === 'Le coffre').map((f) => f.dataset.camp)).toEqual(['groupe']);
    fleches().find((f) => f.dataset.bulle === 'Le coffre')!.click();
    const [arrivee] = vers.mock.lastCall as unknown as [{ left: number; top: number }];
    [champ.scrollLeft, champ.scrollTop] = [arrivee.left, arrivee.top];
    champ.dispatchEvent(new Event('scroll'));
    expect(fleches().map((f) => f.dataset.bulle)).toEqual(['Ici']);
  });

  it('à chaque cran, le calque des effets et celui des marques se repeignent à la finesse de l’échelle neuve (#6549)', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    onTestFinished(() => void vi.stubGlobal('matchMedia', () => ({ matches: true })));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(toileEnregistree().ctx as never);
    const visuel = Object.keys(MARQUES)[0] as NomDeMarque;
    const marque = { id: { kind: 'etat' as const, id: 'sonne' }, valeur: 1, perte: null, couleur: '#123456', visuel, famille: null, son: null, couche: false };
    const geste: Effet = { quoi: 'geste', de: a.id, entite: { kind: 'action', id: 'attaque' }, couleur: '#c0392b', rendu: { visuel: 'fureur', son: null }, cause: null, vers: null };
    ecran = document.createElement('section');
    document.body.append(ecran);
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue: { ...issue, pas: [{ ...pasAvec([geste]), marques: { ...base.marques, [b.id]: [marque] } }, pasAvec([])] }, suite: '', fin: () => {}, gloser: () => {} });
    vi.advanceTimersByTime(LE_CHAMP_SE_POSE_MS + 400);
    const { cadrage } = poserLePas(document.createElement('div'), base);
    const k = () => Number(ecran.querySelector<HTMLElement>('.plateau-cadre')!.style.getPropertyValue('--k'));
    const finesse = () => Math.min(4096 / cadrage.largeur, k() * Math.min(2, window.devicePixelRatio || 1));
    /** Chaque calque posé : sa largeur en pixels de toile, et celle que sa boîte demande à la finesse de l’échelle. */
    const calques = () => [...ecran.querySelectorAll<HTMLCanvasElement>('.calque-d-effets')].map((t) => [t.width, Math.ceil(parseFloat(t.style.width) * finesse())]);
    const effets = () => ecran.querySelector('.plateau > .calque-d-effets');
    const marques = () => pion(b.id).querySelector('.calque-d-effets');
    expect([effets(), marques()].every(Boolean), 'un calque d’effets et un calque de marques').toBe(true);
    const avant = calques();
    ecran.querySelector('.champ-de-bataille')!.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, cancelable: true }));
    const apres = calques();
    expect(apres.map(([w]) => w), 'les toiles ont changé de finesse').not.toEqual(avant.map(([w]) => w));
    for (const [w, attendue] of apres) expect(w).toBe(attendue);
  });

  it('un flottant porté par une case monte de la place d’un pion sur cette case, et s’en va avec son repère', () => {
    ouvrir([{ quoi: 'flottant', sur: null, case: { x: b.pos![0], y: b.pos![1], z: 0 }, flottant: { genre: 'rate', texte: 'Dévie', couleur: '#b8b8c0', critique: false } }]);
    vi.advanceTimersByTime(10);
    const repere = ecran.querySelector<HTMLElement>('.repere')!;
    expect([textes(repere), repere.style.left, repere.style.top]).toEqual([['Dévie'], pion(b.id).style.left, pion(b.id).style.top]);
    vi.advanceTimersByTime(2000);
    expect(ecran.querySelector('.repere')).toBeNull();
  });

  it('chaque pion montre les marques de ses États que le pas lui donne, et les perd avec elles', () => {
    const marque = { id: { kind: 'etat' as const, id: 'sonne' }, valeur: 2, perte: null, couleur: '#123456', visuel: null, famille: null, son: null, couche: false };
    ecran = document.createElement('section');
    document.body.append(ecran);
    const marques = { ...base.marques, [b.id]: [marque] };
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue: { ...issue, pas: [{ ...pasAvec([]), marques }, pasAvec([])] }, suite: '', fin: () => {}, gloser: () => {} });
    const noms = (id: string) => [...pion(id).querySelectorAll<HTMLElement>('.marque-d-etat')].map((n) => [n.textContent, n.style.color]);
    expect(noms(b.id)).toEqual([[texteDeLaMarque(marque), 'rgb(18, 52, 86)']]);
    expect(noms(a.id)).toEqual(base.marques[a.id].map((m) => [texteDeLaMarque(m), expect.any(String)]));
    vi.runAllTimers();
    expect(noms(b.id)).toEqual(base.marques[b.id].map((m) => [texteDeLaMarque(m), expect.any(String)]));
  });

  it('un pion en jeu qui porte un État couchant (`MarqueDEtat.couche`) se couche sans tomber (ni gisant, ni éteint), ses marques sur sa tête couchée, et se relève quand il le perd', () => {
    const marque = { id: { kind: 'etat' as const, id: 'a-terre' }, valeur: 1, perte: null, couleur: '#123456', visuel: null, famille: null, son: null, couche: true };
    ecran = document.createElement('section');
    document.body.append(ecran);
    const avec = (couche: boolean) => ({ ...pasAvec([]), marques: { ...base.marques, [b.id]: [{ ...marque, couche }] } });
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue: { ...issue, pas: [avec(true), avec(false)] }, suite: '', fin: () => {}, gloser: () => {} });
    const pose = () => [pion(b.id).classList.contains('couche'), pion(b.id).classList.contains('gisant')];
    const tete = () => { const el = pion(b.id).querySelector<HTMLElement>('.marques-d-etat')!; return [parseFloat(el.style.left), parseFloat(el.style.top)]; };
    expect(pose()).toEqual([true, false]);
    const couchee = tete();
    vi.runAllTimers();
    expect(pose()).toEqual([false, false]);
    expect(tete(), 'ses marques suivent sa tête couchée, puis relevée').not.toEqual(couchee);
  });

  it('le pion que sa projection dit hors de combat (`horsDAction`) est éteint et gisant ; celui que seul un État couchant met au sol est couché sans s’éteindre (#5866)', () => {
    const marque = { id: { kind: 'etat' as const, id: 'a-terre' }, valeur: 1, perte: null, couleur: '#123456', visuel: null, famille: null, son: null, couche: true };
    const pas = { ...pasAvec([]), marques: { ...base.marques, [a.id]: [marque] }, plateau: base.plateau.map((c) => (c.id === b.id ? { ...c, horsDAction: true } : c)) };
    ecran = document.createElement('section');
    document.body.append(ecran);
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue: { ...issue, pas: [pas] }, suite: '', fin: () => {}, gloser: () => {} });
    const pose = (c: typeof a) => [pion(c.id).classList.contains('couche'), pion(c.id).classList.contains('gisant')];
    expect([pose(b), pose(a)]).toEqual([[true, true], [true, false]]);
  });

  it('un pion gisant, héros comme ennemi, porte les marques de ses États sur sa tête couchée comme sa figure (`--gisant`)', () => {
    const marque = { id: { kind: 'etat' as const, id: 'sonne' }, valeur: 1, perte: null, couleur: '#123456', visuel: null, famille: null, son: null, couche: false };
    const tombes = [pionsDu(base).find((c) => c.camp === 'groupe')!, pionsDu(base).find((c) => c.camp !== 'groupe')!];
    const marques = { ...base.marques, ...Object.fromEntries(tombes.map((c) => [c.id, [marque]])) };
    const couches = { ...pasAvec([]), marques, plateau: base.plateau.map((c) => (tombes.includes(c) ? { ...c, horsCombat: true, horsDAction: true, sorti: false } : c)) };
    ecran = document.createElement('section');
    document.body.append(ecran);
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue: { ...issue, pas: [{ ...pasAvec([]), marques }, couches] }, suite: '', fin: () => {}, gloser: () => {} });
    const pile = (id: string) => {
      const el = pion(id).querySelector<HTMLElement>('.marques-d-etat')!;
      return [parseFloat(el.style.left), parseFloat(el.style.top)];
    };
    const debout = tombes.map((c) => pile(c.id));
    vi.runAllTimers();
    /** Le haut de la pile, au-dessus de la tête couchée. */
    const ecarts = tombes.map((c, i) => {
      expect(pion(c.id).classList.contains('gisant'), c.id).toBe(true);
      const [tx, ty, angle] = (pion(c.id).style.getPropertyValue('--gisant').match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      const a = (angle * Math.PI) / 180;
      const [x, y] = teteDeLaFigurine(c, c.camp);
      const [dx, tete] = [x * Math.cos(a) - y * Math.sin(a) + tx - x, PIED_DU_PION[1] + x * Math.sin(a) + y * Math.cos(a) + ty];
      const [l, t] = pile(c.id);
      expect(l - debout[i][0], `${c.camp} ${c.id}`).toBeCloseTo(dx, 3);
      expect(t, `${c.camp} ${c.id}`).toBeLessThan(tete);
      return tete - t;
    });
    expect(ecarts[0]).toBeCloseTo(ecarts[1], 3);
  });

  it('« Passer » pendant un coup ne laisse aucune cible marquée', () => {
    ouvrir([coup()]);
    vi.advanceTimersByTime(20);
    expect(pion(b.id).classList.contains('cible'), 'la cible est marquée pendant le coup').toBe(true);
    expect(passer(ecran), '« Passer » au chrome').toBe(true);
    expect(ecran.querySelectorAll('.pion.cible')).toHaveLength(0);
  });

  it('« Passer » pose une seule fois le dernier pas, son journal celui de chaque pas sauté (#5742)', () => {
    const journal = () => [...ecran.querySelectorAll('.chrome-du-combat #journal p')].map((p) => p.textContent);
    const ouvrirLaFile = () => {
      ecran = document.createElement('section');
      document.body.append(ecran);
      ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue, suite: '', fin: () => {}, gloser: () => {} });
    };
    ouvrirLaFile();
    vi.runAllTimers();
    const lu = journal();
    fermerLeCombat();
    ecran.remove();
    ouvrirLaFile();
    expect(issue.pas.length).toBeGreaterThan(2);
    const poses = new MutationObserver(() => {});
    poses.observe(ecran.querySelector('.chrome-du-combat')!, { childList: true });
    expect(passer(ecran), '« Passer » au chrome').toBe(true);
    expect(poses.takeRecords().filter((m) => m.addedNodes.length)).toHaveLength(1);
    poses.disconnect();
    expect(journal()).toEqual(lu);
  });

  it('un coup dont l’attaquant est hors de vue (`de: null`) joue son arrivée sur la cible, qui réagit sans direction', () => {
    const animations = vi.spyOn(HTMLElement.prototype, 'getAnimations').mockReturnValue(['frappe', 'frappe-au-sol'].map((animationName) => ({ animationName, finished: new Promise(() => {}) }) as unknown as Animation));
    ouvrir([coup({ de: null, flottants: [{ ...blessures, critique: true }] })]);
    vi.advanceTimersByTime(1000);
    const cible = pion(b.id);
    expect([cible.classList.contains('frappe'), cible.style.getPropertyValue('--ux'), cible.style.getPropertyValue('--uy'), textes(repere(b.id))]).toEqual([true, '0', '0', ['-4']]);
    expect(repere(b.id)!.querySelector('.flottant')!.classList.contains('critique')).toBe(true);
    animations.mockRestore();
  });

  it('un déplacement à traînée la peint le long de ses cases, de pied en pied (#5871)', () => {
    const trainee = vi.spyOn(TRAINEES, 'glissade');
    const [x, y] = b.pos!;
    const cases = [{ x, y, z: 0, metres: 0 }, { x: x + 1, y, z: 0, metres: 2 }];
    ouvrir([{ quoi: 'deplacement', qui: b.id, cases, allure: 'repousse', trainee: { visuel: 'glissade', son: null, couleur: '#5e4d3c' }, emportePar: null }]);
    vi.advanceTimersByTime(1000);
    const plateau = poserLePas(document.createElement('div'), base);
    expect(trainee.mock.calls.map(([chemin, o]) => [chemin, o.couleur])).toEqual([[cases.map((c) => plateau.centre(c.x, c.y, 1, c.z ?? 0)), '#5e4d3c']]);
    trainee.mockRestore();
  });

  it('un geste peint sur son auteur sa vignette, qui porte le nom de son entité, et l’impact de son rendu, dans le créneau qu’il prend (#5876)', () => {
    // Sans mouvement réduit : la vignette se pose sur le calque, qui la peint.
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    onTestFinished(() => void vi.stubGlobal('matchMedia', () => ({ matches: true })));
    const toile = toileEnregistree();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(toile.ctx as never);
    const fureur = vi.spyOn(VISUELS, 'fureur');
    const geste: Effet = { quoi: 'geste', de: a.id, entite: { kind: 'action', id: 'charge' }, couleur: '#c0392b', rendu: { visuel: 'fureur', son: null }, cause: null, vers: null };
    ouvrir([geste]);
    vi.advanceTimersByTime(LE_CHAMP_SE_POSE_MS + 400);
    const plateau = poserLePas(document.createElement('div'), base);
    expect(toile.appels.filter((x) => x.startsWith('fillText(')).map((x) => x.split(',')[0]), 'la vignette porte le nom de l’entité')
      .toContain(`fillText(${libelleDeLaSource({ entite: geste.entite })}`);
    expect(fureur.mock.calls.map(([x, y, o]) => [x, y, o.couleur])).toEqual([[...plateau.centre(a.pos![0], a.pos![1], 1, a.pos![2]), '#c0392b']]);
    expect(dureeDesEffets([geste])).toBeGreaterThan(0);
    fureur.mockRestore();
  });

  it('un trait vertical quitte la main au sommet de la canalisation, quelle que soit la taille de sa cible', () => {
    const canalise = vi.spyOn(VISUELS, 'canalisation'), vol = vi.spyOn(PROJECTILES, 'trait-magique');
    const main = vi.spyOn(figurants, 'tirer').mockReturnValue([18, -67]);
    const tir = coup({ depart: { visuel: 'canalisation', son: null }, trajet: { projectile: 'trait-magique', dureeS: 0.6, hauteurM: 0 } });
    const pas: Pas = { ...pasAvec([tir]), plateau: base.plateau.map((c) => (c.id === a.id ? { ...c, pos: [2, 1, 0] } : c.id === b.id ? { ...c, pos: [3, 2, 0], empreinte: 2 } : c)) };
    ecran = document.createElement('section');
    document.body.append(ecran);
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue: { ...issue, pas: [pas, pasAvec([])] }, suite: '', fin: () => {}, gloser: () => {} });
    const de = pion(a.id), vers = pion(b.id), [x, y] = piedDe(de);
    expect(piedDe(vers)[0]).toBe(x);
    expect(echelleDe(de)).not.toBe(echelleDe(vers));
    const origine = [x + 18 * echelleDe(de), y - 67 * echelleDe(de)];
    expect(canalise.mock.calls[0][2]).toMatchObject({ echelle: aLaMesure(echelleDe(de)), vers: origine });
    expect(vol.mock.calls[0][0]).toEqual(origine);
    expect(vol.mock.calls[0][1]).toEqual([x, piedDe(vers)[1] - coeurDe(vers) * echelleDe(vers)]);
    main.mockRestore(); vol.mockRestore(); canalise.mockRestore();
  });

  it('l’éclat lancé sur soi relie la main aux runes, celui sur une autre cible reste un impact', () => {
    ouvrir([]);
    const main = vi.spyOn(figurants, 'tirer').mockReturnValue([18, -67]), lumiere = vi.spyOn(VISUELS, 'eclat-magique');
    const de = pion(a.id), [x, y] = piedDe(de);
    for (const vers of [a.id, b.id]) jouerLesEffets([{ quoi: 'incantation', sort: 'cauteriser', de: a.id, vers, reussie: true, couleur: '#a77bd6', depart: null, arrivee: { visuel: 'eclat-magique', son: null }, flottants: [] }]);
    expect(lumiere.mock.calls.map(([, , options]) => options.vers)).toEqual([[x + 18 * echelleDe(de), y - 67 * echelleDe(de)], undefined]);
    main.mockRestore(); lumiere.mockRestore();
  });

  it('une incantation ratée joue la dissipation à l’échelle de son auteur sans geste de projection', () => {
    ouvrir([]);
    const de = pion(a.id), rate = vi.spyOn(VISUELS, 'dissipation'), geste = vi.spyOn(figurants, 'tirer');
    de.style.setProperty('--s', '1.3');
    jouerLesEffets([{ quoi: 'incantation', sort: 'cauteriser', de: a.id, vers: a.id, reussie: false, couleur: '#a77bd6', depart: { visuel: 'dissipation', son: null }, arrivee: null, flottants: [] }]);
    expect(rate.mock.calls[0][2].echelle).toBe(aLaMesure(echelleDe(de)));
    expect(geste.mock.calls[0][5]).toBe(false);
    geste.mockRestore(); rate.mockRestore();
  });

  it('une zone en chaîne reprend la main pour la cible lointaine puis rebondit du cœur de celle-ci', () => {
    const vol = vi.spyOn(PROJECTILES, 'trait-magique'), geste = vi.spyOn(figurants, 'tirer').mockReturnValue([23, -61]);
    const trajet = { projectile: 'trait-magique', dureeS: 0.2, hauteurM: 0 } as const, nappe = { visuel: 'poing-de-la-waaagh', son: null } as const;
    const sur = (vers: string) => coup({ vers, trajet: { ...trajet, dureeS: 1 }, arrivee: nappe });
    ouvrir([{ quoi: 'zone', de: a.id, centre: { x: 2, y: 1, z: 0 }, cases: [], couleur: '#a77bd6', trajet, depart: null, nappe }, sur(b.id), sur(pionsDu(base)[2].id)]);
    const de = pion(a.id), premiere = pion(b.id), [x, y] = piedDe(de);
    const origine = [x + 23 * echelleDe(de), y - 61 * echelleDe(de)], [px, py] = piedDe(premiere);
    const coeur = [px, py - coeurDe(premiere) * echelleDe(premiere)];
    vi.advanceTimersByTime(4500);
    expect(vol.mock.calls).toHaveLength(3);
    expect(vol.mock.calls.map(([de]) => de)).toEqual([origine, coeur, origine]);
    expect(vol.mock.calls[2][1]).toEqual(coeur);
    geste.mockRestore(); vol.mockRestore();
  });

  it.each([0.1, 1.5])('un coup tiré arrive au bout du vol que le noyau donne (%s s), et son pas lui en laisse le temps', (dureeS) => {
    const tir = coup({ trajet: { projectile: 'fleche', dureeS, hauteurM: 0 } });
    ouvrir([tir]);
    vi.advanceTimersByTime(avantLeTir(pion(a.id)) + dureeS * 1000 - 1);
    expect(textes(repere(b.id))).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(textes(repere(b.id))).toEqual(['-4']);
    expect(dureeDesEffets([tir])).toBeGreaterThan(dureeS * 1000);
  });

  it('un coup porté hors du champ y amène sa cible avant d’arriver, et l’y garde tant que ses effets jouent (MyEdO/game#7797)', () => {
    const CHAMP = 300;
    for (const cote of ['clientWidth', 'clientHeight'] as const) vi.spyOn(Element.prototype, cote, 'get').mockReturnValue(CHAMP);
    const auChamp = (id: string) => piedAuChamp(ecran, id).every((v) => v >= 0 && v <= CHAMP);
    const tir = coup({ trajet: { projectile: 'fleche', dureeS: 0.5, hauteurM: 0 } });
    const loin = (p: Pas): Pas => ({ ...p, actif: a.id, plateau: p.plateau.map((c) => (c.id === b.id ? { ...c, pos: [a.pos![0] + 12, a.pos![1], a.pos![2]] } : c)) });
    ecran = document.createElement('section');
    document.body.append(ecran);
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue: { ...issue, pas: [pasAvec([]), pasAvec([tir]), pasAvec([])].map(loin) }, suite: '', fin: () => {}, gloser: () => {} });
    expect([auChamp(a.id), auChamp(b.id)], 'à l’ouverture').toEqual([true, false]);
    while (!textes(repere(b.id)).length) vi.advanceTimersToNextTimer();
    expect(auChamp(b.id), 'à l’impact').toBe(true);
    while (textes(repere(b.id)).length) {
      expect(auChamp(b.id), 'tant que le flottant monte').toBe(true);
      vi.advanceTimersToNextTimer();
    }
  });
});

describe('l’écran de combat tient tous ses minuteurs et les annule ensemble (MyEdO/game#5850)', () => {
  const o = partieDuScenario('salle-et-reduit', 7, 'auto');
  const issue = jouerLeCombat(o, [o.lancement]);
  o.partie.fermer();
  const fin = vi.fn();
  const projet: CombatDuProjet = { vie: VIE_DE_LA_PAGE, issue, suite: '', fin };
  /** Ouvre l'écran de combat et le joue jusqu’au premier pas qui anime des coups ou des États : des minuteurs en vol en plus de
   *  celui du pas suivant. */
  const ouvrirEnPleineAnimation = (ecran: HTMLElement) => {
    ouvrirLeCombat(ecran, projet);
    while (vi.getTimerCount() === 1) vi.advanceTimersToNextTimer();
  };
  poserLEcranDeJsdom();
  afterEach(() => vi.useRealTimers());

  it('« Passer » au milieu des animations n’en laisse aucun ; fermé à son issue, l’écran de combat n’en laisse aucun', () => {
    vi.useFakeTimers();
    const ecran = document.createElement('div');
    ouvrirEnPleineAnimation(ecran);
    expect(vi.getTimerCount(), 'des animations en vol').toBeGreaterThan(1);
    fermerLeCombat();
    expect([vi.getTimerCount(), !!ecran.querySelector(GESTE_DU_RECIT), ecran.querySelectorAll('.flottant, .repere, .cible').length]).toEqual([0, true, 0]);
    fermerLeCombat();
    expect([vi.getTimerCount(), combatOuvert(), ecran.hidden, fin.mock.calls.length]).toEqual([0, false, true, 1]);
  });

  it('un défilement du champ encore à dire quand la scène finit ne lit plus cette scène (MyEdO/game#7875)', () => {
    vi.useFakeTimers();
    const ecran = document.createElement('div'), vie = new AbortController(), erreurs: string[] = [];
    const relever = (ev: ErrorEvent) => { erreurs.push(ev.message); ev.preventDefault(); };
    addEventListener('error', relever);
    ouvrirLeCombat(ecran, { ...projet, vie: vie.signal });
    const champ = ecran.querySelector('.champ-de-bataille')!;
    vie.abort();
    champ.dispatchEvent(new Event('scroll'));
    removeEventListener('error', relever);
    expect(erreurs).toEqual([]);
  });

  it.each([
    ['victoire', 'fenetre.victoire', 'La route est libre.'],
    ['defaite', 'fenetre.defaite', 'Le groupe se replie.'],
    ['impasse', 'ecran.issue.impasse', ''],
  ] as const)('%s : l’issue figée se pose en grande scène, son titre et sa suite, et son geste la ferme', (genre, cle, suite) => {
    vi.useFakeTimers();
    const ecran = document.body.appendChild(document.createElement('div'));
    const rendue = vi.fn();
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue: { ...issue, issue: genre }, suite, fin: rendue });
    fermerLeCombat();
    const recit = ecran.querySelector<HTMLElement>('.gs-recit')!;
    expect([recit.querySelector('h1')!.textContent === t(cle), recit.querySelector('header p')?.textContent ?? '', recit.classList.contains('victoire')],
      'le titre, la suite, la gravure de la victoire').toEqual([true, suite, genre === 'victoire']);
    expect(ecran.querySelector('.combat-ecran')!.classList.contains('recit-pose'), 'l’écran dit le récit posé (`pions.css`)').toBe(true);
    const geste = recit.querySelector<HTMLElement>(GESTE_DU_RECIT)!;
    expect([JSON.parse(geste.dataset.jeu!), document.activeElement === geste], 'le geste en focus, qui finit le combat').toEqual([{ finDuCombat: true }, true]);
    cliquer(geste);
    expect([rendue.mock.calls.length, ecran.hidden, combatOuvert()]).toEqual([1, true, false]);
    expect(ecran.querySelector('.coin-de-partie'), 'le rond du menu part avec l’écran').toBeNull();
  });

  it('rouvert par-dessus un écran de combat en vol, il ne garde que les minuteurs de l’écran neuf', () => {
    vi.useFakeTimers();
    const ecran = document.createElement('div');
    ouvrirLeCombat(ecran, projet);
    const neuf = vi.getTimerCount();
    ouvrirEnPleineAnimation(ecran);
    ouvrirLeCombat(ecran, projet);
    expect(vi.getTimerCount()).toBe(neuf);
    fermerLeCombat();
    fermerLeCombat();
    expect([vi.getTimerCount(), combatOuvert()]).toEqual([0, false]);
  });

  it('un combat dont l’écran a quitté le document ne tient plus ni la main ni le clavier : la page qui le remplace les reprend', () => {
    vi.useFakeTimers();
    const ecran = document.body.appendChild(document.createElement('div'));
    ouvrirLeCombat(ecran, projet);
    const tenu = combatOuvert(), echap = () => { dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return !ecran.querySelector<HTMLElement>('.pause')!.hidden; };
    expect([echap(), echap()], 'Échap ouvre la pause, puis la referme').toEqual([true, false]);
    ecran.remove();
    expect([tenu, combatOuvert(), echap()]).toEqual([true, false, false]);
  });
});

describe('l’écran de combat joue les sons de ses effets et de ses marques, au rythme de ses pas (#5792)', () => {
  const o = partieDuScenario('salle-et-reduit', 7, 'auto');
  const issue = jouerLeCombat(o, [o.lancement]);
  o.partie.fermer();
  const base = issue.pas[0];
  const [a, b] = pionsDu(base);
  type Effet = Pas['effets'][number];
  const son = (id: string): Son => ({ id, fichiers: [`${id}.ogg`], volume: 0.5, canal: 'effets' });
  const phase = (id: string) => ({ visuel: null, son: son(id) });
  const sansMarque: Pas['marques'] = tableTotale(Object.keys(base.marques), () => []);
  const pasAvec = (effets: Effet[], marques: Pas['marques'] = sansMarque): Pas => ({ ...base, effets, marques, coups: [] });
  let ecran: HTMLElement;
  let audio: ReturnType<typeof audioEnregistre>;
  const ouvrir = (pas: Pas[], stockage: CombatDuProjet['stockage'] = null) => {
    ecran = document.createElement('section');
    document.body.append(ecran);
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue: { ...issue, pas }, suite: '', fin: () => {}, gloser: () => {}, stockage });
  };
  /** Les sons demandés, par leur fichier, et s'ils jouent encore. */
  const lus = () => audio.lus.map((l) => [l.src.split('/').pop(), l.joue]);

  poserLEcranDeJsdom();
  beforeEach(() => {
    vi.useFakeTimers();
    reglerUnePreference(null, 'son-coupe', false);
    reglerUnePreference(null, 'volume-effets', 1);
    reglerUnePreference(null, 'combat-vitesse', '1');
    audio = audioEnregistre();
  });
  afterEach(() => {
    fermerLeCombat();
    fermerLeCombat();
    ecran.remove();
    vi.useRealTimers();
    audio.restaurer();
  });

  it('un coup joue le son de son départ à son départ et celui de son arrivée au contact, au gain du joueur', () => {
    ouvrir([pasAvec([{ quoi: 'coup', de: a.id, vers: b.id, issue: 'touche', couleur: '#d8d8e0', depart: phase('depart'), trajet: null, arrivee: phase('arrivee'), flottants: [] }]), pasAvec([]), pasAvec([])]);
    vi.advanceTimersByTime((estJoue(ecran.querySelector(`.pion[data-id="${CSS.escape(a.id)}"]`)) ? AVANT_LE_CHOC_MS : 300) - 1);
    expect(lus()).toEqual([['depart.ogg', true]]);
    vi.advanceTimersByTime(1);
    expect(lus()).toEqual([['depart.ogg', true], ['arrivee.ogg', true]]);
    expect(audio.lus.map((l) => l.volume)).toEqual([0.5, 0.5]);
  });

  it.each<[string, () => Effet, string[]]>([
    ['une incantation', () => ({ quoi: 'incantation', sort: 'cauteriser', de: a.id, vers: b.id, reussie: true, couleur: '#fff', depart: phase('depart'), arrivee: phase('arrivee'), flottants: [] }), ['depart', 'arrivee']],
    ['une zone', () => ({ quoi: 'zone', de: a.id, centre: { x: b.pos![0], y: b.pos![1], z: 0 }, cases: [], couleur: '#fff', depart: phase('depart'), trajet: null, nappe: phase('arrivee') }), ['depart', 'arrivee']],
    ['un geste', () => ({ quoi: 'geste', de: a.id, entite: { kind: 'action', id: 'saut' }, couleur: '#fff', rendu: phase('depart'), cause: null, vers: null }), ['depart']],
    ['un déplacement', () => ({ quoi: 'deplacement', qui: a.id, cases: [], allure: null, trainee: { visuel: null, son: son('depart'), couleur: '#fff' }, emportePar: null }), ['depart']],
  ])('%s joue le son de chacune de ses phases', (_nom, effet, attendus) => {
    ouvrir([pasAvec([effet()]), pasAvec([]), pasAvec([])]);
    vi.advanceTimersByTime(1000 + avantLeTir(ecran.querySelector(`.pion[data-id="${CSS.escape(a.id)}"]`)));
    expect(lus()).toEqual(attendus.map((id) => [`${id}.ogg`, true]));
  });

  it('un son joue `fois` fois à `ecartS` d’écart, au temps de l’écran de combat : deux fois plus serrés à ×2', () => {
    ouvrir([pasAvec([]), pasAvec([{ quoi: 'son', son: son('pas'), fois: 3, ecartS: 0.2 }]), pasAvec([])]);
    cliquer(ouvrirLesOptions(ecran).querySelector('[data-id="preference/combat-vitesse/2"]')!);
    fermerLesOptions(ecran);
    const instants: number[] = [];
    for (let ms = 1; ms <= 1000; ms++) {
      vi.advanceTimersByTime(1);
      while (instants.length < lus().length) instants.push(ms);
    }
    // Au minuteur près : un délai nul part à la milliseconde suivante.
    expect(instants.slice(1).map((t, n) => Math.round((t - instants[n]) / 10) * 10)).toEqual([100, 100]);
    expect(lus()).toEqual([['pas.ogg', true], ['pas.ogg', true], ['pas.ogg', true]]);
  });

  it('le son d’une marque joue en boucle tant qu’elle dure, et s’arrête quand son porteur la perd', () => {
    const marque = { id: { kind: 'etat' as const, id: 'en-flammes' }, valeur: 1, perte: null, couleur: '#ff6a2a', visuel: null, famille: null, son: son('crepitement'), couche: false };
    ouvrir([pasAvec([], { ...sansMarque, [b.id]: [marque] }), { ...pasAvec([], { ...sansMarque, [b.id]: [marque] }), actif: b.id }, pasAvec([]), pasAvec([])]);
    expect([audio.lus.map((l) => l.loop), lus()]).toEqual([[true], [['crepitement.ogg', true]]]);
    const UN_PAS_VIDE_MS = 160;
    vi.advanceTimersByTime(UN_PAS_VIDE_MS);
    expect(lus(), 'la marque dure : sa boucle continue, sans seconde').toEqual([['crepitement.ogg', true]]);
    vi.advanceTimersByTime(UN_PAS_VIDE_MS);
    expect(lus()).toEqual([['crepitement.ogg', false]]);
  });

  it('les pas d’un même tour qui se suivent sans rien montrer durent ensemble un seul battement', () => {
    const marque = { id: { kind: 'etat' as const, id: 'en-flammes' }, valeur: 1, perte: null, couleur: '#ff6a2a', visuel: null, famille: null, son: son('crepitement'), couche: false };
    ouvrir([pasAvec([]), pasAvec([]), pasAvec([]), { ...pasAvec([], { ...sansMarque, [b.id]: [marque] }), actif: b.id }]);
    vi.advanceTimersByTime(150);
    expect(lus()).toEqual([]);
    vi.advanceTimersByTime(20);
    expect(lus()).toEqual([['crepitement.ogg', true]]);
  });

  it('« Passer » coupe ce qui joue et ne joue plus rien ; la fermeture coupe la boucle d’une marque de l’issue', () => {
    const marque = { id: { kind: 'etat' as const, id: 'en-flammes' }, valeur: 1, perte: null, couleur: '#ff6a2a', visuel: null, famille: null, son: son('crepitement'), couche: false };
    const enFeu = { ...sansMarque, [b.id]: [marque] };
    ouvrir([pasAvec([{ quoi: 'son', son: son('pas'), fois: 3, ecartS: 0.2 }], enFeu), { ...pasAvec([], enFeu), actif: b.id }, pasAvec([], enFeu)]);
    vi.advanceTimersByTime(1);
    expect(lus()).toEqual([['crepitement.ogg', true], ['pas.ogg', true]]);
    expect(passer(ecran), '« Passer » au chrome').toBe(true);
    vi.runAllTimers();
    expect(lus()).toEqual([['crepitement.ogg', false], ['pas.ogg', false]]);
    fermerLeCombat();
    ouvrir([pasAvec([], enFeu), pasAvec([], enFeu)]);
    vi.runAllTimers();
    expect(lus().slice(2), 'au dernier pas, la marque dure encore').toEqual([['crepitement.ogg', true]]);
    fermerLeCombat();
    expect(lus().slice(2)).toEqual([['crepitement.ogg', false]]);
  });
  it('le volume d’un canal réglé dans les options du son (#6000) règle sa préférence, le gain des sons joués ensuite et de la boucle qui joue, et survit au rechargement depuis le stockage', () => {
    const stockage = stockageEnMemoire();
    const marque = { id: { kind: 'etat' as const, id: 'en-flammes' }, valeur: 1, perte: null, couleur: '#ff6a2a', visuel: null, famille: null, son: son('crepitement'), couche: false };
    const enFeu = { ...sansMarque, [b.id]: [marque] };
    ouvrir([pasAvec([], enFeu), pasAvec([{ quoi: 'son', son: son('pas'), fois: 1, ecartS: 0 }], enFeu), pasAvec([], enFeu)], stockage);
    const valeur = () => ecran.querySelector('.pause [data-id="preference/volume-effets"] output')!.textContent;
    ouvrirLesOptions(ecran);
    expect(valeur()).toBe('100\u00a0%');
    reglerLaReglette(ecran, 'preference/volume-effets', 40);
    expect(gainDuSon(son('pas'))).toBeCloseTo(0.2);
    expect(audio.lus[0].volume, 'la boucle qui joue baisse').toBeCloseTo(0.2);
    expect(valeur(), 'les options redessinées disent la valeur réglée').toBe('40\u00a0%');
    fermerLesOptions(ecran);
    vi.advanceTimersByTime(1000);
    expect(audio.lus.map((l) => l.src.split('/').pop())).toEqual(['crepitement.ogg', 'pas.ogg']);
    expect(audio.lus[1].volume, 'le son joué ensuite').toBeCloseTo(0.2);
    reglerUnePreference(null, 'volume-effets', 1);
    chargerLesPreferences(stockage);
    expect(gainDuSon(son('pas')), 'rechargée depuis le stockage').toBeCloseTo(0.2);
  });

  it('un combat revu, sans partie ni jeu, n’offre aucune règle maison à régler (MyEdO/game#8053)', () => {
    ouvrir([pasAvec([]), pasAvec([])], stockageEnMemoire());
    expect(ouvrirLesOptions(ecran).querySelectorAll('[data-jeu*="\\"regle\\""]')).toHaveLength(0);
  });

  it('la coupure de l’écran de combat (#6000) rend le gain nul, tait la boucle qui joue et persiste ; rétablie, la boucle reprend son gain', () => {
    const stockage = stockageEnMemoire();
    const marque = { id: { kind: 'etat' as const, id: 'en-flammes' }, valeur: 1, perte: null, couleur: '#ff6a2a', visuel: null, famille: null, son: son('crepitement'), couche: false };
    const enFeu = { ...sansMarque, [b.id]: [marque] };
    ouvrir([pasAvec([], enFeu), pasAvec([], enFeu)], stockage);
    expect(audio.lus.map((l) => [l.volume, l.joue])).toEqual([[0.5, true]]);
    const coupure = (oui: boolean) => cliquer(ecran.querySelector(`.pause [data-id="preference/son-coupe/${oui}"]`)!);
    ouvrirLesOptions(ecran);
    coupure(true);
    expect(gainDuSon(son('pas'))).toBe(0);
    expect(audio.lus.map((l) => l.volume), 'la boucle se tait').toEqual([0]);
    reglerUnePreference(null, 'son-coupe', false);
    chargerLesPreferences(stockage);
    expect(gainDuSon(son('pas')), 'rechargée depuis le stockage').toBe(0);
    fermerLesOptions(ecran);
    expect(ecran.querySelector<HTMLElement>('.pause')!.hidden, 'la croix referme les options').toBe(true);
    ouvrirLesOptions(ecran);
    coupure(false);
    expect([gainDuSon(son('pas')), audio.lus.map((l) => l.volume)]).toEqual([0.5, [0.5]]);
  });
});
