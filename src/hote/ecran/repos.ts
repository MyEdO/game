import { fragmentDeRecuperation, formatMoney, LIBELLES_DE_CHAMBRE, TITRE_DE_LA_NUIT, humanizeRefus } from '../../noyau/index';
import type { Catalogue, IconId } from '../../noyau/index';
import { t } from '../../i18n';
import type { Projection } from '../formesDeLaProjection';
import { ligne, puce } from '../elements';
import type { Bouton, Choix, Element } from '../elements';
import { scene, paysageDeLaHalte } from './voyage';

export type Repos = NonNullable<Projection['repos']>;

/** L'entrée de règle qui dit ce que coûte l'alerte d'un dormeur, à son survol. MyEdO/game#6891 */
export const REGLE_DE_L_ALERTE = { ventreVide: 'faim-et-soif', expositions: 'exposition', refusDeRecuperation: null } as const satisfies Record<Repos['dormeurs'][number]['alertes'][number]['genre'], string | null>;

/** Ce qui attend un dormeur cette nuit, en texte. */
export function texteDeLAlerte(a: Repos['dormeurs'][number]['alertes'][number]): string {
  switch (a.genre) {
    case 'refusDeRecuperation': return fragmentDeRecuperation(a.motif);
    case 'ventreVide': return t('rf.ventreVide');
    case 'expositions': return t('rf.expositions', { n: a.n });
  }
}

/** La nuit en tête de la scène : le titre de son toit, son lieu (une route : ses deux extrémités), ses nuits et sa
 *  qualité hors de la normale. */
function momentDuRepos(r: Repos): string {
  const lieu = 'nom' in r.lieu ? r.lieu.nom : t('rf.lieuRoute', { from: r.lieu.route.deNom, to: r.lieu.route.versNom });
  return [`${t(TITRE_DE_LA_NUIT[r.toit])} — ${lieu}`, ...(r.nuits > 1 ? [t('rf.nuits', { n: r.nuits })] : []), ...(r.qualite === 'normale' ? [] : [t(`rf.qualite.${r.qualite}`)])].join(' · ');
}

/** Le temps de la nuit en texte : le Plein air qui en dispense, sinon le mauvais temps et la tente qui en abrite, en
 *  alerte ; rien par temps clément. */
function tempsDuRepos(nuit: Repos['temps']): { texte: string; alerte: boolean } | null {
  if (nuit.pleinAir) return { texte: t('rf.pleinAirDispense'), alerte: false };
  if (nuit.severite === 'clement') return null;
  return { texte: [t(nuit.severite === 'extreme' ? 'rf.tempsDeChien' : 'rf.mauvaisTemps'), ...(nuit.abrite ? [t('rf.tenteAbrite')] : [])].join(' — '), alerte: true };
}

/** Un réglage d'un dormeur en choix : chaque valeur que le lieu lui offre, la sienne pressée, chacune fermée par sa raison. */
export const choixDuDormeur = (id: string, c: Repos['dormeurs'][number]['pitance'], cat: Catalogue): Choix => ({
  type: 'choix', id, ton: 'neutre', libelle: c.libelle, focus: false, refus: null,
  valeurs: c.valeurs.map((v, i): Bouton => {
    const lit = 'chambre' in v ? (v as Repos['dormeurs'][number]['couchage']['valeurs'][number]).chambre : null;
    const detail = lit && lit.occupants.length ? t(LIBELLES_DE_CHAMBRE[lit.couchage].prise, { n: lit.numero, lits: lit.lits }) : null;
    const occupe = lit?.occupants.length ?? 0;
    return {
      type: 'bouton', id: String(i), libelle: v.libelle, jeu: { type: v.geste.verbe, args: v.geste.args }, presse: v.choisie, focus: false, detail, touche: null, refus: humanizeRefus(v.refus, cat),
      ...(lit && occupe ? { jauge: { type: 'jauge', id: 'lits', ton: 'neutre', libelle: t('rf.chambres'), courant: occupe, max: lit.lits, texte: t('rf.occupation', { n: occupe, lits: lit.lits }) } } : {}),
    };
  }),
});

/** Le dessin de chaque offre de la maison. */
const DESSIN_DE_L_OFFRE: Record<NonNullable<Repos['offres']>[number]['id'], IconId> = { commune: 'repos/lit', chambre: 'interface/cle', belle: 'interface/cle', grande: 'interface/cle', repas: 'repos/ragout' };

/** La nuit à régler (`Projection.repos`) : la tête de sa scène (`scene` : le paysage de la halte, le temps sous le ciel de
 *  nuit, la nuit et son lieu), le temps qu'il fait (en alerte quand il expose), puis la note, en alerte quand les bourses ne la couvrent
 *  pas ; la nuit de chaque dormeur est sur sa carte (`nuitDesDormeurs`). */
export function nuitDuRepos(p: Projection, cle: string, navire: string | undefined, cat: Catalogue): Element[] {
  const r = p.repos;
  if (!r) return [];
  const temps = tempsDuRepos(r.temps);
  return [
    ...scene(p.temps, paysageDeLaHalte(r, p.voyage, navire, cat), { ciel: 'arche-nuit', moment: momentDuRepos(r), meteo: null, jourDeRoute: null }, cat),
    ...(r.toit === 'auberge' ? [ligne(`${cle}/qualite/${r.qualite}`, t('rf.auberge', { qualite: t(`rf.qualite.${r.qualite}`) }))] : []),
    ...(r.offres ?? []).map((o) => ({
      ...puce(`${cle}/offre/${o.id}`, t(`rf.offre.${o.id}`, { lits: o.lits ?? 0 }), formatMoney(o.prix), o.risque ? t('rf.risque', { n: o.risque }) : null, o.risque ? 'alerte' : 'neutre'),
      prise: r.dormeurs.some((h) => [...h.couchage.valeurs, ...h.pitance.valeurs].some((v) => v.choisie && ('chambre' in v && v.chambre ? (v as Repos['dormeurs'][number]['couchage']['valeurs'][number]).chambre?.couchage : v.valeur) === o.id)),
      dessin: DESSIN_DE_L_OFFRE[o.id],
    })),
    ...(temps ? [ligne(`${cle}/temps`, temps.texte, temps.alerte ? 'alerte' : 'neutre')] : []),
    ...(r.note ? [ligne(`${cle}/note`, t('rf.note', { cout: formatMoney(r.note.cout), bourse: formatMoney(r.note.bourse) }), r.note.couverte ? 'neutre' : 'alerte')] : []),
  ];
}
