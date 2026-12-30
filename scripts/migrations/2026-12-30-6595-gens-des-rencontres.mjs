/**
 * Migration #6595 — les profils que nomment les rencontres de la campagne entrent au bestiaire, chacun recopié de sa table.
 *
 * GESTES (NO-OP dès que les profils y sont) :
 *   - `src/data/skills.json` : la spécialisation imprimée absente du catalogue (`SPECS_NEUVES`), hors pool ;
 *   - `src/data/creatures.json` : un statbloc par ligne de `PROFILS`. Une Compétence, un Talent ou un Trait se résout de son
 *     libellé imprimé à l'id de son catalogue ; la description est l'adresse du paragraphe du livre, son empreinte calculée ;
 *   - `src/data/creatures.json` : LRC 008 réimprime le guerrier des clans et la vermine de choc du LDB (`REIMPRIMES`).
 * Hors profil, faute d'entrée au catalogue : les billets à ordre, la fiole de musc skaven et l'accent d'Orlok.
 *
 * FAIL-FAST — avant toute écriture, sortie 1 : libellé, possession, espèce ou paragraphe introuvable, document hors
 * `serializeDataset`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { estErreur, fragmentBlocs, resoudreFragment } from '../../src/data/schemas/source/decoupe.ts';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { lireChapitre } from '../source/lecteur-fs.mjs';

const chemin = (f) => fileURLToPath(new URL(`../../src/data/${f}`, import.meta.url));
const lire = (f) => readFileSync(chemin(f), 'utf8');
const arrets = [];

const MSRC = 'mort-sur-le-reik-compagnon';
const EDOC = 'ennemi-dans-l-ombre-compagnon';
const PDTC = 'pouvoir-derriere-le-trone-compagnon';
const LRC = 'rat-cornu';
const RIVERAINS = 'Riverains';
const SKAVENS = 'Les ignobles hommes-rats';
const CULTISTES = 'Cultistes, les égarés et les damnés';
const SOUS = (n, sides) => ({ monnaie: 'brass', count: { roll: { n, sides } } });
const PISTOLES = (n, sides) => ({ monnaie: 'silver', count: { roll: { n, sides } } });
const CO = (n, sides) => ({ monnaie: 'gold', count: { roll: { n, sides } } });
const VESTE = { id: 'armure', parLocalisation: { tete: 0, brasG: 1, brasD: 1, corps: 1, jambeG: 0, jambeD: 0 }, matiere: 'leather' };
const arme = (value, arg) => ({ id: 'arme', value, arg });
const corps = (value, arg) => ({ id: 'arme', value, arg, natural: true });
const tir = (value, arg, range) => ({ id: 'a-distance', value, arg, range });
const milieux = (ids, provenanceDesMilieux) => ({ milieux: ids, provenanceDesMilieux });
const EGOUTIERS = milieux(['ville', 'egouts'], { source: { book: LRC, page: 9, note: 'LRC 009 l.31' } });
const SOUS_TERRE = milieux(['souterrain', 'egouts'], { maison: 'Il suit les skavens du LDB (LDB 84 l.69).' });
const intangible = (label) => ({ label, nature: 'intangible' });

const SPECS_NEUVES = {
  musicien: [{ id: 'harpe', label: 'Harpe', source: { book: MSRC, page: 55, note: 'MSRC 10 l.174' }, pool: false }],
  savoir: [{ id: 'skavens', label: 'Skavens', source: { book: PDTC, page: 97, note: 'PDTC 66 l.62' }, pool: false }],
};

/** [id, libellé, titre, livre, chapitre, page, ligne, section, dernier bloc, espèce, dossier, caractéristiques, Compétences,
 *  Talents, Traits, possessions, compléments] */
const PROFILS = [
  ['elias-answell', 'Elias Answell', 'Négociant et chef de bord humain (Argent 2)', MSRC, '10', 51, 28, 'elias-answell', [0, 0], 'humain', RIVERAINS,
    '4 34 33 36 41 44 38 41 35 41 49 15',
    'Corps à corps (Base) 41, Esquive 48, Marchandage 57, Natation 53, Ramer 51, Ragot 58, Résistance 51, Résistance à l\'alcool 55, Savoir (Voies fluviales) 45, Voile 66',
    [{ id: 'baratiner' }, { id: 'destinee', prediction: 'N\'a de maître que la rivière' }, { id: 'flairer-les-ennuis' }],
    [arme(7, 'arme-simple'), VESTE],
    [{ id: 'arbalete' }, { id: 'carreau', count: { fixed: 10 } }, { id: 'boulier' }, { id: 'epee' }, { id: 'veste-de-cuir' }, { id: 'ration-nourriture-preservee', spec: 'bocal de poisson vorace mariné', count: { roll: { n: 1, sides: 10 } } }, CO(2, 10)]],
  ['mia-answell', 'Mia Answell', 'Canotier humain (Argent 1)', MSRC, '10', 51, 50, 'mia-answell', [0, 0], 'humain', RIVERAINS,
    '4 35 33 36 41 37 33 38 26 35 25 14',
    'Charme 36, Corps à corps (Base) 40, Esquive 37, Ragot 35, Ramer 44, Résistance 46, Résistance à l\'alcool 46',
    [{ id: 'destinee', prediction: 'Tes larmes viendront saler l\'eau du Reik' }],
    [arme(5, 'dague')],
    [{ id: 'dague' }, intangible('Fâcheuse tendance à se croire tout permis'), SOUS(3, 10)]],
  ['sofia-fischer', 'Sofia Fischer', 'Alevin humain (Bronze 2)', MSRC, '10', 52, 79, 'sofia-fischer', [0, 0], 'humain', RIVERAINS,
    '4 34 33 36 30 44 33 41 35 41 49 13',
    'Athlétisme 43, Esquive 43, Natation 52, Ragot 51, Ramer 45, Résistance 46, Résistance à l\'alcool 46, Survie en extérieur 41',
    [{ id: 'destinee', prediction: 'Comme les étoiles dans le ciel' }, { id: 'nageur-endurant' }, { id: 'pecheur' }],
    [],
    [{ id: 'canne-a-peche' }, { id: 'appats' }, intangible('Dette considérable'), { id: 'jambieres-en-cuir' }, { id: 'seau' }, SOUS(1, 10)]],
  ['uwe-wasserhund', 'Uwe Wasserhund', 'Héritier humain (Or 1)', MSRC, '10', 53, 104, 'uwe-wasserhund', [0, 0], 'humain', RIVERAINS,
    '4 45 32 33 34 26 31 25 31 26 28 11',
    'Corps à corps (Escrime) 55, Intimidation 34, Pari 33, Résistance à l\'alcool 41, Savoir (Héraldique) 36, Subornation 35',
    [{ id: 'destinee', prediction: 'Au milieu des parfums raffinés, il s\'étouffa' }, { id: 'lire-ecrire' }, { id: 'noblesse' }, { id: 'savoir-vivre', spec: 'nobles' }],
    [arme(6, 'fleuret')],
    [{ id: 'bijoux' }, { id: 'fleuret' }, { id: 'costume-de-cour' }]],
  ['emelia-luneburg', 'Altgräfin Emelia Luneburg', 'Magnat humain (Or 5)', MSRC, '10', 54, 129, 'altgrafin-emelia-luneburg', [0, 0], 'humain', RIVERAINS,
    '4 25 46 24 33 41 32 36 28 45 41 12',
    'Corps à corps (Escrime) 35, Intimidation 34, Musicien (Luth) 37, Pari 33, Projectiles (Poudre Noire) 63, Résistance à l\'alcool 43, Savoir (Héraldique) 35, Subornation 52',
    [{ id: 'destinee', prediction: 'Poudre et fumée, tu te tords et t\'étouffes' }],
    [tir(8, 'tromblon', 20)],
    [{ label: 'Bateau de plaisance', nature: 'vehicule' }, { id: 'bijoux' }, { id: 'costume-de-cour' }, { id: 'tromblon' }, { id: 'balle-et-poudre', count: { fixed: 6 } }, { monnaie: 'gold', count: { fixed: 200 } }]],
  ['simone-l-escalier', 'Simone L\'Escalier', 'Musicien de rues humain (Bronze 3)', MSRC, '10', 55, 168, 'simone-l-escalier', [0, 0], 'humain', RIVERAINS,
    '4 25 33 26 34 44 35 38 29 31 38 11',
    'Athlétisme 45, Charme 46, Divertissement (Interprétation) 50, Escamotage 48, Langue (Reikspiel) 45, Marchandage 41, Musicien (Harpe) 46, Ragot 47',
    [{ id: 'attirant' }, { id: 'noblesse' }],
    [],
    [{ id: 'bol' }, { id: 'costume', spec: 'de troubadour' }, { id: 'instrument', spec: 'magnifique harpe elfique' }, SOUS(3, 10)]],
  ['sigrund-dopplewasser', 'Sigrund Dopplewasser', 'Filou humain (Bronze 3)', MSRC, '10', 56, 195, 'sigrund-dopplewasser', [0, 0], 'humain', RIVERAINS,
    '4 25 46 24 33 41 32 36 28 45 41 12',
    'Charme 55, Divertissement (Narration) 56, Escamotage 44, Marchandage 53, Pari 35, Résistance à l\'alcool 45, Subornation 56',
    [{ id: 'destinee', prediction: 'Médecin, trompe-toi toi-même' }, { id: 'lire-ecrire' }],
    [],
    [{ id: 'rhum-tord-boyaux', spec: 'de Wittgendorf' }, { id: 'sac-a-dos', spec: 'rempli de matériel « médical »' }, SOUS(3, 10)]],
  ['sven-barbedrue', 'Sven Barbedrue', 'Ingénieur nain (Argent 2)', MSRC, '10', 57, 226, 'sven-barbedrue', [0, 0], 'nain', RIVERAINS,
    '3 42 31 43 42 32 21 34 36 52 22 17',
    'Calme 55, Langue (Classique) 43, Langue (Khazalid) 56, Métier (Ingénieur) 53, Perception 37, Projectiles (Ingénierie) 43, Projectiles (Poudre Noire) 38, Résistance 48, Résistance à l\'alcool 53, Savoir (Ingénierie) 46',
    [{ id: 'costaud' }, { id: 'determine' }, { id: 'lire-ecrire' }, { id: 'resistance-a-la-magie' }, { id: 'vision-nocturne' }],
    [tir(8, 'pistolet', 20)],
    [{ id: 'licence-de-guilde' }, { id: 'livre-ingenierie', spec: 'Sempiternels labeurs nautiques II' }, { id: 'outils-professionnels', spec: 'ingenieur' }, { id: 'pistolet-a-repetition' }, { id: 'balle-et-poudre', count: { fixed: 12 } }, PISTOLES(2, 10)]],
  ['bella-siffletdecorne', 'Bella Siffletdecorne', 'Étudiant halfling (Bronze 3)', MSRC, '10', 58, 265, 'bella-siffletdecorne', [0, 0], 'halfling', RIVERAINS,
    '3 42 32 43 42 32 21 34 36 33 32 11',
    'Divertissement (Narration) 46, Langue (Classique) 49, Marchandage 41, Pari 46, Ragot 39, Recherche 51, Résistance à l\'alcool 44, Savoir (Chaos) 51',
    [{ id: 'lire-ecrire' }, { id: 'resistance', spec: 'chaos' }],
    [arme(6, 'dague'), { id: 'taille', arg: 'petite' }],
    [{ id: 'livre', spec: 'De l\'importance de rester à l\'écart' }, { id: 'necessaire-d-ecriture' }, intangible('Peur diffuse')]],
  ['agrin-losburg', 'Agrin Losburg', 'Zélote humain (Bronze 0)', MSRC, '10', 59, 294, 'pelerins', [4, 4], 'humain', RIVERAINS,
    '4 42 33 32 51 33 28 22 34 72 36 20',
    'Corps à corps (Fléau) 52, Esquive 34, Guérison 35, Intimidation 41, Intuition 43, Résistance 72, Savoir (Sigmar) 39, Survie en extérieur 53',
    [{ id: 'destinee', prediction: 'Par la foi ta vie prolongée, par le doute ton âme livrée à Morr' }, { id: 'frenesie' }],
    [arme(8, 'fleau')],
    [{ id: 'fleau' }, { id: 'vetements', spec: 'haillons' }, { id: 'onguents-apaisants', spec: 'petit bocal soigneusement dissimulé' }]],
  ['krazold-poignefer', 'Krazold Poignefer', 'Guide fluvial nain (Bronze 4)', MSRC, '10', 60, 323, 'krazold-poignefer', [0, 0], 'nain', RIVERAINS,
    '3 35 38 41 45 33 29 42 28 42 45 16',
    'Intuition 38, Natation 46, Perception 37, Ragot 55, Ramer 52, Résistance à l\'alcool 55, Savoir (Région) 35, Savoir (Voies fluviales) 45',
    [],
    [arme(8, 'gaffe-2')],
    [{ id: 'carte', spec: 'de la rivière' }, { label: 'Barge échouée « Attention en dessous »', nature: 'vehicule' }, { id: 'gaffe-2' }, { id: 'lampe-tempete' }, { id: 'huile-de-lampe' }]],
  ['bernhardt-dampfer', 'Bernhardt Dampfer', 'Chef de bord humain (Argent 3)', MSRC, '05', 20, 116, 'bernhardt-dampfer', [0, 1], 'humain', RIVERAINS,
    '4 36 29 41 45 33 35 28 29 38 31 15',
    'Corps à corps (Base) 42, Esquive 40, Natation 55, Projectiles (Arbalète) 34, Ragot 36, Ramer 55, Résistance 55, Résistance à l\'alcool 55, Savoir (Voies fluviales) 41, Voile 45',
    [{ id: 'coup-puissant' }, { id: 'destinee', prediction: 'Un bec trempé dans le rouge scelle ton funeste destin' }, { id: 'marinier' }, { id: 'pecheur' }],
    [tir(9, 'arbalete', 60), arme(8, 'arme-simple'), VESTE],
    [{ id: 'arbalete' }, { id: 'carreau', count: { fixed: 12 } }, { id: 'epee' }, { id: 'outils-professionnels-charpentier' }, { label: 'La Maria Borger', nature: 'vehicule' }, { id: 'bourse' }, { monnaie: 'gold', count: { fixed: 3 } }, { monnaie: 'silver', count: { fixed: 17 } }, { monnaie: 'brass', count: { fixed: 6 } }, { id: 'veste-de-cuir' }]],
  ['canotier-de-la-maria-borger', 'Canotier de la Maria Borger', 'Canotier humain (Argent 1)', MSRC, '05', 21, 135, 'hans-vollrat-reiner-et-karl-dampfer', [0, 0], 'humain', RIVERAINS,
    '4 33 35 35 31 34 39 33 27 25 33 11',
    'Corps à corps (Base) 36, Esquive 44, Natation 40, Ragot 36, Ramer 44, Résistance 34, Résistance à l\'alcool 36, Voile 42',
    [{ id: 'infatigable' }],
    [tir(9, 'arbalete', 60), arme(7, 'arme-simple'), VESTE],
    [{ id: 'arbalete' }, { id: 'carreau', count: { fixed: 12 } }, { id: 'epee' }, { id: 'veste-de-cuir' }, PISTOLES(2, 10)], { named: false, ...milieux(['riviere'], { maison: 'Métier des rivières.' }) }],
  ['graf-orlok', '« Graf » Orlok', 'Noble vampire', MSRC, '05', 21, 161, 'graf-orlok', [0, 0], 'vampire', 'Les morts sans repos',
    '6 60 40 50 40 50 70 40 40 60 40 19',
    'Discrétion 80, Langue (Classique) 55, Langue (Estalien) 50, Langue (Tiléen) 55, Savoir (Histoire) 65, Savoir (Vampires) 75',
    [],
    [corps(9, 'Griffes'), { id: 'champion' }, { id: 'grimpant' }, { id: 'morsure', value: 8 }, { id: 'mort-vivant' }, { id: 'vampirique' }, { id: 'vision-nocturne' }],
    [{ id: 'sceau-d-argent', spec: 'sceau de la famille Orlok, en or massif' }, CO(3, 10)], { grantGroups: ['mort-vivant'], genre: { id: 'vampire' } }],
  ['wolmar-rotte', 'Wolmar Rotte', 'Charlatan humain (Bronze 5)', EDOC, '11', 46, 117, 'wolmar-rotte', [0, 0], 'humain', 'Pègre, guet et chasseurs de primes',
    '4 27 41 29 37 36 49 28 39 29 45 10',
    'Calme 58, Charme 59, Divertissement (Interprétation) 59, Divertissement (Narration) 54, Escamotage 54, Évaluation 50, Intuition 46, Marchandage 54, Pari 50, Perception 46, Ragot 54, Résistance à l\'alcool 35, Subornation 54',
    [{ id: 'baratiner' }, { id: 'chanceux', times: 3 }, { id: 'criminel' }, { id: 'mains-agiles' }, { id: 'maitrise-des-des' }, { id: 'tricheur' }],
    [corps(3, 'Poings'), { id: 'corruption', arg: 'mineure' }, { id: 'mutation', arg: 'accro-a-l-adrenaline' }],
    [{ id: 'paquet-de-cartes', spec: 'marqué ou non' }, { id: 'des', spec: 'pipés ou non' }, { id: 'document-legal', spec: 'faux' }, { id: 'vetements', spec: 'à poches secrètes', count: { fixed: 2 } }, { id: 'vetements', spec: 'de qualité' }, SOUS(10, 10)]],
  ['wilhelm-kind', 'Wilhelm Kind', 'Bandit humain (Bronze 1)', EDOC, '11', 53, 313, 'wilhelm-kind', [0, 0], 'humain', 'Pègre, guet et chasseurs de primes',
    '4 37 32 35 34 39 36 33 29 32 45 12',
    'Athlétisme 41, Calme 37, Charme 50, Corps à corps (Base) 42, Intimidation 40, Pari 34, Résistance 39, Résistance à l\'alcool 39, Survie en extérieur 34',
    [{ id: 'affable' }, { id: 'nomade' }],
    [arme(6, 'arme-simple'), VESTE],
    [{ id: 'boite-a-amadou' }, { label: 'Bétail volé', nature: 'bete' }, { id: 'arme-simple', spec: 'outils de ferme volés' }, { id: 'sac-de-couchage' }, { id: 'veste-de-cuir' }, SOUS(2, 10)]],
  ['cultiste-du-croc-jaune', 'Cultiste du Croc Jaune', null, PDTC, '66', 97, 53, 'gardes-et-cultistes', [0, 0], 'humain', CULTISTES,
    '4 34 34 40 40 33 32 35 28 31 30 15',
    'Athlétisme 37, Corps à corps (Base) 44, Discrétion (Urbaine) 37, Escalade 45, Intimidation 45, Perception 40, Résistance 45, Savoir (Skavens) 38',
    [{ id: 'frappe-assommante' }],
    [arme(7, 'dague'), arme(8, 'arme-simple'), VESTE],
    [{ id: 'dague' }, { id: 'arme-simple', spec: 'gourdin' }, { id: 'veste-de-cuir' }, PISTOLES(1, 10)], { grantGroups: ['cultiste'], ...EGOUTIERS }],
  ['cultiste-du-croc-jaune-lrc', 'Cultiste du Croc Jaune', null, LRC, '009', 9, 33, 'autres-adversaires', null, 'humain', CULTISTES,
    '4 30 30 30 30 30 30 30 30 30 30 12',
    'Corps à corps (Base) 45, Esquive 40, Savoir (Skavens) 40',
    [],
    [arme(5, 'dague'), VESTE],
    [{ id: 'veste-de-cuir' }, { id: 'dague' }], { grantGroups: ['cultiste'], ...EGOUTIERS }],
  ['esclave-skaven', 'Esclave skaven', null, LRC, '008', 7, 11, 'guerriers-skavens', [0, 0], 'skaven', SKAVENS,
    '5 20 20 30 30 30 35 30 30 10 10 10',
    'Corps à corps (Base) 25',
    [{ id: 'rat-d-egout' }, { id: 'combattant-en-espace-clos' }],
    [arme(7, 'arme-simple'), { id: 'infecte' }, { id: 'vision-nocturne' }],
    [{ id: 'epee' }, { id: 'vetements', spec: 'guenilles' }], SOUS_TERRE],
  ['technomage-lrc', 'Technomage', null, LRC, '008', 7, 89, 'chefs-skavens', [0, 0], 'skaven', SKAVENS,
    '5 30 45 30 30 45 35 45 40 30 20 12',
    'Athlétisme 45, Corps à corps (Base) 35, Discrétion (Souterrains) 45, Esquive 40, Métier (Ingénieur) 60',
    [{ id: 'rat-d-egout' }, { id: 'combattant-en-espace-clos' }],
    [arme(7, 'arme-simple'), { id: 'armure', value: 3 }, { id: 'infecte' }, { id: 'vision-nocturne' }],
    [{ id: 'outils-professionnels', spec: 'ingenieur' }, { id: 'epee' }], SOUS_TERRE],
  ['griffe-kassee', 'Griffe-Kassée', 'Maître espion du clan Skryre', LRC, '093', 141, 77, 'griffe-kassee', [0, 1], 'skaven', SKAVENS,
    '5 58 43 32 38 59 55 36 42 32 29 12',
    'Corps à corps (Base) 67, Corps à corps (Parade) 62, Esquive 65, Langue (Reikspiel) 52, Projectiles (Ingénierie) 51',
    [{ id: 'discret' }, { id: 'prevoyant' }, { id: 'tir-mortel' }],
    [tir(8, 'flechette', 10), arme(7, 'arme-simple'), { id: 'armure', value: 2 }, { id: 'champion' }, { id: 'infravision' }, { id: 'morsure', value: 5 }, { id: 'venin', arg: 'complexe' }],
    [{ id: 'arme-simple' }, { id: 'outils-professionnels', spec: 'ingenieur' }], { named: true }],
];
const REIMPRIMES = ['guerrier-des-clans', 'vermine-de-choc'];
const REIMPRESSION = { book: LRC, page: 7 };

const skills = JSON.parse(lire('skills.json'));
const creatures = JSON.parse(lire('creatures.json'));
const catalogue = Object.fromEntries(['talents', 'traits', 'trappings'].map((f) => [f, new Set(JSON.parse(lire(`${f}.json`)).map((e) => e.id))]));
const groupes = JSON.parse(lire('weaponGroups.json'));
for (const [f, doc] of [['skills.json', skills], ['creatures.json', creatures]]) if (serializeDataset(doc) !== lire(f)) arrets.push(`${f} : forme non canonique`);

for (const [id, specs] of Object.entries(SPECS_NEUVES)) {
  const cible = skills.find((s) => s.id === id);
  for (const spec of specs) if (!cible.specs.some((s) => s.id === spec.id)) cible.specs.push(spec);
}

const SANS_CHOIX_IMPRIME = { voile: true, discretion: 'toutes' };
const competence = (texte, porteur) => {
  const lu = /^(.+?)(?: \(([^)]+)\))? (\d+)$/.exec(texte);
  const fiche = lu && skills.find((s) => s.label === lu[1]);
  if (!fiche) return arrets.push(`${porteur} : Compétence « ${texte} »`);
  const value = Number(lu[3]);
  if (!lu[2]) return SANS_CHOIX_IMPRIME[fiche.id] ? { id: fiche.id, choix: SANS_CHOIX_IMPRIME[fiche.id], value } : { id: fiche.id, value };
  const pareil = (s) => s.label.toLowerCase() === lu[2].toLowerCase();
  const spec = (fiche.specs ?? groupes).find(pareil) ?? groupes.find(pareil);
  if (!spec) arrets.push(`${porteur} : spécialisation « ${texte} »`);
  return { id: fiche.id, spec: spec?.id, value };
};
const verifies = (cle, liste, porteur) => liste.map((e) => {
  if (e.id && !catalogue[cle].has(e.id)) arrets.push(`${porteur} : ${cle} « ${e.id} »`);
  return e;
});
const prose = (book, ch, sec, blocs, porteur) => {
  if (!blocs) return {};
  const chapitre = lireChapitre(book, ch);
  const frag = fragmentBlocs(chapitre, { sec, secOcc: 1, b0: blocs[0], b1: blocs[1] });
  const lu = resoudreFragment(chapitre, frag);
  if (estErreur(lu)) arrets.push(`${porteur} : ${lu.error} ${lu.detail}`);
  return { descRef: { book, ch, parts: [{ kind: 'blocs', sec, secOcc: 1, b0: blocs[0], b1: blocs[1], sum: frag.sum }] } };
};
const CHAMPS = ['M', 'capacite-de-combat', 'capacite-de-tir', 'force', 'endurance', 'initiative', 'agilite', 'dexterite', 'intelligence', 'force-mentale', 'sociabilite', 'B'];
const ABREGE = { [MSRC]: 'MSRC', [EDOC]: 'EDOC', [PDTC]: 'PDTC', [LRC]: 'LRC' };

let gestes = 0;
for (const [id, label, titre, book, ch, page, ligne, sec, blocs, species, folder, char, skillsImprimees, talents, traits, trappings, plus = {}] of PROFILS) {
  if (creatures.some((c) => c.id === id)) continue;
  const { named = titre !== null, ...reste } = plus;
  const valeurs = char.split(' ').map(Number);
  if (valeurs.length !== CHAMPS.length) arrets.push(`${id} : ${valeurs.length} caractéristiques`);
  creatures.push({
    id, type: 'creatures', label, titre, ...(named ? { named } : {}), folder,
    char: Object.fromEntries(CHAMPS.map((c, i) => [c, valeurs[i]])),
    traits: verifies('traits', traits, id), optionals: [],
    skills: skillsImprimees.split(', ').map((s) => competence(s, id)),
    talents: verifies('talents', talents, id), trappings: verifies('trappings', trappings, id), spells: [],
    ...prose(book, ch, sec, blocs, id),
    source: { book, page, note: `${ABREGE[book]} ${ch} l.${ligne}` },
    appearance: { species },
    ...(species === 'humain' ? { followsCharacterRules: true } : {}),
    grantGroups: [species], ...reste,
  });
  gestes += 1;
}
for (const id of REIMPRIMES) {
  const fiche = creatures.find((c) => c.id === id);
  if (fiche.alsoIn?.some((s) => s.book === REIMPRESSION.book)) continue;
  fiche.alsoIn = [...(fiche.alsoIn ?? []), REIMPRESSION];
  gestes += 1;
}

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :\n  ${arrets.join('\n  ')}`);
  process.exit(1);
}
for (const [f, doc] of [['skills.json', skills], ['creatures.json', creatures]]) if (serializeDataset(doc) !== lire(f)) writeFileSync(chemin(f), serializeDataset(doc), 'utf8');
console.log(`migration 6595 (gens des rencontres) : ${gestes} geste(s).`);
