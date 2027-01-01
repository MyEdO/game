// @vitest-environment jsdom
/** Le tableau de la place et le carnet du groupe, joués dans la page de Skeggi (`skeggi-page.ts`) : la partie joueur
 *  reprise en scène à la tour d'Eriksson, l'écran du lieu ouvert d'elle, l'annonce ouverte au tableau en page du carnet, le tableau refermé par sa
 *  croix et rouvert, l'annonce prise par « Prendre », le lieu qui dit l'objectif inscrit au carnet et l'y ouvre, puis le carnet rouvert
 *  par sa pastille ; la route au tour, la compagnie rejointe et quittée. MyEdO/game#7024 ; MyEdO/game#7025 */
import { texteDe } from '../../../src/lib/insecables.testkit';
import { describe, expect, it, onTestFinished } from 'vitest';
import { formatJourImperial, MINUTES_PER_DAY } from '../../../src/engine/clock';
import { argentEnMots, fromBrass } from '../../../src/engine/money';
import { AUTO_SLOT, ecrireLaSauvegarde } from '../../../src/hote/sauvegardes';
import { t } from '../../../src/i18n';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { entreeDe, flowFromEffects, PA_PER_CO, paquetDuJeu } from '../../../src/noyau';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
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
    expect(texteDe($('.joueur-de-campagne .gs-carnet h1'))).toContain(t('pont.carnet'));
    clic('[data-id="objectif/chasse-au-butin"]');
    const carnet = $('.joueur-de-campagne .gs-carnet')!;
    expect(carnet.textContent).toContain(formatJourImperial((Math.floor(gameTime / MINUTES_PER_DAY) + 64) * MINUTES_PER_DAY, cat));
    expect(carnet.textContent).toContain(t('carnet.etat.en-cours'));
    clic('[data-a="fermer-panneau"]');
    expect($('.joueur-de-campagne .gs-carnet'), 'la croix referme le carnet').toBeNull();
  }), 120000);

  it('de la carte, les rues du village se marchent sur-le-champ ; la route se joue jour après jour, chaque fenêtre au clic, jusqu’à la scène de l’arrivée (MyEdO/game#7024)', () => aLaTour(({ page, $, clic }) => {
    const lieuDit = () => $('.gs-lieu h1')?.textContent;
    const nomDuLieu = (id: string) => PAQUET.worldMap!.places.find((p) => p.id === id)!.label;
    const partir = (id: string) => {
      clic('[data-ouvrir="carte"]');
      $(`.gs-quartier[data-quartier="${id}"]`)!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      clic(`.gs-cite [data-partir="${id}"]`);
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

  it('une embuscade ordonnée de la carte prend sa semaine, puis son bilan se lit et rend la scène (MyEdO/game#8024)', () => aLaTour(({ $, clic }) => {
    const quartier = (id: string) => $(`.gs-quartier[data-quartier="${id}"]`)!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    clic('[data-ouvrir="carte"]');
    quartier('playa');
    clic('.gs-cite [data-partir="playa"]');
    const lieu = $('.gs-lieu h1')!.textContent;
    clic('[data-ouvrir="carte"]');
    quartier('cast-away');
    clic('.gs-cite [data-jeu*="embusquer"]');
    for (let i = 0; i < 80 && !$('[data-bilan-lu]'); i++) {
      const geste = ['jetValider', 'jetLancer', 'fenetreValider', 'fenetreFermer', 'jetRegler'].map((v) => `.joueur-de-campagne [data-jeu*="${v}"]:not([aria-disabled], :disabled)`).find((sel) => $(sel));
      expect(geste ?? $('[data-moment-lu]'), 'chaque fenêtre du guet offre son geste').toBeTruthy();
      clic(geste ?? '[data-moment-lu]');
    }
    const bilan = $('.joueur-de-campagne')!.textContent;
    expect([bilan!.includes(t('ecran.bilan.auDepart')), bilan!.includes(t('ecran.bilan.ailleurs'))]).toEqual([true, true]);
    expect(bilan, 'la course d’un instant jusqu’à la Playa n’est pas un voyage').not.toContain(t('ecran.depart.duree', { jours: 8 }));
    clic('[data-bilan-lu]');
    expect($('.gs-lieu h1')!.textContent, 'le groupe, resté sur place, revient à sa scène').toBe(lieu);
  }), 120000);

  it('une semaine passée sur place : l’occupation choisie reste en vue, et le bilan se lit avant de rendre la scène (MyEdO/game#7026)', () => aLaTour(({ $, clic }) => {
    const lieu = $('.gs-lieu h1')!.textContent;
    const vues: string[] = [];
    Element.prototype.scrollIntoView = function (this: Element) { vues.push(texteDe(this)!); };
    onTestFinished(() => { delete (Element.prototype as Partial<Element>).scrollIntoView; });
    clic('[data-ouvrir="carte"]');
    clic('[data-interlude]');
    clic('.gs-semaine .gs-corps .gs-ligne:not(.tenu, [aria-disabled="true"])');
    const tenue = texteDe($('.gs-semaine .gs-corps .gs-ligne.tenu'))!;
    expect(vues, 'la page y revient').toContain(tenue);
    clic('[data-semaine-passer]');
    for (let i = 0; i < 80 && !$('[data-bilan-lu]'); i++) {
      const geste = ['jetValider', 'jetLancer', 'fenetreValider', 'fenetreFermer', 'jetRegler', 'fenetreChoisir', 'cascadeChoisir'].map((v) => `.joueur-de-campagne [data-jeu*="${v}"]:not([aria-disabled="true"], :disabled)`).find((sel) => $(sel));
      expect(geste ?? $('[data-moment-lu]'), 'chaque fenêtre de la semaine offre son geste').toBeTruthy();
      clic(geste ?? '[data-moment-lu]');
    }
    clic('[data-bilan-lu]');
    expect($('.gs-lieu h1')!.textContent, 'la scène rendue').toBe(lieu);
  }), 120000);

  /** Le groupe à la tour, un objectif d'essai par titre de `titres`, chacun à suivre s'il le choisit, puis le dialogue d'Elsabeth ouvert. */
  function devantElsabeth(titres: readonly string[]) {
    const x = leGroupeEnSceneALaTour();
    x.partie.jouerLeFlowDeScene({ flow: flowFromEffects([
      { type: 'setFlag', flag: 'connu_a_skeggi' }, { type: 'setFlag', flag: 'candidats_juges' },
      ...titres.map((titre, i) => ({ type: 'setObjective' as const, id: `piste-d-essai-${i}`, titre, desc: titre, enRetrait: true as const })),
      { type: 'startDialogue', dialogue: { id: 'elsabeth' } },
    ]) });
    return x;
  }

  it('plusieurs pistes : le joueur en choisit une sur une carte, la suit, puis en change (MyEdO/game#7967)', () => aLaTour(({ page, $, clic }) => {
    for (let i = 0; i < 4 && $('.gs-conversation'); i++) page.querySelector<HTMLElement>('.gs-conversation')!.querySelectorAll<HTMLElement>('[data-reponse]').item(page.querySelectorAll('[data-reponse]').length - 1).click();
    const cartes = () => [...page.querySelectorAll<HTMLElement>('[data-piste]')];
    expect(cartes().map(texteDe).join(' '), 'chaque piste a sa carte').toMatch(/Première[^]*Seconde|Seconde[^]*Première/);
    cartes().find((c) => c.textContent!.includes('Première'))!.click();
    expect(cartes(), 'la piste prise, les cartes s’en vont').toHaveLength(0);
    expect($('.gs-but')!.textContent).toContain('Première');
    clic('[data-ouvrir="pistes"]');
    cartes().find((c) => c.textContent!.includes('Seconde'))!.click();
    expect($('.gs-but')!.textContent).toContain('Seconde');
  }, devantElsabeth(['Première', 'Seconde'])), 120000);

  it('un métier que l’on vous ouvre s’offre sur sa page, dit ce qu’il coûte et se laisse pour plus tard (MyEdO/game#7967)', () => aLaTour(({ $, clic }) => {
    clic('[data-reponse="r-embauche"]');
    for (let i = 0; i < 4 && $('[data-reponse]'); i++) clic('[data-reponse]');
    expect($('[data-metier="prendre"]')?.textContent).toMatch(/^.*Devenir .*\d+ points d’expérience/);
    clic('[data-metier-lu]');
    expect($('[data-metier="prendre"]'), 'laissé, il ne se propose plus').toBeNull();
    expect($('.gs-au-pied'), 'la scène reprend').not.toBeNull();
  }, devantElsabeth([])), 120000);

  it('le seul héros vendu au sterk : sa scène dit où il est captif et son prix ; sa semaine d’interlude s’ouvre sur ses gestes de thrall (MyEdO/game#7658)', () => {
    const x = leGroupeEnSceneALaTour();
    const heroId = x.partie.etat().party[0].id;
    x.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'heros', heroId, ops: [{ op: 'delit', gravite: 'odieux' }, { op: 'rangeeDeTable', table: { id: 'sanction-du-guet' }, value: 1 }] }]) });
    partie.jouerLeTour(x);
    aLaTour(({ $, page, clic }) => {
      expect(texteDe($('.gs-chrome'))).toContain('Captif : Les esclaves du sterk, La tour d’Eriksson, 10 couronnes pour sa liberté.');
      expect($('[data-ouvrir="carte"]') ?? $('[data-geste="nuit"]'), 'un captif ne voyage ni ne loge où il veut').toBeNull();
      clic('[data-interlude]');
      const missions = page.querySelector('.gs-semaine .gs-panneau')!;
      const fermee = (nom: string) => [...missions.querySelectorAll('button')].filter((b) => texteDe(b)!.startsWith(nom)).map((b) => b.getAttribute('aria-disabled') === 'true');
      expect(texteDe(missions.querySelector('.tenu')), 'une semaine de captif').toMatch(/^Servir le sterk/);
      expect(['Évasion', 'Servir le sterk', 'Banque'].map(fermee), 'rien que la geôle n’ouvre pas').toEqual([[false], [false], []]);
      expect(texteDe(missions)).not.toContain(t('interlude.carriere'));
      clic('[data-semaine-rester]');
      expect($('.gs-chrome'), 'la scène rendue').not.toBeNull();
    }, x);
  }, 120000);
});
