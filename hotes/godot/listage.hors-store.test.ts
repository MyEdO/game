/** LE LISTAGE DU DOSSIER DES MODÈLES (#2987) : les seuls manifestes validés contre leur GLB, de chacun les os qui portent ses
 *  meshes rigides, et les erreurs des autres ; un dossier illisible passe dans `erreurs`. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { empreinte } from './asset/empreinte.ts';
import { ecrireGlb } from './asset/glb.ts';
import { baseDeTest, deposerModeleDeTest, elementSchema3, GLB_D_ELEMENT, GLB_DE_BASE } from './asset/modeles.testkit.ts';
import { fichiersDuModele } from './asset/modeles.ts';
import { verdictsDuDossier } from './asset/release.ts';
import { listage } from './listage.mjs';

const assets = async () => ({ fichiersDuModele, verdictsDuDossier });

const modeles = mkdtempSync(join(tmpdir(), 'listage-2987-'));
const sansCategorie: Record<string, unknown> = { ...elementSchema3('humanoide'), cle: { apparence: 'hache' } };
delete sansCategorie.categorie;
/** Un rigide tenu : sa tête et son manche pendent à l'os `root` d'un skin. */
const GLB_TENU = ecrireGlb({
  asset: { version: '2.0' }, nodes: [{ name: 'root', children: [1, 2] }, { name: 'tete', mesh: 0 }, { name: 'manche', mesh: 0 }],
  skins: [{ joints: [0] }], meshes: [{ primitives: [{ material: 0 }] }], materials: [{ name: 'metal' }],
}, null);
const masse = { ...elementSchema3('humanoide'), cle: { apparence: 'masse' }, glb: empreinte(GLB_TENU) };

beforeAll(() => {
  deposerModeleDeTest(modeles, 'humanoide', baseDeTest('humanoide'), GLB_DE_BASE);
  deposerModeleDeTest(modeles, 'epee', elementSchema3('humanoide'), GLB_D_ELEMENT);
  deposerModeleDeTest(modeles, 'masse', masse, GLB_TENU);
  deposerModeleDeTest(modeles, 'sansCategorie', sansCategorie, GLB_D_ELEMENT);
  deposerModeleDeTest(modeles, 'cleNonObjet', { ...elementSchema3('humanoide'), cle: 'epee' }, GLB_D_ELEMENT);
  deposerModeleDeTest(modeles, 'absent', { ...elementSchema3('humanoide'), cle: { apparence: 'dague' } }, GLB_D_ELEMENT);
  rmSync(join(modeles, 'absent.glb'));
});
afterAll(() => rmSync(modeles, { recursive: true, force: true }));

describe('listage', () => {
  it('importer le listage laisse Vite et le mode de Node en attente', () => {
    const entree = new URL('./listage.mjs', import.meta.url).href;
    const code = `
      import { registerHooks } from 'node:module';
      delete process.env.NODE_ENV;
      registerHooks({ resolve(nom, contexte, suivant) {
        if (nom === 'vite') throw new Error('Vite chargé à l’import');
        return suivant(nom, contexte);
      } });
      await import(${JSON.stringify(entree)});
      if ('NODE_ENV' in process.env) throw new Error('NODE_ENV modifié à l’import');
    `;
    expect(execFileSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' })).toBe('');
  });

  it('rend exactement les manifestes validés contre leur GLB, et les erreurs des autres', async () => {
    const { manifestes, erreurs } = await listage(modeles, assets);
    expect(Object.keys(manifestes).sort()).toEqual(['epee', 'humanoide', 'masse']);
    expect(manifestes.epee).toEqual(elementSchema3('humanoide'));
    expect(erreurs).toEqual([
      expect.stringMatching(/^absent\.glb : ENOENT$/),
      expect.stringMatching(/^cleNonObjet\.manifeste\.json : \[cle-mal-formee\] cle : /),
      expect.stringMatching(/^sansCategorie\.manifeste\.json : \[categorie-inconnue\] categorie : /),
    ]);
  });

  it('rend, de chaque manifeste validé, les os qui portent ses meshes rigides', async () => {
    expect((await listage(modeles, assets)).osDesRigides).toEqual({ humanoide: [], epee: ['root'], masse: ['root'] });
  });

  it('un dossier des modèles qui n’est pas un dossier passe dans `erreurs`', async () => {
    const fichier = join(modeles, 'fichier.txt');
    writeFileSync(fichier, '');
    expect(await listage(fichier, assets)).toEqual({ manifestes: {}, osDesRigides: {}, erreurs: [expect.stringMatching(/ : ENOTDIR$/)] });
  });
});
