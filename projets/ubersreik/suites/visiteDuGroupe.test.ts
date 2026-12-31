// @vitest-environment jsdom
/** Le groupe d'une partie dans une ville à pied : le Val des Aulnes, une autre ville qu'Ubersreik, où il laisse des portes, une place et des
 *  découvertes. Seuls WebGL, la toile, les images et les fichiers servis sont doublés. MyEdO/game#7254 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GroupeEnVisite } from '../../../hotes/pions/groupeEnVille';
import { ouvrirLaVisite } from '../../../hotes/pions/immersion';
import { poserLaPageDeLImmersion, suivreLesMontees } from '../../../hotes/pions/immersion.testkit';
import { carnetDeLaVille, ecrireAuCarnet } from '../../../src/hote/carnetDeVisite';

const VILLE = readFileSync(resolve(import.meta.dirname, '../../../src/scenes/villes/val-des-aulnes.json'), 'utf8');
// L'origine du relevé est (-40, 120) ; la porte de l'auberge est en (-12, 140), au milieu de sa façade sud.
const PLACE = { x: -12, z: 154, lacet: 0, tangage: 0 };
const FICHIERS = {
  'ville/ville.json': VILLE,
  'ville/adresses.json': JSON.stringify([
    { id: 'place', nom: 'Place', lieu: 'bas', arrivee: PLACE },
    { id: 'pont', nom: 'Pont', lieu: 'haut', arrivee: { ...PLACE, z: 190 } },
  ]),
  'ville/panoramas.json': '[{"id":"haut","nom":"Haut"}]',
  'ville/releve/climat.json': '{"minute":720,"cycleSecondes":360,"temps":"sec"}',
  'ville/releve/vehicules.json': '[]',
  'ville/releve/habitants.json': '[]',
  'vues/val-des-aulnes.json': JSON.stringify([{ nom: 'place', regard: 'immersion', case: { x: 14, y: 17 }, lacet: 0, tangage: 0 }]),
};

const page = poserLaPageDeLImmersion(), montees = suivreLesMontees();
let vie: AbortController, instant = 0;
beforeEach(() => { vie = new AbortController(); });
afterEach(() => vie.abort());

/** Le groupe d'une partie que seul son contenu de projet double, au lieu `bas` de la ville. */
function groupe() {
  let contenuDuProjet: Parameters<typeof carnetDeLaVille>[0]['contenuDuProjet'] = null;
  const passages: string[] = [], carnet = () => carnetDeLaVille({ contenuDuProjet }, 'val');
  const tenu: GroupeEnVisite = {
    conversation: () => null, aborder: () => {}, repondre: () => {}, suivre: () => {}, dedans: () => undefined,
    lieu: () => passages.slice(-1)[0] ?? 'bas', carnet, passer: (lieu) => { passages.push(lieu); },
    noter: (neuf) => { contenuDuProjet = JSON.parse(JSON.stringify({ format: 'essai', donnees: ecrireAuCarnet({ contenuDuProjet }, 'val', neuf).args[0] })); },
  };
  return { groupe: tenu, passages, carnet };
}
async function visiter(tenu: GroupeEnVisite) {
  page.servir(FICHIERS);
  const racine = document.createElement('main'), dits: string[] = [];
  document.body.append(racine);
  for (const cote of ['clientWidth', 'clientHeight']) vi.spyOn(Element.prototype, cote as 'clientWidth', 'get').mockReturnValue(600);
  const noterSaPlace = await ouvrirLaVisite(racine, { scenario: 'val-des-aulnes', ville: 'ville', vue: 'place', adresse: 'place', groupe: tenu }, vie.signal, () => {}, (dit) => dits.push(dit));
  const immersion = montees.slice(-1)[0]!;
  const passer = (images: number) => { for (let i = 0; i < images; i++) page.image(instant += 100); };
  passer(1);
  return {
    immersion, dits, passer,
    presser(code: string, images: number) {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
      passer(images);
      document.body.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
    },
    aide: () => [...document.querySelectorAll('button')].find((b) => !b.hidden && /porte/i.test(b.textContent!))?.textContent,
    quitter() {
      noterSaPlace();
      vie.abort();
      vie = new AbortController();
      racine.remove();
    },
  };
}
const ici = (v: Awaited<ReturnType<typeof visiter>>) => v.immersion.place()!;

describe('Le groupe dans une ville à pied', () => {
  it('rouvre la ville où il l’a laissée : la porte ouverte, et lui dedans, au même regard', async () => {
    const { groupe: g, carnet } = groupe();
    const v = await visiter(g);
    v.immersion.reprendre({ ...PLACE, z: 142, hautM: 0 });
    v.passer(1);
    expect(v.aide()).toBe('E · Ouvrir la porte');
    v.presser('KeyE', 10);
    v.presser('KeyW', 20);
    const laissee = ici(v);
    expect(laissee.z, 'entré dans l’auberge').toBeLessThan(140);
    v.quitter();
    expect(Object.values(carnet().portes)).toEqual([true]);

    const w = await visiter(g), reprise = ici(w);
    for (const cle of ['x', 'z', 'hautM', 'lacet', 'tangage'] as const) expect(reprise[cle], cle).toBeCloseTo(laissee[cle], 3);
    w.immersion.reprendre({ ...PLACE, z: 142, hautM: 0 });
    w.passer(1);
    expect(w.aide()).toBe('E · Fermer la porte');
    w.presser('KeyE', 10);
    w.quitter();
    expect(Object.values(carnet().portes), 'refermée').toEqual([false]);
  });

  it('retrouve son étage, et y marche', async () => {
    const { groupe: g } = groupe();
    const v = await visiter(g);
    v.immersion.reprendre({ x: -16, z: 137.5, lacet: 90, tangage: 0, hautM: 3.4 });
    v.quitter();
    const w = await visiter(g);
    expect(ici(w).hautM).toBeCloseTo(3.4, 1);
    w.presser('KeyW', 4);
    expect(ici(w).hautM, 'sur le même plancher').toBeCloseTo(3.4, 1);
    expect(Math.hypot(ici(w).x + 16, ici(w).z - 137.5)).toBeGreaterThan(0.3);
  });

  it('une place que la ville ne tient plus rend la rue la plus proche', async () => {
    const v = await visiter(groupe().groupe);
    v.immersion.reprendre({ x: -5, z: 133, lacet: 0, tangage: 0, hautM: 0 });
    expect(Math.hypot(ici(v).x + 5, ici(v).z - 133)).toBeLessThan(12);
    expect(['KeyW', 'KeyS', 'KeyA', 'KeyD'].some((code) => {
      const { x, z } = ici(v);
      v.presser(code, 4);
      return Math.hypot(ici(v).x - x, ici(v).z - z) > 0.3;
    })).toBe(true);
  });

  it('ne découvre une adresse qu’une fois, et mène le groupe au lieu voisin en y entrant', async () => {
    const { groupe: g, passages, carnet } = groupe();
    const v = await visiter(g);
    await vi.waitFor(() => expect(carnet().adresses).toEqual(['place']));
    expect(v.dits).toEqual(['Lieu découvert : Place']);
    v.immersion.reprendre({ ...PLACE, z: 175, hautM: 0 });
    await new Promise((r) => setTimeout(r, 900));
    expect(passages, 'à la limite, il reste où il est').toEqual([]);
    v.immersion.reprendre({ ...PLACE, z: 185, hautM: 0 });
    await vi.waitFor(() => expect(passages).toEqual(['haut']));
    expect(carnet().adresses).toEqual(['place', 'pont']);
    v.quitter();
    const w = await visiter(g);
    await new Promise((r) => setTimeout(r, 900));
    expect(w.dits, 'déjà vues').toEqual([]);
    expect(passages).toEqual(['haut']);
  });
});
