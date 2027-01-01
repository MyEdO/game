/** Les choix d'une Activité d'interlude sur le rang social : qui change de Statut, dans quel sens, et l'identité prise ou établie.
 *  CRB 021 l.576 ; DSLF 040 l.29, l.37 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { NiveauDeCarriere } from '../data/schemas/catalogue/porteurs';
import { fromBrass, libelleDuStatut } from '../engine/money';
import { identitesDuTalent, type SensDuStatut } from '../engine/social';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { herosDeLInterlude } from './compagnies';
import type { IdDeHeros } from './designations';
import type { Jeu } from './etat';
import { libelleDuLitteral } from './libelles';
import { activiteDeLEdition } from './verdictsDInterlude/accueil';
import { etablitUneIdentite, viseUnStatut } from './verdictsDInterlude/cibles';
import { coutDeLIdentite, identitesAEmprunter } from './verdictsDInterlude/contacts';
import { aCout, composee, nomDuPorteur, type CibleDeLaComposition } from './vocabulaireDesChoix';

/** Les héros de l'interlude dont l'Activité change le Statut, et le sens du changement (`viseUnStatut`). DSLF 040 l.37 */
export const VISE: CibleDeLaComposition<IdDeHeros> = {
  lue: (d) => viseUnStatut(d), liste: (_h, _activite, s) => herosDeLInterlude(s).filter((h) => !h.dead && s.interlude?.perHero[h.id]).map((h) => h.id), valeur: (id) => id,
  libelle: (id, _cat, s) => nomDuPorteur(s, id),
};
export const SENS: CibleDeLaComposition<SensDuStatut> = {
  lue: (d) => viseUnStatut(d), liste: () => ['relever', 'rabaisser'], valeur: (x) => x, libelle: (x) => garanti(libelleDuLitteral(x, 'sens'), x, 'sens du changement de Statut'),
};
/** Le nom d'une identité d'emprunt : son Niveau, sa Carrière et son Statut. */
export const nomDeLIdentite = (n: Pick<NiveauDeCarriere, 'label' | 'carriere' | 'statut'>, cat: Catalogue): string =>
  t('valeur.identite', { niveau: n.label, carriere: garanti(entreeDe('careers', n.carriere.id, cat), n.carriere.id, 'carrière').label, statut: libelleDuStatut(n.statut) });
/** Les identités sous lesquelles le héros `pid` peut prendre ses Revenus (`identitesDuTalent`), ou `null`. CRB 021 l.576 */
export const identitesAuxRevenus = (s: Jeu, pid: IdDeHeros | undefined, cat: Catalogue) => {
  const lu = composee(s, pid, () => true, cat);
  const niveaux = lu && lu.def.id === activiteDeLEdition(lu.h, 'revenus', cat).id ? identitesDuTalent(lu.h, cat, true) : [];
  return lu && niveaux.length ? { ...lu, niveaux } : null;
};
/** Les identités que l'Activité peut établir (`identitesAEmprunter`). DSLF 040 l.29 */
export const IDENTITE = aCout({
  lue: (d) => etablitUneIdentite(d), liste: (h, _activite, _s, _c, cat) => identitesAEmprunter(cat).map((n) => ({ ...n, prix: coutDeLIdentite(h, n.id, cat) })), valeur: (n) => n.id,
  libelle: nomDeLIdentite,
  cout: (n) => ({ prix: fromBrass(n.prix) }),
});
