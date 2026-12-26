// @vitest-environment jsdom
/** Le tableau de la place et le carnet du groupe, joués dans la page de Skeggi (`skeggi-page.ts`) : la partie joueur
 *  reprise en scène à la tour d'Eriksson, l'écran du lieu ouvert d'elle, l'annonce ouverte au tableau en page du carnet, le tableau refermé par sa
 *  croix et rouvert, l'annonce prise par « Prendre », le lieu qui dit l'objectif inscrit au carnet et l'y ouvre, puis le carnet rouvert
 *  par sa pastille ; la route au tour, la compagnie rejointe et quittée. MyEdO/game#7024 ; MyEdO/game#7025 */
import { texteDe } from '../../../src/lib/insecables.testkit';
import { describe, expect, it } from 'vitest';
import { formatJourImperial, MINUTES_PER_DAY } from '../../../src/engine/clock';
import { argentEnMots, fromBrass } from '../../../src/engine/money';
import { AUTO_SLOT, ecrireLaSauvegarde } from '../../../src/hote/sauvegardes';
import { t } from '../../../src/i18n';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { entreeDe, flowFromEffects, PA_PER_CO, paquetDuJeu } from '../../../src/noyau';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { PAGES } from '../../../scripts/web/accueil/accueil';
import { contenu, partie } from '../skeggi';
import { demarrer } from '../skeggi-page';
import { leGroupeALaTour, leGroupeEnSceneALaTour, sauver } from './skeggi.testkit';

const PAQUET = paquetDuJeu(contenu.campagnes[0]);
const OFFRES = PAQUET.worldMap!.places.find((p) => p.id === 'tour-d-eriksson')!.services!.find((s) => s.id === 'tableau-de-la-place')!.offres!;

/** Joue `jouer` sur la page de Skeggi où la partie `x`, qu'elle ferme, reprend en scène à la tour d'Eriksson,
 *  à son instant et sous son catalogue. */
function aLaTour(jouer: (o: { page: HTMLElement; $: (sel: string) => HTMLElement | null; clic: (sel: string) => void } & Pick<ReturnType<ReturnType<typeof leGroupeALaTour>['partie']['etat']>, 'catalogue' | 'gameTime'>) => void, x = leGroupeALaTour()): void {
  const page = document.createElement('main');
  page.dataset.theme = 'campagne';
  document.body.append(page);
  const $ = (sel: string) => page.querySelector<HTMLElement>(sel);
  const clic = (sel: string) => {
    expect($(sel), sel).not.toBeNull();
    $(sel)!.click();
    expect($('.joueur-de-campagne .refus')?.textContent ?? null, `refus après ${sel}`).toBeNull();
  };
  try {
    const stockage = stockageEnMemoire();
    const { catalogue, gameTime } = x.partie.etat();
    ecrireLaSauvegarde(stockage, { ...contenu, id: contenu.id + '-joueur' }, AUTO_SLOT, sauver(x));
    x.partie.fermer();
    demarrer(page, stockage, () => 1);
    clic('[data-id="continuer"]');
    jouer({ page, $, clic, catalogue, gameTime });
  } finally {
    page.remove();
  }
}

describe('la page de Skeggi, à la tour d’Eriksson', () => {
  poserLEcranDeJsdom();

  it('le tableau de la place s’aborde dans la scène : la chasse dit son poseur, son montant et son délai ; prise, elle s’inscrit au carnet, et le tableau ne la propose plus (MyEdO/game#7827)', () => aLaTour(({ page, $, clic, catalogue: cat, gameTime }) => {
    const chasse = OFFRES.find((o) => o.id === 'chasse')!;
    const annonce = () => [...page.querySelectorAll<HTMLElement>('[data-reponse]')].find((r) => texteDe(r)!.includes(chasse.label!)) ?? null;
    clic('[data-id="panneau-1"]');
    expect(texteDe(annonce())!.toLowerCase()).toContain(String(entreeDe('factions', 'bande-du-sterk', cat)!.label).toLowerCase());
    for (const texte of [t('op.frag.jours', { n: 64, s: 's' }), argentEnMots(fromBrass(5 * PA_PER_CO))]) {
      expect(texteDe(annonce())).toContain(texte);
    }
    clic('.gs-conversation [data-reponse="laisser"]');
    expect($('.gs-conversation'), 'la conversation quittée').toBeNull();
    clic('[data-id="panneau-1"]');
    annonce()!.click();
    expect(annonce(), 'l’annonce prise quitte le tableau').toBeNull();
    if ($('.gs-conversation')) clic('.gs-conversation [data-reponse="laisser"]');
    clic('[data-ouvrir="carnet"]');
    expect($('.joueur-de-campagne [data-piece="cartouche"]')?.textContent).toContain(t('pont.carnet'));
    clic('[data-id="objectif/chasse-au-butin"]');
    const carnet = $('.joueur-de-campagne .vue')!;
    expect(carnet.textContent).toContain(formatJourImperial((Math.floor(gameTime / MINUTES_PER_DAY) + 64) * MINUTES_PER_DAY, cat));
    expect(carnet.textContent).toContain(t('carnet.etat.en-cours'));
    clic('[data-a="fermer-panneau"]');
    expect($('.joueur-de-campagne [data-piece="cartouche"]'), 'la croix referme le carnet').toBeNull();
  }), 120000);

  it('de la carte, les rues du village se marchent sur-le-champ ; la route se joue jour après jour, chaque fenêtre au clic, jusqu’à la scène de l’arrivée (MyEdO/game#7024)', () => aLaTour(({ page, $, clic }) => {
    const lieuDit = () => $('.gs-lieu h1')?.textContent;
    const nomDuLieu = (id: string) => PAQUET.worldMap!.places.find((p) => p.id === id)!.label;
    const partir = (id: string) => {
      clic('[data-ouvrir="carte"]');
      $(`.carte-du-tour .lieu[data-lieu="${id}"]`)!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      clic(`.carte-du-tour [data-partir="${id}"]`);
    };
    for (const rue of ['stockade', 'playa']) {
      partir(rue);
      expect(lieuDit(), 'arrivé sans qu’un jour passe').toBe(nomDuLieu(rue));
    }
    partir('cast-away');
    for (let i = 0; i < 80 && lieuDit() !== nomDuLieu('cast-away'); i++) {
      const geste = ['jetValider', 'jetLancer', 'fenetreValider', 'fenetreFermer', 'jetRegler'].map((v) => `.joueur-de-campagne [data-jeu*="${v}"]:not([aria-disabled], :disabled)`).find((sel) => $(sel));
      expect(geste, 'chaque fenêtre de la route offre son geste').toBeDefined();
      clic(geste!);
    }
    expect(lieuDit()).toBe(nomDuLieu('cast-away'));
    expect(page.querySelector('.gs-membre'), 'le groupe y est en scène').not.toBeNull();
  }), 120000);

  it('« Partir avec eux » se dit au meneur de la compagnie de passage : le groupe la suit, et la quitte d’un mot à son lieu (MyEdO/game#7024 ; MyEdO/game#7827)', () => aLaTour(({ page, $, clic }) => {
    const rejoindre = '.gs-conversation [data-jeu*="rejoindre"]';
    const habitants = new Set(PAQUET.scenes.flatMap((s) => s.entities.map((e) => e.id)));
    const aborder = () => [...page.querySelectorAll<HTMLElement>('.gs-nom')].filter(({ dataset: { id } }) => !habitants.has(id!)).some(({ dataset: { id } }) => {
      clic(`.gs-nom[data-id="${id}"]`);
      if ($(rejoindre)) return true;
      clic('.gs-conversation [data-reponse="laisser"]');
      return false;
    });
    expect(aborder(), 'une compagnie qui emploie, dans la rue').toBe(true);
    const offre = texteDe($(rejoindre));
    clic(rejoindre);
    const quitter = '.gs-conversation [data-jeu*="quitter"]';
    expect($(rejoindre), 'engagé, rien à redemander').toBeNull();
    clic(quitter);
    expect(texteDe($(rejoindre)), 'la même offre, le groupe revenu').toBe(offre);
  }), 120000);

  it('le seul héros vendu au sterk : sa scène dit où il est captif et son prix ; sa semaine d’interlude s’ouvre sur ses gestes de thrall (MyEdO/game#7658)', () => {
    const x = leGroupeEnSceneALaTour();
    const heroId = x.partie.etat().party[0].id;
    x.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'heros', heroId, ops: [{ op: 'delit', gravite: 'odieux' }, { op: 'rangeeDeTable', table: { id: 'sanction-du-guet' }, valeur: 1 }] }]) });
    partie.jouerLeTour(x);
    aLaTour(({ $, page, clic }) => {
      expect(texteDe($('.gs-chrome'))).toContain('Captif : Les esclaves du sterk, La tour d’Eriksson, 10 CO pour sa liberté.');
      expect($('[data-ouvrir="carte"]') ?? $('[data-geste="nuit"]'), 'un captif ne voyage ni ne loge où il veut').toBeNull();
      clic('[data-interlude]');
      // L'événement de la période qui propose une Faveur se décline.
      const jet = () => ['jetValider', 'jetLancer', '\\"non\\"'].map((v) => `.joueur-de-campagne .vue [data-jeu*="${v}"]:enabled`).find((sel) => $(sel));
      for (let sel = jet(); sel; sel = jet()) clic(sel);
      const boutons = [...page.querySelectorAll<HTMLButtonElement>('.joueur-de-campagne .vue button')];
      const ouvert = (nom: string) => boutons.find((b) => b.textContent!.startsWith(nom))?.disabled;
      expect(['Évasion', 'Servir le sterk', 'Racheter sa liberté'].map(ouvert), 'sans bourse, le rachat est fermé').toEqual([false, false, true]);
      expect(boutons.filter((b) => b.textContent!.includes(t('interlude.carriere'))), 'rien que la geôle n’ouvre pas').toEqual([]);
      expect(ouvert('Banque')).toBeUndefined();
    }, x);
  }, 120000);
});

describe('l’accueil du site', () => {
  it('mène à la page de Skeggi, que construit le script de Lustrie', () => {
    const sansScript = PAGES.filter((p) => !p.construire).map((p) => p.dossier);
    expect(sansScript).toContain('lustrie/skeggi');
    expect(sansScript.filter((dossier) => !PAGES.some((p) => p.construire && dossier.startsWith(`${p.dossier}/`)))).toEqual([]);
  });
});
