/** La page d'observation du projet chroniques : une partie ouverte à la graine 1, sa carte du monde (`dessinerLaCarte`),
 *  ses symboles dessinés par le registre des motifs, sa date impériale, et le temps qu'on laisse passer d'une heure, d'un jour ou d'une semaine (`laisserPasser`). */
import { dessinerLaCarte } from '../../hotes/pions/carte';
import { cadre, esc, plaque } from '../../hotes/kit/kit';
import { CADRE_DES_MOTIFS, DESSINS_DES_MOTIFS } from '../../src/noyau';
import { jourImperial, laisserPasser, ouvrir, projeterLaPartie } from './partie';

/** Chaque pas du temps qu'offre la page, par son libellé, en minutes. */
const PAS_DU_TEMPS: readonly (readonly [string, number])[] = [['Une heure', 60], ['Un jour', 24 * 60], ['Une semaine', 7 * 24 * 60]];

/** Ouvre la partie et la dessine sous `#chroniques`, redessinée à chaque pas du temps. */
function demarrer(): void {
  const racine = document.getElementById('chroniques')!;
  const o = ouvrir(1);
  const dessiner = (): void => {
    const p = projeterLaPartie(o);
    const { date } = p.temps;
    const heure = `${String(date.hour).padStart(2, '0')}:${String(date.minute).padStart(2, '0')}`;
    const gestes = PAS_DU_TEMPS.map(([libelle, minutes]) => plaque(esc(libelle), `data-minutes="${minutes}"`, { taille: 'petite' })).join('');
    racine.innerHTML = cadre(
      `<p class="date">${esc(jourImperial(date))} · ${heure}</p><div class="pas-du-temps">${gestes}</div>${p.monde ? dessinerLaCarte(p.monde, { ...CADRE_DES_MOTIFS, dessins: DESSINS_DES_MOTIFS }) : ''}`,
      { ruban: 'Chroniques du Reikland', classe: 'observation' },
    );
  };
  racine.addEventListener('click', (e) => {
    const bouton = (e.target as Element).closest<HTMLElement>('[data-minutes]');
    if (!bouton) return;
    laisserPasser(o, Number(bouton.dataset.minutes));
    dessiner();
  });
  dessiner();
}

if (import.meta.main) demarrer();
