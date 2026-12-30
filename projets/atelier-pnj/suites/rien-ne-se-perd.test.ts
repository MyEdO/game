// @vitest-environment jsdom
/** Rien de ce qu'on a gardé ne disparaît sans un geste : un import n'écrase personne, un onglet reprend ce qu'un autre a
 *  gardé, un refusé reste au document. MyEdO/game#7794 */
import { afterEach, describe, expect, it } from 'vitest';
import { nomme, personnageDuProfil, profilsDuBestiaire } from '../atelier';
import { convertirLeDocumentV5 } from '../conversion-v5';
import {
  chargerMesPnj,
  CLE_DU_STOCKAGE,
  cleDeLIllisible,
  ecrireLeDocument,
  FORMAT,
  lireLeDocument,
  rencontreNeuve,
  type PnjGarde,
  type RencontreGardee,
} from '../mesPnj';
import { reunir } from '../reunion';
import v5 from './document-v5.json';
import { choisir, ouvrir, pageSansPersonnage, presser, recharger } from './page.testkit';

const PROFIL = profilsDuBestiaire()[0].id;
const pnj = (id: string, nom: string, notes?: string): PnjGarde => ({ entite: nomme(personnageDuProfil(PROFIL, id), nom), ...(notes ? { notes } : {}) });
const [TROLL, GARDE] = [pnj('pnj-1', 'Troll'), pnj('pnj-1', 'Garde')];
const noms = (l: readonly PnjGarde[]) => l.map((p) => [p.entite.id, p.entite.label]);
const lu = (texte: string) => {
  const l = lireLeDocument(texte);
  if ('erreur' in l) throw new Error(l.erreur);
  return l;
};
const garde = () => lu(localStorage.getItem(CLE_DU_STOCKAGE)!);
const dit = (racine: HTMLElement) => racine.querySelector('#toast')!.textContent!;

/** Importe `texte` dans la page `racine`, comme un fichier choisi au disque. */
async function importer(racine: HTMLElement, texte: string): Promise<void> {
  const champ = racine.querySelector('[data-a="importer"]')!;
  Object.defineProperty(champ, 'files', { value: [new File([texte], 'pnj.json')], configurable: true });
  champ.dispatchEvent(new Event('change', { bubbles: true }));
  await expect.poll(() => dit(racine)).toMatch(/importé/);
}

describe('un import n’écrase rien', () => {
  it('deux personnages de même id restent tous les deux ; réimporté, le même fichier n’ajoute rien', async () => {
    const racine = pageSansPersonnage(ecrireLeDocument([TROLL], []));
    const fichier = ecrireLeDocument([GARDE, pnj('pnj-2', 'Nora')], []);
    await importer(racine, fichier);
    expect([noms(garde().pnj), dit(racine)]).toEqual([[['pnj-1', 'Troll'], ['pnj-3', 'Garde'], ['pnj-2', 'Nora']], '2 personnages importés.']);
    await importer(racine, fichier);
    await expect.poll(() => dit(racine)).toBe('Rien n’est importé.\n2 y étaient déjà.');
    expect(garde().pnj).toHaveLength(3);
  });

  it('une rencontre d’un nom pris entre sous un nom libre, et c’est dit', async () => {
    const autre: RencontreGardee = { ...rencontreNeuve('Rencontre 1'), scene: { ...rencontreNeuve('x').scene, label: 'Pont' } };
    const racine = pageSansPersonnage(ecrireLeDocument([], [rencontreNeuve('Rencontre 1')]));
    await importer(racine, ecrireLeDocument([], [autre]));
    expect(garde().rencontres.map((r) => [r.nom, r.scene.label === 'Pont'])).toEqual([['Rencontre 1', false], ['Rencontre 2', true]]);
    expect(dit(racine)).toBe('1 rencontre importée.\nRencontre « Rencontre 1 » : ce nom est pris, elle entre sous « Rencontre 2 ».');
  });
});

describe('deux onglets', () => {
  /** L'onglet laissé, qui reçoit encore les gestes, et celui qu'on ouvre ensuite sur le même stockage. */
  function deuxOnglets(document_: string): [HTMLElement, HTMLElement] {
    const premier = pageSansPersonnage(document_);
    return [premier, recharger()];
  }
  const nouvelle = (racine: HTMLElement) => {
    document.body.replaceChildren(racine);
    presser(racine, 'lieu', 'rencontres');
    presser(racine, 'nouvelleRencontre');
  };

  it('chacun garde sans effacer ce que l’autre a gardé', async () => {
    const [a, b] = deuxOnglets(ecrireLeDocument([TROLL], []));
    await importer(b, ecrireLeDocument([pnj('pnj-2', 'Nora')], []));
    nouvelle(a);
    expect([noms(garde().pnj), garde().rencontres.map((r) => r.nom)]).toEqual([[['pnj-1', 'Troll'], ['pnj-2', 'Nora']], ['Rencontre 1']]);
  });

  it('revenir à un onglet montre ce qu’un autre a gardé', () => {
    const racine = pageSansPersonnage(ecrireLeDocument([TROLL], []));
    localStorage.setItem(CLE_DU_STOCKAGE, ecrireLeDocument([TROLL, pnj('pnj-2', 'Nora')], []));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(racine.textContent).toContain('Nora');
  });

  it('un élément changé d’un côté suit ce côté, disparition comprise ; changé des deux, les deux restent', () => {
    const [a, b, c, d] = ['A', 'B', 'C', 'D'].map((n, i) => pnj(`pnj-${i + 1}`, n));
    const autrement = (p: PnjGarde, notes: string): PnjGarde => ({ ...p, notes });
    const sans = { rencontres: [] };
    const { pnj: { liste } } = reunir(
      { pnj: [a, autrement(b, 'ici'), autrement(d, 'ici')], ...sans }, { pnj: [autrement(a, 'là-bas'), b, c, autrement(d, 'là-bas')], ...sans }, { pnj: [a, b, c, d], ...sans },
    );
    expect(liste.map((p) => [p.entite.id, p.entite.label, p.notes])).toEqual([
      ['pnj-1', 'A', 'là-bas'], ['pnj-2', 'B', 'ici'], ['pnj-4', 'D', 'ici'], ['pnj-5', 'D', 'là-bas'],
    ]);
  });
});

describe('ce que la lecture refuse', () => {
  afterEach(() => localStorage.clear());

  it('reste au document après un autre geste', () => {
    const refuse = { entite: { ...TROLL.entite, id: 'pnj-9', creature: { id: 'hors-du-bestiaire' } } };
    const racine = pageSansPersonnage(ecrireLeDocument([TROLL, refuse as PnjGarde], []));
    expect(dit(racine)).toContain('PNJ 2');
    presser(racine, 'lieu', 'rencontres');
    presser(racine, 'nouvelleRencontre');
    expect(JSON.parse(localStorage.getItem(CLE_DU_STOCKAGE)!).pnj).toEqual(JSON.parse(JSON.stringify([TROLL, refuse])));
  });

  it('reste au document quand c’est une conversion qui l’écarte, et une relecture ne le redit qu’une fois', () => {
    const ABIMEE = { nom: 'Abîmée', scene: {}, combat: null };
    const SANS_CAMP = { ...TROLL, rencontre: 'Pont', dansLeCamp: { camp: 'nulle part', fois: 1 } };
    for (const [brut, attendus] of [
      [{ format: FORMAT, version: 4, pnj: [TROLL], rencontres: [ABIMEE] }, { pnj: [TROLL], rencontres: [ABIMEE] }],
      [{ format: FORMAT, version: 2, pnj: [SANS_CAMP, TROLL] }, { pnj: [TROLL, SANS_CAMP], rencontres: [] }],
    ] as const) {
      const l = lu(JSON.stringify(brut));
      expect(l.refus).toHaveLength(1);
      const ecrit = ecrireLeDocument(l.pnj, l.rencontres, l.ecartes);
      expect(JSON.parse(ecrit)).toMatchObject(JSON.parse(JSON.stringify(attendus)));
      expect([lu(ecrit).ecartes, lu(ecrit).refus.length]).toEqual([l.ecartes, 1]);
    }
  });

  it('un document illisible en entier se garde à part', () => {
    localStorage.setItem(CLE_DU_STOCKAGE, '{"format":"atelier');
    expect(chargerMesPnj().refus).toHaveLength(1);
    expect(localStorage.getItem(cleDeLIllisible(CLE_DU_STOCKAGE))).toBe('{"format":"atelier');
  });
});

it.each([5, 6])('le document témoin de la version %i se relit entier, sans refus ni perte, le côté d’un membre devenu son camp (MyEdO/game#5210)', (version) => {
  const converti = convertirLeDocumentV5(v5);
  if ('erreur' in converti) throw new Error(converti.erreur);
  const { pnj: lus, rencontres, refus } = lu(JSON.stringify(version === 5 ? v5 : converti.document));
  expect(refus).toEqual([]);
  const duJour = JSON.parse(JSON.stringify(converti.document).replaceAll('"side":"allie"', '"camp":"groupe"')) as object;
  expect(JSON.parse(ecrireLeDocument(lus, rencontres))).toEqual({ ...duJour, version: 7 });
});

describe('un personnage neuf qu’un autre remplace', () => {
  const nes = () => garde().pnj.map((p) => p.entite.label);
  it.each(['auHasard', 'partirDeRien', 'ouvrir'])('modifié, il est gardé et c’est dit (%s)', (geste) => {
    const racine = pageSansPersonnage(ecrireLeDocument([TROLL], []));
    presser(racine, 'auHasard');
    choisir(racine, 'nom', 'Nora');
    if (geste === 'ouvrir') ouvrir(racine);
    else presser(racine, geste);
    expect(nes()).toEqual(['Troll', 'Nora']);
    expect(dit(racine)).toBe('La fiche que vous aviez modifiée est gardée dans Mes personnages : Nora.');
  });

  it('tel que tiré, il s’en va', () => {
    const racine = pageSansPersonnage(ecrireLeDocument([TROLL], []));
    presser(racine, 'auHasard');
    presser(racine, 'unAutre');
    presser(racine, 'partirDeRien');
    ouvrir(racine);
    expect([nes(), dit(racine)]).toEqual([['Troll'], '']);
  });
});
