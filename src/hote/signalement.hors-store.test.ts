/**
 * UN SIGNALEMENT REJOUÉ EN LIGNE DE COMMANDE (MyEdO/game#7804) : `scripts/recette/signalement.ts`, lancé comme le lance
 * `npm run signalement:rejouer`, dit le message, la pile de l'erreur et l'écart d'un fichier de signalement, et écrit à côté
 * de lui l'état atteint, le document et l'image.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { areneDuCombat } from './combat';
import { partiesRetenues, retenirLesGestes } from './memoireDesGestes';
import { ouvrirLeLancement } from './partie';
import { signaler, type Signalement } from './signalement';
import { JEU_DE_TEST } from '../noyau/banc.testkit';
import { heros } from '../noyau/herosDeRencontre.testkit';

const MESSAGE = 'La carte reste vide.';
const IMAGE = Buffer.from('une image');
let dossier = '';
beforeAll(() => {
  retenirLesGestes();
  dossier = mkdtempSync(join(tmpdir(), 'signalement-'));
});
afterAll(() => rmSync(dossier, { recursive: true, force: true }));

/** Le signalement d'une partie dont le dernier geste lève. */
function signalement(): Signalement {
  const o = ouvrirLeLancement({ graine: 1, regles: {}, cadence: 'auto', desFixes: false }, JEU_DE_TEST, () => ({
    party: [heros('h1', 60, ['epee-batarde'])], scene: areneDuCombat({ effectif: 1, adversaires: [{ creature: { id: 'jeune-gobelin' } }] }), projet: null,
  }), () => {});
  o.partie.poserLeGroupe({ x: 1, y: 1 });
  expect(() => o.partie.entrer({ scene: null as never })).toThrow();
  const parties = partiesRetenues().slice(-1);
  o.partie.fermer();
  return signaler({
    page: '/jeu.html', version: null, message: MESSAGE, image: `data:image/png;base64,${IMAGE.toString('base64')}`, navigateur: 'un navigateur',
    ecran: { largeur: 390, hauteur: 844, densite: 3, tactile: true }, document: '<html>la carte</html>', pressions: [], stockage: {}, ouvrage: null,
  }, [{ erreurs: [], console: [], parties }]);
}

/** Écrit `s` sous `nom` et le rejoue : le code de sortie et ce qui est dit. */
function rejouer(nom: string, s: Signalement, ...jeu: string[]): { fichier: string; code: number | null; sortie: string } {
  const fichier = join(dossier, nom);
  writeFileSync(fichier, JSON.stringify(s));
  const { status, stdout, stderr } = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/recette/signalement.ts', fichier, ...jeu], { encoding: 'utf8' });
  return { fichier, code: status, sortie: stdout + stderr };
}

/** Le module et l'export du jeu des parties signalées. */
const JEU = ['src/noyau/banc.testkit.ts', 'JEU_DE_TEST'];

describe('MyEdO/game#7804 : rejouer un signalement', () => {
  it('dit le message et la pile de l’erreur, et écrit l’état, le document et l’image', () => {
    const s = signalement();
    const { fichier, code, sortie } = rejouer('fidele.txt', s, ...JEU);
    expect(sortie).toContain(MESSAGE);
    expect(sortie).toContain('entrer');
    expect(sortie).toMatch(/\n\s+at /);
    expect(code, sortie).toBe(0);
    expect(readFileSync(`${fichier}.html`, 'utf8')).toBe(s.document);
    expect(readFileSync(`${fichier}.png`)).toEqual(IMAGE);
    expect(JSON.parse(readFileSync(`${fichier}.partie-1.json`, 'utf8'))).toEqual(JSON.parse(JSON.stringify(s.parties[0].arrivee)));
  }, 120_000);

  it('nomme le premier écart et rend 1', () => {
    const s = signalement();
    const [partie] = s.parties;
    const [premier, ...suite] = partie.appels;
    const { code, sortie } = rejouer('ecart.txt', { ...s, parties: [{ ...partie, appels: [{ ...premier, empreinte: 'une autre' }, ...suite] }] }, ...JEU);
    expect(sortie).toContain(`écart à l’appel 1, ${premier.geste} : attendu une autre`);
    expect(code, sortie).toBe(1);
  }, 120_000);

  it('écrit l’ouvrage d’un atelier, sans jeu à nommer, et en attend un quand le signalement porte une partie', () => {
    const s = signalement();
    const contenu = '{"secteurs":[]}';
    const { fichier, code, sortie } = rejouer('atelier.txt', { ...s, parties: [], ouvrage: { nom: 'bourg', contenu } });
    expect(code, sortie).toBe(0);
    expect(sortie).toContain('ouvrage « bourg »');
    expect(readFileSync(`${fichier}.ouvrage.json`, 'utf8')).toBe(contenu);
    expect(rejouer('sans-jeu.txt', s).code).not.toBe(0);
  }, 120_000);
});
