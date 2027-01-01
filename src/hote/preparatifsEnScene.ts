/**
 * LES PRÉPARATIFS EN SCÈNE (MyEdO/game#7967) : ce que la route demande au groupe, un besoin par ligne, s'il l'a ou ce qui lui
 * arrivera sans, et le geste qui y répond ; puis ce qui s'achète encore, sa bourse et ce qui lui manque au moment de partir.
 */
import {
  argentEnMots,
  catalogueDu,
  departEnVue,
  gagesAVenir,
  humanizeRefus,
  refusDuMontant,
  toBrass,
  type Catalogue,
  type DepartEnVue,
  type IconId,
  type Money,
  type PreparatifEnVue,
} from '../noyau/index';
import { enPhrase, listeEt, t } from '../i18n';
import { nomDuMode } from './ecran/carte';
import { nomDuPreparatif } from './ecran/depart';
import { boutonDeGeste, partsDeBourse, type Bouton, type Curseur, type Puce } from './elements';
import type { PartieDeLHote } from './jouerLeJeu';

type Partie = ReturnType<PartieDeLHote['partie']['etat']>;

/** Ce que la route elle-même coûte. */
const FRAIS = ['passages', 'peages', 'auberges'] as const;

/** Un besoin de la route : ce qu'il est, s'il est `couvert`, ce qui s'en dit, comment se nomme ce qui manque, et les gestes qui y répondent. */
export interface BesoinDeLaRoute { id: string; nom: string; icone: IconId; couvert: boolean; dit: string; manque: string; gestes: Bouton[] }

export interface PreparatifsEnScene {
  titre: string;
  sous: string[];
  besoins: BesoinDeLaRoute[];
  /** Ce qui sert sans être nécessaire, et s'achète ici. */
  utiles: Bouton[];
  bourse: Money;
  /** Ce que la route coûte : son nom, son montant. */
  frais: { nom: string; montant: Money }[];
  /** Ce que chacun paie en partant, passage et péages ; vide quand le groupe part sans payer, ou qu'un seul paie. MyEdO/game#3004 */
  parts: (Puce | Curseur)[];
  tout: Bouton | null;
  /** Ce qui manque au groupe au moment de partir, en une phrase ; `null` : rien. */
  manque: string | null;
}

/** L'achat du préparatif `p` au comptoir du lieu. */
const achats = (ps: readonly PreparatifEnVue[]): Bouton[] => ps.flatMap((p) => (p.achat
  ? [boutonDeGeste(`acheter/${p.id}`, t(p.achat.unites > 1 ? 'ecran.depart.acheterPlusieurs' : 'ecran.depart.acheter', { n: p.achat.unites, nom: nomDuPreparatif(p), prix: argentEnMots(p.achat.prix) }), p.achat.geste, null)] : []));

const manquants = (ps: readonly PreparatifEnVue[]): PreparatifEnVue[] => ps.filter((p) => p.present < p.requis);

/** Ce que tiennent les vivres du départ `d`. */
function ditDesVivres({ vivres, aller }: DepartEnVue): string {
  if (!vivres) return t('ecran.depart.manger.oui');
  if (vivres.jours === 0) return t('ecran.depart.manger.rien');
  if (vivres.jours >= aller) return t('ecran.depart.manger.aller', vivres);
  return t(vivres.jours === 1 ? 'ecran.depart.manger.unJour' : 'ecran.depart.manger.non', vivres);
}

/** Les besoins du départ `d`, dans l'ordre où ils tuent. */
function besoinsDe(d: DepartEnVue, cat: Catalogue): BesoinDeLaRoute[] {
  const de = (...sortes: PreparatifEnVue['sorte'][]) => d.preparatifs.filter((p) => sortes.includes(p.sorte));
  const ou = (p: PreparatifEnVue): string | null => (p.refus && humanizeRefus(p.refus, cat)?.replace(/\.$/, '')) || null;
  const besoin = (id: 'manger' | 'soigner' | 'dormir', ps: readonly PreparatifEnVue[], dit: string): BesoinDeLaRoute[] => {
    const absents = manquants(ps);
    return ps.length ? [{
      id, nom: t(`ecran.depart.${id}`), icone: ps[0].icone, couvert: !absents.length, dit, manque: t(`ecran.depart.manque.${id}`), gestes: achats(absents),
    }] : [];
  };
  /** `dit`, et la raison du seul `ps` absent qui ne s'achète pas. */
  const avecSaRaison = (dit: string, ps: readonly PreparatifEnVue[]): string => {
    const absents = manquants(ps), refus = absents.length === 1 && !absents[0].achat ? ou(absents[0]) : null;
    return refus ? `${dit} ${refus}.` : dit;
  };
  const [vivres, camp, soin, guides] = [de('vivres'), de('abri', 'couchage', 'vetement'), de('pansement'), de('carte', 'orientation')];
  const absents = manquants(camp).map((p) => [enPhrase(nomDuPreparatif(p)), ou(p)].flatMap((x, i) => (x ? [i ? `(${enPhrase(x)})` : x] : [])).join(' '));
  const route = d.postes.filter((p) => p.activite === null);
  const guide = [...new Set(route.flatMap((p) => p.qui))];
  return [
    ...besoin('manger', vivres, avecSaRaison(ditDesVivres(d), vivres)),
    ...besoin('soigner', soin, avecSaRaison(manquants(soin).length ? t('ecran.depart.soigner.non', { present: soin[0].present, requis: soin[0].requis }) : t('ecran.depart.soigner.oui'), soin)),
    ...besoin('dormir', camp, absents.length ? t('ecran.depart.dormir.non', { liste: listeEt(absents) }) : t('ecran.depart.dormir.oui')),
    ...(route.length ? [{
      id: 'route', nom: t('ecran.depart.route'), icone: 'voyage/boussole', couvert: guide.length > 0,
      dit: guide.length ? t('ecran.depart.route.oui', { qui: listeEt(guide) }) : t('ecran.depart.route.non'), manque: t('ecran.depart.manque.route'), gestes: achats(manquants(guides)),
    } satisfies BesoinDeLaRoute] : []),
    ...d.postes.flatMap((p): BesoinDeLaRoute[] => (p.activite && p.requis !== undefined ? [{
      id: `poste/${p.activite.id}`, nom: p.activite.nom, icone: 'nautique/equipage', couvert: p.qui.length >= p.requis, dit: p.qui.length >= p.requis ? listeEt(p.qui) : t('ecran.depart.poste.non', { present: p.qui.length, requis: p.requis }), manque: enPhrase(p.activite.nom),
      gestes: p.recruter ? [boutonDeGeste(`recruter/${p.activite.id}`, t('ecran.preparatifs.recruter'), p.recruter, null)] : [],
    }] : [])),
    { id: 'compagnie', nom: t('ecran.depart.compagnie'), icone: 'nautique/equipage', couvert: d.bouches > 1, dit: d.bouches > 1 ? t('ecran.depart.compagnie.oui', { n: d.bouches }) : t('ecran.depart.compagnie.non'), manque: t('ecran.depart.manque.compagnie'), gestes: [] },
  ];
}

type FaconDePartir = DepartEnVue['voyage']['modes'][number];

/** Le nom de la façon `m` de partir : le bateau du groupe, la place qu'il paie à bord, sinon son mode. */
const nomDeLaFacon = (m: FaconDePartir): string =>
  (m.prix && !m.aSoi ? t('ecran.depart.voyage.passage', { mode: m.mode.nom.toLowerCase() }) : nomDuMode(m));

/** La façon `m` de partir, ses jours de route et ce qu'elle coûte. */
const ditDeLaFacon = (m: FaconDePartir): string => [
  nomDeLaFacon(m), ...(m.jours === null ? [] : [t('ecran.carte.jours', { n: m.jours })]), ...(m.prix ? [argentEnMots(m.prix)] : m.aSoi ? [t('ecran.depart.voyage.gratuit')] : []),
].join(' · ');

/** Comment le groupe prend la route au départ `d` : sa façon, puis chaque autre, un geste, ou la raison qui la ferme ; rien quand il n'y en a qu'une. MyEdO/game#6516 */
function besoinDuVoyage({ voyage: { modes, choisi, jusqua } }: DepartEnVue, cat: Catalogue): BesoinDeLaRoute[] {
  if (!choisi || modes.length < 2) return [];
  const autres = modes.filter((m) => m !== choisi).map((m) => ({ m, refus: humanizeRefus(m.refus, cat) }));
  return [{
    id: 'voyage', nom: t('ecran.preparatifs.voyage'), icone: choisi.mode.icone, couvert: true, manque: '',
    dit: [
      ...(jusqua ? [t('ecran.depart.voyage.jusqua', { lieu: jusqua })] : []), `${ditDeLaFacon(choisi)}.`,
      ...autres.flatMap(({ m, refus }) => (refus && (m.aSoi || !choisi.aSoi) ? [t('ecran.depart.voyage.ferme', { mode: nomDeLaFacon(m), raison: refus })] : [])),
    ].join(' '),
    gestes: autres.flatMap(({ m, refus }) => (refus ? [] : [boutonDeGeste(`mode/${m.id}`, ditDeLaFacon(m), m.geste, null)])),
  }];
}

/** Les gages que le départ `d` laisse à payer, que la bourse suffise ou non une fois ses frais payés ; rien sans personne à payer. MyEdO/game#7976 */
function besoinDesGages(s: Partie, { argent, jours }: DepartEnVue): BesoinDeLaRoute[] {
  const { noms, semaine, total } = gagesAVenir(s, jours);
  if (!noms.length) return [];
  const reste = toBrass(argent.bourse) - FRAIS.reduce((somme, f) => somme + toBrass(argent[f]), 0), couvert = reste >= toBrass(total);
  return [{
    id: 'gages', nom: t('ecran.depart.gages'), icone: 'ressource/bourse', couvert, gestes: [], manque: t('ecran.depart.manque.gages'),
    dit: t(couvert ? 'ecran.depart.gages.oui' : noms.length > 1 ? 'ecran.depart.gages.nonPlusieurs' : 'ecran.depart.gages.non', { qui: listeEt(noms), semaine: argentEnMots(semaine), total: argentEnMots(total) }),
  }];
}

/** Les sortes de préparatif qu'un besoin dit déjà. */
const DITES: ReadonlySet<PreparatifEnVue['sorte']> = new Set(['vivres', 'abri', 'couchage', 'vetement', 'pansement', 'carte', 'orientation'] as const);

/** La chance d'une rencontre en route ; rien sans elle. LDB 51 l.208 */
const ditDeLaRencontre = ({ rencontre: r }: DepartEnVue): string[] =>
  (r ? [r.chances === r.faces ? t('ecran.depart.rencontre.certaine') : t(`ecran.depart.rencontre.${r.par}`, { chances: r.chances, faces: r.faces })] : []);

/** Ce que chacun paie du départ `d` : rien s'il ne coûte rien, ou qu'un seul paie. MyEdO/game#3004 */
function partsDuDepart(s: Partie, { argent: { davance } }: DepartEnVue): (Puce | Curseur)[] {
  const parts = toBrass(davance) > 0 ? partsDeBourse(s, 'passage', davance, !!refusDuMontant(s, davance)).slice(0, -1) : [];
  return parts.length > 1 ? parts : [];
}

/** Le départ que le groupe de `s` prépare ; `null` sans lui. PUR. */
export function preparatifsEnScene(s: Partie): PreparatifsEnScene | null {
  const cat = catalogueDu(s);
  const d = departEnVue({ ...s, catalogue: cat });
  if (!d) return null;
  const besoins = [...besoinDuVoyage(d, cat), ...besoinsDe(d, cat), ...besoinDesGages(s, d)];
  const manque = besoins.filter((b) => !b.couvert).map((b) => b.manque);
  return {
    titre: t('ecran.depart.titre', { lieu: d.vers }),
    sous: [t(d.aller > 1 ? 'ecran.depart.sous' : 'ecran.depart.sousPourUn', { aller: d.aller }), ...(d.allerRetour ? [t('ecran.depart.retour', { jours: d.jours })] : []), ...ditDeLaRencontre(d)],
    besoins, manque: manque.length ? t('ecran.depart.risque', { liste: listeEt(manque) }) : null,
    utiles: achats(manquants(d.preparatifs.filter((p) => !DITES.has(p.sorte)))),
    bourse: d.argent.bourse,
    frais: FRAIS.flatMap((f) => (toBrass(d.argent[f]) > 0 ? [{ nom: t(`ecran.preparatifs.${f}`), montant: d.argent[f] }] : [])),
    parts: partsDuDepart(s, d),
    tout: d.tout && boutonDeGeste('tout', t('ecran.preparatifs.toutAcheter', { prix: argentEnMots(d.tout.prix) }), d.tout.geste, null),
  };
}
