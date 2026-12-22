/** Ce que le chargement de `generateurs.json` refuse, sur les générateurs de fixture. MyEdO/game#7489 */
import { describe, expect, it } from 'vitest';
import { schema } from './generateurs';
import { AFFAIRE, ETAPES, LIVRE_DU_GENERATEUR, PNJ } from './generateurDeTest.testkit';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueAvec } from '../../catalogueAvec.testkit';

const CAT = catalogueAvec(LIVRE_DU_GENERATEUR);

/** Les fautes du générateur `gen`, chacune à son chemin. */
function fautes(gen: object): string[] {
  const r = parserSousCatalogue(schema, [gen], CAT);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.slice(1).join('.')} : ${i.message}`);
}

const { lieu, endroit, ecart, sansProfil, carriere } = ETAPES;
const surLaTable = (id: string) => ({ sur: 'table', table: { id, type: 'table' } });
const affaire = (...etapes: object[]) => ({ ...AFFAIRE, etapes });
const pnj = (sortie: object, etapes: object[] = PNJ.etapes) => ({ ...PNJ, etapes, sortie: { ...PNJ.sortie, ...sortie } });
const auMod = (parRangee: object, etape = 'lieu') => ({ ...ecart, mod: { etape: { id: etape }, parRangee } });
const selon = (tables: object) => ({ ...endroit, tirage: { ...endroit.tirage, tables } });
const { ville, foret } = endroit.tirage.tables;

describe('le chargement d’un générateur (MyEdO/game#7489)', () => {
  it('admet les deux générateurs de la fixture', () => {
    expect(fautes(AFFAIRE)).toEqual([]);
    expect(fautes(PNJ)).toEqual([]);
  });

  it.each<[string, object, string]>([
    ['une table absente', affaire({ ...lieu, tirage: surLaTable('table-absente') }), 'etapes.0.tirage.table.id : '],
    ['une étape absente', affaire(lieu, auMod({ ville: 0, foret: 4 }, 'nulle-part')), 'etapes.1.mod.etape.id : '],
    ['une rangée absente', affaire(lieu, auMod({ ville: 0, foret: 4, mer: 1 })), 'etapes.1.mod.parRangee.mer : rangée « mer » absente'],
    ['un modificateur qui ne couvre pas une rangée', affaire(lieu, auMod({ ville: 0 })), 'etapes.1.mod.parRangee : chaque rangée'],
    ['un modificateur fractionnaire', affaire(lieu, auMod({ ville: 0, foret: 1.5 })), 'etapes.1.mod.parRangee.foret : '],
    ['une étape lue qui la suit', affaire(endroit, lieu), 'etapes.0.tirage.etape : étape « lieu » lue avant'],
    ['une étape qui se lit elle-même', affaire(lieu, auMod({}, 'ecart')), 'etapes.1.mod.etape : étape « ecart » lue avant'],
    ['un « selon » qui ne couvre pas chaque rangée', affaire(lieu, selon({ ville })), 'etapes.1.tirage.tables : chaque rangée'],
    ['un « selon » aux dés inégaux', affaire(lieu, selon({ ville, foret: { ...foret, id: 'a-l-autre-de' } })), 'etapes.1.tirage : les tables'],
    ['une table sans enjeu', affaire({ ...lieu, tirage: surLaTable('sans-enjeu') }), 'etapes.0.tirage.table : table « sans-enjeu » non tirable'],
    ['une table dont une rangée est sans id', affaire({ ...lieu, tirage: surLaTable('sans-id') }), 'etapes.0.tirage.table : table « sans-id » non tirable'],
    ['des carrières sans espèce', affaire(lieu, { ...carriere, tirage: { sur: 'carrieres', etape: { id: 'lieu' } } }), 'etapes.1.tirage.etape : l’étape « lieu » ne tire pas une espèce'],
    ['une sortie dont l’étape de l’espèce n’en tire pas', pnj({ espece: { id: 'lieu' } }), 'sortie.espece : l’étape « lieu » ne tire pas une espèce'],
    ['une sortie dont une espèce est sans profil standard', pnj({}, [sansProfil, carriere, lieu]), 'sortie.espece : espèce « espece-sans-profil-du-generateur » sans profil standard'],
    ['une sortie dont l’étape de la carrière n’en tire pas', pnj({ carriere: { id: 'espece' } }), 'sortie.carriere : l’étape « espece » ne tire pas une carrière'],
    ['un Niveau qui ne couvre pas une rangée', pnj({ niveau: { etape: { id: 'lieu' }, parRangee: { ville: 1 } } }), 'sortie.niveau.parRangee : chaque rangée'],
    ['un Niveau hors de 1 à 4', pnj({ niveau: { etape: { id: 'lieu' }, parRangee: { ville: 1, foret: 5 } } }), 'sortie.niveau.parRangee.foret : '],
    ['un sexe inconnu', pnj({ sexe: { etape: { id: 'lieu' }, parRangee: { ville: 'M', foret: 'X' } } }), 'sortie.sexe.parRangee.foret : '],
    ['une étape de sortie absente', pnj({ espece: { id: 'nulle-part' } }), 'sortie.espece.id : '],
  ])('refuse %s, à son champ', (_cas, gen, attendu) => {
    expect(fautes(gen).filter((f) => f.startsWith(attendu)), fautes(gen).join('\n')).toHaveLength(1);
  });
});
