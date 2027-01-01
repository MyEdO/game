// @vitest-environment jsdom
/** L'écran de combat des pages restées à l'ancien kit (`COMBAT_EN_PANNEAUX`), joué au clic sur une rencontre ouverte. MyEdO/game#7875 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../src/i18n';
import { texteDe } from '../../src/lib/insecables.testkit';
import { sousLaCadence } from '../../src/hote/cadence.testkit';
import { jouerLeCombat } from '../../src/hote/combat';
import { ouvrirLaRencontre } from '../pions/rencontreOuverte.testkit';
import { avancerJusquALaMain, cliquer, GESTE_DU_RECIT, jouerAuClic, presserLaFenetre } from '../pions/ecranDeCombat.testkit';
import { fermerLeCombat, ouvrirLeCombat } from '../pions/ecranDeCombat';
import { poserLEcranDeJsdom } from '../pions/ecranDeJsdom.testkit';
import { retirerLaMain } from '../pions/mainDuJoueur';
import { installerLaPage, VIE_DE_LA_PAGE } from '../pions/page';
import { partieDuScenario, type Variante } from '../pions/partie.testkit';
import { TETE } from '../pions/plateau';
import type { Entete } from '../../src/hote/partieDeTest';
import { CADRES, tenirLaScene } from './ecran';
import { installerLesListesAChoisir } from '../kit/saisies';
import { COMBAT_EN_PANNEAUX } from './combat';

const ouvrirEnPanneaux = (cadence: Entete['cadence'], graine?: number, variante?: Variante, scenario?: string) => ouvrirLaRencontre(cadence, graine, variante, scenario, COMBAT_EN_PANNEAUX);

describe('la rencontre ouverte à l’écran de combat en panneaux', () => {
  const page = document.createElement('div');
  beforeAll(() => tenirLaScene(document.documentElement.appendChild(page)));
  afterAll(() => page.remove());

  sousLaCadence();
  poserLEcranDeJsdom();
  beforeEach(() => {
    installerLesListesAChoisir();
    vi.useFakeTimers();
  });
  afterEach(() => void vi.useRealTimers());

  it('les ronds du zoom se posent sur une scène fixe du kit, hors de tout rect du chrome du combat', () => {
    const { ecran, fermer } = ouvrirEnPanneaux('manuel');
    const [x, y, l, h] = ecran.querySelector<HTMLElement>('.zoom-du-combat > .scene-fixe > [data-rect]:has(> .ronds-du-zoom)')!.dataset.rect!.split(' ').map(Number);
    const chrome = (['round', 'ordre', 'journal', 'journal-entier', 'fin-du-tour', 'socle'] as const).filter((r) => {
      const [cx, cy, cl, ch] = CADRES[r];
      return x < cx + cl && cx < x + l && y < cy + ch && cy < y + h;
    });
    fermer();
    expect(chrome).toEqual([]);
  });

  it('les ronds du zoom rapprochent et éloignent le plateau d’un cran du joueur, chacun fermé à sa borne (#6549)', () => {
    const { ecran, fermer } = ouvrirEnPanneaux('manuel');
    const k = () => Number(ecran.querySelector<HTMLElement>('.plateau-cadre')!.style.getPropertyValue('--k'));
    const rond = (pas: string) => ecran.querySelector<HTMLButtonElement>(`.ronds-du-zoom [data-zoom="${pas}"]`)!;
    const fermes = () => [rond('1').disabled, rond('-1').disabled];
    try {
      expect(fermes()).toEqual([false, false]);
      const depart = k();
      for (let n = 0; n < 8; n++) cliquer(rond('1'));
      expect([fermes(), k() > depart]).toEqual([[true, false], true]);
      for (let n = 0; n < 16; n++) cliquer(rond('-1'));
      expect([fermes(), k() < depart]).toEqual([[false, true], true]);
    } finally {
      fermer();
    }
  });

  it('l’issue d’un combat rejoué se pose au récit : sa bannière, sa suite, aucune fenêtre du bas, et son geste le ferme', () => {
    const ouverte = partieDuScenario('salle-et-reduit', 7, 'auto');
    const issue = jouerLeCombat(ouverte, [ouverte.lancement]);
    ouverte.partie.fermer();
    const ecran = document.body.appendChild(document.createElement('div')), fin = vi.fn();
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, issue: { ...issue, issue: 'victoire' }, suite: 'La route est libre.', habit: COMBAT_EN_PANNEAUX, fin });
    fermerLeCombat();
    const recit = ecran.querySelector<HTMLElement>('.ecran-plein')!;
    expect([recit.querySelector('[data-piece="issue"] .banniere')!.textContent, recit.querySelector('[data-place="issue/suite"]')?.textContent, recit.querySelector('#jet')])
      .toEqual([t('fenetre.victoire'), 'La route est libre.', null]);
    expect(recit.querySelector('.scene-fixe')!.getAttribute('style'), 'la scène du récit posée à l’écran').toMatch(/scale\(/);
    const geste = recit.querySelector<HTMLElement>(GESTE_DU_RECIT)!;
    expect([JSON.parse(geste.dataset.jeu!), document.activeElement === geste], 'le geste en focus, qui finit le combat').toEqual([{ finDuCombat: true }, true]);
    cliquer(geste);
    expect([fin.mock.calls.length, ecran.hidden]).toEqual([1, true]);
  });

  it('au téléphone, seul ce que le chrome et la main dessinent prend le pointeur (MyEdO/game#7797)', () => {
    const t = ouvrirEnPanneaux('manuel');
    const style = document.createElement('style');
    style.textContent = ['hotes/pions/pions.css', 'hotes/ancien/pions.css', 'hotes/ancien/tour.css'].map((f) => readFileSync(f, 'utf8')).join('\n').replace(/@media \(max-width: 899px\)/g, '@media all');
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

  describe('les offres des entités du champ (#7930)', () => {
    const COFFRE = 'coffre-de-cour', CHEVAL = 'enemy-enc-pastilles-1';
    const offres = (t: ReturnType<typeof ouvrirEnPanneaux>) => [...t.racine.querySelectorAll<HTMLElement>('.pastilles-entite')];
    const offreDe = (t: ReturnType<typeof ouvrirEnPanneaux>, id: string) => offres(t).find((e) => e.dataset.sur === id)!;
    /** La main d'un tour qui offre de ramasser, de monter et de pousser. */
    const auChamp = (jouer: (t: ReturnType<typeof ouvrirEnPanneaux>) => void) => {
      const t = ouvrirEnPanneaux('manuel', 3, {}, 'pastilles-entite');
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
      const t = ouvrirEnPanneaux('manuel', 3, {}, 'pastilles-entite');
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

  it('un onglet de la barre s’ouvre au clic et le reste après un geste ; la liste d’une offre s’ouvre et se referme (#7448)', () => {
    const t = ouvrirEnPanneaux('manuel', 3, {}, 'dome');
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

  it('la fenêtre de victoire se monte au récit du kit, ses trois places dans la fenêtre du bas ; choisir le destinataire d’un objet le joue et le coche ; « Reprendre » la ferme et rend l’issue au projet', () => {
    installerLaPage('bois');
    const v = ouvrirEnPanneaux('auto', 3, { butin: ['Hache', 'Arc'] });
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

  it('une victoire qui coûte une perte, donne des PX et laisse un vaincu à dépecer se lit au récit : les PX en suite, la perte en ligne, « Dépecer » au bout du vaincu, qui joue son jeu', () => {
    const v = ouvrirEnPanneaux('auto', 21, { adverses: ['gobelin', 'grand-loup'], px: 20 });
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
});
