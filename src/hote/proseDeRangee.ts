import { codexLookupById, type CodexTarget } from '../noyau/index';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';

/** Ce que dit une rangée de table : son texte, ou la prose de la fiche de Codex qu'elle désigne (AGENTS.md règle 5). */
export const proseDe = (dit: string | CodexTarget): string =>
  (typeof dit === 'string' ? dit : garanti(codexLookupById(dit.category, dit.id)?.desc, dit.id, 'prose de la rangée au Codex'));

/** Le libellé d'une valeur à choisir, suivi de la prose de la rangée qu'elle désigne. */
export const libelleDeLaValeur = ({ libelle, rangee }: { libelle: string; rangee?: CodexTarget }): string =>
  (rangee ? t('step.jetDeGarde', { roll: libelle, ligne: proseDe(rangee) }) : libelle);
