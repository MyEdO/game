// @vitest-environment jsdom
/** Le guide tenu pendant la marche, sur une petite ville et sur Ubersreik : trouver une adresse, s'y rendre, rencontrer un habitant, le retrouver au carnet. MyEdO/game#7261 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CarnetDeVisite } from '../../../src/hote/carnetDeVisite';
import { preparerVilleDuCommun } from '../../../src/hote/partieDuCommun';
import { habitudesDe } from '../../../hotes/immersion/habitants';
import type { AdresseDeVille, ImmersionMontee, Panorama, Presence } from '../../../hotes/immersion/immersion';
import { bilanDuCarnet, choisieAuGuide, CLES, pointsDuPlan, rubriquesDuGuide, type VilleDuGuide } from '../../../hotes/pions/ficheDeVille';
import { monterLeGuide } from '../../../hotes/pions/guideDeVille';
import { lireLesPlacesDeVille, type PlaceDeVille, type RefDeTenue } from '../../../src/noyau';
import { dessinDeVille } from '../../../src/hote/dessinDeVille';
import type { Scene } from '../../../src/noyau';
import adressesDUbersreik from '../adresses.json';
import habitantsDUbersreik from '../releve/habitants.json';
import placesDUbersreik from '../releve/places.json';
import panoramasDUbersreik from '../panoramas.json';

const ouvertes = new Map<string, Scene>();
/** La scène de la ville `id`, telle que la visite l'ouvre. */
function ville(id: string): Scene {
  const scene = ouvertes.get(id) ?? preparerVilleDuCommun(JSON.parse(readFileSync(resolve(import.meta.dirname, `../../../src/scenes/villes/${id}.json`), 'utf8'))).ouvrir().etat().scene!;
  ouvertes.set(id, scene);
  return scene;
}
/** Les présences des `fiches`, leurs liens tels qu'elles les disent, chacune au premier lieu de son ouvrage. */
const presences = (fiches: readonly unknown[], adresses: readonly AdresseDeVille[], brutes: readonly PlaceDeVille[] = []): Presence[] => {
  const lieux = new Map(adresses.map((a) => [a.id, a])), places = lireLesPlacesDeVille(brutes, lieux);
  const adresseDe = (ref: RefDeTenue) => ('adresse' in ref ? ref.adresse : 'place' in ref ? places.get(ref.place)?.adresse : undefined);
  return (fiches as Presence['fiche'][]).map((fiche) => {
    const liens = { ...fiche, logis: { local: fiche.id }, menage: fiche.id, journees: ['jour'], equipe: 0, habitudes: fiche.habitudes ?? {} }, habitudes = habitudesDe(liens, adresseDe), ici = lieux.get(habitudes[0]?.adresses[0]);
    return { fiche, liens, journee: 'Journée d’ouvrage', habitudes, ici: ici ? { x: ici.arrivee.x, z: ici.arrivee.z } : null };
  });
};
const AU_VAL = [
  { id: 'auberge', numero: 1, nom: 'L’Aulne', lieu: 'bourg', arrivee: { x: 10, z: 12 } }, { id: 'puits', nom: 'Le puits', arrivee: { x: -14, z: 3 } },
] as AdresseDeVille[];
interface Ville { scene: string; adresses: readonly AdresseDeVille[]; habitants: readonly Presence[]; panoramas: readonly Panorama[]; adresse: string; habitant: string }
const VILLES: Record<string, Ville> = {
  'Val des Aulnes': {
    scene: 'val-des-aulnes', adresse: 'auberge', habitant: 'odo', panoramas: [{ id: 'haut', nom: 'Haut' } as Panorama],
    adresses: AU_VAL,
    habitants: presences([{ id: 'odo', nom: 'Odo', metier: 'Charron', modele: 'homme', repliques: ['…'], vie: 'charron', quartier: 'bourg', emploi: { ou: [{ adresse: 'auberge' }] }, habitudes: { promenade: [{ adresse: 'puits' }] } }], AU_VAL),
  },
  Ubersreik: {
    scene: 'ubersreik', adresse: 'cite-de-karak-azgaraz', habitant: 'lotte', panoramas: panoramasDUbersreik as unknown as Panorama[],
    adresses: adressesDUbersreik as unknown as AdresseDeVille[], habitants: presences(habitantsDUbersreik, adressesDUbersreik as unknown as AdresseDeVille[], placesDUbersreik as PlaceDeVille[]),
  },
};
VILLES.Ubersreik.adresse = VILLES.Ubersreik.adresses.find((a) => a.numero !== undefined)!.id;
/** La fête de l'adresse `adresse`, en cours. */
const FETES = (adresse: string) => [{ id: 'fete', nom: 'La fête du pain', adresse, debut: 1080, fin: 1410, enCours: true }];
const VIDE: CarnetDeVisite = { place: null, portes: {}, adresses: [], habitants: [], evenements: [] };

let vie = new AbortController();
afterEach(() => {
  vie.abort();
  vie = new AbortController();
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe.each(Object.entries(VILLES))('%s', (nom, { scene, adresses, habitants, panoramas, adresse, habitant }) => {
  const cible = adresses.find((a) => a.id === adresse)!, connu = habitants.find(({ fiche }) => fiche.id === habitant)!;

  function monter(carnet: CarnetDeVisite) {
    vi.useFakeTimers();
    const racine = document.createElement('main');
    racine.tabIndex = -1;
    document.body.append(racine);
    let ici = { x: 0, z: 0, solM: 0, couche: 0, lacet: 90, tangage: 0 };
    const attendre = vi.fn(), survoler = vi.fn();
    const rejoindre = vi.fn((a: AdresseDeVille) => { ici = { ...ici, ...a.arrivee }; });
    const immersion = { adresses, habitants: () => habitants, habitant: () => null, evenements: () => FETES(adresse), place: () => ici, attendre } as unknown as ImmersionMontee;
    monterLeGuide({ racine, immersion, trace: dessinDeVille(ville(scene), adresses), ville: nom, panoramas, carnet: () => carnet, nommer: (lieu) => `Quartier ${lieu}`, rejoindre, survoler, signal: vie.signal });
    const chercher = <T extends HTMLElement>(selecteur: string) => racine.querySelector<T>(selecteur);
    return {
      attendre, rejoindre, survoler, chercher, marcher: () => vi.advanceTimersByTime(200),
      cliquer: (selecteur: string) => chercher(selecteur)!.dispatchEvent(new MouseEvent('click', { bubbles: true })),
      taper(texte: string) {
        const champ = chercher<HTMLInputElement>('[data-chercher]')!;
        champ.value = texte;
        champ.dispatchEvent(new Event('input', { bubbles: true }));
      },
      presser: (code: string, key: string) => {
        const e = new KeyboardEvent('keydown', { code, key, bubbles: true, cancelable: true });
        (document.activeElement ?? document.body).dispatchEvent(e);
        return e;
      },
      ouvert: () => !!chercher('.gs-ville')?.closest(':not([hidden])') && !chercher('.gs-ville')!.closest('[hidden]'),
    };
  }

  it('trouve une adresse par son nom, montre sa fiche et y mène, la ville en attente le temps de la lecture', () => {
    const v = monter(VIDE);
    v.presser('KeyM', 'm');
    expect(v.ouvert()).toBe(true);
    expect(v.attendre).toHaveBeenLastCalledWith(true);
    v.taper(cible.nom.toUpperCase());
    v.cliquer(`.gs-index [data-choisir="${CLES.adresse(adresse)}"]`);
    expect(v.chercher('.gs-choisi')!.textContent).toContain(cible.nom);
    v.cliquer('[data-aller]');
    expect(v.rejoindre).toHaveBeenCalledWith(cible);
    expect(v.ouvert()).toBe(false);
    expect(v.attendre).toHaveBeenLastCalledWith(false);
    v.marcher();
    expect(v.chercher('.petite-carte > p')!.textContent).toBe(cible.nom);
  });

  it('Échap ferme le guide sans quitter la visite ; la lettre M tapée dans la recherche n’y ferme rien', () => {
    const v = monter(VIDE), quitter = vi.fn();
    addEventListener('keydown', quitter, { signal: vie.signal });
    v.cliquer('[data-guide]');
    v.presser('KeyM', 'm');
    expect(v.ouvert()).toBe(true);
    v.presser('Escape', 'Escape');
    expect(v.ouvert()).toBe(false);
    expect(quitter).not.toHaveBeenCalled();
  });

  it('le repère choisi se suit sur la petite carte, au cap de l’adresse, jusqu’à ce qu’on le retire', () => {
    const v = monter(VIDE), repere = () => v.chercher('.petite-carte .repere-de-ville')!;
    v.marcher();
    expect(repere().hasAttribute('hidden')).toBe(true);
    v.cliquer('[data-guide]');
    v.cliquer(`.gs-index [data-choisir="${CLES.adresse(adresse)}"]`);
    v.cliquer('[data-reperer]');
    v.presser('Escape', 'Escape');
    expect(repere().hasAttribute('hidden')).toBe(false);
    const cap = Math.atan2(cible.arrivee.x, -cible.arrivee.z) * 180 / Math.PI;
    expect(repere().style.transform).toContain(`rotate(${cap.toFixed(1)}deg)`);
    v.cliquer('[data-guide]');
    v.cliquer('[data-reperer]');
    v.presser('Escape', 'Escape');
    expect(repere().hasAttribute('hidden')).toBe(true);
  });

  it('ne nomme un habitant qu’une fois rencontré, et le retrouve au carnet, ses habitudes et sa place', () => {
    const lue = (carnet: CarnetDeVisite): VilleDuGuide => ({ adresses, habitants, inconnus: [], evenements: FETES(adresse), panoramas, carnet, nommer: () => undefined, ici: { x: 0, z: 0 } });
    expect(rubriquesDuGuide(lue(VIDE), 'habitants', '')).toEqual([]);
    expect(choisieAuGuide(lue(VIDE), CLES.habitant(habitant))).toBeNull();
    const apres = lue({ ...VIDE, adresses: [adresse], habitants: [habitant], evenements: ['fete'] });
    expect(rubriquesDuGuide(apres, 'habitants', '').flatMap((r) => r.lignes).map((l) => l.nom)).toEqual([connu.fiche.nom]);
    const fiche = choisieAuGuide(apres, CLES.habitant(habitant))!;
    expect(fiche.fiche.sousTitre).toBe(connu.fiche.metier);
    expect(fiche.place).toEqual(connu.ici);
    expect(fiche.fiche.dits).toContain('Journée d’ouvrage.');
    expect(fiche.fiche.rubriques.map(({ titre }) => titre)[0]).toBe('Ouvrage');
    expect(choisieAuGuide(apres, CLES.adresse(connu.habitudes[0].adresses[0]))!.fiche.rubriques.flatMap((r) => r.lignes).find((l) => l.nom === connu.fiche.nom)!.precision).toContain('y travaille');
    const passant = { ...connu, fiche: { ...connu.fiche, id: 'artisans/forgeron/3', nom: 'Grete Brandt' } };
    expect(bilanDuCarnet({ ...apres, inconnus: [passant] })).toContain(`Habitants rencontrés : 1 sur ${habitants.length}, et 1 autre`);
    expect(bilanDuCarnet(apres)).toContain(`Habitants rencontrés : 1 sur ${habitants.length}`);
    expect(bilanDuCarnet(apres)).toContain('Événements vus : 1 sur 1');
    expect(choisieAuGuide(apres, CLES.adresse(adresse))!.fiche.dits).toEqual(['La fête du pain, tous les jours de 18 h à 23 h 30 : c’est en ce moment.']);
    const numerotees = adresses.filter((a) => a.numero !== undefined).length;
    expect(bilanDuCarnet(apres)).toContain(`Lieux du guide : 1 sur ${numerotees}`);
  });

  it('pose ses adresses au plan sous leurs ids, aux coordonnées de la ville, dans son cadre', () => {
    const { cadre, maisons } = dessinDeVille(ville(scene), adresses);
    const points = pointsDuPlan({ adresses, habitants, inconnus: [], evenements: FETES(adresse), panoramas, carnet: null, nommer: () => undefined, ici: null }, () => false);
    expect(points.map(({ cle }) => cle)).toEqual(adresses.map(({ id }) => CLES.adresse(id)));
    for (const [i, { x, z }] of points.entries()) {
      expect({ x, z }).toEqual({ x: adresses[i].arrivee.x, z: adresses[i].arrivee.z });
      expect(x >= cadre.x && x <= cadre.x + cadre.largeur && z >= cadre.z && z <= cadre.z + cadre.hauteur, adresses[i].id).toBe(true);
    }
    expect(maisons.length).toBeGreaterThan(0);
  });
});
