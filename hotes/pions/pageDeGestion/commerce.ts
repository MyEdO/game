/** Le commerce d'un lieu : ce qui s'y dessine et ce qu'un geste y retient. */
import { t } from '../../../src/i18n';
import { auService, preparerAQuai, type TenueAuCommerce } from '../../../src/hote/commerce';
import { REGARD_NEUF } from '../../../src/hote/comptoirEnScene';
import type { Appel, Jeu } from '../../../src/hote/elements';
import { clesARetenir, cleDuJeu } from '../../../src/hote/fenetreDeCombat';
import { monterLeGabarit } from '../../kit/gabarits';
import type { Cadre } from './cadre';
import { retenirLeDecor, type Gestion, type Negoce } from './tenue';
import type { Panneau } from './vue';

/** Dessine le comptoir ou le commerce de la vue `v`, s'il s'y en ouvre un. */
export function dessinerLeCommerce(g: Gestion, v: Panneau, c: Cadre): boolean {
  const comptoir = v.comptoir?.(g.regard);
  if (!comptoir) g.regard = REGARD_NEUF;
  else {
    c.poserLaPage(monterLeGabarit('comptoirDeScene', { comptoir, sortie: t('ecran.comptoir.sortir'), refus: v.refus }, g.dessins));
    return true;
  }
  const tenue = g.negoce?.tenue ?? {}, duCommerce = v.commerce?.(tenue);
  if (!duCommerce) return false;
  const auJet = !!duCommerce['fenetre.titre']?.length, auQuai = v.disposition === 'port' || (auJet && !!g.negoce?.auQuai);
  g.negoce = { vue: v, auQuai, tenue, aRetenir: auJet ? clesARetenir(v.zones) : new Set() };
  c.poser(monterLeGabarit('commerceDeScene', { zones: { ...v.zones, ...duCommerce }, tenue, auQuai, refus: v.refus }, g.dessins), () => retenirLeDecor(g));
  return true;
}

/** Ce que tient la page du commerce sous sa tenue `tenue`, une pièce pressée. */
export function tenueAuClic(tenue: TenueAuCommerce, { commerceService: service, commerceChoisi: choisi, commerceVoie: voie }: DOMStringMap): TenueAuCommerce {
  if (service) return auService(tenue, service);
  return choisi ? { ...tenue, choisi, voie: undefined, recrues: undefined, hommes: undefined } : { ...tenue, voie, hommes: undefined };
}

/** Joue `jeu` au commerce `n` : ce qui se prépare à quai et la valeur à retenir d'un choix restent à la page, que
 *  `redessiner` montre ; ce que joue `jouer` les solde. */
export function jouerAuCommerce(n: Negoce, jeu: Appel, jouer: (jeu: Jeu) => void, redessiner: () => void): void {
  const preparee = preparerAQuai(n.tenue, jeu), cle = cleDuJeu(jeu);
  if (preparee ?? (n.aRetenir.has(cle) && n.tenue.retenue !== cle)) {
    n.tenue = preparee ?? { ...n.tenue, retenue: cle };
    return redessiner();
  }
  const { service, choisi, voie } = n.tenue;
  n.tenue = { service, choisi, voie };
  jouer(jeu);
}
