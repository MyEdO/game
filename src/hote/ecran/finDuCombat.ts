import { catalogueDu, compteAvantLesDegats, documentEnVue, nomEnVue, porteurParId, humanizeRefus } from '../../noyau/index';
import type { Catalogue, Jeu } from '../../noyau/index';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import type { MsgKey } from '../../i18n';
import { consigneDeLaCarte } from '../projection';
import { redigerLeDocument } from '../document';
import { recitDeLaFenetre } from '../recit';
import { ligne, puce } from '../elements';
import type { Element, Ligne, Ton } from '../elements';
import type { FaitVisible } from './etape';
import type { Combat } from './fenetreDeJet';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

/** Le texte du document remis (`documentEnVue`) ; son titre est celui de la fenêtre. */
export function texteDuDocument(etat: Jeu, cat: Catalogue = catalogueDuProcessus()): Element[] {
  const doc = documentEnVue(etat);
  return doc ? [ligne('lecture', redigerLeDocument(doc, cat).texte)] : [];
}

/** La victoire en attente, telle que son récit la dit (`recitDeLaFenetre`) : la suite de son titre, une ligne par
 *  morceau, ses pertes, puis ses vaincus ; le butin, le dépeçage et la sortie restent les gestes de la fenêtre. */
export function victoire(etat: Jeu, cat: Catalogue = catalogueDuProcessus()): Element[] {
  const r = etat.pendingVictory ? recitDeLaFenetre(etat, cat) : null;
  return r ? [...r['recit.titre'].flatMap((e) => e.elements), ...r['recit.pertes'], ...r['recit.vaincus'].filter((e) => e.type === 'ligne')] : [];
}

/** Ce que coûte un coup du compte `compte` à qui il reste `vie` Blessures. */
const ceQuIlCoute = ({ blessures, critiques }: NonNullable<ReturnType<typeof compteAvantLesDegats>>, vie: number): string => [
  t('ecran.destin.refus.blessures', { n: blessures }),
  blessures < vie ? t('ecran.destin.refus.reste', { n: vie - blessures }) : t('ecran.destin.refus.aTerre'),
  ...(critiques.length ? [t('ecran.destin.refus.critique')] : []),
].join(' · ');

/** Le Sauvetage par le Destin en attente : ce qui emporte le héros, ce qu'il subit sans sacrifice au détail (sa mort, ou
 *  le coup ou le sort avant les Dégâts, avec qui le porte et ce qu'il lui reste de Blessures), et ses Points de Destin. */
export function destinEnJeu(etat: Jeu & { readonly catalogue?: Catalogue }, cle: string): Element[] {
  const p = etat.pendingFateSave;
  const heros = p && porteurParId(etat, p.heroId);
  if (!heros) return [];
  const points = puce(`${cle}/points`, t('ecran.destin'), String(heros.fate ?? 0));
  if (p.source !== 'avantLesDegats') return [ligne(`${cle}/enjeu`, t(`ecran.destin.cause.${p.cause.genre}`), 'alerte', t('ecran.destin.refus')), points];
  const nom = (id: string) => garanti(nomEnVue(etat, id), id, 'corps du coup');
  const compte = compteAvantLesDegats(garanti(porteurParId(etat, p.cause.assaillantId), p.cause.assaillantId, 'corps du coup'), heros, p.touche, catalogueDu(etat));
  return [
    ligne(`${cle}/enjeu`, t(`ecran.destin.avantLesDegats.${p.touche.mode}`, { assaillant: nom(p.cause.assaillantId), cible: nom(heros.id) }), 'alerte',
      compte ? ceQuIlCoute(compte, heros.wounds.current) : t(`ecran.destin.refus.avantLesDegats.${p.touche.mode}`)),
    puce(`${cle}/blessures`, t('ecran.jauge.blessures'), `${heros.wounds.current} / ${heros.wounds.max}`),
    points,
  ];
}

/** Le libellé d'un besoin de privation sur sa puce. */
export const LIBELLE_DE_PRIVATION = {
  faim: 'prov.faim', soif: 'prov.soif', froid: 'exp.labelFroid', chaleur: 'exp.labelChaleur', air: 'suff.libelle',
} as const satisfies Record<Extract<FaitVisible, { genre: 'privation' }>['besoin'], MsgKey>;

/** Le ton de chaque issue du combat. */
const TON_DE_LA_FIN: Record<NonNullable<Combat['fin']>, Ton> = { victoire: 'reussite', defaite: 'echec', fuite: 'echec' };

/** Ce que le panneau du combat dit hors de ses jauges, quand aucune fenêtre ne tient la main : pourquoi la barre est
 *  fermée, ce que la carte attend du joueur (`consigneDuCiblage`), la fin du tour armée par un premier geste qui laisserait l'Action intacte (`finDeTourArmee`) ; la fin du
 *  combat. */
export function avisDuCombat(etat: Jeu & { readonly catalogue?: Catalogue }, c: Combat, fenetreOuverte: boolean, cat: Catalogue): Ligne[] {
  const attendue = fenetreOuverte || c.fin ? null : consigneDeLaCarte(etat);
  return [
    ...(attendue === null ? [] : [ligne('consigne', attendue)]),
    ...(c.barre.raison === null || fenetreOuverte || attendue !== null ? [] : [ligne('raison', humanizeRefus(c.barre.raison, cat), 'alerte')]),
    ...(c.finDeTourArmee && !fenetreOuverte ? [ligne('finDeTourArmee', t('ecran.finDeTourArmee'), 'alerte')] : []),
    ...(c.fin && !fenetreOuverte ? [ligne('fin', t('ecran.fin', { issue: t(`ecran.fin.${c.fin}`) }), TON_DE_LA_FIN[c.fin])] : []),
  ];
}
