// @vitest-environment jsdom
/** Le tableau de la place et le carnet du groupe, joués dans la page de Skeggi (`skeggi-page.ts`) : la partie joueur
 *  reprise à la tour d'Eriksson, l'écran du lieu ouvert au gabarit `lieu` du kit, l'enseigne du tableau choisie sur le plan,
 *  chaque offre lue à droite et prise par « Prendre », puis le carnet ouvert
 *  par sa pastille, l'objectif et l'Ambition au rail, l'Ambition ouverte sur ses étapes. MyEdO/game#7024 */
import { describe, expect, it } from 'vitest';
import { formatJourImperial, MINUTES_PER_DAY } from '../../../src/engine/clock';
import { formatMoney, fromBrass } from '../../../src/engine/money';
import { AUTO_SLOT, ecrireLaSauvegarde } from '../../../src/hote/sauvegardes';
import { t } from '../../../src/i18n';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { entreeDe, PA_PER_CO, paquetDuJeu } from '../../../src/noyau';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { contenu } from '../skeggi';
import { demarrer } from '../skeggi-page';
import { leGroupeALaTour, sauver } from './skeggi.testkit';

const PAQUET = paquetDuJeu(contenu.campagnes[0]);
const OFFRES = PAQUET.worldMap!.places.find((p) => p.id === 'tour-d-eriksson')!.services!.find((s) => s.id === 'tableau-de-la-place')!.offres!;
const AMBITION = PAQUET.narratif.ambitions!.find((a) => a.id === 'trouver-une-carte')!;

describe('la page de Skeggi, à la tour d’Eriksson', () => {
  poserLEcranDeJsdom();

  it('l’écran du lieu montre la chasse (poseur, échéance, montant) et la carte (Ambition), prises par « Prendre » ; la pastille ouvre le carnet, l’objectif et l’Ambition au rail, l’Ambition ouverte sur ses étapes', () => {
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
      const x = leGroupeALaTour();
      const { catalogue: cat, gameTime } = x.partie.etat();
      ecrireLaSauvegarde(stockage, { ...contenu, id: contenu.id + '-joueur' }, AUTO_SLOT, sauver(x));
      x.partie.fermer();

      demarrer(page, stockage);
      clic('[data-panneau=lieux]');
      [...page.querySelectorAll<HTMLElement>('[data-resultats] .ligne-de-liste')].find((e) => e.textContent?.includes('Eriksson'))!.querySelector('button')!.click();
      clic('[data-jouer-ici]');
      clic('[data-reprendre]');
      clic('.joueur-de-campagne [data-jeu*="ouvrirLeLieu"]');
      clic('.ecran-plein.lieu .enseigne[data-service="service/tableau-de-la-place"]');

      const tableau = $('.ecran-plein.lieu .services')!;
      expect(tableau.querySelector('.titre')?.textContent).toBe(PAQUET.worldMap!.places.find((p) => p.id === 'tour-d-eriksson')!.services!.find((s) => s.id === 'tableau-de-la-place')!.label);
      const chasse = tableau.querySelector('[data-id="offre/chasse"]')!;
      expect(chasse.textContent).toContain(OFFRES.find((o) => o.id === 'chasse')!.label);
      for (const texte of [entreeDe('factions', 'bande-du-sterk', cat)!.label, t('op.frag.jours', { n: 64, s: 's' }), formatMoney(fromBrass(5 * PA_PER_CO))]) {
        expect(chasse.textContent).toContain(texte);
      }
      expect(tableau.querySelector('[data-id="offre/carte"]')!.textContent).toContain(AMBITION.desc);
      for (const id of ['chasse', 'carte']) {
        expect($(`[data-id="offre/${id}"] [data-id="${id}"]`)!.textContent).toBe(t('lieu.prendre'));
        clic(`[data-id="offre/${id}"] [data-id="${id}"]`);
      }

      clic('[data-id="fenetreFermer@ecranDuLieu"]');
      clic('.joueur-de-campagne [data-a="carnet"]');
      expect($('.joueur-de-campagne [data-piece="cartouche"]')?.textContent).toContain(t('pont.carnet'));
      expect($('[data-id="objectif/chasse-au-butin"]'), 'l’objectif au rail').not.toBeNull();
      expect($('[data-id="ambition/trouver-une-carte"]'), 'l’Ambition au rail').not.toBeNull();
      clic('[data-id="objectif/chasse-au-butin"]');
      const carnet = $('.joueur-de-campagne .vue')!;
      expect(carnet.textContent).toContain(formatJourImperial((Math.floor(gameTime / MINUTES_PER_DAY) + 64) * MINUTES_PER_DAY, cat));
      expect(carnet.textContent).toContain(t('carnet.etat.en-cours'));
      clic('[data-id="ambition/trouver-une-carte"]');
      const etapes = [...carnet.querySelectorAll<HTMLElement>('[data-id^="etape/"]')].map((e) => e.dataset.id);
      expect(etapes).toEqual(AMBITION.etapes.map((e) => `etape/${e.id}`));
      clic('[data-a="fermer-panneau"]');
      expect($('.joueur-de-campagne [data-piece="cartouche"]'), 'la croix referme le carnet').toBeNull();
      clic('[data-observer]');
    } finally {
      page.remove();
    }
  }, 120000);
});
