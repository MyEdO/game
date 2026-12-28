import { type MondeDuPont, type MorceauxDuPont, type SourceDuMonde, empreintesDe, geometriesChangees, manifesteDe, parCles, publierLeMonde } from '../monde';
import { entreeDe } from '../entrees';
import { type MethodesDuPont, catalogueDuPont, demarree } from '../etat';
import { decorsDePrise, selectionDe } from '../decors';
import {
  type AreteDessinee,
  type CoteDeMarches,
  type OeilDuPlan,
  type PieceDeToitPosee,
  REGARDS,
  type Regard,
  type RetraitDuMonde,
  type VisionDuMonde,
  aretesDeLaScene,
  casesDuGroupe,
  cotesDeMarchesDeLaScene,
  couronnesDuMonde,
  masqueDuRegard,
  meteoDuLieu,
  meteoDuRegard,
  piecesDeToitDeLaScene,
  planDeLaCouche,
  regardDuJeu,
  toitsDuMonde,
  visionDuMonde,
  volumeDuMonde,
} from '../../../../src/noyau';
import { valider } from '../../../../src/hote/partie';
import { estListeDeChaines } from '../../asset/attache';
import { estObjet } from '../../../../src/lib/objet.mjs';
import { suite } from '../tenue';

/** Les méthodes du monde : ses géométries, ce que le regard en retire, ce que le groupe en connaît. */
export const METHODES_DU_MONDE = {
  /**
   * aucune
   *
   * @returns `{ monde, toits, couronnes, meteo }` (`MondeDuPont`) : le manifeste du volume du monde de la scène en
   * cours (section « Monde »), `null` sans scène, les clés et empreintes de ses nappes de toit et de ses couronnes
   * crénelées, vides sans scène, et la météo que le regard montre (`meteoDuRegard`), `null` sans scène ou sans météo
   * à montrer ; à rappeler quand la scène ou `plateau.cleDuMonde` change
   */
  monde(pont, json): MondeDuPont {
    entreeDe('monde', json, []);
    const o = demarree(pont);
    const etat = o.partie.etat();
    const scene = etat.scene;
    if (!scene) {
      delete pont.mondesPublies.partie;
      return { monde: null, toits: [], couronnes: [], meteo: null };
    }
    const selection = selectionDe(pont, scene, etat.catalogue);
    const prises = decorsDePrise(pont, selection);
    const volume = volumeDuMonde(scene, prises, etat.catalogue);
    const toits = empreintesDe(toitsDuMonde(scene, prises, etat.catalogue));
    const couronnes = empreintesDe(couronnesDuMonde(scene, etat.catalogue));
    return { monde: manifesteDe(volume, publierLeMonde(pont, 'partie', scene, selection, etat.catalogue)), toits, couronnes, meteo: meteoDuRegard(scene, meteoDuLieu(etat), regardDuJeu(o.regard, !!etat.battle), etat.catalogue) };
  },
  /**
   * `{ source, volume, toits, couronnes }` : `partie` (la scène de la partie) ou `edition` (celle du dernier
   * manifeste que `editer` a rendu, ses navires posés), puis les clés demandées des morceaux du volume, des nappes de
   * toit et des couronnes crénelées. La sélection est celle publiée pour cette scène, ou la sélection courante
   * sans publication.
   *
   * @returns `{ volume, toits, couronnes }` (`MorceauxDuPont`) : la géométrie de chaque clé demandée, dans l'ordre du
   * manifeste, une clé absente de la scène omise ; une liste de clés vide rend un tableau vide sans rien calculer ;
   * refusé sans scène de la partie (`partie`) ou sans carte ouverte (`edition`).
   * Par `appelerEnOctets`, l'en-tête d'`enOctets` : chaque tableau en `[debut, fin]` dans `octets()`.
   */
  morceaux(pont, json): MorceauxDuPont {
    const e = entreeDe('morceaux', json, ['source', 'volume', 'toits', 'couronnes']);
    valider(e.source === 'partie' || e.source === 'edition', 'morceaux : source, partie ou edition');
    for (const champ of ['volume', 'toits', 'couronnes']) valider(estListeDeChaines(e[champ]), `morceaux : ${champ}, une liste de clés`);
    const publication = pont.mondesPublies[e.source as 'partie' | 'edition'];
    const partie = e.source === 'partie' ? demarree(pont).partie.etat() : undefined;
    const courante = e.source === 'partie' ? partie?.scene : publication?.scene;
    if (e.source === 'edition') valider(courante, 'morceaux : aucune carte ouverte, editer { ouvrir } d’abord');
    valider(courante, 'morceaux : aucune scène');
    const publiee = publication?.scene.id === courante!.id ? publication : undefined;
    const scene = publiee?.scene ?? courante!;
    const cat = publiee?.catalogue ?? partie?.catalogue ?? catalogueDuPont(pont);
    let selection = publiee?.selection;
    const selectionDemandee = (): ReadonlySet<string> | undefined => decorsDePrise(pont, selection ??= selectionDe(pont, scene, cat));
    return {
      volume: parCles(() => volumeDuMonde(scene, selectionDemandee(), cat).morceaux, e.volume as string[]),
      toits: parCles(() => toitsDuMonde(scene, selectionDemandee(), cat), e.toits as string[]),
      couronnes: parCles(() => couronnesDuMonde(scene, cat), e.couronnes as string[]),
    };
  },
  /**
   * `{ source, revision, prop }` : `monde.secoursDecors` de la dernière publication de `partie`, `edition` ou
   * `atelier`, et l'id du type de décor que Godot n'a pas pu poser. Une révision périmée se refuse.
   *
   * @returns `{ volume, toits }` : les géométries dont l'empreinte a changé en rétablissant les surfaces de ce type,
   * avec les mêmes prises de collision. L'éditeur ne pose que le volume. La révision reste valide pour les autres
   * types de cette publication. Un type déjà rétabli ou non servi rend deux listes vides. Le modèle reste indisponible
   * pour les publications suivantes jusqu'à `modeles`.
   */
  retablirDecors(pont, json): Pick<MorceauxDuPont, 'volume' | 'toits'> {
    const e = entreeDe('retablirDecors', json, ['source', 'revision', 'prop']);
    valider(e.source === 'partie' || e.source === 'edition' || e.source === 'atelier', 'retablirDecors : source, partie, edition ou atelier');
    valider(Number.isSafeInteger(e.revision), 'retablirDecors : revision, le numéro du monde publié');
    valider(typeof e.prop === 'string', 'retablirDecors : prop, l’id du type de décor');
    const publication = pont.mondesPublies[e.source as SourceDuMonde];
    valider(publication?.secours?.revision === e.revision, 'retablirDecors : révision périmée');
    const { scene, selection, catalogue } = publication!;
    const { index, servies } = selection;
    const prop = e.prop as string;
    if (!index || !servies.has(prop)) return { volume: [], toits: [] };
    const retablies = new Set(servies);
    retablies.delete(prop);
    const volume = geometriesChangees(volumeDuMonde(scene, servies, catalogue).morceaux, volumeDuMonde(scene, retablies, catalogue).morceaux);
    const toits = e.source === 'edition' ? [] : geometriesChangees(toitsDuMonde(scene, servies, catalogue), toitsDuMonde(scene, retablies, catalogue));
    index.indisponibles.add(prop);
    publication!.selection = { index, servies: retablies };
    return { volume, toits };
  },
  /**
   * aucune
   *
   * @returns `{ masque, largeur, rangees }` (`RetraitDuMonde`, section « Monde ») : ce que le regard de la partie
   * retire du volume du monde pour le groupe (`masqueDuRegard`, section « Vue ») ; refusé sans scène ; à rappeler
   * quand `plateau.cleDuRetrait` change
   */
  retrait(pont, json): RetraitDuMonde {
    entreeDe('retrait', json, []);
    const o = demarree(pont);
    const etat = o.partie.etat();
    valider(etat.scene, 'retrait : aucune scène');
    return masqueDuRegard(etat.scene!, casesDuGroupe(etat), regardDuJeu(o.regard, !!etat.battle), etat.catalogue);
  },
  /**
   * aucune
   *
   * @returns `{ masque, largeur, rangees, rangeesParPlan, teintes }` (`VisionDuMonde`, section « Monde ») : ce que
   * le groupe connaît de chaque case de la scène (`visionDuMonde`) ; refusé sans scène ; à rappeler quand
   * `vue.vision` change
   */
  vision(pont, json): VisionDuMonde {
    entreeDe('vision', json, []);
    const etat = demarree(pont).partie.etat();
    valider(etat.scene, 'vision : aucune scène');
    return visionDuMonde({ ...etat, scene: etat.scene! });
  },
  /**
   * aucune
   *
   * @returns `{ aretes }` : les arêtes de toutes les couches de la scène en cours hors des ponts de ses navires, que
   * la marche garde et que le modèle du navire montre (`aretesDeLaScene`, `src/noyau/monde/aretes.ts`), vides sans
   * scène ; à rappeler quand `plateau.cleDesAretes` change. Chacune (`areteDessinee`) : `{ cle, cases, milieu, sens,
   * pied, piece, position, famille, palette, hauteurM, bloc }`, sa clé `edgeKey`, les cases `{ x, y, z }` qu'elle
   * sépare, dans la carte, à sa couche (`casesDeFace`, une ou deux : celle dont elle borde un côté, puis sa voisine),
   * son milieu et le sens où elle court, en coins de grille (`wallEnds`), celui de son ouverture, son dehors
   * (`outwardSide`, `src/noyau/monde/volume/ornements.ts` ; pour une échelle, la plus basse des cases qu'elle sépare),
   * s'il en a un, à `(-sens.y, sens.x)` ; la hauteur en
   * mètres d'où elle se dresse, celle de la plus basse des deux cases qu'elle sépare (`piedDeLArete`,
   * `src/noyau/monde/scene.ts`) ; sa pièce : une porte en jeu fermée ou ouverte, la brèche d'une structure abattue,
   * une fenêtre aux volets ouverts ou clos, sinon un mur ; sa place dans son ouverture, la suite d'arêtes alignées
   * bout à bout de même couche, même nature (porte en jeu, porte de ville) et même apparence : `seule`, ou à son bout
   * -X (`gauche`), entre ses bouts (`milieu`), à son bout +X (`droite`), X le long de son sens ; la famille du kit de
   * son apparence (`kit` de `structureAppearance.json`, l'apparence étant celle du mur de la façade authorée qui
   * régit l'arête, sinon celle du segment : `apparenceDArete`, `src/noyau/monde/facades/`), celle du mur qui prolonge
   * son ouverture pour une porte en jeu, `null` pour une apparence hors du catalogue ; par emplacement de palette, la
   * couleur `#rrggbb` de sa partie de mur dans cette apparence, celles du mur (`corps`, `bois`, `joint`, `gravats`)
   * dans celle du mur qui la porte (`paletteDeLApparence`, `src/noyau/monde/aretes.ts`), `{}` hors du catalogue ; la
   * hauteur de son mur en mètres, `wallHeightM` sinon un étage, le dénivelé des cases qu'elle sépare pour une échelle ;
   * son bloc `<z>/<bx>/<by>`, celui de sa case à sa couche (`blocDeLaCase`, `src/noyau/monde/volume/volume.ts`).
   * Suivent celles des pans libres des emprises de la scène (`aretesDesEmprises`, `src/noyau/monde/volume/emprises.ts`),
   * une par travée non masquée et par étage (une travée masquée ne porte pas d'arête) : sa clé
   * `emprise|<id>|<côté>|<travée>|<étage>`, les cases de la carte à un demi-mètre de part et d'autre de son milieu (au
   * plus deux, la case de son dehors d'abord), son milieu et son sens en cases continues, son dehors à
   * `(-sens.y, sens.x)`, le pied et la hauteur de son étage, sa pièce (au rez, la porte fermée reportée à la travée la
   * plus proche du milieu qui ne recouvre aucune voisine ; sinon une fenêtre ou un mur), `seule`, la famille du kit
   * et la palette de l'apparence de son étage, le bloc de la case de son dehors, et `surLaMasse` : `{ emplacements,
   * aLaHauteurDuModele }`, les emplacements de palette de la pièce que pose un hôte sur la face de masse, reculée pour
   * que le parement de son kit tombe au plan de son milieu, à la hauteur de son modèle pour une porte.
   * `{ cotesDeMarches }` : les côtés des cases de marches de la scène (`cotesDeMarchesDeLaScene`,
   * `src/noyau/monde/cotesDeMarches.ts`), vides sans scène, sous la même clé de relecture. Chacun : `{ cle, case,
   * cote, classe, pieces, entree, sortie, famille, position, cases, milieu, sens, pied, bloc }`, sa clé
   * `marches|x,y,z|côté`, sa case `{ x, y, z }`, son côté (`N`, `E`, `S`, `O`), de travers à l'axe où monte la case ;
   * sa classe, `rejointe` (une voisine rejointe à pied, plus basse ou égale, à au plus `STEP_MAX_M` sous chaque bout
   * du bord) ou `vide` (une falaise, une case absente, une voisine plus basse), et ses pièces (`limon`, puis `rampe`
   * pour le vide, `Noyau.PieceDEscalier`) ; les cotes en mètres du bord du dessus de la case à son premier bout
   * (`entree`) et à son second (`sortie`) dans son sens, que partage la case voisine sur l'axe ; la famille du kit
   * d'escalier de son terrain (`kitDEscalier` de `terrains.json`) ; la place de sa rampe dans la suite des côtés à
   * rampe bout à bout de même côté de case, de même couche et de même famille (`Noyau.Position`), rangée dans leur
   * sens : `gauche` au premier, dont le bout -X de la pièce, X le long du sens, est l'`entree`, `droite` au dernier,
   * dont le bout +X est la `sortie`, `milieu` entre eux, `seule` pour une rampe sans voisine et pour un côté sans
   * rampe ; l'hôte pose chaque pièce au nœud `<pièce>--<position>` de son kit s'il en est un, sinon `<pièce>` ;
   * comme une arête, les cases qu'il
   * sépare (la sienne, puis sa voisine), son milieu et son sens, son dehors, vers la voisine, à `(-sens.y, sens.x)`,
   * son pied, la cote de son milieu, et le bloc de sa case.
   * `{ piecesDeToit }` : `PieceDeToitPosee[]` (`piecesDeToitDeLaScene`), vides sans scène, sous la même clé de relecture
   */
  aretes(pont, json): { aretes: AreteDessinee[]; cotesDeMarches: CoteDeMarches[]; piecesDeToit: PieceDeToitPosee[] } {
    entreeDe('aretes', json, []);
    const { scene, catalogue } = demarree(pont).partie.etat();
    return {
      aretes: scene ? aretesDeLaScene(scene, catalogue) : [],
      cotesDeMarches: scene ? cotesDeMarchesDeLaScene(scene, catalogue) : [],
      piecesDeToit: scene ? piecesDeToitDeLaScene(scene, catalogue) : [],
    };
  },
  /**
   * `{ z?, oeil? }` : une couche de la scène (celle de `oeil`, sinon celle du groupe, sans elle) et l'œil d'une
   * caméra, `{ case: [x, y, z], lacet }` (la case et l'azimut, en degrés au compas, de la caméra que rend
   * `wfrpCadrer`, section « Écran publié »)
   *
   * @returns `{ plan }` : le plan de la couche en texte (`planDeLaCouche`, `src/noyau/monde/sceneToAscii.ts`), la
   * grille box-drawing de `sceneToAscii` (`GRAMMAIRE_ASCII`, `src/data/schemas/grammaire/carte-ascii.ts`), ponts
   * des navires compris, chaque case qui porte une marque sous elle (`MARQUES_DU_PLAN` : l'œil au cap le plus proche
   * de son azimut, s'il est sur la couche, les héros du groupe, les autres personnages en vue, les décors à leur case
   * d'ancrage), puis la légende des glyphes que ses cases montrent ; refusé hors scène ou hors de ses couches. La
   * partie n'en change pas.
   */
  plan(pont, json) {
    const o = demarree(pont);
    const e = entreeDe('plan', json, ['z', 'oeil']);
    const etat = o.partie.etat();
    const scene = etat.scene;
    valider(scene, 'plan : aucune scène');
    const lu = e.oeil as { case?: unknown; lacet?: unknown } | undefined;
    valider(lu === undefined || (estObjet(lu) && Object.keys(lu).every((k) => k === 'case' || k === 'lacet') && Array.isArray(lu.case) && lu.case.length === 3
      && lu.case.every(Number.isInteger) && typeof lu.lacet === 'number'), 'plan : oeil, { case: [x, y, z] entiers, lacet } en degrés (0 au nord, 90 à l’est)');
    const oeil: OeilDuPlan | null = lu ? { x: (lu.case as number[])[0], y: (lu.case as number[])[1], z: (lu.case as number[])[2], azimut: lu.lacet as number } : null;
    const z = e.z ?? oeil?.z ?? casesDuGroupe(etat)[0]?.z ?? 0;
    const couches = scene!.layers.map((l) => l.z);
    valider(couches.includes(z as number), `plan : z, l’une des couches de la scène (${couches.join(', ')})`);
    return { plan: planDeLaCouche({ ...etat, scene: scene! }, z as number, oeil) };
  },
  /**
   * `{ regard }` : `tactique`, `plateau` ou `immersion` (`REGARDS`, `src/noyau/monde/aretes.ts`)
   *
   * @returns une `Suite` : la vue, son plateau sous ce regard (section « Vue »,
   * `plateau.regard`), gardé jusqu'au prochain `regarder` ; `tactique` à l'ouverture de la partie
   */
  regarder(pont, json) {
    const o = demarree(pont);
    const e = entreeDe('regarder', json, ['regard']);
    valider(REGARDS.includes(e.regard as Regard), `regarder : regard, l’un de ${REGARDS.join(', ')}`);
    o.regard = e.regard as Regard;
    return suite(pont, o);
  },
} satisfies MethodesDuPont;
