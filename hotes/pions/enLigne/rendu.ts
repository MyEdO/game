/** Les écrans de la table, et le passage de l'un à l'autre. */
import { type PartieEnLigne, type Session, tableVue } from './etat';
import { zonesDuSalon } from '../../../src/hote/salon';
import type { Reflet } from '../reflet';
import { etatDeLaBataille, factionsEnLigne, zonesDeLaTable } from '../../../src/hote/table';
import { t } from '../../../src/i18n';
import { garanti } from '../../../src/lib/garanti';

/** Les zones du salon : chaque geste à la partie neutre qui l'admet, sinon sans elle, chaque saisie à sa dernière valeur. */
export const duSalon = (ligne: PartieEnLigne) => {
  const [sans, avec] = [null, ligne.neutre.etat()].map((etat) => zonesDuSalon(etat, ligne.ouverture, true)) as [ReturnType<typeof zonesDuSalon>, ReturnType<typeof zonesDuSalon>];
  return {
    ...sans,
    'salon.gestes': sans['salon.gestes'].map((g) => {
      const lu = avec['salon.gestes'].find((x) => x.id === g.id && x.refus === null) ?? g;
      return lu.type === 'formulaire' ? { ...lu, champs: lu.champs.map((c) => (c.type === 'saisieTexte' ? { ...c, valeur: c.nom === 'code' ? ligne.garde.code : ligne.garde.nom } : c)) } : lu;
    }),
  };
};

/** Dit à qui se bat ce que sa bataille attend : le lien, un joueur parti, une partie qui n'a pas pu lui parvenir. */
const direLAttente = (ligne: PartieEnLigne, montre: Reflet): void => {
  const { places, lien, aConfier } = tableVue(ligne);
  const texte = lien ?? (places.some((p) => p.etat === 'attendu') ? etatDeLaBataille(places) : ligne.tropGrosses.size ? ligne.avis : null);
  montre.attendre(texte === null ? null : { texte, aConfier: places.filter((p) => aConfier.includes(p.siege) && p.etat !== 'absent') });
};

export function rendre(ligne: PartieEnLigne): void {
  if (ligne.reflet) return direLAttente(ligne, ligne.reflet);
  if (ligne.ecran === 'session') return;
  if (ligne.ecran === 'salon' || !ligne.table) return ligne.afficher({ type: 'salon', decor: ligne.decor, zones: duSalon(ligne), refus: ligne.avis, aide: t('ecran.table.aideDeLHote') });
  const vue = tableVue(ligne);
  if (ligne.ecran === 'factions') {
    return ligne.afficher({ type: 'faction', decor: ligne.decor, regardee: ligne.regardee, refus: ligne.avis, zones: factionsEnLigne(ligne.neutre.etat(), vue), retour: { id: 'table', libelle: t('ecran.table.retour'), refus: null } });
  }
  ligne.afficher({ type: 'table', decor: ligne.decor, refus: ligne.avis, zones: zonesDeLaTable(ligne.neutre.etat(), vue), retour: { id: 'quitter', libelle: t('ecran.table.quitter'), refus: null } });
}
export const montrerLaTable = (ligne: PartieEnLigne): void => {
  ligne.ecran = 'table';
  (ligne.monde ?? ligne.sienne?.session)?.cacher();
  ligne.salle.hidden = false;
  rendre(ligne);
};
/** Laisse l'écran à la session de ce joueur, ouverte à `quoi`, sous le `refus` de la table. */
export const montrerLaSession = (ligne: PartieEnLigne, quoi: Parameters<Session['montrer']>[0] = null, refus: string | null = null): void => {
  ligne.avis = null;
  ligne.ecran = 'session';
  ligne.afficher({ type: 'repos', refus: null });
  ligne.salle.hidden = true;
  garanti(ligne.monde ?? ligne.sienne?.session, 'session', 'partie de ce joueur').montrer(quoi, refus);
};

export const aviser = (ligne: PartieEnLigne, texte: string): void => {
  ligne.avis = texte;
  rendre(ligne);
};
