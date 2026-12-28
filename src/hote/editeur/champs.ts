import { entiteDeLaSelection, sceneEditee, cadreDeLaSession, retraitOffert, retraitsDuPorteur, formulaireDe } from '../../noyau/index';
import type { GesteDEdition, SessionDEdition, DonneeDuPorteur, SorteDePorteur } from '../../noyau/index';
import { t } from '../../i18n';
import { bouton, choix } from '../elements';
import type { Bouton, Choix, Formulaire, Ligne } from '../elements';
import { elementsDuFormulaireTire } from '../formulaire';
import type { EcrivainDuFormulaire } from '../formulaire';

/** Un bouton qui joue le geste d'édition `edition`. */
export const boutonDEdition = (id: string, libelle: string, edition: GesteDEdition, presse = false, refus: string | null = null): Bouton => bouton(id, libelle, { edition }, presse, refus);

/** L'emprise au pinceau de la zone d'effet `zoneId` : y ajouter des cases, en retirer (l'outil d'emprise armé dans ce
 *  sens, pressé). */
export function emprise(zoneId: string, outil: SessionDEdition['outil']): Choix[] {
  const sens = outil.mode === 'casesDeZone' && outil.zoneId === zoneId ? outil.paint : null;
  return [choix('emprise', t('ecran.editeur.zone.emprise'), (['add', 'remove'] as const).map((paint) =>
    boutonDEdition(`emprise/${paint}`, t(`ecran.editeur.zone.emprise.${paint}`), { geste: 'outil', outil: { mode: 'casesDeZone', zoneId, paint } }, sens === paint)))];
}

/** Le porteur des valeurs qu'écrit un formulaire tiré du schéma (`{ geste: 'valeur' }`). */
export type PorteurDeValeur = Extract<GesteDEdition, { geste: 'valeur' }>['porteur'];

/** L'écrivain du porteur `porteur` (`EcrivainDuFormulaire`) : chaque geste de ses boutons se joue en geste d'édition. */
const ecrivainDe = (porteur: PorteurDeValeur, branches?: readonly string[]): EcrivainDuFormulaire<PorteurDeValeur> => ({ porteur, emballe: (edition) => ({ edition }), ...(branches ? { branches } : {}) });

/** Les éléments du formulaire tiré du schéma (`formulaireDe`) du porteur `porteur`, de donnée `donnee`, dans le cadre de
 *  la session `s` (`elementsDuFormulaireTire`), sa saisie de texte optionnelle là où le retrait de son champ s'écrit
 *  (`retraitOffert`), après ses retraits déclarés (`retraitsDuPorteur`). */
export function formulaireDuPorteur<S extends SorteDePorteur>(s: SessionDEdition, porteur: { sorte: S; id: string }, donnee: DonneeDuPorteur[S], branches?: readonly string[]): (Choix | Ligne | Bouton | Formulaire)[] {
  const cadre = cadreDeLaSession(s);
  return elementsDuFormulaireTire(ecrivainDe(porteur, branches), formulaireDe(porteur.sorte, donnee, cadre), donnee, retraitOffert(porteur.sorte, donnee, cadre), retraitsDuPorteur(porteur.sorte, donnee));
}

/** Pourquoi rien ne se colle dans la session `s` : la case pointée n'est pas sur la couche éditée ; `null` si elle l'est. */
export const refusHorsCouche = (s: SessionDEdition): string | null => (s.pointee?.z !== s.z ? t('ecran.editeur.coller.horsCouche') : null);

/** Dupliquer l'entité sélectionnée de la session `s`, refusé de `sansChoix` sans elle. */
export const dupliquer = (s: SessionDEdition, sansChoix: string): Bouton =>
  boutonDEdition('dupliquer', t('ecran.editeur.dupliquer'), { geste: 'dupliquer' }, false, entiteDeLaSelection(sceneEditee(s), s.sel) ? null : sansChoix);

/** Copier l'entité sélectionnée de la session `s`, la coller sur la case pointée, la dupliquer. */
export function presse(s: SessionDEdition): Bouton[] {
  const choisie = entiteDeLaSelection(sceneEditee(s), s.sel) ? null : t('ecran.editeur.presse.aucune');
  const coller = !s.presse ? t('ecran.editeur.coller.vide') : refusHorsCouche(s);
  return [
    boutonDEdition('copier', t('ecran.editeur.copier'), { geste: 'copier' }, false, choisie),
    boutonDEdition('coller', t('ecran.editeur.coller'), { geste: 'coller' }, false, coller),
    dupliquer(s, t('ecran.editeur.presse.aucune')),
  ];
}
