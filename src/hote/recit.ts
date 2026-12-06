/**
 * LES ZONES DU RÉCIT (#5742) : ce que l'hôte dit de l'issue d'un combat (`IssueDuCombat`, son relevé) et du site où se
 * tient le groupe, en éléments (`elements.ts`). Hors des zones de l'écran : l'issue est un relevé de l'hôte, pas un état
 * du noyau.
 */
import { findCritEntrySuffered, libelleDeSequelle, nomDuMembre, traumaFicheById, type Combatant, type Jeu, type SiteEnVue, type Trauma } from '../noyau/index';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import type { IssueDuCombat } from './combat';
import { boutonDeGeste, jauge, ligne, resume, type Element, type Entite, type Ligne } from './elements';
import { combattantDeLEcran } from './projection';

export interface ZonesDuRecit {
  /** l'entité qui titre le récit : son nom (la bannière), ses lignes (ce que l'issue laisse) */
  'recit.titre': Entite[];
  /** ce que l'issue rend, dans son ordre */
  'recit.bilan': Element[];
}

/** Le nom d'une séquelle portée : celui de sa fiche (`traumas.json`) par son id stable, sinon son libellé (séquelle
 *  synthétique sans fiche). */
const nomDeSequelle = (s: Trauma): string => (s.traumaId ? libelleDeSequelle(traumaFicheById(s.traumaId)) : s.label);

/** Le bilan du héros `h` à l'issue : son portrait s'il est encore un combattant de l'état (`combattantDeLEcran`), sa
 *  mort ou sa raison de sortie, ses Blessures, puis chaque séquelle nommée qu'il porte : ses Blessures critiques subies
 *  (`findCritEntrySuffered`), puis ses Traumatismes. */
function bilanDuHeros(etat: Jeu, issue: IssueDuCombat, h: Combatant): Entite {
  const mort = issue.morts.includes(h.id);
  const sortie = issue.sorties[h.id];
  const critiques = (h.critEntriesSuffered ?? []).map((id) => garanti(findCritEntrySuffered(id), id, 'Blessure critique subie').entry.label);
  return {
    type: 'entite', id: `heros/${h.id}`, ton: mort ? 'echec' : 'neutre', nom: nomDuMembre(etat, h),
    elements: [
      ...(combattantDeLEcran(etat, h.id) ? [{ type: 'portrait', id: 'portrait', combattant: h.id } as const] : []),
      ...(mort ? [ligne('mort', t('ecran.issue.mort'), 'echec')] : sortie ? [ligne('sortie', t(`ecran.issue.sortie.${sortie}`))] : []),
      jauge('blessures', t('ecran.jauge.blessures'), [h.wounds.current, h.wounds.max]),
      ...critiques.map((nom, i) => ligne(`critique/${i}`, nom, 'alerte')),
      ...(h.traumas ?? []).map((s) => ligne(`sequelle/${s.uid}`, nomDeSequelle(s), 'alerte')),
    ],
  };
}

/** L'entité qui titre l'issue `issue` d'un combat : son nom, au ton de la victoire ou de l'échec. PUR. */
export const titreDeLIssue = (issue: IssueDuCombat['issue']): Entite =>
  ({ type: 'entite', id: 'issue', ton: issue === 'victoire' ? 'reussite' : 'echec', nom: t(`ecran.issue.${issue}`), elements: [] });

/** Le récit de l'`issue` d'un combat sur `etat` : l'issue en titre (`titreDeLIssue`) ; au bilan, chaque héros du groupe
 *  (`bilanDuHeros`), puis les `lignes` du solde, dans leur ordre. PUR. */
export function recitDuCombat(etat: Jeu, issue: IssueDuCombat, lignes: readonly Ligne[]): ZonesDuRecit {
  return {
    'recit.titre': [titreDeLIssue(issue.issue)],
    'recit.bilan': [...issue.groupe.map((h) => bilanDuHeros(etat, issue, h)), ...lignes],
  };
}

/** Le site `v` où se tient le groupe sur `etat`, en éléments : sa rangée ; chaque règle que ses fouilles désignent, son
 *  résumé au détail ; chaque fouille ouverte, ses jours et un bouton par héros qui la mène (`boutonDeGeste`), refusé
 *  avec sa raison ; une fouille close, fermée. PUR. */
export function elementsDuSite(etat: Jeu, v: SiteEnVue): Element[] {
  return [
    ligne('site/rangee', v.rangee.nom),
    ...v.regles.map((id) => {
      const r = garanti(entreeDe('regles', id, catalogueDuProcessus()), id, 'règle du site');
      return ligne(`site/regle/${id}`, r.label, 'neutre', resume(r.desc ?? null));
    }),
    ...v.fouilles.flatMap((f): Element[] => (f.close
      ? [ligne(`site/fouille/${f.activite}`, t('ecran.site.fouilleClose', { nom: f.nom }), 'ferme')]
      : [
        ligne(`site/fouille/${f.activite}`, f.jours ? t('ecran.site.fouille', { nom: f.nom, jours: f.jours }) : f.nom),
        ...f.gestes.map((g) => boutonDeGeste(`site/fouille/${f.activite}/${g.heros}`, nomDuMembre(etat, garanti(etat.party.find((h) => h.id === g.heros), g.heros, 'héros qui fouille')), g.geste, g.refus)),
      ])),
  ];
}
