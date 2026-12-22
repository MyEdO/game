// @vitest-environment jsdom
/** Le tableau de la place et le carnet du groupe, joués dans la page de Skeggi (`skeggi-page.ts`) : la partie joueur
 *  reprise à la tour d'Eriksson, l'écran du lieu ouvert, l'annonce ouverte au tableau en page du carnet, le tableau refermé par sa
 *  croix et rouvert, l'annonce prise par « Prendre », le lieu qui dit l'objectif inscrit au carnet et l'y ouvre, puis le carnet rouvert
 *  de la scène par sa pastille. MyEdO/game#7024 ; MyEdO/game#7025 */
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

describe('la page de Skeggi, à la tour d’Eriksson', () => {
  poserLEcranDeJsdom();

  it('l’annonce s’ouvre depuis le lieu, la chasse (poseur, montant, délai) ; la croix la referme ; prise par « Prendre », le lieu revient et dit l’objectif inscrit au carnet, que « Lire » ouvre à sa page ; la pastille rouvre le carnet hors du lieu', () => {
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
      clic('[data-id="jouer"]');
      clic('[data-panneau=lieux]');
      [...page.querySelectorAll<HTMLElement>('[data-resultats] .ligne-de-liste')].find((e) => e.textContent?.includes('Eriksson'))!.querySelector('button')!.click();
      clic('[data-jouer-ici]');
      clic('[data-reprendre]');
      clic('.joueur-de-campagne [data-jeu*="ouvrirLeLieu"]');

      expect($('.lieu-ouvert [data-observer]'), 'le retour à la carte, à l’écran du lieu').not.toBeNull();
      clic('[data-annonce="offre/chasse"]');
      expect($('.joueur-de-campagne [data-piece="cartouche"]')?.textContent, 'le tableau en page du carnet').toContain(PAQUET.worldMap!.places.find((p) => p.id === 'tour-d-eriksson')!.label);
      const chasse = OFFRES.find((o) => o.id === 'chasse')!;
      expect($('#rail [data-id="offre/chasse"]')?.textContent).toBe(chasse.label);
      const annonce = $('#affaire')!;
      for (const texte of [entreeDe('factions', 'bande-du-sterk', cat)!.label, t('op.frag.jours', { n: 64, s: 's' }), formatMoney(fromBrass(5 * PA_PER_CO))]) {
        expect(annonce.textContent).toContain(texte);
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
      clic('[data-id="fenetreFermer@ecranDuLieu"]');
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
    } finally {
      page.remove();
    }
  }, 120000);
});
