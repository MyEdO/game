// @vitest-environment jsdom
/** Le catalogue en images de l'Atelier des villes : les choix du bâtiment, ceux de l'ajout ouvert en tête, et la valeur posée d'un clic. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { monterAtelierEmprises } from '../../../hotes/pions/atelierEmprises';
import type { Etat } from '../../../hotes/pions/atelierEmprises/contrat';
import { elementsDuTrace } from '../../../hotes/pions/formulaireDuTrace';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { encombrementDHabillage, estHabillageDeMur, seRecouvrent } from '../../../src/data/schemas/grammaire/encombrementDesAjouts';
import type { Emprise } from '../../../src/noyau/monde/scene';
import { formulaire, trace } from '../atelier';

const catalogue = catalogueDuProcessus(), repere = { origineDuReleve: { x: 0, z: 0 }, metresPerTile: 2 };
const contour = [{ x: 10, y: 10 }, { x: 16, y: 10 }, { x: 16, y: 15 }, { x: 10, y: 15 }];
const lanterne = { type: 'lanterne' as const, cote: 0, x: 0, y: 2.4, z: 0.2 };
const logis = { ...trace.creerEmprise('logis', contour, repere, formulaire.empriseNeuve(catalogue)), ajouts: [lanterne] };
const chercher = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;

/** L'Atelier sur le seul `logis`, choisi, dont les images sont celles que rend `vignetteDuTrace`. */
function monte(vignetteDuTrace: typeof trace.vignetteDuTrace) {
  document.body.innerHTML = '<main></main>';
  let vu: Etat['secteurs'] = [{ id: 'bourg', emprises: [logis], decors: [] }];
  monterAtelierEmprises(chercher('main'), {
    trace: { ...trace, vignetteDuTrace }, formulaire, catalogue, secteurs: vu, modeleInitial: formulaire.empriseNeuve(catalogue), repere, selection: 'logis', dossierEnseignes: 'enseignes',
    fond: { centre: { x: 12, y: 12 }, largeur: 20, url: undefined, matrice: undefined, fortifications: undefined },
    ecriture: { ouvrir() {}, suivre() {}, envoyer() {}, geste: (suite) => { vu = suite as Etat['secteurs']; } }, voir3d() {},
    ouvrage: () => ({ nom: 'essai', contenu: '' }),
  });
  return { emprise: () => vu[0].emprises[0] };
}
/** Les noms des images du choix `libelle`, toutes prêtes. */
async function montrer(libelle: string) {
  const champ = chercher<HTMLSelectElement>('.ae-catalogue select');
  champ.value = [...champ.options].find((o) => o.text === libelle)!.value;
  champ.dispatchEvent(new Event('change', { bubbles: true }));
  await vi.waitFor(() => expect(document.querySelectorAll('.ae-images button:not([data-prete])')).toHaveLength(0));
  return [...document.querySelectorAll('.ae-images button')].map((b) => b.textContent!.trim());
}

describe('le catalogue en images de l’Atelier des villes', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    SVGElement.prototype.setPointerCapture = () => {};
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('montre chaque valeur sur l’emprise elle-même, et pose celle qu’on presse', async () => {
    const peindre = vi.fn<typeof trace.vignetteDuTrace>(() => new Uint8ClampedArray());
    const atelier = monte(peindre);
    chercher('[data-catalogue]').click();
    peindre.mockClear();
    expect(await montrer('ornement du faîtage')).toEqual(['Aucune', 'Piques de fer', 'Crête de fer tordu', 'Moulinet à vent', 'Épis à croix']);
    expect(peindre.mock.calls.map(([e, , , , rang]) => [e.id, (e.batisseur as { faitage?: string }).faitage, rang])).toEqual(
      [undefined, 'piques', 'crete', 'moulinet', 'epis'].map((faitage) => ['logis', faitage, undefined]));
    chercher('.ae-images button:nth-child(3)').click();
    expect(atelier.emprise().batisseur).toMatchObject({ faitage: 'crete' });
    expect(document.querySelector('.ae-catalogue')).toBeNull();
  });
  it('s’ouvre sur les choix de l’ajout ouvert, cadrés sur lui', async () => {
    const peindre = vi.fn<typeof trace.vignetteDuTrace>(() => new Uint8ClampedArray());
    const atelier = monte(peindre);
    chercher('[data-ajout="0"]').click();
    chercher('[data-catalogue]').click();
    const offerts = [...chercher<HTMLSelectElement>('.ae-catalogue select').options].map((o) => o.text), modeles = offerts.find((o) => o.includes('modèle'))!;
    expect(offerts.indexOf(modeles)).toBeLessThan(offerts.indexOf('ornement du faîtage'));
    peindre.mockClear();
    expect(await montrer(modeles)).toEqual(['Aucune', 'Ronde, à barreaux', 'En cage, sur volute', 'À six pans, sous un fleuron', 'Falot de tôle, pendu à un clou']);
    expect(new Set(peindre.mock.calls.map(([, , , , rang]) => rang))).toEqual(new Set([0]));
    [...document.querySelectorAll<HTMLElement>('.ae-images button')].find((b) => b.textContent!.includes('cage'))!.click();
    expect(atelier.emprise().ajouts).toEqual([{ ...lanterne, modele: 'cage' }]);
  });
  it('ajoute au rang libre après un retrait, puis à la suite de l’ajout déplacé', () => {
    const atelier = monte(() => new Uint8ClampedArray());
    const ajouter = () => chercher(`[data-id^="valeur/ajouts/ajouter/"][data-id*='"type":"lanterne"']`).click();
    chercher('[data-ajout="0"]').click();
    chercher('[data-id="valeur/ajouts/0/retirer"]').click();
    expect(atelier.emprise().ajouts ?? []).toEqual([]);
    ajouter();
    const saisie = chercher('form[data-id="valeur/ajouts/0/x"]');
    saisie.querySelector('input')!.value = '1.1';
    saisie.querySelector<HTMLElement>('[data-a="formulaire"]')!.click();
    ajouter();
    expect(atelier.emprise().ajouts?.map((a) => [a.type, 'x' in a && a.x])).toEqual([['lanterne', 1.1], ['lanterne', 0]]);
  });
  it('donne à une enseigne suspendue la hauteur que veut son image', () => {
    monte(() => new Uint8ClampedArray());
    chercher('[data-outil="enseigne"]').click();
    const saisir = (s: string, valeur: string) => { const champ = chercher<HTMLInputElement>(s); champ.value = valeur; champ.dispatchEvent(new Event(champ.matches('select') ? 'change' : 'input')); };
    const hauteur = chercher<HTMLInputElement>('[data-hauteur-enseigne]');
    saisir('[data-type-enseigne]', 'enseigneSuspendue');
    saisir('[data-image-enseigne]', 'enseigne25.webp');
    const image = chercher<HTMLImageElement>('[data-miniature-enseigne] img');
    Object.defineProperties(image, { naturalWidth: { value: 512 }, naturalHeight: { value: 468 } });
    image.dispatchEvent(new Event('load'));
    expect([hauteur.valueAsNumber, hauteur.readOnly]).toEqual([1.097, true]);
    saisir('[data-largeur-enseigne]', '2');
    expect(hauteur.valueAsNumber).toBe(1.828);
    saisir('[data-type-enseigne]', 'enseignePeinte');
    expect(hauteur.readOnly).toBe(false);
  });
  it('éteint une valeur refusée en disant pourquoi, et se ferme à Échap', async () => {
    monte((e) => { if ((e.batisseur as { faitage?: string }).faitage === 'piques') throw new Error('Trop haut.'); return new Uint8ClampedArray(); });
    chercher('[data-catalogue]').click();
    await montrer('ornement du faîtage');
    const refusee = chercher<HTMLButtonElement>('.ae-images button[data-refus]');
    expect([refusee.disabled, refusee.title, refusee.textContent!.trim()]).toEqual([true, 'Trop haut.', 'Piques de fer']);
    refusee.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.querySelector('.ae-catalogue')).toBeNull();
  });
});

it('un habillage neuf se pose au-dessus du sol, à une place libre du mur, et la règle l’admet', () => {
  const large = [{ x: 10, y: 10 }, { x: 40, y: 10 }, { x: 40, y: 25 }, { x: 10, y: 25 }], AJOUTER = 'valeur/ajouts/ajouter/';
  const neuve = formulaire.empriseNeuve(catalogue);
  if (neuve.batisseur?.type !== 'maisonMarchande') throw new Error('la maison neuve n’est plus marchande');
  let e: Emprise = trace.creerEmprise('logis', large, repere, { ...neuve, batisseur: { ...neuve.batisseur, floors: 2 } });
  const neufs = () => elementsDuTrace(e.id, formulaire.formulaireDEmprise(e, catalogue, 2), () => ['valeur/ajouts/ajouter']).flatMap((el) =>
    el.type === 'choix' || el.type === 'liste' ? el.valeurs : el.type === 'bouton' ? [el] : []).filter((b) => b.id.startsWith(AJOUTER));
  const poses = neufs().map(({ libelle }) => {
    const { jeu, refus } = neufs().find((b) => b.libelle === libelle)!;
    if (!('args' in jeu)) throw new Error(`${libelle} : aucun geste d’édition`);
    const [, chemin, neuf] = jeu.args as [string, (string | number)[], NonNullable<Emprise['ajouts']>[number]];
    expect([libelle, refus ?? '']).toEqual([libelle, '']);
    const { batisseur, ajouts = [] } = e;
    if (batisseur?.type !== 'maisonMarchande' || !estHabillageDeMur(neuf)) return undefined;
    expect([libelle, encombrementDHabillage(neuf, batisseur).bas >= 0, ajouts.filter((b) => estHabillageDeMur(b) && seRecouvrent(neuf, b, batisseur))]).toEqual([libelle, true, []]);
    const ecrite = formulaire.ecritureDEmprise(e, chemin, neuf, catalogue, 2);
    if (!ecrite.ok) throw new Error(`${libelle} : ${JSON.stringify(ecrite)}`);
    e = ecrite.valeur;
    return neuf.type;
  });
  expect(poses.filter(Boolean).length).toBeGreaterThan(10);
});

it('un mascaron neuf descend sous le haut d’un mur bas et se loge à côté d’un portail, sur un mur de 4 m', () => {
  const neuve = formulaire.empriseNeuve(catalogue);
  if (neuve.batisseur?.type !== 'maisonMarchande') throw new Error('la maison neuve n’est plus marchande');
  const passage = trace.creerEmprise('passage', [{ x: 10, y: 10 }, { x: 12, y: 10 }, { x: 12, y: 13 }, { x: 10, y: 13 }], repere, { ...neuve, batisseur: { ...neuve.batisseur, floors: 1, story: 2.9, h: 3.22 } });
  const e: Emprise = { ...passage, ajouts: [{ type: 'portail', cote: 0, x: 0, largeurM: 1.9, hauteurM: 2.4, teinte: '#6a4930' }], cotesAveugles: [1, 2, 3] };
  const bouton = elementsDuTrace(e.id, formulaire.formulaireDEmprise(e, catalogue, 2), () => ['valeur/ajouts/ajouter']).flatMap((el) => (el.type === 'choix' || el.type === 'liste' ? el.valeurs : []))
    .find((b) => b.id.includes('"type":"mascaron"'))!;
  expect(bouton.refus ?? null).toBeNull();
});
