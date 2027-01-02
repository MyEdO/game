import { dayIndex, fxDuLieu, MINUTES_PER_DAY, type Catalogue, type InstantDuCiel, type MeteoDuLieu } from '../immersion/immersion';
import { esc } from '../kit/kit';
import { outilDeScene } from '../kit/piecesDeScene';

export interface ClimatInitial {
  /** Le rang, depuis l'époque, du jour où commence la visite. */
  jour: number;
  minute: number;
  cycleSecondes: number;
  temps: string;
}

export type ClimatDePartie = () => InstantDuCiel & { libelle?: string };

const heure = (minute: number) => [Math.floor(minute / 60), Math.floor(minute % 60)]
  .map((n) => String(n).padStart(2, '0')).join(':');

export function climatDeVisite(initial: ClimatInitial, catalogue: Catalogue, partie?: ClimatDePartie) {
  const conditions = catalogue['weather.json']?.conditions ?? [];
  const temps = conditions.find((c) => c.id === initial.temps);
  if (!partie && (!temps || !Number.isInteger(initial.jour) || !Number.isInteger(initial.minute) || initial.minute < 0 || initial.minute >= MINUTES_PER_DAY
    || !Number.isFinite(initial.cycleSecondes) || initial.cycleSecondes <= 0)) throw new Error('Climat initial de la visite incorrect.');
  const effets = (condition: typeof temps) => fxDuLieu({ temps: condition?.id as MeteoDuLieu['temps'] }, catalogue);
  const maintenant = () => Number(document.timeline.currentTime ?? performance.now());
  let instant: ReturnType<ClimatDePartie> = partie?.() ?? { jour: initial.jour, minute: initial.minute, fx: effets(temps) };
  /** La minute, depuis l'époque, d'où l'heure est partie à `debut`. */
  let debut: number | undefined, origine = instant.jour * MINUTES_PER_DAY + instant.minute;
  let afficher: (() => void) | undefined;

  function climat(): InstantDuCiel {
    const avant = instant;
    if (partie) instant = partie();
    else if (debut !== undefined) {
      const absolue = origine + (maintenant() - debut) * MINUTES_PER_DAY / (1000 * initial.cycleSecondes), jour = dayIndex(absolue), minute = absolue - jour * MINUTES_PER_DAY;
      if (instant.minute !== minute) instant = { ...instant, jour, minute };
    }
    if (Math.floor(avant.minute) !== Math.floor(instant.minute) || avant.libelle !== instant.libelle) afficher?.();
    return instant;
  }

  function monter(barre: HTMLElement, signal: AbortSignal) {
    const bouton = barre.querySelector<HTMLButtonElement>('[data-horloge]')!;
    const cadran = bouton.lastChild!;
    const volet = document.createElement('section');
    volet.className = 'climat-de-ville';
    volet.setAttribute('aria-label', 'Heure et météo');
    volet.hidden = true;
    volet.innerHTML = `<i class="gs-lisere"></i><header><strong>${partie ? 'Temps de la partie' : 'Heure et météo'}</strong>
      ${outilDeScene({ nom: 'Fermer', attrs: 'data-fermer-climat' })}</header>`
      + (partie ? '<output></output>' : `
        <label>Heure <input type="time" required step="60"></label>
        <input aria-label="Minute du jour" type="range" min="0" max="${MINUTES_PER_DAY - 1}" step="1">
        <label><input type="checkbox"> Faire défiler le jour et la nuit</label>
        <label>Temps <select>${conditions.map((c) => `<option value="${esc(c.id)}">${esc(c.label)}</option>`).join('')}</select></label>`);
    barre.append(volet);
    const saisie = volet.querySelector<HTMLInputElement>('[type="time"]');
    const curseur = volet.querySelector<HTMLInputElement>('[type="range"]');
    const cycle = volet.querySelector<HTMLInputElement>('[type="checkbox"]');
    const choix = volet.querySelector('select');
    const lu = volet.querySelector('output');
    afficher = () => {
      const h = heure(instant.minute);
      cadran.textContent = h;
      if (lu) lu.textContent = h + ' · ' + (instant.libelle ?? 'Météo non renseignée');
      if (saisie && document.activeElement !== saisie) saisie.value = h;
      if (curseur) curseur.value = String(Math.floor(instant.minute));
    };
    afficher();
    const ouvrir = (ouvert: boolean) => {
      volet.hidden = !ouvert;
      bouton.setAttribute('aria-expanded', String(ouvert));
      if (ouvert) afficher?.();
    };
    bouton.addEventListener('click', () => ouvrir(Boolean(volet.hidden)), { signal });
    volet.querySelector('[data-fermer-climat]')!.addEventListener('click', () => { ouvrir(false); bouton.focus(); }, { signal });
    window.addEventListener('keydown', (e) => {
      if (volet.hidden || e.key !== 'Escape' || !volet.getClientRects().length) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      ouvrir(false);
      bouton.focus();
    }, { capture: true, signal });
    document.addEventListener('pointerdown', (e) => {
      if (!volet.hidden && e.target instanceof Node && !volet.contains(e.target) && !bouton.contains(e.target)) ouvrir(false);
    }, { capture: true, signal });
    if (partie || !saisie || !curseur || !cycle || !choix) return;
    function fixer(minute: number) {
      if (!Number.isFinite(minute) || minute < 0 || minute >= MINUTES_PER_DAY) return;
      origine = instant.jour * MINUTES_PER_DAY + minute;
      debut = cycle?.checked ? maintenant() : undefined;
      instant = { ...instant, minute };
      afficher?.();
    }
    choix.value = initial.temps;
    choix.onchange = () => {
      const condition = conditions.find((c) => c.id === choix.value);
      if (condition) instant = { ...instant, fx: effets(condition) };
      choix.blur();
    };
    cycle.onchange = () => fixer(climat().minute);
    saisie.oninput = () => fixer(saisie.valueAsNumber / 60000);
    saisie.onblur = () => { saisie.value = heure(instant.minute); };
    curseur.oninput = () => fixer(curseur.valueAsNumber);
  }
  return { climat, monter };
}
