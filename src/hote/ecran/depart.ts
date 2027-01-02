import { jourImperial, argentEnMots, toBrass, humanizeRefus } from '../../noyau/index';
import type { Catalogue, DepartEnVue, PreparatifEnVue } from '../../noyau/index';
import { avecSigne } from '../../lib/avecSigne';
import { compteEnLettres, deElide, t } from '../../i18n';
import type { Projection } from '../formesDeLaProjection';
import { ligne, puce, boutonDeGeste, entite } from '../elements';
import type { Element, Entite } from '../elements';
import { libelleDuMode } from './carte';
import { recrutement } from './taverne';

/** Le nom du préparatif `p` : celui de ses vivres, sinon ses trois premiers objets, l'un ou l'autre. */
export function nomDuPreparatif({ sorte, objets }: Pick<PreparatifEnVue, 'sorte' | 'objets'>): string {
  if (sorte === 'vivres') return t('ecran.preparatifs.vivres');
  const noms = objets.slice(0, OBJETS_NOMMES).map((o, i) => (i ? o.charAt(0).toLowerCase() + o.slice(1) : o));
  const dernier = noms.pop() ?? '';
  return noms.length ? t('ecran.preparatifs.ou', { liste: noms.join(', '), dernier }) : dernier;
}
const OBJETS_NOMMES = 3;

/** Ce que sert le préparatif `p` du départ `d` : les bouches et les jours de ses vivres, l'Activité qu'il ouvre, ce qu'il
 *  apporte au Test du départ, sinon l'usage de sa sorte. */
function usageDuPreparatif({ sorte, activite, aide, requis }: PreparatifEnVue, { bouches, jours }: DepartEnVue): string {
  if (sorte === 'vivres') return t(bouches > 1 ? 'ecran.preparatifs.rations' : 'ecran.preparatifs.rationsPourUn', { rations: requis, bouches: compteEnLettres(bouches, 'f'), nBouches: bouches, jours: compteEnLettres(jours), nJours: jours });
  if (activite) return t('ecran.preparatifs.activite', { activite: deElide(activite.nom.charAt(0).toLowerCase() + activite.nom.slice(1)) });
  if (sorte === 'carte' || sorte === 'orientation' || sorte === 'activite') {
    if (aide && 'mod' in aide) return t('ecran.preparatifs.mod', { mod: avecSigne(aide.mod) });
    if (aide && 'dr' in aide) return t('ecran.preparatifs.dr', { dr: avecSigne(aide.dr) });
    return t('ecran.preparatifs.orientation');
  }
  return t(`ecran.preparatifs.${sorte}`);
}

/** Le départ que le groupe prépare (`Projection.depart`) : la date (`depart/date`), où il mène, son profil, sa saison et ses jours ; les façons de prendre la route quand il y en a plusieurs (`voyage`) ; chaque
 *  préparatif en entité (`necessaire/<id>`, `utile/<id>`), au ton de ce qu'il en porte, son usage, son compte et son achat,
 *  fermé de sa raison ; chaque poste de la route, qui le tient et le recrutement de qui le tiendrait (`poste/<id>`, `recrutement`) ; les vivres trop courts ; l'argent gardé
 *  pour la route et au cas où, que deux boutons règlent ; puis l'achat du tout. MyEdO/game#5602 */
export function depart(p: Projection, cat: Catalogue): Element[] {
  const d = p.depart;
  if (!d) return [];
  const { argent, epargner } = d;
  const montant = (garde: 'passages' | 'peages' | 'auberges' | 'epargne') => puce(garde, t(`ecran.preparatifs.${garde}`), argentEnMots(argent[garde]));
  const du = (frais: 'passages' | 'peages' | 'auberges') => (toBrass(argent[frais]) > 0 ? [montant(frais)] : []);
  return [
    ligne('depart/date', jourImperial(p.temps.date)),
    ligne('depart/vers', t('ecran.preparatifs.vers', { lieu: d.vers })),
    ligne('depart/sous', [d.profil, d.saison.charAt(0).toLowerCase() + d.saison.slice(1), t(d.allerRetour ? 'ecran.preparatifs.allerRetour' : 'ecran.preparatifs.aller', { jours: d.jours })].join(t('ecran.separateur'))),
    ...(d.voyage.modes.length > 1 ? [entite('voyage', t('ecran.preparatifs.voyage'), [
      ...(d.voyage.jusqua ? [ligne('jusqua', t('ecran.depart.voyage.jusqua', { lieu: d.voyage.jusqua }))] : []),
      ...d.voyage.modes.map((m) => boutonDeGeste(`mode/${m.id}`, libelleDuMode(m, cat), m.geste, humanizeRefus(m.refus, cat), m === d.voyage.choisi)),
    ])] : []),
    ...d.preparatifs.map((x): Entite => ({
      ...entite(`${x.necessaire ? 'necessaire' : 'utile'}/${x.id}`, nomDuPreparatif(x), [
        ligne('usage', usageDuPreparatif(x, d)),
        puce('compte', t('ecran.preparatifs.porte'), t('ecran.preparatifs.compte', { present: x.present, requis: x.requis })),
        ...(x.achat ? [boutonDeGeste('acheter', t(x.achat.unites > 1 ? 'ecran.preparatifs.acheterPlusieurs' : 'ecran.preparatifs.acheter', { n: x.achat.unites, prix: argentEnMots(x.achat.prix) }), x.achat.geste, null)]
          : [ligne('etat', humanizeRefus(x.refus, cat) ?? t('ecran.preparatifs.pret'), x.refus ? 'neutre' : 'reussite')]),
      ], x.present >= x.requis ? 'reussite' : x.necessaire ? 'alerte' : 'neutre'),
      icone: x.icone,
    })),
    ...(d.cargaison ? [entite('cargaison', t('ecran.preparatifs.cargaison'), [
      ...(d.cargaison.vers.length ? [ligne('usage', t('ecran.preparatifs.aLivrer', { lieux: d.cargaison.vers.join(', ') }))] : []),
      puce('charge', t('ecran.marche.charge'), t('ecran.marche.enc', { enc: d.cargaison.enc })),
      puce('valeur', t('ecran.preparatifs.valeur'), argentEnMots(d.cargaison.valeur)),
    ])] : []),
    ...d.postes.map((x) => entite(`poste/${x.activite?.id ?? 'route'}`, x.activite?.nom ?? t('ecran.preparatifs.trouverLaRoute'), [
      ...(x.requis === undefined ? [] : [puce('compte', t('ecran.preparatifs.presents'), t('ecran.preparatifs.compte', { present: x.qui.length, requis: x.requis }))]),
      x.qui.length ? ligne('qui', x.fauteDeVivres ? t('ecran.preparatifs.fauteDeVivres', { qui: x.qui.join(', ') }) : x.qui.join(', ')) : ligne('qui', t(x.requis === undefined ? 'ecran.preparatifs.personne' : 'ecran.preparatifs.aucun'), 'alerte'),
      ...(x.recruter ? [boutonDeGeste('recruter', t('ecran.preparatifs.recruter'), x.recruter, null)] : []),
    ], x.qui.length >= (x.requis ?? 1) ? 'neutre' : 'alerte')),
    ...(d.recrutement ? recrutement(d.recrutement, cat) : []),
    ...(d.vivres ? [ligne('depart/vivres', t(d.vivres.jours > 1 ? 'ecran.preparatifs.vivresPour' : d.vivres.jours === 1 ? 'ecran.preparatifs.vivresPourUn' : 'ecran.preparatifs.sansVivres', d.vivres), 'alerte')] : []),
    entite('argent', t('ecran.preparatifs.argent'), [
      puce('bourse', t('ecran.bourse'), argentEnMots(argent.bourse)),
      ...du('passages'), ...du('peages'), ...du('auberges'), montant('epargne'),
      ...(epargner.moins ? [boutonDeGeste('moins', t('ecran.preparatifs.garderMoins'), epargner.moins, null)] : []),
      ...(epargner.plus ? [boutonDeGeste('plus', t('ecran.preparatifs.garderPlus'), epargner.plus, null)] : []),
    ]),
    ...(d.tout ? [boutonDeGeste('tout', t('ecran.preparatifs.toutAcheter', { prix: argentEnMots(d.tout.prix) }), d.tout.geste, null)] : []),
  ];
}
