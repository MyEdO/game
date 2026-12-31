/** La promenade du groupe dans la ville où il se tient : quand elle a la main, et ce qu'elle annonce. MyEdO/game#7142, MyEdO/game#7254 */
import { presenceAuPoste } from '../../../src/hote/domaines';
import { enScene } from '../../../src/hote/enScene';
import { fouilleEnScene } from '../../../src/hote/gainsEnScene';
import { recitDeLaFenetre } from '../../../src/hote/recit';
import { combatOuvert } from '../combatALEcran';
import { vueDeGestion } from '../partieDeGestion';
import { deScene, sansRepetition } from './carte';
import { type Seance, etat, rangerLaPromenade } from './seance';

/** Le groupe a-t-il la main, sans rien qui l'attende hors de la rue ? */
const mainLibre = (seance: Seance): boolean => {
  const s = etat(seance), { disposition } = vueDeGestion(seance.o, seance.panneau, () => null), v = enScene(s, seance.aborde);
  return !seance.panneau && !seance.calculDu && !seance.ailleurs && !seance.visite && !seance.ouvert && !seance.semaine && !combatOuvert()
    && !(seance.bilanDu && !seance.auQuartierPris) && !s.battle && !s.pendingCascade && !s.interlude && !s.travelPlan && !recitDeLaFenetre(s)
    && v?.conversation?.site === undefined && (v?.conversation || disposition === 'ecranDuLieu' || (!disposition && !fouilleEnScene(s, seance.recus.flatMap((r) => r.journal))))
    && !v?.captif;
};

/** Ce que le dernier geste a donné à lire au promeneur. */
const nouvelles = (seance: Seance): string | null =>
  seance.refus ?? (sansRepetition(seance.journal.slice(seance.depuis).filter(deScene)).slice(-3).map((l) => l.texte).join(' ') || null);

/** Donne la main à la promenade ouverte dès que rien d'autre ne la tient, sinon la met en pause ; vrai si elle l'a. */
export const tenirLaPromenade = (seance: Seance): boolean => {
  const { balade } = seance;
  if (!balade) return false;
  if (!mainLibre(seance)) {
    balade.controle?.suspendre(true);
    seance.section.hidden = false;
    return false;
  }
  const destination = seance.promenade!.destination(seance.joueur.lieu()!);
  if (destination?.scenario !== balade.scenario) {
    rangerLaPromenade(seance);
    return false;
  }
  seance.section.hidden = true;
  if (balade.controle) balade.controle.suspendre(false);
  else {
    const controle = balade.controle = seance.promenade!.ouvrir({
      ...destination, climat: seance.joueur.climat, auPoste: presenceAuPoste(() => etat(seance)), groupe: balade.groupe,
    }, () => {
      if (seance.balade?.controle !== controle) return;
      seance.balade = undefined;
      seance.section.hidden = false;
      balade.reprendreLaPage();
      seance.section.querySelector<HTMLElement>('[data-parcourir]')?.focus();
    });
  }
  balade.relire();
  const dit = nouvelles(seance);
  if (dit && dit !== balade.dit) balade.controle.annoncer(dit);
  balade.dit = dit;
  seance.recusDits = true;
  return true;
};
