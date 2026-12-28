import {
  type EchantillonDessine,
  FIRE_ARCS,
  type FamilleDEchantillons,
  type FireArc,
  type VitrineDesEffets,
  cataloguesDeComposition,
  echantillonDessine,
  famillesDEchantillons,
  ficheDEntite,
  libelleDuBord,
  lireApparenceDAuteur,
  lireSurchargesDEmblemes,
  porteeDeComposition,
  presetDeComposition,
  sceneDEchantillon,
  siegeEngines,
  sourceDeLaGraine,
  vehiculeDuCombattant,
  vitrineDesEffets,
} from '../../../../src/noyau';
import { type CorpsDuVehicule, corpsDuVehicule } from '../corps';
import { compositionDe, entreeDe, valeurLue } from '../entrees';
import { ErreurDeGeste, valider } from '../../../../src/hote/partie';
import { estObjet } from '../../../../src/lib/objet.mjs';
import { estListeDeChaines } from '../../asset/attache';
import { ameliorationsMontables, modelesDeLAtelier, postesEnVigueur } from '../atelier';
import { type MethodesDuPont, catalogueDuPont } from '../etat';
import { composerSurLaBase } from '../composition';
import { type EffetServi, type MarqueServie, servir, servirLaMarque } from '../vue';
import { type ManifesteDuVolume, publierLeMonde, secoursDe } from '../monde';
import { type DecorServi, type SaisonOfferte, decorsDePrise, decorsServis, saisonsOffertes, selectionDe } from '../decors';
import { SAISONS, type Saison } from '../../asset/element';

/** Une place d'un bord du véhicule de l'atelier : son bord, son rang parmi les places de ce bord (compté de 0), son libellé
 *  (`libelleDuBord`, puis le rang compté de 1) et la fiche de la pièce qui s'y monte (`null` : aucune). */
export interface PlaceDuVehicule {
  bord: FireArc;
  rang: number;
  label: string;
  piece: string | null;
}

/** Le véhicule de l'atelier (`vehicule`) : son corps, les places de ses bords dans ses postes en vigueur
 *  (`postesEnVigueur`), dans l'ordre de `FIRE_ARCS`, les fiches servies qui se montent à un poste, ses Améliorations, et
 *  celles qu'il peut monter (`montables`, `ameliorationsMontables`). */
export interface VehiculeDeLAtelier {
  vehicule: CorpsDuVehicule;
  places: PlaceDuVehicule[];
  pieces: string[];
  ameliorations: readonly string[];
  montables: string[];
}

/** Les méthodes de l'atelier : les modèles servis, leurs compositions, la vitrine et les échantillons. */
export const METHODES_DE_L_ATELIER = {
  /**
   * `{ manifestes, osDesRigides }` : un objet id de modèle → manifeste et un objet id de modèle → liste d'os, ceux du
   * listage (`GET modeles/listage.json`, section « Atelier 3D »)
   *
   * @returns `{ bases, fichiers, refus, rapport, surfaces, libelles, secondesPrises, couches, emblemes, vehicules,
   * ameliorations, decors, aretes, escaliers }` : les modèles de l'atelier (`modelesDeLAtelier`, `atelier.ts`), retenus comme
   * état du pont, que lisent `composer`, le corps de chaque combattant et la sélection des décors. Chaque appel
   * rétablit la disponibilité des modèles écartés par `retablirDecors`. Avant ou après `demarrer`.
   */
  modeles(pont, json) {
    const e = entreeDe('modeles', json, ['manifestes', 'osDesRigides']);
    valider(estObjet(e.manifestes), 'modeles : manifestes, un objet id de modèle → manifeste');
    valider(estObjet(e.osDesRigides) && Object.values(e.osDesRigides).every(estListeDeChaines), 'modeles : osDesRigides, un objet id de modèle → os de ses meshes rigides');
    const manifestes = e.manifestes as Record<string, unknown>;
    pont.modeles = {
      manifestes,
      modeles: modelesDeLAtelier(manifestes, e.osDesRigides as Record<string, string[]>),
      revision: (pont.modeles?.revision ?? 0) + 1,
      indisponibles: new Set(),
    };
    return pont.modeles.modeles;
  },
  /**
   * `{ base, composition, emblemes? }` : l'id d'une base servie par le dernier `modeles`, une composition (section
   * « Composition d'un personnage »)
   *
   * @returns `{ montes, manquants, rapport, gabarit, morphes, materiaux, reliefs, palette }` (`composerSurLaBase`,
   * `composition.ts`, qui compose aussi le corps de chaque combattant) ; refusé avant tout `modeles`, sur une base
   * qu'il n'a pas servie, sur une composition que `lireComposition` refuse, et sur des surcharges `emblemes` que
   * `lireSurchargesDEmblemes` refuse (table de lignes vers `{ id }` d’un emblème connu ou `null`)
   */
  composer(pont, json) {
    const e = entreeDe('composer', json, ['base', 'composition', 'emblemes']);
    valider(pont.modeles !== null, 'composer : aucun modèle, appeler modeles d’abord');
    const base = pont.modeles!.modeles.bases.find((b) => b.id === e.base);
    valider(base !== undefined, `composer : base, l’id d’une base servie par modeles (${pont.modeles!.modeles.bases.map((b) => b.id).join(', ') || 'aucune'})`);
    const cat = catalogueDuPont(pont);
    const emblemes = valeurLue('composer', 'emblemes', lireSurchargesDEmblemes(e.emblemes === undefined ? {} : e.emblemes, cat));
    return composerSurLaBase(base!, pont.modeles!.manifestes, porteeDeComposition(compositionDe('composer', e.composition, cat), cat), emblemes);
  },
  /**
   * `{ definition, postes?, ameliorations?, couleurs?, embleme? }` : la fiche d'un véhicule ou d'un engin dont le
   * dernier `modeles` sert un élément `vehicule` (une clé de `vehicules` de sa réponse), les pièces de ses postes
   * (`{ definition, bord }`, chacune une fiche d’engin de `siege-engines.json`, à un
   * bord de `FIRE_ARCS`, dans l'ordre de leurs places), ses Améliorations installées (des clés de `ameliorations` de
   * la réponse de `modeles`) et son apparence (`couleurs` et `embleme`, lues par `lireApparenceDAuteur`, surface du
   * noyau : le schéma de l'apparence d'auteur)
   *
   * @returns `{ vehicule, places, pieces, ameliorations, montables }` (section « Atelier 3D ») : le corps du véhicule
   * que le noyau bâtit de cette entité (`ficheDEntite`, puis `vehiculeDuCombattant`, comme la vue d'un combattant),
   * composé par `corpsDuVehicule` (`pont.ts`) comme `vehicules[id]` de la vue (section « Corps d'un combattant »), au
   * cap `N` ; refusé avant tout `modeles`, sur une fiche, une pièce, un bord ou une Amélioration hors de ces listes
   * (le message les nomme), et sur une apparence que le schéma refuse
   */
  vehicule(pont, json): VehiculeDeLAtelier {
    const e = entreeDe('vehicule', json, ['definition', 'postes', 'ameliorations', 'couleurs', 'embleme']);
    valider(pont.modeles !== null, 'vehicule : aucun modèle, appeler modeles d’abord');
    const servis = pont.modeles!;
    const fiches = Object.keys(servis.modeles.vehicules);
    valider(typeof e.definition === 'string' && fiches.includes(e.definition), `vehicule : definition, la fiche d’un véhicule servi par modeles (${fiches.join(', ') || 'aucune'})`);
    const pieces = fiches.filter((d) => siegeEngines().some((t) => t.id === d));
    const postes = e.postes ?? [];
    valider(Array.isArray(postes) && postes.every((p) => estObjet(p) && Object.keys(p).sort().join() === 'bord,definition' && pieces.includes(p.definition as string) && FIRE_ARCS.includes(p.bord as FireArc)),
      `vehicule : postes, une liste de { definition, bord } : une pièce servie (${pieces.join(', ') || 'aucune'}) à un bord (${FIRE_ARCS.join(', ')})`);
    const offertes = Object.keys(servis.modeles.ameliorations);
    const ameliorations = e.ameliorations ?? [];
    valider(estListeDeChaines(ameliorations) && ameliorations.every((a) => offertes.includes(a)), `vehicule : ameliorations, une liste d’Améliorations servies par modeles (${offertes.join(', ') || 'aucune'})`);
    const cat = catalogueDuPont(pont);
    const appearance = valeurLue('vehicule', 'apparence', lireApparenceDAuteur(Object.fromEntries(Object.entries({ couleurs: e.couleurs, embleme: e.embleme }).filter(([, v]) => v !== undefined)), cat));
    const definition = e.definition as string;
    const fiche = ficheDEntite({
      id: 'atelier', kind: 'personnage', ...(pieces.includes(definition) ? { engin: { id: definition } } : { vehicule: { id: definition } }), pos: { x: 0, y: 0 }, appearance,
      postes: (postes as { definition: string; bord: FireArc }[]).map(({ definition, bord }) => ({ engin: { id: definition }, side: bord })),
      upgrades: (ameliorations as string[]).map((id) => ({ id })),
    }, () => undefined, sourceDeLaGraine);
    const vehicule = vehiculeDuCombattant(fiche, undefined, cat)!;
    const manifeste = servis.manifestes[servis.modeles.vehicules[vehicule.definition]];
    const enVigueur = postesEnVigueur(manifeste, vehicule.ameliorations) ?? {};
    return {
      vehicule: corpsDuVehicule(vehicule, servis)!,
      places: FIRE_ARCS.flatMap((bord) => {
        const montees = vehicule.postes.filter((p) => p.bord === bord);
        return (enVigueur[bord] ?? []).map((_, rang) => ({ bord, rang, label: `${libelleDuBord(bord)} ${rang + 1}`, piece: montees[rang]?.definition ?? null }));
      }),
      pieces,
      ameliorations: vehicule.ameliorations,
      montables: ameliorationsMontables(manifeste, offertes),
    };
  },
  /**
   * aucune
   *
   * @returns les choix de chaque champ d'une composition, ses axes, le nuancier, et les presets avec leur composition
   * (`cataloguesDeComposition`, surface du noyau)
   */
  catalogues(pont, json) {
    entreeDe('catalogues', json, []);
    return cataloguesDeComposition(catalogueDuPont(pont));
  },
  /**
   * `{ composition, preset? }` : une composition (section « Composition d'un personnage ») et l'id d'un preset de
   * `catalogues` dont l'entrée reprend l'enveloppe
   *
   * @returns `{ entree, verdict }` (`presetDeComposition`, surface du noyau) ; refusé sur une composition que
   * `lireComposition` refuse, et sur un `preset` inconnu
   */
  presetDeComposition(pont, json) {
    const e = entreeDe('presetDeComposition', json, ['composition', 'preset']);
    const cat = catalogueDuPont(pont);
    const composition = compositionDe('presetDeComposition', e.composition, cat);
    valider(e.preset === undefined || typeof e.preset === 'string', 'presetDeComposition : preset, l’id d’un preset de catalogues');
    const rendu = presetDeComposition(composition, e.preset as string | undefined, cat);
    if (!rendu.ok) throw new ErreurDeGeste('validation', `presetDeComposition : preset, l’id d’un preset de catalogues (${rendu.presets.join(', ')})`);
    return rendu;
  },
  /**
   * aucune
   *
   * @returns `{ de, vers, distanceM, metresParCase, armes, sorts, manoeuvres, souffles, sons, flottants, musiques,
   * lumieres, attaques, zonesQuiDurent, marques, meteos, deplacement, allures, gestes }` : la vitrine des effets que le
   * jeu joue (`vitrineDesEffets`, surface du noyau, section « Effets »), chaque geste servi avec son `libelle`
   * (`EffetServi`), chaque marque avec son texte (`MarqueServie`) ; avant ou après `demarrer`
   */
  vitrine(pont, json): Omit<VitrineDesEffets, 'gestes' | 'marques'> & { gestes: { id: string; label: string; effet: EffetServi }[]; marques: { id: string; label: string; marque: MarqueServie }[] } {
    entreeDe('vitrine', json, []);
    const v = vitrineDesEffets(catalogueDuPont(pont));
    return { ...v, gestes: v.gestes.map((g) => ({ ...g, effet: servir(g.effet) })), marques: v.marques.map((m) => ({ ...m, marque: servirLaMarque(m.marque) })) };
  },
  /**
   * aucune
   *
   * @returns `{ familles: { id, libelle, entrees: { id, libelle }[] }[] }` : chaque famille de ce que le jeu dessine
   * en 3D hors des modèles servis, `decor`, `sol`, `relief`, `toit` et `mur`, et chacune de ses entrées, au libellé de
   * sa donnée, dans l'ordre des libellés (`famillesDEchantillons`, surface du noyau, section « Atelier 3D ») ; avant
   * ou après `demarrer`
   */
  echantillons(pont, json): { familles: FamilleDEchantillons[] } {
    entreeDe('echantillons', json, []);
    return { familles: famillesDEchantillons(catalogueDuPont(pont)) };
  },
  /**
   * `{ famille, id, saison? }` : l'id d'une famille de `echantillons`, celui d'une de ses entrées, et l'id d'une
   * saison (`SAISONS`), sans quoi aucune : le modèle tel que bâti
   *
   * @returns `{ monde, aretes, cotesDeMarches, piecesDeToit, toits, couronnes, decors, saisons }` : la scène
   * d'échantillon que le noyau bâtit pour cette entrée (`sceneDEchantillon`), dessinée comme le monde de la partie
   * (`echantillonDessine`, surface du noyau, section « Atelier 3D ») : son volume (section « Monde »), les arêtes de son
   * plateau au regard `immersion`, ses côtés de marches et ses pièces de toit (`aretes`, section « Vue »), ses nappes de toit, ses
   * couronnes debout (sa brèche n'en porte aucune), ses décors servis en cette saison, comme `corps.decors` de la vue (section « Corps
   * d'un combattant »), et chaque saison si le `selon` de l'un d'eux en nomme une (`SaisonOfferte`) ; refusé sur
   * une famille hors de `echantillons` (le message les nomme), sur une entrée hors de sa famille (le message nomme
   * la famille) et sur une saison inconnue (le message les nomme) ; avant ou après `demarrer`
   */
  echantillon(pont, json): EchantillonDessine & { monde: Pick<ManifesteDuVolume, 'secoursDecors'>; decors: Record<string, DecorServi>; saisons: SaisonOfferte[] } {
    const e = entreeDe('echantillon', json, ['famille', 'id', 'saison']);
    const cat = catalogueDuPont(pont);
    const familles = famillesDEchantillons(cat);
    const famille = familles.find((f) => f.id === e.famille);
    valider(famille !== undefined, `echantillon : famille, l’id d’une famille d’échantillons (${familles.map((f) => f.id).join(', ')})`);
    valider(famille!.entrees.some((entree) => entree.id === e.id), `echantillon : id, l’id d’une entrée de la famille ${famille!.id}`);
    valider(e.saison === undefined || SAISONS.includes(e.saison as Saison), `echantillon : saison, l’une de ${SAISONS.join(', ')}`);
    const scene = sceneDEchantillon(famille!.id, e.id as string, cat);
    const selection = selectionDe(pont, scene, cat);
    const decors = decorsServis(scene, selection, (e.saison as Saison | undefined) ?? null, cat);
    const dessine = echantillonDessine(scene, decorsDePrise(pont, selection), cat);
    const publication = publierLeMonde(pont, 'atelier', scene, selection, cat);
    return { ...dessine, monde: { ...dessine.monde, ...secoursDe(publication) }, decors, saisons: saisonsOffertes(decors, selection.index) };
  },
} satisfies MethodesDuPont;
