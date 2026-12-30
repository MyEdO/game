/**
 * LA HALLE EN SCÈNE (MyEdO/game#7984) : le marché de cargaison ouvert, dit à la page du comptoir (`ComptoirEnScene`). Ce qui s'y achète
 * et l'achat en composition (son transport, sa quantité, ce que chacun paie), ou les lots du groupe et ce qu'on en tire. Lecteur PUR.
 */
import {
  argentEnMots,
  bourseDeLaCompagnie,
  catalogueDu,
  fenetreDuJeu,
  formatMoney,
  humanizeRefus,
  marcheEnVue,
  reglageDuChoixDeFenetre,
  type Catalogue,
  type GesteDuNoyau,
  type Jeu,
  type MarcheEnVue,
} from '../noyau/index';
import { listeEt, t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import { minuscule, type ComptoirEnScene, type GesteAuComptoir, type ModeDuComptoir, type RegardAuComptoir } from './comptoirEnScene';
import type { Appel } from './elements';
import { NOM_DE_VERBE } from './verbes.generated';

type Partie = Jeu & { readonly catalogue?: Catalogue };
type Page = Pick<ComptoirEnScene, 'rayons' | 'vide' | 'choisi' | 'lignes' | 'annonce' | 'suite'>;

const CLE = 'marcheDeTerre';
/** Le pas de la quantité d'un achat, en points d'Encombrement. */
const PAS = 10;
const choix = (axe: string, valeur: unknown): Appel => ({ type: NOM_DE_VERBE.fenetreChoisir, args: [CLE, axe, valeur] });
const appel = ({ verbe, args }: GesteDuNoyau): Appel => ({ type: verbe, args });
const enc = (n: number) => t('ecran.marche.enc', { enc: n });

function acheter(s: Partie, m: MarcheEnVue, { choisi: vu }: RegardAuComptoir, cat: Catalogue): Page {
  const o = m.offres.find((x) => x.acheter.compose) ?? m.offres.find((x) => x.id === vu) ?? m.offres[0];
  const achat = o?.acheter.compose ? m.achat : null;
  const refus = o ? humanizeRefus(o.acheter.refus, cat) : null;
  const tuiles = m.offres.map((x) => ({
    id: x.id, nom: x.nom, precision: enc(x.dispo), prix: x.prixParEnc, tenue: x === o, pale: false,
    mention: x.nature ?? x.qualite?.nom ?? (x.evaluer ? t('ecran.marche.vinInconnu') : null),
    ...(x.acheter.refus ? {} : { jeu: appel(x.acheter.geste) }),
  }));
  return {
    rayons: { cote: false, liste: [{ nom: t('ecran.marche.prixParEnc'), tuiles }] },
    vide: m.offres.length ? null : t('ecran.marche.vide'),
    choisi: o ? {
      cle: o.id, nom: o.nom, faits: t('ecran.marche.parPointDEnc', { prix: argentEnMots(o.prixParEnc) }), mesures: [], qualites: [], membres: null,
      gestes: o.evaluer ? [{ nom: t('ecran.marche.evaluer'), precision: null, jeu: appel(o.evaluer.geste), refus: humanizeRefus(o.evaluer.refus, cat) }] : [],
      ...(achat ? { contrat: {
        termes: [
          { nom: t('ecran.marche.prix'), valeur: formatMoney(achat.base) },
          ...achat.variations.map((v) => ({ nom: t(`ecran.commerce.variation.${v.genre}`), valeur: `${avecSigne(v.pourcent)} %` })),
          { nom: t('ecran.commerce.total'), valeur: formatMoney(achat.total) },
        ],
        issues: { titre: t('ecran.marche.chacunPaie'), liste: achat.parts.map((p) => ({ nom: p.nom, valeur: formatMoney(p.part) })) },
      } } : {}),
    } : null,
    lignes: achat ? chargement(s, o.nom, achat, cat) : null,
    annonce: achat && m.marchandage ? t('ecran.marche.marchandera', { nom: m.marchandage.nom, valeur: m.marchandage.valeur }) : null,
    suite: !o ? null
      : achat ? { touche: 'Entrée', nom: t('ecran.comptoir.acheter', { prix: argentEnMots(achat.total) }), precision: null, jeu: choix('acheter', true), refus }
        : { touche: 'Entrée', nom: t('ecran.marche.choisirCombien'), precision: null, jeu: appel(o.acheter.geste), refus },
  };
}

/** La marchandise `nom` de l'achat en composition : sa quantité, dix de moins ou de plus, et qui la porte. */
function chargement(s: Partie, nom: string, achat: NonNullable<MarcheEnVue['achat']>, cat: Catalogue): ComptoirEnScene['lignes'] {
  const { bornes } = reglageDuChoixDeFenetre(s, CLE, 'encombrement', undefined, cat);
  const porteurs = reglageDuChoixDeFenetre(s, CLE, 'porteur', undefined, cat);
  const pas = (vers: number, signe: string, dit: string) => (vers === achat.enc ? [] : [{ nom: dit, signe, jeu: choix('encombrement', vers) }]);
  return {
    titre: t('ecran.commerce.chargement'), vider: null,
    liste: [{ nom, precision: enc(achat.enc), montant: null, gestes: bornes ? [
      ...pas(Math.max(bornes.min, achat.enc - PAS), '−', t('ecran.marche.moins')), ...pas(Math.min(bornes.max, achat.enc + PAS), '+', t('ecran.marche.plus')),
    ] : [] }],
    choix: [{ nom: t('ecran.marche.porteur'), valeurs: (porteurs.valeurs ?? []).map((v) => ({
      nom: v.libelle, precision: null, jeu: choix('porteur', v.valeur), refus: humanizeRefus(v.refus ?? null, cat), tenu: v.valeur === achat.porteur,
    })) }],
  };
}

function vendre(m: MarcheEnVue, { choisi: vu }: RegardAuComptoir, cat: Catalogue): Page {
  const lots = m.cargaison.flatMap((p) => p.lots);
  const l = lots.find((x) => x.uid === vu) ?? lots[0];
  const { devis } = l ?? {};
  const gestes: GesteAuComptoir[] = l ? [
    { nom: t('ecran.marche.brader'), precision: devis?.braderie ? formatMoney(devis.braderie) : null, jeu: appel(l.brader.geste), refus: humanizeRefus(l.brader.refus, cat) },
    ...l.deplacer.vers.slice(0, 1).map((v) => ({ nom: t('ecran.marche.confierA', { nom: v.nom }), precision: enc(l.deplacer.enc), jeu: appel(l.deplacer.geste), refus: humanizeRefus(l.deplacer.refus, cat) })),
  ] : [];
  return {
    rayons: { cote: false, liste: m.cargaison.filter((p) => p.lots.length).map((p) => ({ nom: p.nom, tuiles: p.lots.map((x) => (
      { id: x.uid, nom: x.nom, precision: enc(x.enc), prix: x.prixDeBase, mention: x.nature, tenue: x === l, pale: x.vendre.refus !== null })) })) },
    vide: l ? null : t('ecran.marche.rienAVendre'),
    choisi: l ? { cle: l.uid, nom: l.nom, faits: t('ecran.commerce.encA', { enc: l.enc, prix: formatMoney(l.prixParEnc) }), mesures: [], qualites: [], membres: null, gestes } : null,
    lignes: null,
    annonce: devis ? t(devis.cible === null ? 'ecran.marche.acheteurConnu' : devis.ragot ? 'ecran.marche.chancesApresRagot' : 'ecran.marche.chances', { cible: devis.cible ?? 0 }) : null,
    suite: l ? { touche: 'Entrée', nom: devis ? t('ecran.comptoir.vendre', { prix: argentEnMots(devis.estimation) }) : t('ecran.marche.vendre'), precision: null, jeu: appel(l.vendre.geste), refus: humanizeRefus(l.vendre.refus, cat) } : null,
  };
}

/** La halle ouverte, au `regard` du joueur ; `null` sans elle. */
export function marcheEnScene(s: Partie, regard: RegardAuComptoir): ComptoirEnScene | null {
  const cat = catalogueDu(s);
  const m = fenetreDuJeu(s)?.cle === CLE ? marcheEnVue(s, cat) : null;
  if (!m) return null;
  const tenu: ModeDuComptoir = regard.mode === 'vendre' ? 'vendre' : 'acheter';
  return {
    titre: t('ecran.commerce.laHalle'), lieu: m.demande.length ? t('ecran.marche.onCherche', { lieu: m.lieu, biens: listeEt(m.demande.map(minuscule)) }) : m.lieu,
    bourse: bourseDeLaCompagnie(s, s.compagnieDuGroupe),
    modes: (['acheter', 'vendre'] as const).map((mode) => ({ nom: t(`ecran.comptoir.mode.${mode}`), tenue: mode === tenu, regard: { mode, onglet: null, choisi: null } })),
    onglets: [], ...(tenu === 'vendre' ? vendre(m, regard, cat) : acheter(s, m, regard, cat)), commandes: [],
    gestes: tenu === 'acheter' && m.milieu ? [{ touche: 'C', nom: t('ecran.marche.milieu'), precision: null, jeu: appel(m.milieu.geste), refus: humanizeRefus(m.milieu.refus, cat) }] : [],
    sortie: { type: NOM_DE_VERBE.fenetreFermer, args: [CLE] },
  };
}
