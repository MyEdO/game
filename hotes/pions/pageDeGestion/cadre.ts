/** La pose d'un écran de la page de gestion : ses avis, son coin et son défilement. */
import { glose } from '../../kit/textes';
import { esc } from '../../kit/kit';
import { rondDuMenu } from '../../kit/rondDuMenu';
import { monterLeGabarit, type EcranMonte } from '../../kit/gabarits';
import { PAYSAGE_DU_SOIR } from '../../kit/paysage';
import { gravureDeScene } from '../../kit/piecesDeScene';
import { poserLEcran } from '../../kit/pose';
import type { Gestion } from './tenue';
import type { Consigne, Vue } from './vue';

export interface Cadre {
  avis: string;
  /** `avis`, à la place qu'un écran lui donne. */
  message: string;
  coin: string;
  /** Pose `ecran`, le menu de la partie au coin bas-droit de sa scène ; `garder` lui laisse son défilement. */
  poser(ecran: EcranMonte, apres?: () => void, options?: { sansCoin?: true; garder?: boolean }): void;
  /** Pose la page en scène `page` devant le décor du dernier lieu ; elle porte ses sorties. */
  poserLaPage(page: EcranMonte): void;
}

/** Le décor du dernier lieu, le soir avant lui. */
export const decorOuSoir = (g: Gestion): string => g.decorDuLieu || gravureDeScene(PAYSAGE_DU_SOIR, g.dessins);

/** Le cadre de la vue `v`, dont `suite` suit la pose de l'écran. */
export function cadreDe(g: Gestion, v: Vue, suite?: () => void): Cadre {
  const avis = v.refus ? glose({ texte: esc(v.refus), variante: 'avertissement' }) : '';
  const coin = g.menu ? rondDuMenu(g.dessins) : '';
  const cadre: Cadre = {
    avis, coin, message: avis ? `<div class="refus" role="alert">${avis}</div>` : '',
    poser: (ecran, apres, { sansCoin, garder } = {}) => poserLEcran(g.vue, ecran, {
      forcer: true, ...(garder ? {} : { repartir: true }), coin: sansCoin ? '' : coin,
      apres: () => {
        const plein = g.vue.querySelector('.ecran-plein');
        if (plein) g.taille?.observe(plein);
        g.poserLaVue(g.vue);
        apres?.();
        suite?.();
      },
    }),
    poserLaPage: (page) => cadre.poser(monterLeGabarit('pageHorsScene', { page, fond: decorOuSoir(g) }, g.dessins), undefined, { sansCoin: true }),
  };
  return cadre;
}

export const texteDeLaConsigne = ({ objectif, aide }: Consigne): string => glose({ texte: '<strong>' + esc(objectif) + '</strong> · ' + esc(aide) });

/** Une seule colonne : l'écran entier se défile. */
export const surUneColonne = (): boolean => window.innerWidth < 900;

export const defilementDeLaPage = (g: Gestion): number => g.vue.querySelector('.ecran-plein')?.scrollTop ?? 0;
export const defilerLaPage = (g: Gestion, y: number): void => { g.vue.querySelector('.ecran-plein')!.scrollTop = y; };
