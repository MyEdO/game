/**
 * Migration #7554 — 32 entrées tirées de Mer des Griffes ADRESSENT leur prose
 * (`desc` → `descRef`) : le livre en garde la seule copie. Leur prose et le passage du livre se lisent pareil, aux
 * blancs, à l'emphase Markdown et à la typographie près (guillemets, apostrophes, tirets, puces, points de suspension).
 *
 * ENTRÉES :
 *   - les documents de `ADRESSES` et de `MONTAGES`  (les SEULS écrits)
 *   - `Source/**`                                  (les chapitres cités)
 *   - `src/data/books.json`                        (id de livre → dossier d'extraction)
 *
 * TABLES FIGÉES, mesurées le 2026-12-23. `ADRESSES` : un passage, blocs entiers ou case de table. `MONTAGES` : la prose
 * réunit des passages disjoints d'un chapitre. Le rendu de chaque adresse est PROUVÉ égal à la prose entière,
 * sans perte ni ajout (`jouerParLecture`, `scripts/migrations/lib/adressesFigees.mjs`). Une preuve qui échoue : RIEN n'est écrit, sortie 1 nominative. IDEMPOTENT : une entrée
 * adressée n'a plus de `desc`.
 */
import { jouerParLecture } from './lib/adressesFigees.mjs';

export const ADRESSES = Object.freeze({
  'src/data/activities.json': {
    cartographie: { ch: '15', sec: 'cartographie', secOcc: 1, b0: 0, b1: 1 },
  },
  'src/data/crew-roles.json': {
    mousse: { ch: '14', sec: 'roles-essentiels', secOcc: 1, row: 'Mousse', col: 'Tâches' },
    chirurgien: { ch: '14', sec: 'roles-essentiels', secOcc: 1, row: 'Chirurgien', col: 'Tâches' },
  },
  'src/data/maladies.json': {
    scorbut: { ch: '14', sec: 'scorbut', secOcc: 1, b0: 0, b1: 4 },
  },
  'src/data/mutations.json': {
    'buveur-de-saumure': { ch: '07', sec: 'mutation-du-chaos-buveur-de-saumure', secOcc: 1, b0: 0, b1: 0 },
  },
  'src/data/naval-ports.json': {
    'altdorf-port': { ch: '15', sec: 'generer-les-cargaisons-disponibles', secOcc: 1, row: 'Altdorf', col: 'Notes' },
    bordeleaux: { ch: '15', sec: 'generer-les-cargaisons-disponibles', secOcc: 1, row: 'Bordeleaux', col: 'Notes' },
    brionne: { ch: '15', sec: 'generer-les-cargaisons-disponibles', secOcc: 1, row: 'Brionne', col: 'Notes' },
    lyonesse: { ch: '15', sec: 'generer-les-cargaisons-disponibles', secOcc: 1, row: 'Lyonesse', col: 'Notes' },
    mousillon: { ch: '15', sec: 'generer-les-cargaisons-disponibles', secOcc: 1, row: 'Mousillon', col: 'Notes' },
    tobaro: { ch: '15', sec: 'generer-les-cargaisons-disponibles', secOcc: 1, row: 'Tobaro', col: 'Notes' },
    sartosa: { ch: '15', sec: 'generer-les-cargaisons-disponibles', secOcc: 1, row: 'Sartosa', col: 'Notes' },
    luccini: { ch: '15', sec: 'generer-les-cargaisons-disponibles', secOcc: 1, row: 'Luccini', col: 'Notes' },
    magritta: { ch: '15', sec: 'generer-les-cargaisons-disponibles', secOcc: 1, row: 'Magritta', col: 'Notes' },
    bilbali: { ch: '15', sec: 'generer-les-cargaisons-disponibles', secOcc: 1, row: 'Bilbali', col: 'Notes' },
    lothern: { ch: '15', sec: 'generer-les-cargaisons-disponibles', secOcc: 1, row: 'Lothern', col: 'Notes' },
    'tor-koruali': { ch: '15', sec: 'generer-les-cargaisons-disponibles', secOcc: 1, row: 'Tor Koruali', col: 'Notes' },
    'tor-yvresse': { ch: '15', sec: 'generer-les-cargaisons-disponibles', secOcc: 1, row: 'Tor Yvresse', col: 'Notes' },
    lashiek: { ch: '15', sec: 'generer-les-cargaisons-disponibles', secOcc: 1, row: 'Lashiek', col: 'Notes' },
  },
  'src/data/spells.json': {
    'contre-courants': { ch: '10', sec: 'contre-courants', secOcc: 1, b0: 3, b1: 4 },
    tourbillon: { ch: '02', sec: 'tourbillon', secOcc: 1, b0: 2, finSec: 'surincantation-de-tourbillon', finSecOcc: 1, b1: 0 },
  },
});

export const MONTAGES = Object.freeze({
  'src/data/careers.json': {
    chansonnier: { ch: '09', parts: [{ sec: 'chansonnier', secOcc: 1, b0: 1, b1: 2 }, { sec: 'maitre-chansonnier-or-1', secOcc: 1, b0: 4, b1: 6 }] },
    'ratisseur-de-plages': { ch: '09', parts: [{ sec: 'ratisseur-de-plages', secOcc: 1, b0: 1, b1: 2 }, { sec: 'maitre-des-plages-argent-2', secOcc: 1, b0: 3, b1: 7 }] },
  },
  'src/data/creatures.json': {
    'anguille-macheprise': { ch: '16', parts: [{ sec: 'anguille-macheprise', secOcc: 1, b0: 0, b1: 0 }, { sec: 'anguille-macheprise', secOcc: 1, b0: 5, b1: 5 }] },
    stylet: { ch: '16', parts: [{ sec: 'stylet', secOcc: 1, b0: 0, b1: 1 }, { sec: 'stylet', secOcc: 1, b0: 6, b1: 6 }] },
    'elementaire-de-mer': { ch: '16', parts: [{ sec: 'elementaire-de-mer', secOcc: 1, b0: 0, b1: 3 }, { sec: 'elementaire-de-mer', secOcc: 1, b0: 7, b1: 10 }] },
    gargantuan: { ch: '16', parts: [{ sec: 'gargantuan', secOcc: 1, b0: 0, b1: 2 }, { sec: 'gargantuan', secOcc: 1, b0: 6, b1: 11 }] },
    kharibde: { ch: '16', parts: [{ sec: 'kharibde', secOcc: 1, b0: 0, b1: 1 }, { sec: 'kharibde', secOcc: 1, b0: 3, b1: 4 }, { sec: 'kharibde', secOcc: 1, b0: 2, b1: 2 }] },
    'syrene-bleue': { ch: '16', parts: [{ sec: 'syrene-bleue', secOcc: 1, b0: 0, b1: 1 }, { sec: 'syrene-bleue', secOcc: 1, b0: 4, b1: 4 }] },
    'leviathan-phare': { ch: '16', parts: [{ sec: 'leviathan-phare-et-leviathan-noir', secOcc: 1, b0: 0, b1: 1 }, { sec: 'leviathan-phare-et-leviathan-noir', secOcc: 1, b0: 6, b1: 7 }] },
    'leviathan-noir': { ch: '16', parts: [{ sec: 'leviathan-phare-et-leviathan-noir', secOcc: 1, b0: 2, b1: 2 }, { sec: 'leviathan-phare-et-leviathan-noir', secOcc: 1, b0: 10, b1: 12 }] },
    wulfrik: { ch: '16', parts: [{ sec: 'wulfrik-champion-des-sarls', secOcc: 1, b0: 0, b1: 6 }, { sec: 'kotfotr-nom-du-navire-equipage-voile-m-e-avirons-m-e-man-taille-e-b-contenance-traits-et-ameliorations-kotfotr-45-6-5-8-35-1-25-55-80-1-000-belier', secOcc: 1, b0: 5, b1: 7 }] },
  },
});

if (import.meta.main) jouerParLecture(ADRESSES, MONTAGES);
