/**
 * UN SIGNALEMENT REJOUÉ EN LIGNE DE COMMANDE (MyEdO/game#7804) : `scripts/recette/signalement.ts`, lancé une fois comme le
 * lance `npm run signalement:rejouer`, dit le message, la pile de l'erreur et l'écart d'un fichier de signalement, et écrit à côté
 * de lui l'état atteint, le document et l'image.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { areneDuCombat } from '../../src/hote/combat';
import { partiesRetenues, retenirLesGestes } from '../../src/hote/memoireDesGestes';
import { ouvrirLeLancement } from '../../src/hote/partie';
import { rejouerLeSignalement } from './signalement';
import { corpsDuTexte, signaler, texteDuSignalement, type Signalement } from '../../src/hote/signalement';
import { JEU_DE_TEST } from '../../src/noyau/banc.testkit';
import { snapshotSave, type SaveGame } from '../../src/noyau/index';
import { heros } from '../../src/noyau/herosDeRencontre.testkit';

const MESSAGE = 'La carte reste vide.';
const IMAGE = Buffer.from('une image');
let dossier = '';
beforeAll(() => {
  retenirLesGestes();
  dossier = mkdtempSync(join(tmpdir(), 'signalement-'));
});
afterAll(() => rmSync(dossier, { recursive: true, force: true }));

/** Le signalement d'une partie dont le dernier geste lève. */
function signalement(): { s: Signalement; arrivee: SaveGame } {
  const o = ouvrirLeLancement({ graine: 1, regles: {}, cadence: 'auto', desFixes: false }, JEU_DE_TEST, () => ({
    party: [heros('h1', 60, ['epee-batarde'])], scene: areneDuCombat({ effectif: 1, adversaires: [{ creature: { id: 'jeune-gobelin' } }] }), projet: null,
  }), () => {});
  o.partie.poserLeGroupe({ x: 1, y: 1 });
  expect(() => o.partie.entrer({ scene: null as never })).toThrow();
  const parties = partiesRetenues().slice(-1);
  const arrivee = snapshotSave(o.partie.etat(), '');
  o.partie.fermer();
  const s = signaler({
    page: '/jeu.html', version: null, message: MESSAGE, image: `data:image/png;base64,${IMAGE.toString('base64')}`, navigateur: 'un navigateur',
    ecran: { largeur: 390, hauteur: 844, densite: 3, tactile: true }, document: '<html>la carte</html>', pressions: [], stockage: {}, ouvrage: null,
  }, [{ erreurs: [], console: [], parties }]);
  return { s, arrivee };
}

/** Écrit `contenu` sous `nom`, et son chemin. */
function ecrit(nom: string, contenu: Signalement | string): string {
  const fichier = join(dossier, nom);
  writeFileSync(fichier, typeof contenu === 'string' ? contenu : JSON.stringify(contenu));
  return fichier;
}

/** Écrit `contenu` sous `nom` et le rejoue : le code de sortie et ce qui est dit. */
async function rejouer(nom: string, contenu: Signalement | string, jeu?: string): Promise<{ fichier: string; code: 0 | 1; sortie: string }> {
  const fichier = ecrit(nom, contenu);
  const dits: string[] = [];
  const code = await rejouerLeSignalement(fichier, jeu, (ligne) => dits.push(ligne));
  return { fichier, code, sortie: dits.join('\n') };
}

/** Le jeu des parties signalées (`JEU_DE_TEST`), au nom que la commande attend. */
const JEU = 'test';

describe('MyEdO/game#7804 : rejouer un signalement', () => {
  it('dit le message et la pile de l’erreur, et écrit l’état, le document et l’image', () => {
    const { s, arrivee } = signalement();
    const fichier = ecrit('fidele.txt', s);
    const { status: code, stdout: sortie, stderr } = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/recette/signalement.ts', fichier, JEU], { encoding: 'utf8' });
    expect(sortie).toContain(MESSAGE);
    expect(sortie).toContain('entrer');
    expect(sortie).toMatch(/\n\s+at /);
    expect(code, sortie + stderr).toBe(0);
    expect(readFileSync(`${fichier}.html`, 'utf8')).toBe(s.document);
    expect(readFileSync(`${fichier}.png`)).toEqual(IMAGE);
    expect(JSON.parse(readFileSync(`${fichier}.partie-1.json`, 'utf8'))).toEqual({ ...JSON.parse(JSON.stringify(arrivee)), savedAt: s.quand });
  }, 120_000);

  it('rejoue le texte qu’un joueur a collé, coupé en lignes par sa messagerie, et refuse un texte tronqué', async () => {
    const { s, arrivee } = signalement();
    const texte = texteDuSignalement(MESSAGE, await corpsDuTexte(s));
    const { fichier, code, sortie } = await rejouer('colle.txt', `Salut !\n${texte.replace(/(.{70})/g, '$1\n')}\nMerci.`, JEU);
    expect(code, sortie).toBe(0);
    expect(sortie).toContain(`Salut !\n${MESSAGE} »`);
    expect(existsSync(`${fichier}.html`)).toBe(false);
    expect(JSON.parse(readFileSync(`${fichier}.partie-1.json`, 'utf8'))).toEqual({ ...JSON.parse(JSON.stringify(arrivee)), savedAt: s.quand });
    await expect(rejouer('coupe.txt', texte.slice(0, -100), JEU)).rejects.toThrow('le texte collé est incomplet');
  }, 120_000);

  it('nomme le premier écart et rend 1', async () => {
    const { s } = signalement();
    const [partie] = s.parties;
    const [premier, ...suite] = partie.appels;
    const { code, sortie } = await rejouer('ecart.txt', { ...s, parties: [{ ...partie, appels: [{ ...premier, empreinte: 'une autre' }, ...suite] }] }, JEU);
    expect(sortie).toContain(`écart à l’appel 1, ${premier.geste} : attendu une autre`);
    expect(code, sortie).toBe(1);
  }, 120_000);

  it('écrit l’ouvrage d’un atelier, sans jeu à nommer, et en attend un quand le signalement porte une partie', async () => {
    const { s } = signalement();
    const contenu = '{"secteurs":[]}';
    const { fichier, code, sortie } = await rejouer('atelier.txt', { ...s, parties: [], ouvrage: { nom: 'bourg', contenu } });
    expect(code, sortie).toBe(0);
    expect(sortie).toContain('ouvrage « bourg »');
    expect(readFileSync(`${fichier}.ouvrage.json`, 'utf8')).toBe(contenu);
    await expect(rejouer('sans-jeu.txt', s)).rejects.toThrow('son jeu attendu');
  }, 120_000);
});
