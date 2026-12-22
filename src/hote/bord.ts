/** Le bord et la semaine. Chaque rangée appartient à un héros et conserve ses propres bornes. MyEdO/game#5236. */
import { t } from '../i18n';
import { bordEnVue, type Jeu } from '../noyau/index';
import { bouton, ligne, puce, type Element, type Entite, type Formulaire, type Saisie } from './elements';
import { NOM_DE_VERBE } from './verbes.generated';

const entite = (id: string, nom: string, elements: Element[]): Entite => ({ type: 'entite', id: 'bord/' + id, nom, elements, ton: 'neutre' });
/** Le Moral d'un équipage se compte sur cent. MDG 14 l.184-202 */
const MORAL_ENTIER = 100;
const fixe = (nom: string, valeur: string): Saisie => ({ type: 'fixe', nom, id: nom, valeur, optionnel: false });

export function bord(etat: Jeu, semaine: boolean, jour: number | null): Entite[] {
  const b = bordEnVue(etat, semaine);
  if (!b) return [];
  const navire = entite('navire', b.nom, [
    ...(jour === null ? [] : [puce('jour', t('ecran.bord.jour'), String(jour))]),
    puce('marins', t('ecran.bord.marins'), String(b.marins)),
    { ...puce('coque', t('ecran.escale.coque'), `${b.coque.current} / ${b.coque.max}`), part: b.coque.current / Math.max(1, b.coque.max) },
    { ...puce('moral', t('ecran.bord.moral'), String(b.moral)), part: b.moral / MORAL_ENTIER },
    ...(b.eau == null ? [] : [puce('eau', t('ecran.escale.reserve'), String(b.eau))]),
    ...(b.vivres == null ? [] : [puce('vivres', t('ecran.escale.rations'), String(b.vivres))]),
  ]);
  const membres = b.heros.map((h) => {
    const poste = (id: string | null, label: string, station = false) => bouton(
      (station ? 'station/' : 'poste/') + (id ?? 'libre'), label,
      { type: station ? NOM_DE_VERBE.affecterALaStation : NOM_DE_VERBE.affecterAuRoleABord, args: [h.id, id] },
      (station ? h.station : h.role) === (id ?? undefined));
    const elements: Element[] = semaine ? [
      ...h.activites.map((a) => ({
        ...bouton('activite/' + (a.valeur ?? 'repos'), a.libelle,
          { type: NOM_DE_VERBE.fenetreChoisir, args: ['activitesEnMer', 'activite', a.valeur, h.id] }, a.presse, a.refus),
        detail: a.desc ?? null,
      })),
      ...h.quantites.map(({ axe, libelle, bornes, courant }): Formulaire => ({
        type: 'formulaire', verbe: NOM_DE_VERBE.fenetreChoisir, id: axe + '/' + h.id, libelle, focus: false, refus: null,
        champs: [fixe('fenetre', 'activitesEnMer'), fixe('axe', axe),
          { type: 'saisieNombre', nom: 'valeur', id: 'valeur', ton: 'neutre', libelle, ...bornes, pas: bornes.pas ?? 1, valeur: courant, optionnel: false },
          fixe('pid', h.id)],
      })),
    ] : [
      ...b.roles.flatMap((r) => [{ ...poste(r.id, r.label), detail: r.desc ?? null }, ligne('competence/' + r.id, r.competence)]),
      poste(b.repos.id, b.repos.label), poste(null, t('ecran.bord.automatique')),
      ...b.stations.map((s) => ({ ...poste(s.id, s.label, true), detail: s.desc ?? null })),
      poste(null, t('ecran.bord.sansStation'), true),
    ];
    return entite('heros/' + h.id, h.nom, elements);
  });
  return [navire, ...membres];
}
