/** Ce que le chargement de `generateurs.json` refuse, sur les générateurs de fixture. MyEdO/game#7489 */
import { describe, expect, it } from 'vitest';
import { schema } from './generateurs';
import { AFFAIRE, APPORTS, BOUTIQUE, ETAPES, LIVRE_DU_GENERATEUR, PNJ, TAVERNE } from './generateurDeTest.testkit';
import { parserSousCatalogue } from '../../catalogue/references';
import { catalogueAvec } from '../../../catalogueAvec.testkit';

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

/** `TAVERNE` à la sortie changée de `sortie`, ou à ses étapes changées par `etapes`, chacune à son id. */
const taverne = (sortie: object, etapes: Readonly<Record<string, object>> = {}) =>
  ({ ...TAVERNE, etapes: TAVERNE.etapes.map((e) => ({ ...e, ...etapes[e.id] })), sortie: { ...TAVERNE.sortie, ...sortie } });
/** `TAVERNE` dont l'apport de l'étape `etape` a en plus ou à la place les rangées `parRangee`. */
const auxApports = (etape: keyof typeof APPORTS, parRangee: object) =>
  taverne({ apports: TAVERNE.sortie.apports.map((a) => (a.etape.id === etape ? { ...a, parRangee: { ...a.parRangee, ...parRangee } } : a)) });
const facultative = { si: { etape: { id: 'situation' }, rangees: ['ville'] } };
const LIT = { id: 'commune', source: { book: 'livre-de-base', page: 1 } };

describe('le chargement d’un générateur (MyEdO/game#7489)', () => {
  it('admet chaque générateur de la fixture', () => {
    for (const gen of [AFFAIRE, PNJ, TAVERNE, BOUTIQUE]) expect(fautes(gen), gen.id).toEqual([]);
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
    ['une sortie dont l’étape de l’espèce n’en tire pas', pnj({ race: { id: 'lieu' } }), 'sortie.race : l’étape « lieu » ne tire pas une espèce'],
    ['une sortie dont une espèce est sans profil standard', pnj({}, [sansProfil, carriere, lieu]), 'sortie.race : espèce « espece-sans-profil-du-generateur » sans profil standard'],
    ['une sortie dont l’étape de la carrière n’en tire pas', pnj({ carriere: { id: 'espece' } }), 'sortie.carriere : l’étape « espece » ne tire pas une carrière'],
    ['un Niveau qui ne couvre pas une rangée', pnj({ niveau: { etape: { id: 'lieu' }, parRangee: { ville: 1 } } }), 'sortie.niveau.parRangee : chaque rangée'],
    ['un Niveau hors de 1 à 4', pnj({ niveau: { etape: { id: 'lieu' }, parRangee: { ville: 1, foret: 5 } } }), 'sortie.niveau.parRangee.foret : '],
    ['un sexe inconnu', pnj({ sex: { etape: { id: 'lieu' }, parRangee: { ville: 'M', foret: 'X' } } }), 'sortie.sex.parRangee.foret : '],
    ['une étape de sortie absente', pnj({ race: { id: 'nulle-part' } }), 'sortie.race.id : '],
    ['un « si » qui cite une rangée absente', taverne({}, { second: { si: { etape: { id: 'plat' }, rangees: ['ragout-et-second', 'mer'] } } }), 'etapes.5.si.rangees.1 : rangée « mer » absente'],
    ['un « si » qui lit une étape qui la suit', taverne({}, { second: { si: { etape: { id: 'lit' }, rangees: ['aucun'] } } }), 'etapes.5.si.etape : étape « lit » lue avant'],
    ['un « si » sans rangée', taverne({}, { second: { si: { etape: { id: 'plat' }, rangees: [] } } }), 'etapes.5.si.rangees : '],
    ['un « si » qui lit une étape facultative', taverne({}, { lit: { si: { etape: { id: 'second' }, rangees: ['tourte'] } } }), 'etapes.6.si.etape : étape « second » facultative'],
    ['un « selon » qui lit une étape facultative', taverne({}, { rang: facultative }), 'etapes.4.tirage.etape : étape « rang » facultative'],
    ['un modificateur qui lit une étape facultative', taverne({}, { lit: { mod: { etape: { id: 'second' }, parRangee: { tourte: 0, 'encore-ragout': 1 } } } }), 'etapes.6.mod.etape : étape « second » facultative'],
    ['des carrières qui lisent une espèce facultative', pnj({}, [lieu, { ...ETAPES.espece, si: { etape: { id: 'lieu' }, rangees: ['ville'] } }, carriere]), 'etapes.2.tirage.etape : étape « espece » facultative'],
    ['une sortie « PNJ » dont la carrière est facultative', pnj({}, [lieu, ETAPES.espece, { ...carriere, si: { etape: { id: 'lieu' }, rangees: ['ville'] } }]), 'sortie.carriere : étape « carriere » facultative'],
    ['un nom tiré d’une étape facultative', taverne({}, { nom: facultative }), 'sortie.nom : étape « nom » facultative'],
    ['un nom tiré d’une étape sans libellé', taverne({}, { nom: { tirage: surLaTable('sans-libelle') } }), 'sortie.nom : l’étape « nom » ne nomme pas'],
    ['un nom tiré d’une espèce', taverne({}, { nom: { tirage: ETAPES.espece.tirage } }), 'sortie.nom : l’étape « nom » ne nomme pas'],
    ['une étape vue absente', taverne({ vues: ['nulle-part'] }), 'sortie.vues.0 : '],
    ['un apport à une rangée absente', auxApports('lit', { mer: { prixPct: 1 } }), 'sortie.apports.5.parRangee.mer : rangée « mer » absente'],
    ['une offre ajoutée hors du répertoire', auxApports('situation', { ville: { offres: ['ragot', 'absente'] } }), 'sortie.apports.0.parRangee.ville.offres.1 : offre « absente » hors du répertoire'],
    ['une offre échangée hors du répertoire', auxApports('cuisine', { complet: { remplace: { absente: null } } }), 'sortie.apports.4.parRangee.complet.remplace.absente : offre « absente » hors du répertoire'],
    ['un échange vers une offre hors du répertoire', auxApports('cuisine', { complet: { remplace: { ragout: 'absente' } } }), 'sortie.apports.4.parRangee.complet.remplace.ragout : offre « absente » hors du répertoire'],
    ['une offre du répertoire qu’aucun apport ne cite', taverne({ offres: [...TAVERNE.sortie.offres, { ...TAVERNE.sortie.offres[0], id: 'oubliee' }] }), 'sortie.offres.5 : offre « oubliee » qu’aucun apport ne pose'],
    ['un échange d’une offre qu’aucun apport antérieur ne pose', auxApports('plat', { roti: { offres: ['roti'], remplace: { ragout: null } } }), 'sortie.apports.2.parRangee.roti.remplace.ragout : offre « ragout » qu’aucun apport antérieur ne pose'],
    ['un couchage que deux apports écrivent', auxApports('situation', { ville: { rest: { couchages: [LIT] } } }), 'sortie.apports.5.parRangee.commune.rest.couchages.0 : couchage « commune »'],
    ['une qualité que deux apports écrivent', auxApports('lit', { aucun: { rest: { qualiteDuRepos: 'grande', couchages: [] } } }), 'sortie.apports.5.parRangee.aucun.rest.qualiteDuRepos : qualité du repos'],
    ['un repos sur une sorte sans hébergement', { ...BOUTIQUE, sortie: { ...BOUTIQUE.sortie, apports: [{ etape: { id: 'etal' }, parRangee: { corde: { offres: ['corde', 'lanterne'], rest: { couchages: [] } } } }] } }, 'sortie.apports.0.parRangee.corde.rest : la sorte'],
  ])('refuse %s, à son champ', (_cas, gen, attendu) => {
    expect(fautes(gen).filter((f) => f.startsWith(attendu)), fautes(gen).join('\n')).toHaveLength(1);
  });
});
