import { entreeDe } from '../entrees';
import {
  AUTO_SLOT,
  MESSAGE_DU_REFUS,
  SAVE_SLOTS,
  type SaveSlot,
  lireLaSauvegarde,
  nomDEmplacement,
  zonesDesSauvegardes,
} from '../../../../src/hote/sauvegardes';
import { type MethodesDuPont, demarree, sansPartie } from '../etat';
import { ErreurDeGeste, rouvrirLaSauvegarde, valider } from '../../../../src/hote/partie';
import { nommerLesRetraits, refusDeSauvegarde } from '../../../../src/noyau';
import { t } from '../../../../src/i18n';
import { sauver, suite, tenir } from '../tenue';
import { chargerLesPreferences } from '../../../../src/hote/preferences';

/** Les méthodes des sauvegardes : les emplacements du stockage, écrits et rouverts. */
export const METHODES_DES_SAUVEGARDES = {
  /**
   * aucune
   *
   * @returns `{ zones }` : les zones des sauvegardes (`ZonesDesSauvegardes`, `src/hote/sauvegardes.ts`), avec ou sans
   * partie ouverte : chaque emplacement du stockage de l'hôte, l'automatique d'abord, « Charger » sur ceux qui
   * portent une sauvegarde, « Sauvegarder » sur les emplacements manuels quand une partie est ouverte. Une
   * sauvegarde d'un autre format ou illisible est retirée du stockage à cette lecture, et dite une fois
   * (`sauvegardes.avis`)
   */
  sauvegardes(pont, json) {
    entreeDe('sauvegardes', json, []);
    return { zones: zonesDesSauvegardes(pont.stockage, pont.contenu, pont.ouverte?.partie.etat() ?? null) };
  },
  /**
   * `{ sauvegarder }` : un emplacement manuel (1, 2 ou 3), le `jeu` d'un bouton de la zone `sauvegardes.emplacements`
   *
   * @returns `{ zones }` : les zones des sauvegardes relues, la partie ouverte écrite à l'emplacement (son état de
   * jeu et ses règles maison, `snapshotSave`, surface du noyau). Refusé (`validation`) sans partie ouverte ou sur un
   * autre emplacement ; refusé (`regle`) avec la raison du noyau (`refusDeSauvegarde` : en combat, siège
   * invité), ou quand le stockage ne garde pas l'écriture (absent, plein).
   */
  sauvegarder(pont, json) {
    const o = demarree(pont);
    const e = entreeDe('sauvegarder', json, ['sauvegarder']);
    valider(SAVE_SLOTS.includes(e.sauvegarder as SaveSlot), `sauvegarder : sauvegarder, un emplacement manuel (${SAVE_SLOTS.join(', ')})`);
    const etat = o.partie.etat();
    const refus = refusDeSauvegarde(etat);
    if (refus) throw new ErreurDeGeste('regle', t(MESSAGE_DU_REFUS[refus]));
    if (!sauver(pont, o, e.sauvegarder as SaveSlot)) throw new ErreurDeGeste('regle', t('store.saveKo'));
    return { zones: zonesDesSauvegardes(pont.stockage, pont.contenu, etat) };
  },
  /**
   * `{ charger }` : un emplacement (`auto`, 1, 2 ou 3), le `jeu` d'un bouton de la zone `sauvegardes.emplacements`
   *
   * @returns une `Suite`, la partie ouverte sur la sauvegarde de l'emplacement (`chargerLaSave`, surface du
   * noyau), son catalogue composé sous ses règles maison, ses dés repris où la sauvegarde les a laissés ; ce que
   * cette version du jeu ne connaît plus et que le chargement a retiré se dit en avis, la ligne `avis/<n>` qui
   * termine `zones['journal.lignes']`. Refusé (`validation`)
   * quand une partie est ouverte, sur un emplacement inconnu, vide, ou dont la sauvegarde est d'un autre format
   * ou illisible (retirée du stockage).
   */
  charger(pont, json) {
    const e = entreeDe('charger', json, ['charger']);
    sansPartie(pont, 'charger');
    const slot = [AUTO_SLOT, ...SAVE_SLOTS].find((s) => s === e.charger);
    valider(slot !== undefined, `charger : charger, un emplacement (${[AUTO_SLOT, ...SAVE_SLOTS].join(', ')})`);
    const save = lireLaSauvegarde(pont.stockage, pont.contenu, slot!);
    valider(save, `charger : ${nomDEmplacement(slot!)}, ${t('saveload.error.load')}`);
    chargerLesPreferences(pont.stockage);
    const { retraits, ...rouverte } = rouvrirLaSauvegarde(save!, pont.contenu, pont.persisterLeHeros, pont.premierJeton);
    const o = (pont.ouverte = tenir(pont, rouverte));
    if (retraits) o.avis.push(t('saveload.elague', { liste: nommerLesRetraits(retraits) }));
    return suite(pont, o);
  },
} satisfies MethodesDuPont;
