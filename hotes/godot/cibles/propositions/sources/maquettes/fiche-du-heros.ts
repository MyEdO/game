/**
 * La fiche du héros (#4411), ouverte sur ses possessions (`../../heros.md`, section `fiche-possessions`), au gabarit de
 * la fiche jugée (`../../../maquettes/fiche-du-heros.jpg`), en zones de la fiche que le kit monte (`GABARITS.fiche`,
 * `hotes/kit/fiche.ts`) : les panoplies et la ligne pressée, dont les gestes sont ceux de
 * `src/noyau/gestesDeLObjet.ts` ; panoplies `creerLaPanoplie`, `supprimerLaPanoplie`, `garnirLaPanoplie`
 * (`src/noyau/partyFlow.ts`, LDB 14 l.138), composant `acheterLaComposante` (LDB 46 l.107-113), prothèse
 * `entrainerLaProthese` (LDB 73 l.19, l.23), Faveur `src/noyau/favorFlow.ts` (LDB 23 l.141-151).
 */
import type { Bouton, Element, Entite, Icone, Jauge, Puce } from '../../../../../../src/hote/elements.ts';
import { bouton, choix, entite, ligne, puce, type ZonesDeLaFiche } from './elements.ts';
import type { Carac, Ecran, FicheDuHeros, HerosDuGroupe } from './maquette.ts';

const CARACS: Carac[] = ['M', 'CC', 'CT', 'F', 'E', 'I', 'Ag', 'Dex', 'Int', 'FM', 'Soc', 'B'];
const profil = (valeurs: number[]) => valeurs.map((valeur, k) => ({ carac: CARACS[k], valeur }));
/** Le profil d'Ilyanwe, que le tour de combat lit aussi (la portée de ses Sorts). */
export const PROFIL_D_ILYANWE = profil([5, 33, 30, 26, 45, 62, 58, 52, 80, 70, 29, 17]);

/** Un geste de la fiche, sans commande à jouer. */
const geste = (id: string, libelle: string, refus: string | null = null, presse = false): Bouton => bouton(id, libelle, { type: id, args: [] }, presse, refus);
/** Le dessin `id`. */
const icone = (id: string): Icone => ({ type: 'icone', id: 'icone', icone: id });
/** Une jauge `courant` sur `max`. */
const jauge = (id: string, libelle: string, courant: number, max: number): Jauge => ({ type: 'jauge', id, ton: 'neutre', libelle, courant, max, texte: `${courant} / ${max}` });
/** Une puce et son dessin. */
const puceDessinee = (id: string, libelle: string, valeur: string | null, dessin?: string, ton: Puce['ton'] = 'neutre'): Puce => ({ ...puce(id, libelle, valeur, null, ton), ...(dessin ? { icone: dessin } : {}) });

/** Le porteur : son buste par son id, son nom, son espèce, sa carrière, ses Blessures, ses réserves. */
const porteur = (id: string, nom: string, espece: string, carriere: string, blessures: number, [destin, chance, resilience, determination]: number[]): Entite =>
  entite(id, nom, [
    puce('espece', espece, null), puce('carriere', carriere, null), jauge('blessures', 'Blessures', blessures, blessures),
    puceDessinee('reserve/destin', 'Destin', String(destin), 'ressource/destin'), puceDessinee('reserve/chance', 'Chance', String(chance), 'interface/etoile'),
    puceDessinee('reserve/resilience', 'Résilience', String(resilience), 'ressource/resilience'), puceDessinee('reserve/determination', 'Détermination', String(determination), 'melee/poing'),
  ]);

/** Les sections `cles` du héros, chacune son onglet ; les possessions, leur page. */
const NOMS_DES_SECTIONS: Record<string, string> = { attaques: 'Attaques', competences: 'Compétences', talents: 'Talents', sorts: 'Sorts', possessions: 'Possessions' };
const sections = (cles: string[], possessions: Entite): Entite[] =>
  cles.map((k) => ({ ...entite(`section/${k}`, NOMS_DES_SECTIONS[k], []), ...(k === 'possessions' ? { page: possessions } : {}) }));

/** Une panoplie : sa main principale et sa secondaire (l'arme, son dessin), prise par l'arme de l'autre main ; tenue,
 *  au ton `reussite` ; le refus de l'ôter. */
const panoplie = (id: string, main: [string, string] | null, secondaire: [string, string] | null, { tenue = false, prise = false, refus = null as string | null } = {}): Entite =>
  entite(`panoplie/${id}`, id, [
    puceDessinee('main', 'Main principale', main?.[1] ?? null, main?.[0]),
    puceDessinee('secondaire', 'Main secondaire', secondaire?.[1] ?? null, secondaire?.[0], prise ? 'ferme' : 'neutre'),
    geste('prendre', 'Prendre', null, tenue), geste('oter', 'Ôter', refus),
  ], tenue ? 'reussite' : 'neutre');

/** Une ligne d'objet : sa page, son dessin, son nom, où il est (`ou`) ou combien il en a (`nombre`) ; pressée. */
const objet = (id: string, dessin: string, nom: string, ou: string, pressee = false, fin: 'ou' | 'nombre' = 'ou'): Bouton =>
  ({ ...geste(`possession/${id}`, nom, null, pressee), page: entite(id, nom, [icone(dessin), puce(fin, ou, null)]) });

/** La page des possessions : les panoplies, ce qui est porté, en vrac ou rangé, les Faveurs dues. */
const possessions = (panoplies: Entite[], porte: Bouton[], vrac: Bouton[], faveurs: Bouton[] = []): Entite => entite('possessions', 'Possessions', [
  entite('panoplies', 'Panoplies', [...panoplies, geste('creer', 'Nouvelle panoplie')]),
  entite('porte', 'Porté', porte), entite('vrac', 'En vrac et rangé', vrac),
  ...(faveurs.length ? [entite('faveurs', 'Faveurs dues', faveurs)] : []),
]);

/** La possession ouverte : ses gestes, sa page (son dessin, son nom, ce qu'elle est, ses parts). */
const ouverte = (id: string, dessin: string, nom: string, sous: string, gestes: Element[], parts: Element[] = []): Entite =>
  ({ ...entite(id, nom, gestes), page: entite(id, nom, [icone(dessin), ligne('sous', sous), ...parts]) });
/** Un geste qui va vers une valeur (`liste`). */
const vers = (id: string, libelle: string, valeur: string) => choix(id, libelle, [geste(`${id}/0`, valeur)], 'liste');
const RANGER = vers('ranger', 'Ranger dans', 'Sac à dos');
const POSER = geste('poser', 'Poser au sol');

/** Les deux héros du groupe, celui dont la fiche est lue choisi. */
const groupe = (lu: string): HerosDuGroupe[] => [
  { id: 'ilyanwe', nom: 'Ilyanwe la Voilée', carriere: 'Sorcière', blessures: 17, max: 17, ...(lu === 'ilyanwe' ? { choisi: true } : {}) },
  { id: 'berta', nom: 'Berta', carriere: 'Soldate', blessures: 12, max: 12, ...(lu === 'berta' ? { choisi: true } : {}) },
];

/** Les zones de la fiche : le porteur, son profil, ses sections, la possession ouverte, la croix. */
const zones = (lu: Entite, valeurs: { carac: Carac; valeur: number }[], ouvertes: Entite[], objetOuvert: Entite): ZonesDeLaFiche => ({
  'fiche.porteur': [lu], 'fiche.profil': valeurs.map((c) => puce(`carac/${c.carac}`, c.carac, String(c.valeur))),
  'fiche.sections': ouvertes, 'fiche.objet': [objetOuvert], 'fiche.gestes': [geste('fermer', 'Fermer')], 'fiche.source': [], 'groupe.heros': [],
});

/** La fiche d'Ilyanwe, la ligne `pressee` de son vrac ouverte. */
const ilyanwe = (nom: string, pressee: 'dague' | 'composant', objetOuvert: Entite, survol?: string): FicheDuHeros => ({
  nom, gabarit: 'fiche', pressee: 'section/possessions', ...(survol ? { survol } : {}), groupe: groupe('ilyanwe'),
  zones: zones(porteur('ilyanwe', 'Ilyanwe la Voilée', 'Hauts elfes', 'Sorcière', 17, [4, 4, 3, 3]), PROFIL_D_ILYANWE, sections(['attaques', 'competences', 'talents', 'sorts', 'possessions'], possessions(
    [panoplie('baton', ['objet/baton', 'Bâton de combat'], null, { tenue: true, prise: true }), panoplie('dague', ['objet/dague', 'Dague'], null)],
    [objet('baton', 'objet/baton', 'Bâton de combat', 'En main'), objet('robe', 'objet/cape', 'Robe', 'Portée'), objet('sac', 'objet/sac', 'Sac à dos', 'Porté')],
    [objet('dague', 'objet/dague', 'Dague', 'Seconde panoplie', pressee === 'dague'), objet('grimoire', 'navigation/compendium', 'Grimoire', 'Dans : Sac à dos'),
      objet('licence', 'fichier/document', 'Licence magique', 'Dans : Sac à dos'), objet('composant-1', 'objet/consommable', 'Composant d\'incantation', 'Mur de feu'),
      objet('composant-2', 'objet/consommable', 'Composant d\'incantation', 'À lier', pressee === 'composant')],
  )), objetOuvert),
});

/** La fiche de Berta, sa `pressee` ouverte. */
const berta = (nom: string, pressee: 'prothese' | 'faveur', objetOuvert: Entite, survol?: string): FicheDuHeros => ({
  nom, gabarit: 'fiche', pressee: 'section/possessions', ...(survol ? { survol } : {}), groupe: groupe('berta'),
  zones: zones(porteur('berta', 'Berta', 'Humains (Reiklander)', 'Soldate', 12, [2, 2, 2, 2]), profil([4, 41, 33, 38, 36, 31, 30, 28, 27, 34, 29, 12]), sections(['attaques', 'competences', 'talents', 'possessions'], possessions(
    [panoplie('epee', ['objet/arme', 'Arme simple'], ['objet/bouclier', 'Bouclier'], { tenue: true, refus: 'Dernière panoplie — un héros en garde toujours une.' })],
    [objet('epee', 'objet/arme', 'Arme simple', 'En main'), objet('bouclier', 'objet/bouclier', 'Bouclier', 'En main'), objet('veste', 'objet/cape', 'Veste de cuir', 'Portée'),
      objet('jambe', 'medical/jambe', 'Fausse jambe', 'Portée', pressee === 'prothese'), objet('sac', 'objet/sac', 'Sac à dos', 'Porté')],
    [objet('dague', 'objet/dague', 'Dague', 'Dans : Sac à dos'), objet('vivres', 'ressource/vivres', 'Vivres, 1 jour', '× 3', false, 'nombre')],
    [{ ...geste('faveur/blucher', 'Capitaine Blucher', null, pressee === 'faveur'), page: entite('blucher', 'Capitaine Blucher', [icone('fichier/document'), puce('niveau', 'Majeure', null), jauge('solde', 'Activités consécutives à l’interlude', 1, 2)]) }],
  )), objetOuvert),
});

export default {
  etats: [
    ilyanwe('fiche-possessions', 'dague', ouverte('dague', 'objet/dague', 'Dague', 'Arme de mêlée · Base', [
      geste('main', 'Main principale'), geste('secondaire', 'Main secondaire', 'Arme à deux mains — pas de seconde main.'), RANGER, vers('donner', 'Donner à', 'Berta'), POSER,
    ], [puce('fait/degats', 'Dégâts', '+BF+2'), puce('fait/allonge', 'Allonge', 'Très courte'), puce('fait/enc', 'Enc.', '0')]), 'secondaire'),
    ilyanwe('fiche-possessions-composant', 'composant', ouverte('composant-2', 'objet/consommable', 'Composant d\'incantation', 'À lier', [
      { ...geste('lier', 'Lier à Carreau'), focus: true }, RANGER, vers('donner', 'Donner à', 'Berta'), POSER,
    ], [choix('lier', 'Lier à un sort', [
      { ...geste('lier/carreau', 'Carreau', null, true), detail: 'NI 4' }, { ...geste('lier/cauteriser', 'Cautériser'), detail: 'NI 4' },
      { ...geste('lier/dome', 'Dôme'), detail: 'NI 7' }, { ...geste('lier/mur-de-feu', 'Mur de feu'), detail: 'NI 6' },
    ])])),
    berta('fiche-possessions-prothese', 'prothese', ouverte('jambe', 'medical/jambe', 'Fausse jambe', 'Prothèse · portée', [
      geste('porter', 'Porter'), vers('donner', 'Donner à', 'Ilyanwe'), POSER,
    ], [entite('entrainement', 'S’entraîner', [
      puce('reste', '240 PX à dépenser', null),
      { ...geste('palier/1', 'récupérer le dernier Point de Mouvement perdu', null, true), detail: '100 PX' },
      { ...geste('palier/2', 'réapprendre à utiliser Esquive'), detail: '200 PX' },
    ])]), 'oter'),
    berta('fiche-possessions-faveur', 'faveur', ouverte('faveur/blucher', 'fichier/document', 'Faveur Majeure', 'Due au capitaine Blucher', [geste('rompre', 'Rompre la Faveur')], [
      ligne('nature', 'Escorter son chariot de solde jusqu’à Weissbruck.'), jauge('solde', 'Activités consécutives à l’interlude', 1, 2),
      puce('rompre', 'Rompre : Niveau de carrière réduit de 1', null),
    ])),
  ],
} satisfies Ecran;
