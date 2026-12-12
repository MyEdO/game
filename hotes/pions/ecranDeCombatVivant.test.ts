// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as combat from '../../src/hote/combat';
import type { Pas } from '../../src/hote/combat';
import { sousLaCadence } from '../../src/hote/cadence.testkit';
import { redigerLEntree } from '../../src/hote/journal';
import type { Entete } from '../../src/hote/partieDeTest';
import { gainDuSon, reglerUnePreference } from '../../src/hote/preferences';
import type { RencontreClose } from '../../src/hote/rencontre';
import { audioEnregistre } from '../kit/audioEnregistre.testkit';
import { poserLEcranDeJsdom } from './ecranDeJsdom.testkit';
import type { DessinsDeLHote } from '../kit/elements';
import { fermerLeCombat, ouvrirLeCombat } from './ecranDeCombat';
import { ouvrirLesOptions, avancerJusquALaMain, basculer, cliquer, GESTE_DU_RECIT, jouerAuClic, mainPosee, presserLaFenetre } from './ecranDeCombat.testkit';
import { t } from '../../src/i18n';
import { partieDuScenario, type Variante } from './partie.testkit';

/** Les dessins de l'hôte de test : aucun tracé, un portrait par id. */
const DESSINS: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i data-combattant="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};

/** « La salle et le réduit » à la graine `graine`, en cadence `cadence`, sous la variante `variante`, ouverte à l'écran de combat en source vivante dans un écran
 *  du document ; `close`, lue à chaque appel, la rencontre close que l'écran de combat a rendue au projet (`fin`), `null` avant ;
 *  `poses`, les éléments posés dans l'écran depuis son ouverture, par classe. */
function ouvrir(cadence: Entete['cadence'], graine = 3, variante: Variante = {}) {
  const ouverte = partieDuScenario('salle-et-reduit', graine, cadence, variante);
  const ecran = document.createElement('div');
  document.body.replaceChildren(ecran);
  let close: RencontreClose | null = null;
  const ajoutes: Node[] = [];
  const garder = (rs: MutationRecord[]) => rs.forEach((r) => ajoutes.push(...r.addedNodes));
  const observateur = new MutationObserver(garder);
  observateur.observe(ecran, { childList: true, subtree: true });
  ouvrirLeCombat(ecran, { partie: { ...ouverte, lignes: 0, jour: null }, recus: [ouverte.lancement], dessins: DESSINS, stockage: null, fin: (c) => { close = c; } });
  const racine = ecran.firstElementChild as HTMLElement;
  const poses = (classe: string) => {
    garder(observateur.takeRecords());
    return ajoutes.filter((n) => n instanceof Element && n.classList.contains(classe)).length;
  };
  return { ecran, racine, close: () => close, poses, etat: () => ouverte.partie.etat(), fermer: () => ouverte.partie.fermer() };
}

/** Les lignes que le journal de l'écran de combat montre. */
const lignesDuJournal = (ecran: HTMLElement) => [...ecran.querySelectorAll('.journal li')].map((li) => li.textContent!);

describe('la rencontre ouverte de « La salle et le réduit » jouée dans l’écran de combat des pions (#5209, #6036)', () => {
  sousLaCadence();
  poserLEcranDeJsdom();
  let audio: ReturnType<typeof audioEnregistre>;
  beforeEach(() => {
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

  it('basculée de manuel à auto au premier tour d’un héros, la rencontre pose ses pas un à un, la main absente, jusqu’à la fenêtre de fin, puis rend son issue', () => {
    const t = ouvrir('manuel');
    try {
      vi.runAllTimers();
      for (let n = 0; n < 5 && !t.racine.querySelector('.pion.actif.camp-heros'); n++) {
        presserLaFenetre(t.racine);
        vi.runAllTimers();
      }
      expect(t.racine.querySelector('.main [data-zone="combat.offres"] [data-id="fin-de-tour"]:not([disabled])'), 'le tour n’est pas celui d’un héros').toBeTruthy();
      const barre = t.racine.querySelector('.main .barre-du-tour');
      expect(barre?.querySelector('[data-zone="combat.actif"]')?.textContent).toBeTruthy();
      expect(barre?.querySelectorAll('[data-id="fin-de-tour"]')).toHaveLength(1);
      expect(barre?.querySelector('.gestes-du-tour [data-id="fin-de-tour"]')).toBeNull();
      expect(barre?.querySelector('[data-id="attaque"]')).not.toBeNull();
      expect(t.racine.querySelector('[data-v], [data-id^="preference/combat-cadence"]')).toBeNull();
      expect(ouvrirLesOptions(t.racine).querySelector('[data-v]')).toBeNull();
      basculer(t.racine, 'auto');
      expect(t.racine.querySelector('#menu-du-combat [data-v="0"]')).not.toBeNull();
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

  it('la fenêtre de victoire se monte au récit du kit, ses trois places dans la fenêtre du bas ; choisir le destinataire d’un objet le joue et le coche ; « Reprendre » la ferme et rend l’issue au projet', () => {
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

  it('une victoire qui coûte une perte, donne des PX et laisse un vaincu à dépecer se lit au récit : les PX en suite, la perte en ligne, « Dépecer » au bout du vaincu, qui joue son jeu', () => {
    const v = ouvrir('auto', 6, { adverses: ['gobelin', 'grand-loup'], px: 20 });
    try {
      for (let n = 0; n < 5 && !v.racine.querySelector('.main .ecran-plein'); n++) {
        avancerJusquALaMain(v.ecran, v.racine);
        if (!v.racine.querySelector('.main .ecran-plein')) presserLaFenetre(v.racine);
      }
      const recit = v.racine.querySelector<HTMLElement>('.main .ecran-plein')!;
      expect(recit, 'aucun récit posé').toBeTruthy();
      expect(recit.querySelector('[data-place="issue/suite"]')!.textContent, 'les PX de la victoire').toBe(t('ecran.victoire.px.chacun', { px: 20 }));
      expect(recit.querySelectorAll('[data-place="fenetre/pleine-gauche"] .ligne-b').length, 'la perte du membre touché').toBe(1);
      const depecer = recit.querySelector<HTMLElement>('[data-place="fenetre/pleine-centre"] .options [data-jeu]')!;
      const jeu = JSON.parse(depecer.dataset.jeu!) as { type: string; args: string[] };
      expect([depecer.closest('.ligne-de-liste')!.querySelector('.n')!.textContent, jeu.type, ...jeu.args.slice(0, 2)], 'le dépeçage au bout du vaincu')
        .toEqual([expect.stringContaining('×1'), 'fenetreChoisir', 'victoire', 'depecer']);
    } finally {
      v.fermer();
    }
  });

  it('la coupure et le volume du son (#6000) se règlent dans l’en-tête en source vivante sans jouer dans la partie : la main reste telle quelle', () => {
    const t = ouvrir('manuel');
    try {
      vi.runAllTimers();
      expect(mainPosee(t.racine), 'la main posée').toBe(true);
      const main = t.racine.querySelector('.main')!;
      const touchee: MutationRecord[] = [];
      const observateur = new MutationObserver((rs) => touchee.push(...rs));
      observateur.observe(main, { childList: true, subtree: true, attributes: true });
      const pas = { id: 'pas', fichiers: ['pas.ogg'], volume: 0.5, canal: 'effets' as const };
      ouvrirLesOptions(t.racine);
      const curseur = t.racine.querySelector<HTMLInputElement>('.options-du-son [data-id="preference/volume-effets"] input')!;
      curseur.value = '40';
      curseur.dispatchEvent(new Event('change', { bubbles: true }));
      vi.runAllTimers();
      expect(gainDuSon(pas), 'le volume réglé').toBeCloseTo(0.2);
      cliquer(t.racine.querySelector('[data-coupure]')!);
      vi.runAllTimers();
      touchee.push(...observateur.takeRecords());
      observateur.disconnect();
      expect([t.racine.querySelector('[data-coupure]')!.getAttribute('aria-pressed'), gainDuSon(pas)], 'la coupure réglée').toEqual(['true', 0]);
      expect(touchee.length, 'la main retouchée par un réglage du son').toBe(0);
      const mixage = t.racine.querySelector('.mixage');
      basculer(t.racine, 'rapide');
      expect(t.racine.querySelector('.mixage')).not.toBe(mixage);
      cliquer(t.racine.querySelector('[data-coupure]')!);
      expect(t.racine.querySelector('[data-coupure]')!.getAttribute('aria-pressed')).toBe('false');
    } finally {
      reglerUnePreference(null, 'volume-effets', 1);
      t.fermer();
    }
  });

  it('« Passer » et « Échap » posent la file jusqu’à la main sans quitter la rencontre ouverte ; la fenêtre de fin pressée la rend au projet', () => {
    const t = ouvrir('manuel');
    try {
      vi.runAllTimers();
      basculer(t.racine, 'auto');
      cliquer(t.racine.querySelector('[data-v="0"]')!);
      expect([t.ecran.hidden, t.close(), mainPosee(t.racine)], 'Passer').toEqual([false, null, true]);
      fermerLeCombat();
      expect([t.ecran.hidden, t.close(), mainPosee(t.racine)], 'Échap').toEqual([false, null, true]);
      for (let n = 0; n < 5 && !t.close(); n++) {
        presserLaFenetre(t.racine);
        fermerLeCombat();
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
        const lignes = p.journal.slice(avant.journal).flatMap((e) => redigerLEntree(e) ?? []);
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
        avant = p ? { p, journal: p.journal.length, effets: p.effets.length, lignes: lignesDuJournal(t.ecran).length, sons: audio.lus.length } : null;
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
      ouvrirLeCombat(ecran, { partie: { ...ouverte, lignes: 0, jour: null }, recus: [], dessins: DESSINS, stockage: null, fin: () => {} });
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
      ouvrirLeCombat(ecran, { partie: { ...ouverte, lignes: 0, jour: null }, recus: [ouverte.lancement], dessins: DESSINS, stockage: null, fin: () => {} });
      vi.runAllTimers();
      const racine = ecran.firstElementChild as HTMLElement;
      expect(racine.querySelector('[data-v], .cadence, [data-id^="preference/"]')).toBeNull();
      ouvrirLesOptions(racine);
      const presses = ['.main [data-jeu]', '.mode-de-jeu [data-jeu]', '.options-du-son [data-jeu]', '[data-coupure]', '[data-j]'].map((sel) => {
        const el = racine.querySelector(sel);
        if (el) cliquer(el);
        vi.runAllTimers();
        return [sel, !!el];
      });
      const curseur = racine.querySelector<HTMLInputElement>('.options-du-son [data-id="preference/volume-effets"] input');
      if (curseur) curseur.dispatchEvent(new Event('change', { bubbles: true }));
      expect([...presses, ['curseur', !!curseur]].filter(([, trouve]) => !trouve), 'des commandes absentes').toEqual([]);
      expect(recus, 'des clics remontés à la page').toBe(0);
    } finally {
      reglerUnePreference(null, 'son-coupe', false);
      reglerUnePreference(null, 'volume-effets', 1);
      ouverte.partie.fermer();
    }
  });
});
