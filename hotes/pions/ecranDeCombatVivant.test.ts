// @vitest-environment jsdom
import { texteDe } from '../../src/lib/insecables.testkit';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as combat from '../../src/hote/combat';
import type { Pas } from '../../src/hote/combat';
import { sousLaCadence } from '../../src/hote/cadence.testkit';
import type { Entete } from '../../src/hote/partieDeTest';
import { gainDuSon, reglerUnePreference } from '../../src/hote/preferences';
import type { RencontreClose } from '../../src/hote/rencontre';
import { audioEnregistre } from '../kit/audioEnregistre.testkit';
import { poserLEcranDeJsdom } from './ecranDeJsdom.testkit';
import type { DessinsDeLHote } from '../kit/elements';
import { installerLesListesAChoisir } from '../kit/saisies';
import { combatOuvert } from './combatALEcran';
import { ouvrirLeCombat } from './ecranDeCombat';
import { RANGS_A_JOUER } from './mainDuJoueur';
import {
  ouvrirLesOptions,
  avancerJusquALaMain,
  basculer,
  cliquer,
  fermerLesOptions,
  GESTE_DU_RECIT,
  jouerAuClic,
  mainPosee,
  passer,
  PASSER,
  piedAuChamp,
  presserLaFenetre,
  reglerLaReglette,
} from './ecranDeCombat.testkit';
import { entreeDe } from '../../src/data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import { t } from '../../src/i18n';
import { apercuSurLaCible, chancesDeLaLigne } from '../../src/noyau';
import { motsDuCombattant } from '../../src/hote/projection';
import { retirerLaMain } from './mainDuJoueur';
import { installerLaPage } from './page';
import { TETE } from './plateau';
import { partieDuScenario, type Variante } from './partie.testkit';
import { VIE_DE_LA_PAGE } from './page';

/** Les dessins de l'hôte de test : aucun tracé, un portrait par id. */
const DESSINS: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i data-combattant="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};

/** Le scénario `scenario` (« La salle et le réduit » sans lui) à la graine `graine`, en cadence `cadence`, sous la variante `variante`, ouverte à l'écran de combat en source vivante dans un écran
 *  du document ; `close`, lue à chaque appel, la rencontre close que l'écran de combat a rendue au projet (`fin`), `null` avant ;
 *  `rejouer`, ce qui rejoue le combat fini, s'il se rejoue ; `poses`, les éléments posés dans l'écran depuis son ouverture, par classe. */
function ouvrir(cadence: Entete['cadence'], graine = 3, variante: Variante = {}, scenario = 'salle-et-reduit', rejouer?: () => void) {
  const ouverte = partieDuScenario(scenario, graine, cadence, variante);
  const ecran = document.createElement('div');
  document.body.replaceChildren(ecran);
  let close: RencontreClose | null = null;
  const ajoutes: Node[] = [];
  const garder = (rs: MutationRecord[]) => rs.forEach((r) => ajoutes.push(...r.addedNodes));
  const observateur = new MutationObserver(garder);
  observateur.observe(ecran, { childList: true, subtree: true });
  ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, partie: { ...ouverte, lignes: 0, jour: null }, recus: [ouverte.lancement], dessins: DESSINS, stockage: null, fin: (c) => { close = c; }, ...(rejouer ? { rejouer } : {}) });
  const racine = ecran.firstElementChild as HTMLElement;
  const poses = (classe: string) => {
    garder(observateur.takeRecords());
    return ajoutes.filter((n) => n instanceof Element && n.classList.contains(classe)).length;
  };
  return { ecran, racine, close: () => close, poses, etat: () => ouverte.partie.etat(), fermer: () => ouverte.partie.fermer() };
}

const echap = () => document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' }));
/** Les lignes que le journal de l'écran de combat montre. */
const lignesDuJournal = (ecran: HTMLElement) => [...ecran.querySelectorAll('.chrome-du-combat #journal p')].map((p) => p.textContent!);

describe('la rencontre ouverte de « La salle et le réduit » jouée dans l’écran de combat des pions (#5209, #6036)', () => {
  sousLaCadence();
  poserLEcranDeJsdom();
  let audio: ReturnType<typeof audioEnregistre>;
  beforeEach(() => {
    installerLesListesAChoisir();
    vi.useFakeTimers();
    reglerUnePreference(null, 'son-coupe', false);
    audio = audioEnregistre();
  });
  afterEach(() => {
    vi.useRealTimers();
    audio.restaurer();
  });

  for (const mode of ['manuel', 'rapide'] as const) {
    it(`en cadence ${mode}, chaque geste pressé dans la main (fenêtre, cible, case, fin du tour) mène la rencontre à son issue, effets et marques posés, rendue close au projet`, () => {
      const t = ouvrir(mode);
      try {
        const compte = jouerAuClic(t.ecran, () => !!t.close());
        expect(t.close()?.issue, JSON.stringify(compte)).toMatch(/^(victoire|defaite)$/);
        expect(compte.case, 'aucune case atteignable pressée').toBeGreaterThan(0);
        expect(compte.cible, 'aucune cible pressée').toBeGreaterThan(0);
        expect(lignesDuJournal(t.ecran).length, 'aucune ligne au journal de l’écran de combat').toBeGreaterThan(0);
        expect([t.poses('flottant') > 0, t.poses('marques-d-etat') > 0, audio.lus.length > 0], 'flottants, marques, sons').toEqual([true, true, true]);
        expect(t.ecran.hidden, 'l’écran reste ouvert après l’issue').toBe(true);
      } finally {
        t.fermer();
      }
    });
  }

  it('le combat fini se rejoue par la main de son récit, l’écran retiré et l’issue jamais rendue ; sans rejeu, rien ne le propose (MyEdO/game#8041)', () => {
    const REJOUER = '.main [data-id="rejouer"][data-jeu]';
    const rejouer = vi.fn();
    const t = ouvrir('rapide', 3, {}, 'salle-et-reduit', rejouer);
    try {
      jouerAuClic(t.ecran, () => !!t.close() || !!t.racine.querySelector(REJOUER));
      expect(t.racine.querySelector(GESTE_DU_RECIT), 'l’issue s’accepte aussi').not.toBeNull();
      cliquer(t.racine.querySelector(REJOUER)!);
      vi.runAllTimers();
      expect([rejouer.mock.calls.length, t.close(), t.ecran.hidden, combatOuvert()]).toEqual([1, null, true, false]);
    } finally {
      t.fermer();
    }
    const sans = ouvrir('rapide');
    try {
      let propose = false;
      jouerAuClic(sans.ecran, () => { propose ||= !!sans.racine.querySelector(REJOUER); return !!sans.close(); });
      expect(propose).toBe(false);
    } finally {
      sans.fermer();
    }
  });

  it('une cible se vise à son rang de l’ordre du tour comme à son pion ; un héros qui n’en est pas une ne désarme rien (#7160)', () => {
    const t = ouvrir('manuel');
    const cibles = () => [...t.racine.querySelectorAll<HTMLElement>('.pion.ciblable')];
    try {
      jouerAuClic(t.ecran, () => !!t.close() || cibles().some((c) => t.racine.querySelector(`#ordre [data-id="ordre/${c.dataset.id}"]`)));
      const rangs = cibles().flatMap((c) => { const r = t.racine.querySelector<HTMLElement>(`#ordre [data-id="ordre/${c.dataset.id}"]`); return r ? [[r.dataset.jeu, c.dataset.jeu]] : []; });
      expect(rangs.length, 'une cible au moins attend son tour').toBeGreaterThan(0);
      for (const [rang, pion] of rangs) expect(rang).toBe(pion);
      expect(t.racine.querySelectorAll('.pion.camp-groupe[data-jeu]:not(.ciblable)')).toHaveLength(0);
      expect(t.racine.querySelectorAll('#ordre [data-jeu]')).toHaveLength(rangs.length);
    } finally {
      t.fermer();
    }
  });

  it('le survol d’une cible dit les chances du coup, celles de sa fenêtre, sources d’Avantage comprises (MyEdO/game#5215)', () => {
    const t = ouvrir('manuel');
    const visee = () => t.racine.querySelector<HTMLElement>('.pion.ciblable[data-bulle*="% de réussir"]');
    try {
      jouerAuClic(t.ecran, () => !!t.close() || !!visee());
      const id = visee()!.dataset.id!, etat = t.etat();
      const sansVue = { ...etat, battle: { ...etat.battle!, combatants: etat.battle!.combatants.map((c) => (c.id === id ? { ...c, traumas: [{ uid: 'yeux', label: 'Yeux perdus', severity: 'majeur', location: 'tete', crb: true, atteinte: 'yeux', count: 2 }] } : c)) } } as typeof etat;
      const { target, sources } = apercuSurLaCible(() => sansVue, id)!;
      const chances = chancesDeLaLigne({ cible: target, jet: null, sources }, etat.catalogue)!;
      expect(chances, 'prémisse : la source d’Avantage compte').toBeGreaterThan(target);
      expect(motsDuCombattant(sansVue, id, true)).toContain(`${chances} % de réussir`);
    } finally {
      t.fermer();
    }
  });

  it('un geste armé sans cible dans le champ y amène la plus proche ; désarmé, il y ramène l’actif (MyEdO/game#7797)', () => {
    const CHAMP = 40;
    for (const cote of ['clientWidth', 'clientHeight'] as const) vi.spyOn(Element.prototype, cote, 'get').mockReturnValue(CHAMP);
    const t = ouvrir('manuel');
    const cibles = () => [...t.racine.querySelectorAll('.pion.ciblable')];
    /** Le champ montre-t-il le milieu de la figurine `el` ? */
    const auChamp = (el: Element) => {
      const [x, y] = piedAuChamp(t.racine, (el as HTMLElement).dataset.id!);
      const milieu = y - TETE / 2 * Number(t.racine.querySelector<HTMLElement>('.plateau-cadre')!.style.getPropertyValue('--k'));
      return [x, milieu].every((v) => v >= 0 && v <= CHAMP);
    };
    const enVue = () => [auChamp(t.racine.querySelector('.pion.actif')!), cibles().some(auChamp)];
    try {
      jouerAuClic(t.ecran, () => cibles().length > 0 || !!t.close());
      const attaque = () => cliquer(t.racine.querySelector('.main #gestes [data-id="attaque"]')!);
      for (const quand of ['rien d’armé', 'armé', 'désarmé']) {
        expect([cibles().length > 0, ...enVue()], quand).toEqual([true, quand !== 'armé', quand === 'armé']);
        attaque();
        vi.runAllTimers();
      }
    } finally {
      t.fermer();
    }
  });

  it('la main posée pendant que le champ défile encore, l’actif finit au-dessus d’elle (MyEdO/game#5217)', () => {
    const CHAMP = 400, MAIN = 150, RESTE = 100;
    for (const cote of ['clientWidth', 'clientHeight'] as const) vi.spyOn(Element.prototype, cote, 'get').mockReturnValue(CHAMP);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return this.matches('.main') ? new DOMRect(0, MAIN, CHAMP, CHAMP - MAIN) : new DOMRect(0, 0, CHAMP, CHAMP);
    });
    let arret = { left: 0, top: 0 };
    vi.spyOn(Element.prototype, 'scrollTo').mockImplementation((vers) => { arret = vers as unknown as typeof arret; });
    vi.spyOn(Element.prototype, 'scrollLeft', 'get').mockImplementation(() => arret.left);
    vi.spyOn(Element.prototype, 'scrollTop', 'get').mockImplementation(() => arret.top + RESTE);
    const t = ouvrir('manuel');
    try {
      jouerAuClic(t.ecran, () => !!t.racine.querySelector('.main #barre'));
      const actif = t.racine.querySelector<HTMLElement>('.pion.actif')!;
      const milieu = piedAuChamp(t.racine, actif.dataset.id!)[1] + RESTE - TETE / 2 * Number(t.racine.querySelector<HTMLElement>('.plateau-cadre')!.style.getPropertyValue('--k'));
      expect(milieu).toBeGreaterThanOrEqual(0);
      expect(milieu).toBeLessThanOrEqual(MAIN);
    } finally {
      t.fermer();
    }
  });

  it('au téléphone, seul ce que le chrome et la main dessinent prend le pointeur (MyEdO/game#7797)', () => {
    const t = ouvrir('manuel');
    const style = document.createElement('style');
    style.textContent = readFileSync('hotes/pions/pions.css', 'utf8').replace(/@media \(max-width: 899px\)/g, '@media all');
    document.head.append(style);
    try {
      jouerAuClic(t.ecran, () => !!t.racine.querySelector('.main #barre'));
      const prend = (el: Element) => getComputedStyle(el).pointerEvents !== 'none';
      const boites = [...t.racine.querySelectorAll('.chrome-du-combat, .main, .zoom-du-combat, :is(.chrome-du-combat, .main, .zoom-du-combat) > .scene-fixe, #ordre, #fin')];
      expect(boites.length).toBeGreaterThan(6);
      expect(boites.filter(prend).map((e) => e.id || e.className)).toEqual([]);
      const pieces = [...t.racine.querySelectorAll('#round, #barre, #ordre [data-entite], .bouton-rond, #barre .plaque')];
      expect(pieces.length).toBeGreaterThan(6);
      expect(pieces.filter((e) => !prend(e)).map((e) => e.outerHTML.slice(0, 80))).toEqual([]);
    } finally {
      style.remove();
      t.fermer();
    }
  });

  it('la Chronique ouverte est amenée en vue, lue de son pied (MyEdO/game#7797)', () => {
    const t = ouvrir('manuel');
    const amenes: string[] = [];
    Element.prototype.scrollIntoView = function (this: Element) { amenes.push(this.id); };
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(500);
    try {
      vi.runAllTimers();
      expect(amenes).toEqual([]);
      cliquer(t.racine.querySelector('.chrome-du-combat [data-id="journal"]')!);
      expect(amenes).toEqual(['journal-entier']);
      expect(t.racine.querySelector('#journal-entier .defile')!.scrollTop).toBe(500);
    } finally {
      delete (Element.prototype as Partial<Element>).scrollIntoView;
      t.fermer();
    }
  });

  it('« Quitter le combat » se confirme : « Échap » et « Annuler » n’en referment que la demande, la confirmation rend la partie au projet sans issue (MyEdO/game#7797)', () => {
    const ouverte = partieDuScenario('salle-et-reduit', 3, 'manuel');
    const ecran = document.createElement('div');
    document.body.replaceChildren(ecran);
    const fin = vi.fn(), quitter = vi.fn();
    const entree = () => ecran.querySelector('.pause [data-id="quitter"]');
    const demande = () => ecran.querySelector('.dialogues [role="dialog"]');
    const presser = (sel: string) => cliquer(ecran.querySelector(sel)!);
    try {
      ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, partie: { ...ouverte, lignes: 0, jour: null }, recus: [ouverte.lancement], dessins: DESSINS, stockage: null, fin, quitter });
      vi.runAllTimers();
      presser('.combat-tete [data-geste="menu"]');
      expect(entree()!.textContent).toContain(t('ecran.combat.quitter'));
      for (const refermer of [echap, () => presser('.dialogues .plaque[data-geste="rester"]')]) {
        cliquer(entree()!);
        expect(demande()!.textContent).toContain(t('ecran.combat.quitter.titre'));
        refermer();
        expect([demande(), ecran.querySelector<HTMLElement>('.pause')!.hidden, quitter.mock.calls.length]).toEqual([null, false, 0]);
      }
      cliquer(entree()!);
      presser('.dialogues [data-geste="quitterLeCombat"]');
      expect([quitter.mock.calls.length, fin.mock.calls.length, ecran.hidden, combatOuvert()]).toEqual([1, 0, true, false]);
    } finally {
      ouverte.partie.fermer();
    }
  });

  it('une source qui ne se quitte pas n’offre pas de quitter', () => {
    const t = ouvrir('manuel');
    try {
      vi.runAllTimers();
      cliquer(t.racine.querySelector('.combat-tete [data-geste="menu"]')!);
      expect(t.racine.querySelectorAll('.pause [data-piece="entrees"] [data-id]').length).toBeGreaterThan(0);
      expect(t.racine.querySelector('.pause [data-id="quitter"]')).toBeNull();
    } finally {
      t.fermer();
    }
  });

  it.each(['mouse', 'touch'] as const)('une case atteignable dit ce qu’il en coûte d’y aller ; un clic y marche, au doigt le second toucher (%s ; MyEdO/game#6888)', (pointerType) => {
    const t = ouvrir('manuel');
    const cases = () => [...t.racine.querySelectorAll<SVGElement>('.plateau .case.jouable[data-jeu]')];
    try {
      jouerAuClic(t.ecran, () => !!t.close() || cases().length > 0);
      for (const c of cases()) expect(c.dataset.bulle).toMatch(/^Marche · \d+ cases?$/);
      const vers = cases()[0], actif = t.racine.querySelector<HTMLElement>('.pion.actif')!.dataset.id!;
      const mots = () => t.racine.querySelector('.plateau .mots-de-la-visee')?.textContent;
      const presser = () => { vers.dispatchEvent(new PointerEvent('click', { bubbles: true, cancelable: true, pointerType })); vi.runAllTimers(); };
      const cle = () => { const { x, y } = t.etat().battle!.combatants.find((c) => c.id === actif)!.pos!; return `${x},${y}`; };
      const depart = cle();
      if (pointerType === 'touch') {
        const loin = t.racine.querySelector('.plateau .case:not(.jouable)')!;
        loin.dispatchEvent(new PointerEvent('click', { bubbles: true, cancelable: true, pointerType }));
        expect([cle(), mots()], 'une case hors d’atteinte le dit').toEqual([depart, 'Hors d’atteinte ce tour']);
        presser();
        expect([cle(), vers.classList.contains('touchee'), mots()], 'le premier toucher montre la case').toEqual([depart, true, `${vers.dataset.bulle}\ntouchez encore pour confirmer`]);
      }
      presser();
      expect(cle()).toBe(vers.dataset.cle);
      expect(t.racine.querySelector('.plateau .case[data-bulle]:not(.jouable)'), 'seule une case atteignable dit son coût').toBeNull();
    } finally {
      t.fermer();
    }
  });

  describe('les offres des entités du champ (#7930)', () => {
    const COFFRE = 'coffre-de-cour', CHEVAL = 'enemy-enc-pastilles-1';
    const offres = (t: ReturnType<typeof ouvrir>) => [...t.racine.querySelectorAll<HTMLElement>('.pastilles-entite')];
    const offreDe = (t: ReturnType<typeof ouvrir>, id: string) => offres(t).find((e) => e.dataset.sur === id)!;
    /** La main d'un tour qui offre de ramasser, de monter et de pousser. */
    const auChamp = (jouer: (t: ReturnType<typeof ouvrir>) => void) => {
      const t = ouvrir('manuel', 3, {}, 'pastilles-entite');
      try {
        jouerAuClic(t.ecran, () => !!t.close() || offres(t).length > 0);
        expect(offres(t).map((e) => e.dataset.sur), 'témoin : une seule fois par entité').toEqual(expect.arrayContaining([COFFRE, CHEVAL]));
        jouer(t);
      } finally {
        t.fermer();
      }
    };

    it('chacune se pose dans le calque des pions, au-dessus de l’entité qui la porte', () => auChamp((t) => {
      for (const el of offres(t)) expect(el.parentElement!.className).toBe('pions');
      const pion = t.racine.querySelector<HTMLElement>(`.pion[data-id="${CHEVAL}"]`)!, cheval = offreDe(t, CHEVAL);
      expect(parseFloat(cheval.style.left)).toBeCloseTo(Number(pion.dataset.px));
      expect(parseFloat(cheval.style.top)).toBeLessThan(Number(pion.dataset.py) - TETE);
      const { x, y } = t.etat().scene!.entities.find((e) => e.id === COFFRE)!.pos;
      const boite = [...t.racine.querySelector(`.case[data-cle="${x},${y}"]`)!.getAttribute('d')!.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
      const milieu = [0, 1].map((axe) => boite.reduce((s, p) => s + p[axe], 0) / boite.length), coffre = offreDe(t, COFFRE);
      expect(parseFloat(coffre.style.left)).toBeCloseTo(milieu[0]);
      expect(parseFloat(coffre.style.top)).toBeLessThan(milieu[1]);
    }));

    it('une main reposée les remplace, une main retirée les ôte', () => auChamp((t) => {
      const avant = offres(t).map((e) => e.dataset.sur);
      cliquer(t.racine.querySelector('#barre [data-a="onglet"]')!);
      vi.runAllTimers();
      expect(offres(t).map((e) => e.dataset.sur)).toEqual(avant);
      retirerLaMain(...(['.plateau', '.chrome-du-combat', '.main'].map((sel) => t.racine.querySelector<HTMLElement>(sel)!) as [HTMLElement, HTMLElement, HTMLElement]));
      expect(offres(t)).toEqual([]);
    }));

    it('un toucher parti avant que l’offre se voie ne la joue pas', () => {
      const t = ouvrir('manuel', 3, {}, 'pastilles-entite');
      /** Chaque file s'arrête à l'instant où l'offre se pose. */
      jouerAuClic(t.ecran, () => offres(t).length > 0, () => { while (!offres(t).length && vi.getTimerCount()) vi.advanceTimersToNextTimer(); });
      const offre = offreDe(t, CHEVAL).querySelector('[data-jeu]')!, presses = vi.fn();
      const toucher = () => offre.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
      t.racine.addEventListener('click', presses);
      toucher();
      expect(presses, 'trop tôt').not.toHaveBeenCalled();
      vi.advanceTimersByTime(400);
      toucher();
      expect(presses, 'vue, puis pressée').toHaveBeenCalledOnce();
      t.fermer();
    });

    it('« Ramasser » ouvre au clic les objets de son coffre ; l’objet pressé passe au héros', () => auChamp((t) => {
      cliquer(offreDe(t, COFFRE).querySelector('button')!);
      const objets = [...t.racine.querySelectorAll<HTMLElement>('.main #liste [data-jeu]')];
      expect(objets.map((e) => e.textContent)).toEqual(['Dague', expect.stringMatching(/^Fiole d’huile/)]);
      const portes = () => t.etat().battle!.combatants.filter((c) => c.camp === 'groupe').flatMap((c) => c.items ?? []).length;
      const avant = portes();
      cliquer(objets[0]);
      vi.runAllTimers();
      expect(portes()).toBe(avant + 1);
    }));
  });

  it('un geste armé dit ce qu’il attend, « Échap » le désarme ; un portrait de l’ordre du tour amène son pion en vue', () => {
    const t = ouvrir('manuel');
    const attaque = () => t.racine.querySelector<HTMLElement>('.main #gestes [data-id="attaque"]');
    const consigne = () => t.racine.querySelector('.main .avis-de-la-scene.consigne')?.textContent ?? null;
    try {
      jouerAuClic(t.ecran, () => !!t.close() || !!attaque());
      cliquer(attaque()!);
      vi.runAllTimers();
      expect(consigne()).toMatch(/^Attaque · /);
      echap();
      vi.runAllTimers();
      expect([consigne(), t.racine.querySelector<HTMLElement>('.pause')?.hidden ?? true], 'désarmé, sans ouvrir le menu').toEqual([null, true]);
      const rang = [...t.racine.querySelectorAll<HTMLElement>(RANGS_A_JOUER)].find((el) => !el.closest('.actif'))!;
      const defiler = vi.fn();
      Object.defineProperties(t.racine.querySelector('.champ-de-bataille')!, { clientWidth: { value: 600 }, scrollTo: { value: defiler } });
      cliquer(rang);
      expect(defiler).toHaveBeenCalled();
    } finally {
      t.fermer();
    }
  });

  it('un second toucher trop rapide ne joue pas ce que la main vient de poser sous le doigt', () => {
    const t = ouvrir('manuel');
    const fin = () => t.racine.querySelector<HTMLElement>('.main #fin [data-jeu]');
    const toucher = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    try {
      jouerAuClic(t.ecran, () => !!t.close() || !!fin());
      toucher(fin()!);
      const main = () => t.racine.querySelector<HTMLElement>('.main [data-jeu]');
      while (!main() && vi.getTimerCount()) vi.advanceTimersToNextTimer();
      const posee = main()!, presses = vi.fn();
      t.racine.addEventListener('click', presses);
      toucher(posee);
      expect([presses.mock.calls.length, posee.isConnected], 'trop tôt').toEqual([0, true]);
      vi.advanceTimersByTime(400);
      toucher(posee);
      expect([presses.mock.calls.length, posee.isConnected], 'vu, puis pressé').toEqual([1, false]);
    } finally {
      t.fermer();
    }
  });

  it('un onglet de la barre s’ouvre au clic et le reste après un geste ; la liste d’une offre s’ouvre et se referme (#7448)', () => {
    const t = ouvrir('manuel', 3, {}, 'dome');
    const ouvert = () => t.racine.querySelector('#barre #gestes')!.className;
    const onglet = (k: string) => t.racine.querySelector(`#barre [data-a="onglet"][data-k="${k}"]`);
    const liste = () => t.racine.querySelectorAll('.main #liste [data-jeu]').length;
    try {
      jouerAuClic(t.ecran, () => !!t.close() || !!onglet('situation'));
      expect(ouvert()).toBe('action');
      cliquer(onglet('situation')!);
      expect(ouvert()).toBe('situation');
      expect(onglet('situation')).toBeNull();
      cliquer(t.racine.querySelector('.plateau .case.jouable[data-jeu]')!);
      vi.runAllTimers();
      expect(ouvert(), 'le même héros joue encore').toBe('situation');
      cliquer(onglet('gestes')!);
      const sorts = () => t.racine.querySelector('#barre [data-id="offre/incantation"]')!;
      const refus = () => t.racine.querySelector('.main .avis-de-la-scene:not(.consigne)');
      const impossible = t.racine.querySelector<HTMLElement>('.main [data-jeu]')!;
      impossible.dataset.jeu = JSON.stringify({ type: 'geste-inconnu', args: [] });
      cliquer(impossible);
      vi.runAllTimers();
      expect(refus(), 'le geste refusé dit sa raison').not.toBeNull();
      cliquer(sorts());
      expect([ouvert(), liste() > 0]).toEqual(['gestes', true]);
      expect(refus(), 'la liste ouverte n’est pas couverte par le refus').toBeNull();
      cliquer(sorts());
      expect([ouvert(), liste()]).toEqual(['gestes', 0]);
    } finally {
      t.fermer();
    }
  });

  it('le joueur garnit un emplacement libre, y déplace une case pleine et la vide ; la garniture se referme à chaque geste (MyEdO/game#7778)', () => {
    const t = ouvrir('manuel', 3, {}, 'dome');
    const noms = () => [...t.racine.querySelectorAll('.main #rapides .case-r > .rubrique')].map((c) => c.textContent);
    const liste = () => t.racine.querySelector('.main #liste');
    const libre = () => t.racine.querySelector('.main #rapides [data-a="garnir"]');
    const ranger = (nom: string) => cliquer([...liste()!.querySelectorAll('[data-jeu]')].find((b) => b.textContent === nom)!);
    const clicDroit = (rang: number) => t.racine.querySelectorAll('.main #rapides .case-r button')[rang].dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    try {
      jouerAuClic(t.ecran, () => !!t.close() || !!libre());
      const depart = noms();
      const vide = depart.indexOf('');
      cliquer(libre()!);
      expect(liste()?.querySelector('.rub')?.textContent).toBe(`Emplacement ${vide + 1}`);
      cliquer(libre()!);
      expect(liste(), 'le même clic la referme').toBeNull();
      cliquer(libre()!);
      ranger('Défensive');
      expect(noms(), 'Défensive au rang ouvert').toEqual(depart.map((nom, k) => (k === vide ? 'Défensive' : nom)));
      expect(liste(), 'la garniture se referme').toBeNull();
      clicDroit(0);
      ranger('Défensive');
      expect(noms()[0], 'Défensive prend la première case').toBe('Défensive');
      const echange = noms()[vide];
      clicDroit(0);
      ranger('Vider la case');
      expect([noms()[0], noms()[vide]], 'la première se vide, l’échangée reste').toEqual(['', echange]);
      const touche = (init: KeyboardEventInit) => document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }));
      touche({ code: 'Digit1', key: '&' });
      expect(liste()?.querySelector('.rub')?.textContent, 'la touche presse la case de son rang').toBe('Emplacement 1');
      touche({ key: 'Escape' });
      expect(liste(), 'Échap la referme').toBeNull();
    } finally {
      t.fermer();
    }
  });

  it('basculée de manuel à auto au premier tour d’un héros, la rencontre pose ses pas un à un, la main absente, jusqu’à la fenêtre de fin, puis rend son issue', () => {
    const t = ouvrir('manuel');
    try {
      vi.runAllTimers();
      for (let n = 0; n < 5 && !t.racine.querySelector('.pion.actif.camp-groupe'); n++) {
        presserLaFenetre(t.racine);
        vi.runAllTimers();
      }
      expect(t.racine.querySelector('.main [data-id="fin-de-tour"]:not([disabled])'), 'le tour n’est pas celui d’un héros').toBeTruthy();
      const tour = t.racine.querySelector('.main > .scene-fixe');
      expect(tour?.querySelector('#actif-nom')?.textContent).toBeTruthy();
      expect(tour?.querySelectorAll('[data-id="fin-de-tour"]')).toHaveLength(1);
      expect(tour?.querySelector('#barre [data-id="fin-de-tour"]')).toBeNull();
      expect(tour?.querySelector('#barre [data-id="attaque"]')).not.toBeNull();
      expect(t.racine.querySelector(`${PASSER}, [data-id^="preference/"]`), 'en manuel, ni « Passer » ni réglage sur l’écran').toBeNull();
      basculer(t.racine, 'auto');
      expect(JSON.parse(t.racine.querySelector<HTMLElement>('.attente-du-tour #fin [data-jeu]')!.dataset.jeu!), '« Passer » à la place de la fin du tour tant que le combat se déroule').toEqual({ finDuCombat: true });
      expect(t.racine.querySelectorAll('#fin'), 'un seul rond à la place de la fin du tour').toHaveLength(1);
      expect(mainPosee(t.racine), 'la main reste posée sur un pas périmé').toBe(false);
      expect(avancerJusquALaMain(t.ecran, t.racine), 'les pas ne se posent pas un à un').toBeGreaterThanOrEqual(3);
      expect(t.close(), 'la rencontre saute à sa fin').toBeNull();
      for (let n = 0; n < 5 && !t.close(); n++) {
        presserLaFenetre(t.racine);
        vi.runAllTimers();
      }
      expect(t.close()?.issue).toMatch(/^(victoire|defaite)$/);
    } finally {
      t.fermer();
    }
  });

  it('en cadence auto choisie avant, la main ne revient qu’à la pause du premier Round et à la fenêtre de fin ; entre elles, les pas se posent un à un', () => {
    const t = ouvrir('auto');
    try {
      const montres: number[] = [];
      let mains = 0;
      for (let n = 0; n < 5 && !t.close(); n++) {
        montres.push(avancerJusquALaMain(t.ecran, t.racine));
        if (t.ecran.hidden) break;
        mains++;
        presserLaFenetre(t.racine);
      }
      expect(t.close()?.issue).toMatch(/^(victoire|defaite)$/);
      expect(mains, `la main posée ${mains} fois`).toBe(2);
      expect(montres[1], 'les pas du combat ne se posent pas un à un').toBeGreaterThanOrEqual(3);
    } finally {
      t.fermer();
    }
  });

  it.each(['manuel', 'rapide'] as const)('la cadence %s choisie aux options d’un combat automatique vaut aussitôt : le round en cours rend la main au joueur (#7945)', (mode) => {
    const t = ouvrir('auto');
    const round = () => Number(/\d+/.exec(t.racine.querySelector('#round')!.textContent!)![0]);
    try {
      avancerJusquALaMain(t.ecran, t.racine);
      presserLaFenetre(t.racine);
      for (let n = 0; n < 6; n++) vi.advanceTimersToNextTimer();
      const [avant, joues] = [round(), t.etat().battle!.round];
      expect([mainPosee(t.racine), joues - avant], 'le combat se joue devant l’écran').toEqual([false, 0]);
      cliquer(ouvrirLesOptions(t.racine).querySelector(`[data-id="preference/combat-cadence/${mode}"]`)!);
      fermerLesOptions(t.racine);
      avancerJusquALaMain(t.ecran, t.racine);
      expect([mainPosee(t.racine), t.close(), t.racine.querySelector('.main .ecran-plein')], 'le combat se finit seul').toEqual([true, null, null]);
      expect(round() - avant).toBeLessThanOrEqual(1);
    } finally {
      t.fermer();
    }
  });

  it('la fenêtre de victoire se monte au récit du kit, ses trois places dans la fenêtre du bas ; choisir le destinataire d’un objet le joue et le coche ; « Reprendre » la ferme et rend l’issue au projet', () => {
    installerLaPage();
    const v = ouvrir('auto', 3, { butin: ['Hache', 'Arc'] });
    try {
      for (let n = 0; n < 5 && !v.racine.querySelector('.main .ecran-plein'); n++) {
        avancerJusquALaMain(v.ecran, v.racine);
        if (!v.racine.querySelector('.main .ecran-plein')) presserLaFenetre(v.racine);
      }
      const recit = v.racine.querySelector<HTMLElement>('.main .ecran-plein')!;
      expect(recit, 'aucun récit posé').toBeTruthy();
      expect([recit.querySelector('[data-piece="issue"] .banniere')!.textContent === t('fenetre.victoire'),
        [...recit.querySelectorAll('#jet [data-place^="fenetre/pleine-"]')].map((p) => p.getAttribute('data-place'))],
      'la bannière de la victoire, la fenêtre du bas et ses trois places').toEqual([true, ['fenetre/pleine-gauche', 'fenetre/pleine-centre', 'fenetre/pleine-droite']]);
      expect(recit.querySelector('.scene-fixe')!.getAttribute('style'), 'la scène du récit posée à l’écran').toMatch(/scale\(/);
      expect(v.racine.classList.contains('recit-pose'), 'l’écran dit le récit posé (`pions.css`)').toBe(true);
      const listes = [...recit.querySelectorAll<HTMLElement>('[data-place="fenetre/pleine-droite"] .liste-a-choisir')];
      expect(listes.map((l) => l.closest('.ligne-b')!.querySelector('span')!.textContent), 'un objet par ligne du butin').toEqual(['Hache', 'Arc']);
      cliquer(listes[1].querySelector('[data-voir]')!);
      const entree = listes[1].querySelectorAll<HTMLElement>('.deroulant button[data-k]')[1];
      const jeu = JSON.parse(entree.dataset.jeu!) as { type: string; args: [string, string, string, string] };
      expect([jeu.type, ...jeu.args.slice(0, 2)], 'le jeu de l’entrée').toEqual(['fenetreChoisir', 'victoire', 'ligne']);
      cliquer(entree);
      vi.runAllTimers();
      const [, , ligne, membre] = jeu.args;
      expect(v.etat().pendingVictory!.destinataires[ligne], 'le destinataire joué dans la partie').toBe(membre);
      const choisie = v.racine.querySelectorAll<HTMLElement>('.main [data-place="fenetre/pleine-droite"] .liste-a-choisir')[1];
      expect(choisie.dataset.la, 'la valeur cochée au récit reposé').toBe(entree.dataset.k);
      const reprendre = v.racine.querySelector<HTMLElement>(`.main ${GESTE_DU_RECIT}`)!;
      expect(JSON.parse(reprendre.dataset.jeu!), '« Reprendre » ferme la fenêtre de victoire').toEqual({ type: 'fenetreFermer', args: ['victoire'] });
      cliquer(reprendre);
      vi.runAllTimers();
      expect([v.close()?.issue, v.ecran.hidden]).toEqual(['victoire', true]);
    } finally {
      v.fermer();
    }
  });

  it('en scène, le butin est déjà donné ; un clic sur un visage lui donne la ligne, et un seul appel, à Entrée aussi, reprend la partie (MyEdO/game#7875)', () => {
    installerLaPage();
    const v = ouvrir('auto', 3, { butin: ['Hache', 'Arc'] });
    v.racine.classList.add('en-scene');
    const recit = () => v.racine.querySelector<HTMLElement>('.main .gs-recit');
    try {
      for (let n = 0; n < 5 && !recit(); n++) {
        avancerJusquALaMain(v.ecran, v.racine);
        if (!recit()) presserLaFenetre(v.racine);
      }
      const lots = () => [...recit()!.querySelectorAll<HTMLElement>('.gs-lot')];
      const tenus = () => lots().map((l) => [...l.querySelectorAll<HTMLElement>('.gs-preneur[aria-pressed="true"]')].map((p) => p.dataset.preneur));
      const avant = tenus();
      expect([lots().length, avant.every((t) => t.length === 1), v.racine.classList.contains('recit-pose')], 'chaque ligne a déjà son porteur').toEqual([2, true, true]);
      const autre = lots()[0].querySelector<HTMLElement>('.gs-preneur[aria-pressed="false"]')!;
      const { preneur } = autre.dataset;
      cliquer(autre);
      vi.runAllTimers();
      expect(tenus()).toEqual([[preneur], avant[1]]);
      expect(v.etat().pendingVictory!.destinataires[lots()[0].dataset.lot!]).toBe(preneur);
      expect(recit()!.querySelectorAll('.gs-appel')).toHaveLength(1);
      dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter' }));
      vi.runAllTimers();
      expect([v.close()?.issue, v.ecran.hidden]).toEqual(['victoire', true]);
    } finally {
      v.fermer();
    }
  });

  it('en scène, un clic sur le rang d’un adversaire ouvre sa fiche, ce que le livre dit de lui compris ; Échap rend la main (MyEdO/game#2206)', () => {
    installerLaPage();
    const v = ouvrir('manuel', 3, { adverses: ['gobelin'] });
    v.ecran.classList.add('en-scene');
    const fiche = () => v.racine.querySelector<HTMLElement>('.main .gs-fiche');
    try {
      for (let n = 0; n < 5 && !v.racine.querySelector('.main [data-piece="socle"]'); n++) {
        avancerJusquALaMain(v.ecran, v.racine);
        if (!v.racine.querySelector('.main [data-piece="socle"]')) presserLaFenetre(v.racine);
      }
      const adverse = v.etat().battle!.combatants.find((c) => c.camp !== 'groupe')!;
      cliquer(v.racine.querySelector<HTMLElement>(`.chrome-du-combat [data-id="ordre/${adverse.id}"]`)!);
      vi.runAllTimers();
      expect(fiche()!.querySelector('h1')!.textContent).toBe(adverse.label);
      const texte = entreeDe('creatures', 'gobelin', catalogueDuProcessus())!.desc!.replace(/[*_]/g, '').slice(0, 40);
      const onglets = [...fiche()!.querySelectorAll<HTMLElement>('[data-onglet-de-fiche]')].map((o) => o.dataset.ongletDeFiche!);
      const lus = onglets.map((o) => { cliquer(fiche()!.querySelector<HTMLElement>(`[data-onglet-de-fiche="${o}"]`)!); return fiche()!.textContent!.includes(texte); });
      expect([lus.filter(Boolean).length, onglets.length > 1], 'un seul onglet porte le texte du livre').toEqual([1, true]);
      dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }));
      vi.runAllTimers();
      expect([fiche(), mainPosee(v.racine)]).toEqual([null, true]);
      v.racine.querySelector(`.pion[data-id="${adverse.id}"]`)!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      vi.runAllTimers();
      expect(fiche()?.querySelector('h1')?.textContent, 'son pion l’ouvre au clic droit').toBe(adverse.label);
    } finally {
      v.fermer();
    }
  });

  it('une victoire qui coûte une perte, donne des PX et laisse un vaincu à dépecer se lit au récit : les PX en suite, la perte en ligne, « Dépecer » au bout du vaincu, qui joue son jeu', () => {
    const v = ouvrir('auto', 21, { adverses: ['gobelin', 'grand-loup'], px: 20 });
    try {
      for (let n = 0; n < 5 && !v.racine.querySelector('.main .ecran-plein'); n++) {
        avancerJusquALaMain(v.ecran, v.racine);
        if (!v.racine.querySelector('.main .ecran-plein')) presserLaFenetre(v.racine);
      }
      const recit = v.racine.querySelector<HTMLElement>('.main .ecran-plein')!;
      expect(recit, 'aucun récit posé').toBeTruthy();
      expect(texteDe(recit.querySelector('[data-place="issue/suite"]')), 'les PX de la victoire').toBe(t('ecran.victoire.px.chacun', { px: 20 }));
      expect(recit.querySelectorAll('[data-place="fenetre/pleine-gauche"] .ligne-b').length, 'la perte du membre touché').toBe(1);
      const depecer = recit.querySelector<HTMLElement>('[data-place="fenetre/pleine-centre"] .options [data-jeu]')!;
      const jeu = JSON.parse(depecer.dataset.jeu!) as { type: string; args: string[] };
      expect([depecer.closest('.ligne-de-liste')!.querySelector('.n')!.textContent, jeu.type, ...jeu.args.slice(0, 2)], 'le dépeçage au bout du vaincu')
        .toEqual(['Grand Loup', 'fenetreChoisir', 'victoire', 'depecer']);
    } finally {
      v.fermer();
    }
  });

  it('la coupure et le volume du son (#6000) se règlent dans l’en-tête en source vivante sans jouer dans la partie : la main reste telle quelle', () => {
    const t = ouvrir('manuel');
    try {
      vi.runAllTimers();
      expect(mainPosee(t.racine), 'la main posée').toBe(true);
      const main = t.racine.querySelector<HTMLElement>('.main')!;
      const pas = { id: 'pas', fichiers: ['pas.ogg'], volume: 0.5, canal: 'effets' as const };
      const pause = ouvrirLesOptions(t.racine);
      const touchee: MutationRecord[] = [];
      const observateur = new MutationObserver((rs) => touchee.push(...rs));
      observateur.observe(main, { childList: true, subtree: true, attributes: true });
      reglerLaReglette(t.racine, 'preference/volume-effets', 40);
      vi.runAllTimers();
      expect(gainDuSon(pas), 'le volume réglé').toBeCloseTo(0.2);
      cliquer(pause.querySelector('[data-id="preference/son-coupe/true"]')!);
      vi.runAllTimers();
      touchee.push(...observateur.takeRecords());
      observateur.disconnect();
      expect(gainDuSon(pas), 'la coupure réglée').toBe(0);
      expect(touchee.length, 'la main retouchée par un réglage du son').toBe(0);
      cliquer(pause.querySelector('[data-id="preference/combat-cadence/rapide"]')!);
      cliquer(pause.querySelector('[data-id="preference/son-coupe/false"]')!);
      expect(gainDuSon(pas), 'la coupure levée après un changement de cadence').toBeCloseTo(0.2);
      fermerLesOptions(t.racine);
      expect([pause.hidden, main.inert], 'la croix referme les options et rend la main').toEqual([true, false]);
      expect(t.racine.classList.contains('recit-pose'), 'les options refermées ne laissent pas l’écran au récit').toBe(false);
    } finally {
      reglerUnePreference(null, 'volume-effets', 1);
      t.fermer();
    }
  });

  it('« Passer » pose la file jusqu’à la main, « Échap » ouvre et ferme le menu, sans quitter la rencontre ouverte ; la fenêtre de fin pressée la rend au projet', () => {
    const t = ouvrir('manuel');
    try {
      vi.runAllTimers();
      basculer(t.racine, 'auto');
      expect(passer(t.racine), 'rien ne se déroule devant la fenêtre qui tient la main : aucun « Passer »').toBe(false);
      presserLaFenetre(t.racine);
      expect(passer(t.racine), '« Passer » tant que le combat se déroule').toBe(true);
      expect([t.ecran.hidden, t.close(), mainPosee(t.racine)], 'Passer').toEqual([false, null, true]);
      expect(t.racine.querySelector(PASSER), 'la file rattrapée, plus rien à passer').toBeNull();
      const menu = () => t.racine.querySelector<HTMLElement>('.pause')?.hidden === false;
      echap();
      expect([menu(), t.close(), mainPosee(t.racine)], 'Échap').toEqual([true, null, true]);
      echap();
      expect(menu(), 'Échap encore').toBe(false);
      for (let n = 0; n < 5 && !t.close(); n++) {
        presserLaFenetre(t.racine);
        passer(t.racine);
      }
      expect([t.ecran.hidden, t.close()?.issue]).toEqual([true, expect.stringMatching(/^(victoire|defaite)$/)]);
    } finally {
      t.fermer();
    }
  });

  /** Les fusions d'une rencontre jouée au clic : d'un clic au suivant, le dernier pas posé que le relevé a grandi sans
   *  pas neuf (`releveDesPas`) ; sa queue, perdue si elle n'est ni entrée au journal ni sonnée. Les graines où le relevé
   *  fusionne. */
  for (const graine of [1, 2, 3]) {
    it(`aucune fusion du relevé dans le pas déjà posé n’est perdue (manuel, graine ${graine})`, () => {
      const ns = combat as unknown as Record<string, unknown>;
      const vrai = combat.releveDuCombat;
      let pas: Pas[] = [];
      vi.spyOn(ns, 'releveDuCombat', 'get').mockReturnValue((...a: Parameters<typeof vrai>) => {
        const r = vrai(...a);
        pas = r.pas;
        return r;
      });
      reglerUnePreference(null, 'combat-cadence', 'manuel');
      const t = ouvrir('manuel', graine);
      const fusions: string[] = [];
      let queues = 0;
      let avant: { p: Pas; journal: number; effets: number; lignes: number; sons: number } | null = null;
      const verifier = () => {
        if (!avant || avant.p !== pas[pas.length - 1]) return;
        const { p } = avant;
        const lignes = p['journal.lignes'].slice(avant.journal).map((l) => l.texte);
        const sons = p.effets.slice(avant.effets).flatMap((e) => (e.quoi === 'son' ? [e.son.fichiers] : []));
        if (lignes.length || p.effets.length > avant.effets) queues++;
        const ecrites = lignesDuJournal(t.ecran).slice(avant.lignes);
        const sonnes = audio.lus.slice(avant.sons).map((a) => a.src.split('/').pop()!);
        const perdues = [...lignes.filter((l) => !ecrites.includes(l)), ...sons.filter((f) => !sonnes.some((s) => f.includes(s))).map((f) => f.join(','))];
        if (perdues.length) fusions.push(`pas #${pas.indexOf(p)} : ${perdues.join(' ; ')}`);
      };
      t.ecran.addEventListener('click', () => {
        verifier();
        const p = pas[pas.length - 1];
        avant = p ? { p, journal: p['journal.lignes'].length, effets: p.effets.length, lignes: lignesDuJournal(t.ecran).length, sons: audio.lus.length } : null;
      }, { capture: true });
      try {
        jouerAuClic(t.ecran, () => !!t.close());
        verifier();
        expect(t.close(), 'la rencontre sans issue').toBeTruthy();
        expect(queues, 'aucune queue fusionnée dans un pas déjà posé').toBeGreaterThan(0);
        expect(fusions).toEqual([]);
      } finally {
        t.fermer();
      }
    });
  }

  it('ouvert sur une rencontre sans résultat reçu, l’écran pose l’état courant de la partie puis la main', () => {
    const ouverte = partieDuScenario('salle-et-reduit', 3, 'manuel');
    const ecran = document.createElement('div');
    document.body.replaceChildren(ecran);
    try {
      ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, partie: { ...ouverte, lignes: 0, jour: null }, recus: [], dessins: DESSINS, stockage: null, fin: () => {} });
      vi.runAllTimers();
      const racine = ecran.firstElementChild as HTMLElement;
      const combattants = ouverte.partie.etat().battle!.combatants.filter((c) => c.pos).length;
      expect([racine.querySelectorAll('.pion').length, mainPosee(racine)], 'les pions de la rencontre et la main').toEqual([combattants, true]);
    } finally {
      ouverte.partie.fermer();
    }
  });

  it('aucun clic ni changement dans l’écran ne remonte à la page qui l’entoure (vitesse, main, cadence, son, journal)', () => {
    const ouverte = partieDuScenario('salle-et-reduit', 3, 'manuel');
    const page = document.createElement('div');
    const ecran = document.createElement('div');
    page.append(ecran);
    document.body.replaceChildren(page);
    let recus = 0;
    for (const type of ['click', 'change']) page.addEventListener(type, () => recus++);
    try {
      ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, partie: { ...ouverte, lignes: 0, jour: null }, recus: [ouverte.lancement], dessins: DESSINS, stockage: null, fin: () => {} });
      vi.runAllTimers();
      const racine = ecran.firstElementChild as HTMLElement;
      expect(racine.querySelector('[data-id^="preference/"]')).toBeNull();
      const presses = ['.main [data-jeu]', '.chrome-du-combat [data-id="journal"]', '.combat-tete [data-geste="menu"]', '.pause [data-id="reglages"]', '.pause [data-id="preference/son-coupe/true"]', '.pause .reglette', '.pause [data-piece="fermer"]'].map((sel) => {
        const el = racine.querySelector(sel);
        if (el) cliquer(el);
        vi.runAllTimers();
        return [sel, !!el];
      });
      expect(presses.filter(([, trouve]) => !trouve), 'des commandes absentes').toEqual([]);
      expect(recus, 'des clics remontés à la page').toBe(0);
    } finally {
      reglerUnePreference(null, 'son-coupe', false);
      reglerUnePreference(null, 'volume-effets', 1);
      ouverte.partie.fermer();
    }
  });
});
