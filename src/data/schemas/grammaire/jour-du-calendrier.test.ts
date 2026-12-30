/**
 * JOUR DU CALENDRIER (`jourDuCalendrierSchema`) — un seul nœud {mois, jour}, jugé au parse sous le catalogue : le mois
 * existe et le jour est l'un des siens. Aux deux portes : le Compendium (`enregistrerEntree`) et le fichier
 * (`validateDataset`). La météo doit aussi porter chaque saison de `saisonSchema`. EDO 12 l.32-47, l.66-180
 */
import { describe, it, expect } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../catalogue/catalogueDeTest.testkit';
import { enregistrerEntree } from '../../atelierDuCodex';
import { validateDataset } from '../validate';
import { MOIS_DE_FIXTURE, saisonsDuCalendrierDeFixture } from '../../../engine/profilsDeVoyageDeTest.testkit';

const meteo = (saisons = saisonsDuCalendrierDeFixture([{ min: 1, max: null, temps: { id: 'beau' } }])) => ({
  id: 'weather', type: 'weather', label: 'Météo de fixture', saisons: saisons, physicalTestChars: [],
  conditions: [{ id: 'beau', label: 'Beau de fixture', icon: 'meteo/beau' }],
  temperatures: [], precipitations: [], visibilites: [], vents: [],
}) satisfies NonNullable<LivreDeTest['weather.json']>;
/** Sous les douze mois de fixture de 30 jours, le jour 31 et le mois d'index 12 sont hors calendrier. */
const cat = catalogueDeTest({ 'calendarMonths.json': MOIS_DE_FIXTURE, 'weather.json': meteo() });

describe('le jour du calendrier se juge au calendrier du catalogue, aux deux portes', () => {
  it('témoin : les saisons de fixture, chacune à un jour du calendrier, passent la porte du fichier', () => {
    expect(validateDataset('weather.json', meteo(), cat)).toBeNull();
  });

  for (const [debut, champ, motif] of [
    [{ mois: 12, jour: 1 }, 'mois', /mois d'index 12 n'est pas au calendrier/],
    [{ mois: 1, jour: 31 }, 'jour', /jour 31 n'est pas un jour de Mois 1/],
  ] as const) {
    it(`le Compendium refuse le début ${debut.jour}/${debut.mois} : ${champ} hors calendrier`, () => {
      const [printemps] = meteo().saisons;
      const r = enregistrerEntree('weather', { ...printemps, debut }, 0, [], cat);
      expect(r.ok).toBe(false);
      expect(r.ok ? [] : r.erreurs.join('\n')).toMatch(motif);
    });
  }

  it('la porte du fichier refuse une météo à qui manque une saison de `saisonSchema`', () => {
    const [, ...sansPrintemps] = meteo().saisons;
    expect(validateDataset('weather.json', meteo(sansPrintemps), cat)).toMatch(/la saison « printemps » manque/);
  });
});
