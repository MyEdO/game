/** LE CONVERTISSEUR D'EXEMPLAIRE : écrit le seul champ `exemplaire` de l'entrée `--entree` de
 *  `src/data/modeles-de-batiment.json`, ou de sa déclinaison `--declinaison`, depuis des emprises
 *  tracées à la main (`exemplaireDe`, `src/scenes/villes/banc.ts`), sans jamais écrire une ville. Deux entrées :
 *  - `--emprises=<fichier> --ville=<id>` : la liste d'emprises au format de la scène du fichier, au repère de la ville ;
 *  - `--ville=<id>` seul : les emprises de tous les secteurs de `src/scenes/villes/<id>.json`.
 *  `--pieces=<id>,…` choisit les pièces dans l'ordre, `--facade=<id de pièce>:<rang de côté>` le côté de la vue de façade.
 *  Commande : `npm run modeles:exemplaire -- --ville=val-des-aulnes --entree=m12 --pieces=a,b --facade=a:0`. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { ecrireTexteAtomique } from '../guards/lib/ecritureJsonAtomique.mjs';
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import { parserSousCatalogue } from '../../src/data/schemas/catalogue/references';
import { schema } from '../../src/data/schemas/defs/scene/modeles-de-batiment';
import { serializeDataset } from '../../src/data/schemas/serialize';
import { sceneMetresPerTile } from '../../src/geometry/grid';
import { lireEmprises } from '../../src/noyau/monde/bati/tracerEmprise';
import { exemplaireDe } from '../../src/scenes/villes/banc';
import { lireVille } from '../../src/scenes/villes/ville';

const RACINE = fileURLToPath(new URL('../..', import.meta.url));
const CATALOGUE = join(RACINE, 'src/data/modeles-de-batiment.json');

const { values: a } = parseArgs({ options: { ville: { type: 'string' }, emprises: { type: 'string' }, entree: { type: 'string' }, declinaison: { type: 'string' }, pieces: { type: 'string' }, facade: { type: 'string' } } });
if (!a.ville || !a.entree || !a.pieces || !a.facade) throw new Error('Usage : --ville=<id> [--emprises=<fichier>] --entree=<id> [--declinaison=<id>] --pieces=<id>,… --facade=<id de pièce>:<rang de côté>');
const ids = a.pieces.split(',');
const [pieceDeFacade, rang] = a.facade.split(':');
const piece = ids.indexOf(pieceDeFacade);
if (piece < 0 || !/^\d+$/.test(rang ?? '')) throw new Error(`--facade=${a.facade} : une pièce de --pieces, puis un rang de côté`);

const cat = catalogueDuProcessus();
const ville = lireVille(JSON.parse(readFileSync(join(RACINE, 'src/scenes/villes', `${a.ville}.json`), 'utf8')), cat);
const rep = { origineDuReleve: ville.scene.origineDuReleve, metresPerTile: sceneMetresPerTile(cat['semences-de-scene.json']) };
const brutes: unknown = a.emprises ? JSON.parse(readFileSync(a.emprises, 'utf8')) : ville.secteurs.flatMap((s) => s.emprises);
const pieces = exemplaireDe(lireEmprises(brutes, rep, cat), ids, rep, cat);

type Porteur = { id: string; exemplaire?: unknown };
const modeles = JSON.parse(readFileSync(CATALOGUE, 'utf8')) as (Porteur & { declinaisons?: Porteur[] })[];
const entree = modeles.find((m) => m.id === a.entree);
if (!entree) throw new Error(`Entrée absente de modeles-de-batiment.json : ${a.entree}`);
const porteur = a.declinaison ? entree.declinaisons?.find((d) => d.id === a.declinaison) : entree;
if (!porteur) throw new Error(`Déclinaison absente de ${a.entree} : ${a.declinaison}`);
porteur.exemplaire = { pieces, facade: { piece, cote: Number(rang) } };
const lu = parserSousCatalogue(schema, modeles, cat);
if (!lu.success) throw new Error(`modeles-de-batiment.json refusé : ${lu.error.issues.map((i) => `${i.path.join('.')} : ${i.message}`).join(' ; ')}`);
ecrireTexteAtomique(CATALOGUE, serializeDataset(modeles));
console.log(`${[a.entree, ...(a.declinaison ? [a.declinaison] : [])].join('--')} : exemplaire de ${pieces.length} pièce(s), façade ${pieceDeFacade}:${rang}`);
