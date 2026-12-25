// @vitest-environment jsdom
/** Le tableau de la place et le carnet du groupe, joués dans la page de Skeggi (`skeggi-page.ts`) : la partie joueur
 *  reprise à la tour d'Eriksson, l'écran du lieu ouvert, l'annonce ouverte au tableau en page du carnet, le tableau refermé par sa
 *  croix et rouvert, l'annonce prise par « Prendre », le lieu qui dit l'objectif inscrit au carnet et l'y ouvre, puis le carnet rouvert
 *  par sa pastille ; la route au tour, la compagnie rejointe et quittée. MyEdO/game#7024 ; MyEdO/game#7025 */
import { texteDe } from '../../../src/lib/insecables.testkit';
import { describe, expect, it } from 'vitest';
import { formatJourImperial, MINUTES_PER_DAY } from '../../../src/engine/clock';
import { formatMoney, fromBrass } from '../../../src/engine/money';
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

/** Joue `jouer` sur la page de Skeggi où la partie `x`, qu'elle ferme, reprend à la tour d'Eriksson, l'écran du lieu ouvert,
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

  it('l’annonce s’ouvre depuis le lieu, la chasse (poseur, montant, délai) ; la croix la referme ; prise par « Prendre », le lieu revient et dit l’objectif inscrit au carnet, que « Lire » ouvre à sa page ; la pastille du lieu le rouvre', () => aLaTour(({ $, clic, catalogue: cat, gameTime }) => {
    expect($('.lieu-ouvert [data-observer]'), 'le retour à la carte, à l’écran du lieu').not.toBeNull();
    clic('[data-annonce="offre/chasse"]');
    expect($('.joueur-de-campagne [data-piece="cartouche"]')?.textContent, 'le tableau en page du carnet').toContain(PAQUET.worldMap!.places.find((p) => p.id === 'tour-d-eriksson')!.label);
    const chasse = OFFRES.find((o) => o.id === 'chasse')!;
    expect($('#rail [data-id="offre/chasse"]')?.textContent).toBe(chasse.label);
    const annonce = $('#affaire')!;
    for (const texte of [entreeDe('factions', 'bande-du-sterk', cat)!.label, t('op.frag.jours', { n: 64, s: 's' }), formatMoney(fromBrass(5 * PA_PER_CO))]) {
      expect(texteDe(annonce)).toContain(texte);
    }
    expect(annonce.querySelector('[data-jeu*="prendreLOffre"]')!.textContent).toBe(t('lieu.prendre'));
    clic('[data-a="fermer-panneau"]');
    clic('[data-annonce="offre/chasse"]');
    clic('#affaire [data-jeu*="prendreLOffre"]');
    expect($('[data-annonce="offre/chasse"]'), 'l’annonce prise quitte le lieu').toBeNull();
    expect($('.lieu-ouvert .avis')?.textContent, 'le lieu dit ce qui est inscrit').toContain('Inscrit au carnet');
    clic('.lieu-ouvert .avis [data-a="carnet"]');
    expect($('[data-id="objectif/chasse-au-butin"]')?.getAttribute('aria-pressed'), 'ouvert à sa page').toBe('true');
    clic('[data-a="fermer-panneau"]');
    clic('.joueur-de-campagne [data-a="carnet"]');
    expect($('.joueur-de-campagne [data-piece="cartouche"]')?.textContent).toContain(t('pont.carnet'));
    expect($('[data-id="objectif/chasse-au-butin"]'), 'l’objectif au rail').not.toBeNull();
    clic('[data-id="objectif/chasse-au-butin"]');
    const carnet = $('.joueur-de-campagne .vue')!;
    expect(carnet.textContent).toContain(formatJourImperial((Math.floor(gameTime / MINUTES_PER_DAY) + 64) * MINUTES_PER_DAY, cat));
    expect(carnet.textContent).toContain(t('carnet.etat.en-cours'));
    clic('[data-a="fermer-panneau"]');
    expect($('.joueur-de-campagne [data-piece="cartouche"]'), 'la croix referme le carnet').toBeNull();
    clic('[data-observer]');
  }), 120000);

  it('les rues du village se marchent sur-le-champ ; la sortie ordonnée, « Tour suivant » joue la route sur la carte du monde, chaque fenêtre au clic, jusqu’au lieu ouvert à l’arrivée (MyEdO/game#7024)', () => aLaTour(({ page, $, clic }) => {
    const lieuDit = () => $('.lieu-ouvert .de-titre')!.textContent;
    const depart = (vers: string) => {
      const rang = [...page.querySelectorAll<HTMLElement>('.lieu-ouvert [data-id^="trajet/"]')].find((e) => e.textContent!.includes(vers));
      expect(rang, vers).toBeDefined();
      return rang!.querySelector<HTMLButtonElement>('button:enabled')!;
    };
    const repondre = () => {
      const geste = ['jetValider', 'jetLancer', 'fenetreValider', 'fenetreFermer', 'jetRegler'].map((v) => `.joueur-de-campagne .vue [data-jeu*="${v}"]:enabled`).find((sel) => $(sel));
      expect(geste, 'chaque fenêtre offre son geste').toBeDefined();
      clic(geste!);
    };
    const nomDuLieu = (id: string) => PAQUET.worldMap!.places.find((p) => p.id === id)!.label;
    for (const rue of ['stockade', 'playa']) {
      depart(nomDuLieu(rue)).click();
      expect(lieuDit(), 'arrivé sans prendre le tour').toContain(nomDuLieu(rue));
    }
    depart(nomDuLieu('cast-away')).click();
    expect(lieuDit(), 'l’ordre attend le tour').toContain(nomDuLieu('playa'));
    clic('.joueur-de-campagne [data-tour]');
    expect($('.carte-du-tour')!.hidden).toBe(false);
    expect($('.carte-du-tour .cartouche .etiquette')!.textContent).toBe('Tour 1');
    for (let i = 0; i < 80 && !$('.carte-du-tour')!.hidden; i++) {
      expect($('.carte-du-tour [data-tour]:enabled'), 'le tour suivant fermé tant qu’une fenêtre tient la main').toBeNull();
      repondre();
    }
    expect(lieuDit()).toContain(nomDuLieu('cast-away'));
    [...page.querySelectorAll<HTMLButtonElement>('.lieu-ouvert [data-id^="service/"] button:enabled')].find((b) => b.textContent!.includes('Recueillir des informations'))!.click();
    expect($('.joueur-de-campagne .vue [data-jeu*="jetLancer"]'), 'un jet au lieu').not.toBeNull();
    expect($('.carte-du-tour')!.hidden, 'le jet se joue sur la carte').toBe(false);
    for (let i = 0; i < 9 && !$('.lieu-ouvert'); i++) repondre();
    $('.joueur-de-campagne [data-jeu*="changerDeCadre"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    depart(nomDuLieu('playa')).click();
    clic('.joueur-de-campagne [data-tour]');
    expect($('.carte-du-tour')!.hidden, 'le tour se joue, le groupe hors du plan montré').toBe(false);
    expect($('.carte-du-tour .de-titre')!.textContent, 'une journée de marche tient dans le tour').toContain(nomDuLieu('playa'));
  }), 120000);

  it('« Partir avec eux » : la carte suit la compagnie rejointe, qui se quitte à son lieu ; les héros reviennent au groupe (MyEdO/game#7024)', () => aLaTour(({ $, clic }) => {
    const nomDuHeros = () => $('.lieu-ouvert, .carte-du-tour')!.closest('.joueur-de-campagne')!.querySelector('[data-id^="heros/"]')?.textContent;
    const heros = nomDuHeros();
    const baie = $('.lieu-ouvert [data-jeu*="rejoindre"]')!.closest('.rang')!.textContent!;
    clic('.lieu-ouvert [data-jeu*="rejoindre"]');
    expect($('.carte-du-tour')!.hidden, 'la carte du monde suit l’employeur').toBe(false);
    expect($('.lieu-ouvert')).toBeNull();
    expect(nomDuHeros(), 'le héros parti reste à l’écran').toBe(heros);
    clic('.carte-du-tour [data-panneau="employeur"]');
    clic('.carte-du-tour [data-jeu*="quitter"]');
    expect($('.lieu-ouvert [data-jeu*="rejoindre"]')!.closest('.rang')!.textContent).toBe(baie);
  }), 120000);

  it('le seul héros vendu au sterk : sa carte dit où il est captif et son prix ; sa semaine d’interlude s’ouvre sur ses gestes de thrall (MyEdO/game#7658)', () => {
    const x = leGroupeEnSceneALaTour();
    const heroId = x.partie.etat().party[0].id;
    x.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'heros', heroId, ops: [{ op: 'delit', gravite: 'odieux' }, { op: 'rangeeDeTable', table: { id: 'sanction-du-guet' }, valeur: 1 }] }]) });
    partie.jouerLeTour(x);
    aLaTour(({ $, page, clic }) => {
      expect(texteDe($(`[data-id="heros/${heroId}"]`))).toContain('Captif : Les thralls du sterk, La tour d’Eriksson, 10 CO pour sa liberté.');
      expect($('.joueur-de-campagne [data-tour]:enabled'), 'le tour se joue sans lui').not.toBeNull();
      clic('[data-interlude]');
      const jet = () => ['jetValider', 'jetLancer'].map((v) => `.joueur-de-campagne .vue [data-jeu*="${v}"]:enabled`).find((sel) => $(sel));
      for (let sel = jet(); sel; sel = jet()) clic(sel);
      const boutons = [...page.querySelectorAll<HTMLButtonElement>('.joueur-de-campagne .vue button')];
      const ouvert = (nom: string) => boutons.find((b) => b.textContent!.startsWith(nom))?.disabled;
      expect(['Évasion', 'Servir le sterk', 'Racheter sa liberté'].map(ouvert), 'sans bourse, le rachat est fermé').toEqual([false, false, true]);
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
