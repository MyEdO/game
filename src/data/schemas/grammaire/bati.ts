/**
 * LE BÂTI (MyEdO/game#7142) : l'emprise d'une scène, son bâtisseur, son toit et ses ajouts de façade, que composent la
 * scène (`defs-scenes/scene.ts › emprises`), la ville (`grammaire/ville.ts`) et l'exemplaire d'un modèle de bâtiment
 * (`modeles-de-batiment.json`) ; les quais et les pontons du relevé ; les plages qu'un type de bâtiment donne à ses emprises (`buildings.json`).
 */
import { z } from 'zod';
import { metaDesChamps, nommerChamps, variante, type MetaDesChamps } from './meta';
import { verrousSchema } from './arete';
import { couleurHexSchema } from './valeurs/apparence';
import { emblemeSchema } from './valeurs/objets';
import { enumNomme } from './valeurs/enums';
import { axesDuSol } from './valeurs/plan';
import { bornesDuDomaine, etendueMesureeSchema, plageSchema } from './valeurs/plages';
import { sourceRefSchema } from './valeurs/source';
import { ref } from './ref';
import { contourSimpleSchema } from './decor';
import {
  APPUI_DE_GALERIE_M, etagesDeLaGalerie,
  corpsDEchauguette,
  corpsDeLOriel,
  baieDeLOriel,
  ECART_DE_CABANE_M,
  encombrementDePorte,
  estHabillageDeMur,
  estUneGueriteDeMur,
  niveauDeLaCabane,
  niveauDeLaGuerite,
  seRecouvrent,
  type HabillageDeMur,
  PORTE_D_ECHAUGUETTE,
  porteDePasserelle,
} from './encombrementDesAjouts';
import { aireOrientee, contourSeCroise, normalesDeCoupe } from '../../../geometry/contour';
import { planDuPan, tDuPlan } from '../../../geometry/planDePan';
import { ESCALIER_D_ESTACADE } from '../../../lib/escalierDEstacade';

/**
 * PLAGE de pente d'une toiture, en DEGRÉS — source UNIQUE des deux portes qui la tiennent : le PARSE
 * (`sceneRoofDefaultsSchema` et `roofDefaultsSchema`, `defs-scenes/architecture.ts` : une pente authorée hors plage est
 * refusée nommément) et la VALIDATION d'une masse matérialisée (`validateScene.ts`, qui SIGNALE au
 * lieu de refuser : une masse dérivée tient sa pente de `fittedPitchDeg`, rabattue par la portée).
 * Deux littéraux séparés laisseraient les deux portes diverger sans le dire.
 */
export const PENTE_TOIT_DEG = { min: 5, max: 75 } as const;

/** Les étages qu'une emprise d'un type de bâtiment tire de sa graine, rez compris. */
export const etagesDEmpriseSchema = nommerChamps(z.strictObject(plageSchema.shape).superRefine(bornesDuDomaine({ min: 1 })), { min: { label: 'Minimum', neuve: 1 }, max: { label: 'Maximum', neuve: 1 } });

/** Une pente de toit, en degrés. */
export const penteDeToitSchema = z.number().min(PENTE_TOIT_DEG.min).max(PENTE_TOIT_DEG.max);
/** La pente de toit qu'une emprise d'un type de bâtiment tire de sa graine, en degrés. */
export const penteDEmpriseSchema = nommerChamps(z.strictObject(etendueMesureeSchema.shape).superRefine(bornesDuDomaine(PENTE_TOIT_DEG)), { min: { label: 'Minimum', neuve: PENTE_TOIT_DEG.min }, max: { label: 'Maximum', neuve: PENTE_TOIT_DEG.max } });

/** TYPE de bâtiment d'un corps architectural ou d'une emprise : `ref('building')`, sortie élargie comme `couvertureSchema`
 *  (`defs-scenes/architecture.ts`) : l'éditeur et l'authoring TS des scénarios la lisent. */
export const typeDeBatimentSchema: z.ZodType<{ id: string }, { id: string }> = ref('building');

/** Nom du fichier d'image d'une enseigne suspendue. */
export const fichierEnseigneSchema = z.string().regex(/^[a-zA-Z0-9_-]+\.(?:webp|svg)$/, {
  error: 'Indiquez un nom terminé par .webp ou .svg, avec lettres non accentuées, chiffres, tirets ou tirets bas.',
});
/** Rang d'un côté d'un contour : le côté de rang i joint ses sommets i et i + 1. */
const rangDeCoteSchema = z.number().int().nonnegative();
/** Rangs de côtés d'un contour (`rangDeCoteSchema`), chacun une fois. */
const rangsDeCotesSchema = z.array(rangDeCoteSchema).refine((rangs) => new Set(rangs).size === rangs.length, 'côté nommé deux fois');

/** Repère d'une emprise au plan relevé, en mètres (`Scene.origineDuReleve`) : centre (`x`, `z`), cap `a` en radians,
 *  largeur `w` et profondeur `d`, ceux que reçoivent `merchantHouse` et `house` du POC. */
const repereDEmpriseSchema = nommerChamps(z.strictObject({
  ...axesDuSol, a: z.number(), w: z.number().positive(), d: z.number().positive(),
}), { x: { label: "abscisse" }, z: { label: "profondeur au plan" }, a: { label: "cap en radians" }, w: { label: "largeur", neuve: 3.23 }, d: { label: "profondeur", neuve: 6.68 } });

/** Annexe `aile` de `merchantHouse` (`ailes-etroites.js`, `aile()`) : sens du rampant `pente` (0 = deux versants), rangs
 *  des côtés ouverts `faces` et de la porte `porte`. Ses étages, hauteurs et relèvement sont ceux du bâtisseur. */
const aileDEmpriseSchema = nommerChamps(z.strictObject({
  pente: z.number().int().min(-1).max(1),
  faces: rangsDeCotesSchema,
  porte: rangDeCoteSchema,
}), { pente: { label: "sens du rampant" }, faces: { label: "côtés ouverts" }, porte: { label: "côté de la porte" } });

/** Annexe `gabarit` de `merchantHouse` (`volumes-etroits.js`, `gabarit()`) : `host`, le lot du bâtiment voisin qui la
 *  dessert. Ses étages, hauteurs et relèvement sont ceux du bâtisseur. */
const gabaritDEmpriseSchema = nommerChamps(z.strictObject({
  host: z.number().int().nonnegative(),
}), { host: { label: "lot hôte" } });

/** Toit auteuré de `merchantHouse` : ses pans plans, au repère local de l'emprise (`u`, `v` en mètres), chaque sommet à la
 *  hauteur `h + t·rise`. Absent : le pignon du repère. */
const toitDEmpriseSchema = nommerChamps(z.strictObject({
  pans: z.array(nommerChamps(z.strictObject({
    sommets: z.array(nommerChamps(z.strictObject({
      u: z.number(), v: z.number(), t: z.number().min(0).max(1),
    }), { u: { label: "abscisse locale" }, v: { label: "profondeur locale" }, t: { label: "hauteur relative" } })).min(3),
  }), { sommets: { label: "sommets" } })).min(1),
}), { pans: { label: "pans" } });

/** Écart, en mètres, des sommets d'un pan posés à `t·rise` au plan `plan` du pan (`planDuPan`) : la plus grande distance
 *  d'un sommet au plan `y = rise·(a + b·u + c·v)`. */
function ecartAuPlan(sommets: readonly { u: number; v: number; t: number }[], plan: readonly [number, number, number], rise: number): number {
  return Math.max(...sommets.map((s) => rise * Math.abs(s.t - tDuPlan(plan, s.u, s.v)))) / Math.hypot(1, rise * plan[1], rise * plan[2]);
}

/** La figure dorée qui coiffe un pilier de pierre ou une tourelle. */
const couronnementSchema = enumNomme({ boule: 'Boule dorée', griffon: 'Griffon doré' });

export const tourelleDeToitSchema = nommerChamps(z.strictObject({
  x: z.number(), y: z.number(),
  radiusM: z.number().min(0.5),
  futM: z.number().min(1.5),
  flecheM: z.number().min(0.5),
  coiffe: enumNomme({ poivriere: 'Poivrière', coupole: 'Coupole', cheminee: 'Grande cheminée ronde' }).optional(),
  couleurDeCoiffe: couleurHexSchema.optional(),
  ouverte: z.boolean().optional(),
  recourbee: z.boolean().optional(),
  tortueuse: z.boolean().optional(),
  couronnement: couronnementSchema.optional(),
  lacetDeLaFigure: z.number().optional(),
}).refine((t) => t.lacetDeLaFigure === undefined || t.couronnement !== undefined, { path: ['lacetDeLaFigure'], message: 'Le lacet oriente la figure d’un sommet couronné.' })
  .refine((t) => !t.ouverte || t.coiffe === 'coupole', { path: ['ouverte'], message: 'Seule une coupole s’ouvre sur la salle.' }), {
  x: { label: "abscisse du centre en cases" }, y: { label: "ordonnée du centre en cases" },
  radiusM: { label: "rayon du fût en mètres" }, futM: { label: "hauteur du fût au-dessus du mur en mètres" },
  flecheM: { label: "hauteur de la flèche en mètres" },
  coiffe: { label: "forme de la coiffe" },
  couleurDeCoiffe: { label: "couleur des bardeaux de la poivrière ou du métal de la coupole, ou celle de la jupe de métal d’une grande cheminée", texte: { regime: 'technique' } },
  ouverte: { label: "ouverte sur la salle, sans plancher" },
  recourbee: { label: "pointe recourbée" },
  tortueuse: { label: "fût tortueux, sans vis" },
  couronnement: { label: "figure au sommet" },
  lacetDeLaFigure: { label: "lacet de la figure en degrés, 0 au nord, 90 à l’est" },
});

/** Point du plan relevé, en mètres : les coordonnées du centre d'un repère. */
export const pointDuReleveSchema = nommerChamps(repereDEmpriseSchema.pick({ x: true, z: true }), {
  x: { label: 'abscisse du relevé en mètres' }, z: { label: 'ordonnée du relevé en mètres' },
});

/** Point du plan relevé sur lequel la case (0, 0) d'une scène est centrée (`Scene.origineDuReleve`). */
export const origineDuReleveSchema = nommerChamps(repereDEmpriseSchema.pick({ x: true, z: true }), {
  x: { label: "abscisse" }, z: { label: "profondeur au plan" },
});

/** Le lit d'un fleuve qui coule d'ouest en est : ses deux rives, en mètres du relevé, à chaque abscisse, droites de l'une à l'autre. */
export const fleuveSchema = z.array(nommerChamps(z.strictObject({ x: z.number(), nord: z.number(), sud: z.number() }), {
  x: { label: 'abscisse du relevé en mètres' }, nord: { label: 'rive nord en mètres' }, sud: { label: 'rive sud en mètres', neuve: 10 },
})).min(2).superRefine((sections, ctx) => sections.forEach(({ x, nord, sud }, i) => {
  if (nord >= sud) ctx.addIssue({ code: 'custom', path: [i, 'sud'], message: 'La rive sud du fleuve est au nord de l’autre.' });
  if (i && x <= sections[i - 1].x) ctx.addIssue({ code: 'custom', path: [i, 'x'], message: 'Les sections du fleuve vont d’ouest en est.' });
}));

/** Un quai du relevé : son bord côté fleuve et son arrière côté terre, qui ferment un contour simple. */
export const quaiSchema = nommerChamps(z.strictObject({
  id: z.string().min(1),
  bord: z.array(pointDuReleveSchema).min(2),
  arriere: z.array(pointDuReleveSchema).min(2),
}).superRefine(({ bord, arriere }, ctx) => {
  const contour = bord.concat([...arriere].reverse()).map(({ x, z }) => ({ x, y: z }));
  if (contour.some((p, i) => {
    const suivant = contour[(i + 1) % contour.length];
    return p.x === suivant.x && p.y === suivant.y;
  })) {
    ctx.addIssue({ code: 'custom', message: 'Deux points consécutifs du contour du quai sont confondus.' });
  } else if (contourSeCroise(contour)) {
    ctx.addIssue({ code: 'custom', message: 'Le contour du quai se croise. Tracer les deux lignes dans le même sens.' });
  } else if (aireOrientee(contour) === 0) {
    ctx.addIssue({ code: 'custom', message: 'Le contour du quai a une aire nulle.' });
  }
}), {
  id: { label: 'identifiant du quai', texte: { regime: 'technique' } },
  bord: { label: 'bord du quai côté fleuve' },
  arriere: { label: 'arrière du quai côté terre, dans le même sens que le bord' },
});

/** Le degré d'une usure de façade, de toit ou d'estacade ; absent, aucune. */
const degreDUsureSchema = enumNomme({ legere: 'Légère', forte: 'Forte' });

/** Les deux rampes d'un pont de pierre et le plat de ses grandes arches (`profilDuPont`). */
const PORTEE_D_UN_PONT_M = 140;
const champsDuPonton = {
  passerelle: z.array(pointDuReleveSchema).min(2).superRefine((axe, ctx) => {
    const coupe = normalesDeCoupe(axe.map(({ x, z }) => ({ x, y: z })));
    if (!('erreur' in coupe) || coupe.erreur === 'axe') return;
    const message = coupe.erreur === 'segment'
      ? 'Deux points consécutifs de la passerelle sont confondus.'
      : 'La passerelle fait demi-tour à ce point.';
    ctx.addIssue({ code: 'custom', path: [coupe.indice], message });
  }),
  largeurM: z.number().positive(),
};
const libellesDuPonton = {
  passerelle: { label: 'axe de la passerelle' },
  largeurM: { label: 'largeur de la passerelle en mètres', neuve: 2.4 },
};
const pontonSchema = nommerChamps(z.strictObject(champsDuPonton), libellesDuPonton);
/** La barque d'un ponton, qui va de son bout libre à celui du ponton `vers`. */
const traverseeSchema = nommerChamps(z.strictObject({ vers: z.string().min(1), vehicule: ref('vehicle') }), {
  vers: { label: 'identifiant du ponton où elle mène', texte: { regime: 'technique' } },
  vehicule: { label: 'embarcation', texte: { regime: 'technique' } },
});
export const pontonLibreSchema = nommerChamps(z.strictObject({
  id: z.string().min(1),
  ...champsDuPonton,
  hauteurM: z.number().positive().optional(),
  abriM: z.number().positive().optional(),
  estacade: degreDUsureSchema.optional(),
  marches: enumNomme({ depart: 'À son départ', arrivee: 'À son bout libre', deux: 'À ses deux bouts' }).optional(),
  pont: z.literal(true).optional(),
  traversee: traverseeSchema.optional(),
}).superRefine(({ passerelle, passerelle: [a, b], passerelle: { length }, largeurM, hauteurM, abriM, estacade, marches, pont }, ctx) => {
  if (estacade && (pont || abriM || !hauteurM || hauteurM < 0.6))
    ctx.addIssue({ code: 'custom', path: ['estacade'], message: 'Une estacade est à 0,6 m au moins de la rue, sans abri ni arches de pierre.' });
  if (marches) {
    const long = (i: number) => Math.hypot(passerelle[i + 1].x - passerelle[i].x, passerelle[i + 1].z - passerelle[i].z);
    const libres = passerelle.slice(1).map((_, i) => long(i) - [marches !== 'arrivee' && i === 0, marches !== 'depart' && i === length - 2].filter(Boolean).length * (hauteurM ?? 0) * ESCALIER_D_ESTACADE);
    if (!estacade || libres.some((l) => l < 0.5)) ctx.addIssue({ code: 'custom', path: ['marches'], message: `Seule une estacade a un escalier, que son premier ou son dernier tronçon porte : ${ESCALIER_D_ESTACADE} m de long par mètre de haut, et 0,5 m de tablier au moins.` });
  }
  if (abriM && (length !== 2 || pont || abriM > Math.hypot(b.x - a.x, b.z - a.z)))
    ctx.addIssue({ code: 'custom', path: ['abriM'], message: 'Un abri couvre un ponton droit, au plus d’un bout à l’autre.' });
  if (!pont || (length === 2 && hauteurM && largeurM >= 10 && Math.hypot(b.x - a.x, b.z - a.z) >= PORTEE_D_UN_PONT_M)) return;
  ctx.addIssue({ code: 'custom', path: ['pont'], message: `Un pont de pierre va d'un point à un autre, à ${PORTEE_D_UN_PONT_M} m au moins, large de 10 m au moins, et dit sa hauteur.` });
}), {
  id: { label: 'identifiant du ponton', texte: { regime: 'technique' } },
  ...libellesDuPonton,
  hauteurM: { label: 'hauteur du tablier au-dessus de la rue en mètres' },
  abriM: { label: 'longueur de l’abri de son bout libre en mètres', neuve: 6 },
  estacade: { label: 'estacade de vieux bois sur pieux croisés, à garde-corps' },
  marches: { label: 'escalier vers la rue' },
  pont: { label: 'pont de pierre, ses rampes d’un bout à l’autre' },
  traversee: { label: 'traversée en barque depuis son bout libre' },
});
export type PontonLibre = z.infer<typeof pontonLibreSchema>;

const tourDeTreuilSchema = nommerChamps(z.strictObject({
  riveVers: z.string().min(1),
  chenalVers: z.string().min(1).optional(),
}), {
  riveVers: { label: 'identifiant de la tour de rive', texte: { regime: 'technique' } },
  chenalVers: { label: 'identifiant de la tour opposée', texte: { regime: 'technique' } },
});

export const MODELES_DE_FENETRE = { abritee: 'Sous un petit toit de bardeaux', breteche: 'En bretèche, sur consoles', pignon: 'Sous un petit pignon', balcon: 'Sur un balcon de bois', fronton: 'Dans un cadre de pierre, sous un fronton', ogive: 'Grillée, sous une ogive de pierre' } as const;
const modeleDeFenetreSchema = enumNomme(MODELES_DE_FENETRE);
export type ModeleDeFenetre = z.infer<typeof modeleDeFenetreSchema>;
export const MODELES_DE_VITRAIL = { lancette: 'Lancette de verre peint', rose: 'Rose de verre peint, au marteau de Sigmar', roseDeMorr: 'Rose de verre peint, au portail de Morr' } as const;
const modeleDeVitrailSchema = enumNomme(MODELES_DE_VITRAIL);
export type ModeleDeVitrail = z.infer<typeof modeleDeVitrailSchema>;
const modeleDeLanterneSchema = enumNomme({ ronde: 'Ronde, à barreaux', cage: 'En cage, sur volute', fleuron: 'À six pans, sous un fleuron', falot: 'Falot de tôle, pendu à un clou' });
export type ModeleDeLanterne = z.infer<typeof modeleDeLanterneSchema>;
const modeleDeCadreSchema = enumNomme({ moulure: 'À moulures', fronton: 'Sous un fronton', volutes: 'À volutes, sous un soleil doré' });
export type ModeleDeCadre = z.infer<typeof modeleDeCadreSchema>;

export const MODELES_D_APPLIQUE = {
  ancre: 'Ancre de fer en S', crane: 'Crâne cloué', toile: 'Toile déchirée', cordage: 'Rouleau de cordage', barreaux: 'Barreaux', planches: 'Planches clouées', porteCondamnee: 'Porte condamnée',
  vitreBrisee: 'Vitre brisée', lierre: 'Lierre', breche: 'Enduit tombé, briques nues', clayonnage: 'Enduit tombé, clayonnage à nu', trou: 'Trou dans le mur', fissure: 'Fissure', levage: 'Potence de levage à poulie',
  feuillage: 'Volutes de feuilles sculptées', lys: 'Frise de fleurs de lys sculptées', tronc: 'Pilier sculpté dans un tronc', guirlande: 'Guirlande de fleurs et d’herbes',
  chaine: 'Chaîne d’angle en pierre de taille', soubassement: 'Soubassement de pierre de taille', contrefort: 'Contrefort de pierre', pinacle: 'Contrefort sous son pinacle', colonne: 'Colonne de pierre', arcature: 'Frise d’arcs sur corbeaux', arcade: 'Grande arcade de pierre', fronton: 'Fronton sculpté', frontonAuBlason: 'Fronton de porte à l’écu doré', comete: 'Comète de Sigmar dorée', medaillon: 'Médaillon rond, hache et marteau croisés', pignonNain: 'Pignon nain à médaillon, autour d’une porte',
  ailes: 'Ailes de moulin', voile: 'Voile sur sa vergue', corne: 'Grande corne sur potences', echauguette: 'Échauguette sous sa flèche', tourelle: 'Tourelle de bois sur ses consoles', meurtriere: 'Meurtrière',
} as const;
const modeleDAppliqueSchema = enumNomme(MODELES_D_APPLIQUE);
export type ModeleDApplique = z.infer<typeof modeleDAppliqueSchema>;
const modeleDeTraverseSchema = enumNomme({ poutre: 'Poutre qui étrésillonne', corde: 'Corde tendue', linge: 'Corde à linge' });
export type ModeleDeTraverse = z.infer<typeof modeleDeTraverseSchema>;
/** Ce qui remplit l'ossature de bois d'un mur. */
const remplissageSchema = enumNomme({ mortar: 'Enduit', fieldstone: 'Moellons', clay: 'Terre', worn: 'Planches' });

/** Le genre de la rue d'une maison. */
const genreDeMaisonSchema = enumNomme({ roc: 'Roc', bastion: 'Bastion', taudis: 'Taudis', quais: 'Quais', artisan: 'Artisan', dawi: 'Dawi', villas: 'Villas', place: 'Place', marchand: 'Marchand' });
export type GenreDeMaison = z.infer<typeof genreDeMaisonSchema>;
/** Le métier d'une maison, que dit son enseigne ; un logis n'en tient pas. */
export const metierDeMaisonSchema = enumNomme({ logis: 'Logis', boutonnier: 'Boutonnier', gantier: 'Gantier', vitrier: 'Vitrier', tuilier: 'Tuilier', chaudronnier: 'Chaudronnier', relieur: 'Relieur', ecrivain: 'Écrivain public', potier: 'Potier', teinturier: 'Teinturier', sabotier: 'Sabotier', cordonnier: 'Cordonnier', bourrelier: 'Bourrelier', ramoneur: 'Ramoneur', tanneur: 'Tanneur', vannier: 'Vannier', tisserand: 'Tisserand', tailleur: 'Tailleur', ravaudeur: 'Ravaudeur', macon: 'Maçon', armurier: 'Armurier', blanchisseur: 'Blanchisseur', menuisier: 'Menuisier', charron: 'Charron', fondeur: 'Fondeur', chapelier: 'Chapelier', orfevre: 'Orfèvre', serrurier: 'Serrurier', chandelier: 'Chandelier', forgeron: 'Forgeron', brossier: 'Brossier', savonnier: 'Savonnier', herboriste: 'Herboriste', fleuriste: 'Fleuriste', coutelier: 'Coutelier', tonnelier: 'Tonnelier', batelier: 'Batelier', cordier: 'Cordier', poissonnier: 'Poissonnier', voilier: 'Voilier', calfat: 'Calfat', debardeur: 'Débardeur', marin: 'Marin', logeur: 'Logeur', traiteur: 'Traiteur', charcutier: 'Charcutier', fromager: 'Fromager', boulanger: 'Boulanger', epicier: 'Épicier', luthier: 'Luthier', horloger: 'Horloger', barbier: 'Barbier-chirurgien', tambourineur: 'Tambourineur', veilleur: 'Veilleur', negociant: 'Négociant', garde: 'Corps de garde', bureau: 'Bureau', ecurie: 'Écurie', remise: 'Remise', dispensaire: 'Dispensaire', tribunal: 'Tribunal', bains: 'Bains', chenil: 'Chenil', musee: 'Musée', grenier: 'Grenier' });
export type MetierDeMaison = z.infer<typeof metierDeMaisonSchema>;
/** La pierre dont se dresse le mur d'une maçonnerie. */
const parementSchema = enumNomme({ lisse: 'Pierre lisse', taille: 'Pierre de taille', dalles: 'Grandes dalles naines' });
export type Parement = z.infer<typeof parementSchema>;

/** Les valeurs d'une maison marchande, qui ne dépendent pas de son contour : ce qu'un modèle de bâtiment porte et
 *  copie (`modeles-de-batiment.json`, `creerEmprise`). */
export const champsDesValeursDeMaison = {
  genre: genreDeMaisonSchema,
  metier: metierDeMaisonSchema.optional(),
  floors: z.number().int().min(1),
  story: z.number().positive(),
  h: z.number().positive(),
  rise: z.number().nonnegative(),
  couleurDuToit: couleurHexSchema,
  couverture: enumNomme({ planchesARecouvrement: 'Planches à recouvrement', tuiles: 'Tuiles avec faîtières' }).optional(),
  girouette: enumNomme({ cometeDoree: 'Comète dorée', cometeBrunie: 'Comète brunie', marteauDore: 'Marteau doré' }).optional(),
  enduit: couleurHexSchema,
  pierre: couleurHexSchema,
  style: z.number().int().min(0).max(3),
  cheminee: z.boolean(),
  rive: z.boolean().optional(),
  sansFenetres: z.boolean().optional(),
  ossatureBois: remplissageSchema.optional(),
  mursDeNiveau: z.array(nommerChamps(z.strictObject({ niveau: z.number().int().nonnegative(), remplissage: remplissageSchema, teinte: couleurHexSchema }), {
    niveau: { label: 'niveau (0 pour le rez-de-chaussée)' }, remplissage: { label: 'remplissage' }, teinte: { label: 'teinte', neuve: '#94755a', texte: { regime: 'technique' } },
  })).min(1).optional(),
  motifDOssature: enumNomme({ croixDeSaintAndre: 'Croix de Saint-André' }).optional(),
  soubassementM: z.number().positive().optional(),
  appareil: enumNomme({ ashlar: 'Pierre de taille' }).optional(),
  lucarnes: enumNomme({ hautesPointues: 'Hautes et pointues', rampantes: 'Rampantes, sous un seul pan' }).optional(),
  fenetres: modeleDeFenetreSchema.optional(),
  auvents: enumNomme({ bardeaux: 'En bardeaux, sur liens' }).optional(),
  faitage: enumNomme({ piques: 'Piques de fer', crete: 'Crête de fer tordu', moulinet: 'Moulinet à vent', epis: 'Épis à croix' }).optional(),
  rives: enumNomme({ coyau: 'Relevées en coyau' }).optional(),
  affaissement: degreDUsureSchema.optional(),
  cheminees: enumNomme({ coudees: 'Coudées' }).optional(),
  appuis: enumNomme({ solives: 'Bouts de solives', consoles: 'Consoles courbes' }).optional(),
  toitRapiece: degreDUsureSchema.optional(),
  suie: degreDUsureSchema.optional(),
  mousse: degreDUsureSchema.optional(),
  delabrement: degreDUsureSchema.optional(),
  escalier: enumNomme({ tournante: 'Volées tournantes', vis: 'Vis' }).optional(),
  charpente: enumNomme({ fermes: 'Fermes et chevrons', berceau: 'Berceau de planches' }).optional(),
  couronne: enumNomme({ machicoulis: 'Créneaux sur mâchicoulis', hourd: 'Hourd de bois sous un toit évasé', poivriere: 'Tête de pierre sous un toit évasé', parapet: 'Parapet à peine crénelé' }).optional(),
  parement: parementSchema.optional(),
};
const libellesDesValeursDeMaison: MetaDesChamps<typeof champsDesValeursDeMaison> = { genre: { label: "genre de maison" }, metier: { label: "métier" }, floors: { label: "étages" }, story: { label: "hauteur d’étage", neuve: 3.2 }, h: { label: "hauteur", neuve: 6.72 }, rise: { label: "relèvement du toit (0 pour une terrasse)", neuve: 1.72 }, couleurDuToit: { label: "couleur du toit", neuve: '#41444b', texte: { regime: 'technique' } }, couverture: { label: "couverture" }, girouette: { label: "girouette" }, enduit: { label: "enduit", neuve: '#afa08a', texte: { regime: 'technique' } }, pierre: { label: "pierre", neuve: '#999183', texte: { regime: 'technique' } }, style: { label: "style de façade" }, cheminee: { label: "cheminée" }, rive: { label: "en bord de rive" }, sansFenetres: { label: "sans fenêtres" }, ossatureBois: { label: "remplissage de l’ossature en bois" }, mursDeNiveau: { label: "murs propres à un niveau" }, motifDOssature: { label: "motif de l’ossature en bois" }, soubassementM: { label: "hauteur du soubassement en pierre (m)" }, appareil: { label: "appareil du soubassement, en moellons à défaut" }, lucarnes: { label: "lucarnes imposées" }, fenetres: { label: "modèle des fenêtres" }, auvents: { label: "modèle des auvents" }, faitage: { label: "ornement du faîtage" }, rives: { label: "rives du toit" }, affaissement: { label: "affaissement du faîte" }, cheminees: { label: "modèle des cheminées" }, appuis: { label: "appuis des étages" }, toitRapiece: { label: "toit rapiécé de planches" }, suie: { label: "suie sur les murs et le toit" }, mousse: { label: "mousse sur le toit" }, delabrement: { label: "délabrement du bois et de l’enduit" }, escalier: { label: "forme imposée à l’escalier" }, charpente: { label: "charpente visible d’en bas, sans plafond" }, parement: { label: "parement de pierre" }, couronne: { label: "tête de la tour" } };

/** Le drap d'une bannière, suspendu à sa hampe au repère d'un mur, la rue en +z. */
const champsDuDrap = {
  x: z.number(), y: z.number(), z: z.number(), w: z.number().positive(), h: z.number().positive(),
  embleme: emblemeSchema, couleur: couleurHexSchema, parti: couleurHexSchema.optional(),
  decoupe: enumNomme({ pointe: 'En pointe', queueDAronde: 'En queue d’aronde', effrangee: 'Effrangée' }),
  tailleDeLEmbleme: z.number().positive(), orle: enumNomme({ complet: 'Sur tout le tour', bas: 'Au bas seulement' }).optional(),
};
const libellesDuDrap: MetaDesChamps<typeof champsDuDrap> = { x: { label: "abscisse" }, y: { label: "hauteur de pose", neuve: 3.9 }, z: { label: "profondeur de pose", neuve: 0.12 }, w: { label: "largeur", neuve: 0.845 }, h: { label: "hauteur", neuve: 2.724 }, embleme: { label: "emblème" }, couleur: { label: "couleur de l’étoffe", neuve: '#182b48', texte: { regime: 'technique' } }, parti: { label: "couleur de la moitié droite, si l’étoffe est partie", texte: { regime: 'technique' } }, decoupe: { label: "découpe" }, tailleDeLEmbleme: { label: "taille de l’emblème", neuve: 0.78, hint: "Le côté de l’emblème, en mètres, centré à 45 % de la hauteur" }, orle: { label: "orle d’or" } };
/** Un drap au mur, posé en mètres au repère de son côté. */
export const drapSchema = nommerChamps(z.strictObject(champsDuDrap), libellesDuDrap);

/** Les champs d'une maison marchande propres à son contour ou à ses liaisons dans la ville : jamais copiés d'un modèle.
 *  Une clé des deux formes ne compile pas. */
const champsDuContour = {
  aile: aileDEmpriseSchema.optional(),
  gabarit: gabaritDEmpriseSchema.optional(),
  toit: toitDEmpriseSchema.optional(),
  tourelles: z.array(tourelleDeToitSchema).optional(),
  tourDeTreuil: tourDeTreuilSchema.optional(),
  courtines: z.array(nommerChamps(z.strictObject({
    vers: z.string().min(1), coude: pointDuReleveSchema.optional(), passageVoute: z.boolean().optional(), largeurDuPassageM: z.number().positive().optional(), sansRonde: z.boolean().optional(),
    faceDesChamps: nommerChamps(z.strictObject({
      cote: enumNomme({ gauche: 'À gauche', droite: 'À droite' }),
      bannieres: z.array(drapSchema).min(1).optional(),
    }), { cote: { label: 'côté, en allant vers la tour reliée' }, bannieres: { label: 'bannières, leur abscisse depuis le milieu du mur' } }).optional(),
  }), {
    vers: { label: 'tour reliée', texte: { regime: 'technique' } }, coude: { label: 'coude' }, passageVoute: { label: 'passage voûté' }, largeurDuPassageM: { label: 'largeur de son arche en mètres, d’une tour à l’autre à défaut', neuve: 6 },
    faceDesChamps: { label: 'face lisse sur contreforts inclinés, tournée vers les champs' },
    sansRonde: { label: 'chemin de ronde fermé aux deux tours' },
  })).min(1).optional(),
  niveauDeRonde: z.number().int().positive().optional(),
  talus: nommerChamps(z.strictObject({ saillieM: z.number().positive(), hauteurM: z.number().positive(), cotes: rangsDeCotesSchema }), {
    saillieM: { label: 'saillie au sol en mètres', neuve: 1.6 }, hauteurM: { label: 'hauteur en mètres', neuve: 9 }, cotes: { label: 'côtés' },
  }).optional(),
  devers: nommerChamps(z.strictObject({ lacet: z.number().min(0).lt(360), auFaiteM: z.number().positive() }), {
    lacet: { label: 'côté où elle penche, en degrés, 0 au nord, 90 à l’est' }, auFaiteM: { label: 'écart au sommet (m)', neuve: 1.5 },
  }).optional(),
  trousDuToit: z.array(nommerChamps(z.strictObject({ u: z.number(), v: z.number(), longM: z.number().min(0.3).max(6), largeM: z.number().min(0.3).max(4), fuite: z.literal(true).optional() }), {
    u: { label: 'abscisse locale' }, v: { label: 'profondeur locale' }, longM: { label: 'longueur le long de l’égout (m)', neuve: 1.4 }, largeM: { label: 'largeur dans la pente (m)', neuve: 1 }, fuite: { label: 'la pluie y tombe jusqu’au plancher' },
  })).min(1).optional(),
  ruine: nommerChamps(z.strictObject({ lacet: z.number().min(0).lt(360), part: z.number().positive().max(1), resteM: z.number().positive() }), {
    lacet: { label: 'côté tombé, en degrés, 0 au nord, 90 à l’est' }, part: { label: 'part de la maison tombée', neuve: 0.6 }, resteM: { label: 'hauteur des murs du côté tombé (m)', neuve: 1.4 },
  }).optional(),
  toitsDeRetrait: z.array(nommerChamps(z.strictObject({ niveau: z.number().int().nonnegative(), hauteurM: z.number().positive() }), {
    niveau: { label: 'niveau couvert (0 pour le rez-de-chaussée)' }, hauteurM: { label: 'hauteur contre le mur du dessus (m)', neuve: 3 },
  })).min(1).optional(),
  ponton: pontonSchema.optional(),
  fenetresManuelles: z.boolean().optional(),
  retraitsDeNiveau: z.array(nommerChamps(z.strictObject({
    niveau: z.number().int().nonnegative(), cote: rangDeCoteSchema,
    retraitM: z.number().refine((m) => m !== 0, 'Le retrait doit être non nul.'), biaisM: z.number().optional(),
  }), {
    niveau: { label: 'niveau (0 pour le rez-de-chaussée)' }, cote: { label: 'côté' },
    retraitM: { label: 'retrait en mètres (positif vers l’intérieur, négatif vers l’extérieur)', neuve: -1.54 },
    biaisM: { label: 'biais en mètres (ce qui s’ajoute au retrait d’un bout à l’autre du côté)', neuve: 0.3 },
  })).optional(),
  visExterieure: nommerChamps(z.strictObject({
    rapportSommet: z.number().positive().max(1), cote: rangDeCoteSchema, niveau: z.number().int().positive(),
    departDeg: z.number().min(0).lt(360), toursComplets: z.number().int().nonnegative(), largeurM: z.number().positive(),
  }), {
    rapportSommet: { label: 'rapport du sommet à la base', neuve: 0.76 }, cote: { label: 'côté du palier' }, niveau: { label: 'étage desservi' },
    departDeg: { label: 'angle de départ en degrés' }, toursComplets: { label: 'tours complets' }, largeurM: { label: 'largeur en mètres', neuve: 1.48 },
  }).optional(),
} satisfies Record<string, z.ZodType> & Partial<Record<keyof typeof champsDesValeursDeMaison, never>>;
const libellesDuContour: MetaDesChamps<typeof champsDuContour> = { aile: { label: "aile" }, gabarit: { label: "gabarit" }, toit: { label: "toit" }, tourelles: { label: "tourelles de toit" }, tourDeTreuil: { label: "tour de treuil" }, courtines: { label: "courtines vers les tours voisines" }, niveauDeRonde: { label: "étage du chemin de ronde" }, talus: { label: "talus au pied des murs" }, devers: { label: "dévers au-dessus de sa ronde" }, trousDuToit: { label: "trous du toit" }, ruine: { label: "ruine" }, ponton: { label: "ponton" }, retraitsDeNiveau: { label: "retraits de façade par niveau" }, toitsDeRetrait: { label: "toits des décrochements" }, fenetresManuelles: { label: "fenêtres tracées uniquement" }, visExterieure: { label: "escalier extérieur en vis" } };

/** Les valeurs d'une clôture, qui ne dépendent ni de sa nature ni de ses liaisons. */
export const champsDesValeursDeCloture = {
  h: z.number().positive(),
  pierre: couleurHexSchema,
  appareil: enumNomme({ ashlar: 'Pierre de taille', pierreNaine: 'Pierre des Nains' }).optional(),
  bois: couleurHexSchema.optional(),
  osier: z.literal(true).optional(),
  creneaux: z.literal(true).optional(),
  couronnement: couronnementSchema.optional(),
  blason: couleurHexSchema.optional(),
};
const libellesDesValeursDeCloture: MetaDesChamps<typeof champsDesValeursDeCloture> = {
  h: { label: 'hauteur (m)', neuve: 2.15 }, pierre: { label: 'pierre', texte: { regime: 'technique' } }, appareil: { label: 'appareil, en moellons à défaut' },
  bois: { label: 'teinte de la palissade en bois', texte: { regime: 'technique' } },
  osier: { label: 'claie d’osier tressé entre ses pieux' },
  creneaux: { label: 'crénelé' },
  couronnement: { label: 'couronnement du pilier' }, blason: { label: 'champ de l’écu du pilier', texte: { regime: 'technique' } },
};

/** Bâtisseur d'une emprise et ses paramètres résolus au relevé : `merchantHouse` du POC et son annexe, un modèle de décor (`prop`) posé au repère de l'emprise, ou une clôture. */
const batisseurSchema = z.discriminatedUnion('type', [
  variante('Maison marchande', nommerChamps(z.strictObject({
    type: z.literal('maisonMarchande'),
    ...champsDesValeursDeMaison,
    ...champsDuContour,
  }), { type: { label: "type" }, ...libellesDesValeursDeMaison, ...libellesDuContour })),
  variante('Modèle', nommerChamps(z.strictObject({
    type: z.literal('modele'),
    prop: ref('prop'),
  }), { type: { label: "type" }, prop: { label: "modèle de décor" } })),
  variante('Clôture', nommerChamps(z.strictObject({
    type: z.literal('cloture'),
    nature: enumNomme({ mur: 'Mur', muret: 'Muret', pilierDeCloture: 'Pilier' }),
    ...champsDesValeursDeCloture,
    portailVers: nommerChamps(z.strictObject({
      pilier: z.string().trim().min(1), hauteurM: z.number().positive(), teinte: couleurHexSchema,
      enseigne: z.string().trim().min(1).optional(),
      grille: enumNomme({ droite: 'Droite', arquee: 'Montant en arc vers le milieu' }).optional(), ouverteAuDepart: z.boolean().optional(),
      parvis: nommerChamps(z.strictObject({
        rueM: z.number().nonnegative(), courM: z.number().nonnegative(),
      }).refine((p) => p.rueM > 0 || p.courM > 0, { message: 'Le parvis doit se prolonger vers la rue ou la cour.' }), {
        rueM: { label: 'longueur côté rue (m)' }, courM: { label: 'longueur côté cour (m)' },
      }).optional(),
    }), {
      pilier: { label: 'identifiant du pilier opposé', texte: { regime: 'technique' } },
      hauteurM: { label: 'hauteur du portail (m)', neuve: 2.42 }, teinte: { label: 'teinte des vantaux', texte: { regime: 'technique' } },
      enseigne: { label: 'enseigne de la traverse', texte: { regime: 'designation' } },
      grille: { label: 'grille ajourée' }, ouverteAuDepart: { label: 'ouverte au départ' },
      parvis: { label: 'parvis pavé' },
    }).optional(),
  }), { type: { label: 'type' }, nature: { label: 'nature' }, ...libellesDesValeursDeCloture, portailVers: { label: 'portail à deux vantaux' } })),
], { error: (faute) => `bâtisseur inconnu « ${String((faute.input as { type?: unknown } | undefined)?.type)} » : maisonMarchande, modele ou cloture` });

export const MODELES_DE_PORTE = {
  cintree: 'Arc de pierre', linteau: 'Linteau de bois', coupee: 'Coupée en deux', vitree: 'Vitrée', panneaux: 'À panneaux', cloutee: 'Cloutée', naine: 'Naine', fortune: 'De fortune', defoncee: 'Défoncée',
} as const;
const modeleDePorteSchema = enumNomme(MODELES_DE_PORTE);
export type ModeleDePorte = z.infer<typeof modeleDePorteSchema>;
export const MODELES_DE_PORTAIL = { lames: 'En lames', croix: 'À croix', panneaux: 'À panneaux', ferree: 'Ferrée' } as const;
const modeleDePortailSchema = enumNomme(MODELES_DE_PORTAIL);
export type ModeleDePortail = z.infer<typeof modeleDePortailSchema>;

const voletsDeFenetreSchema = enumNomme({ ouverts: 'Ouverts', clos: 'Clos' });
export type VoletsDeFenetre = z.infer<typeof voletsDeFenetreSchema>;

/** Ajout propre à une emprise, en mètres : `box`, `windowAt`, `lantern`, `shutter`, `awning`, `fascia` (`joinery.js`),
 *  `banner` (`city.js`) et les parties de `site(48)` (`guilds.js`) du POC. Avec `cote`, il se pose au repère de ce côté,
 *  celui de `dressLanes` ; sans, au repère de l'emprise. Une variante par `type`, nommée par lui. */
const variantesDAjout = {
  boite: variante('Boîte', nommerChamps(z.strictObject({
    type: z.literal('boite'), cote: rangDeCoteSchema.optional(), x: z.number(), y: z.number(), z: z.number(), w: z.number().positive(), h: z.number().positive(), d: z.number().positive(),
    matiere: enumNomme({ stone: 'Pierre', ashlar: 'Pierre de taille', pierreNaine: 'Pierre des Nains', oak: 'Chêne', worn: 'Planches' }), couleur: couleurHexSchema,
    acces: nommerChamps(z.strictObject({
      niveau: z.number().int().positive(), largeurM: z.number().min(0.85), hauteurM: z.number().min(1.9),
    }), { niveau: { label: "étage" }, largeurM: { label: "largeur du passage (m)" }, hauteurM: { label: "hauteur du passage (m)" } }).optional(),
  }), { type: { label: "type" }, cote: { label: "côté" }, x: { label: "abscisse" }, y: { label: "hauteur de pose", neuve: 1.5 }, z: { label: "profondeur de pose", neuve: 0.05 }, w: { label: "largeur", neuve: 0.105 }, h: { label: "hauteur", neuve: 0.21 }, d: { label: "profondeur", neuve: 0.105 }, matiere: { label: "matière" }, couleur: { label: "couleur", neuve: '#817c73', texte: { regime: 'technique' } }, acces: { label: "accès au balcon" } })),
  porte: variante('Porte', nommerChamps(z.strictObject({
    type: z.literal('porteDeFacade'), modele: modeleDePorteSchema, cote: rangDeCoteSchema.optional(), x: z.number(), z: z.number(),
    largeurM: z.number().positive(), hauteurM: z.number().positive(), couleur: couleurHexSchema, teinte: couleurHexSchema, embleme: emblemeSchema.optional(), verrous: verrousSchema.optional(), ouverteAuDepart: z.boolean().optional(),
  }), { type: { label: "type" }, modele: { label: "modèle" }, embleme: { label: "emblème peint" }, verrous: { label: "verrous" }, ouverteAuDepart: { label: "ouverte au départ" }, cote: { label: "côté" }, x: { label: "abscisse" }, z: { label: "profondeur de pose", neuve: 0.1 }, largeurM: { label: "largeur", neuve: 1.31 }, hauteurM: { label: "hauteur", neuve: 2.1 }, couleur: { label: "couleur de la pierre", neuve: '#999183', texte: { regime: 'technique' } }, teinte: { label: "teinte du bois", neuve: '#68462e', texte: { regime: 'technique' } } })),
  portail: variante('Portail à deux vantaux', nommerChamps(z.strictObject({
    type: z.literal('portail'), cote: rangDeCoteSchema, x: z.number(), largeurM: z.number().positive(), hauteurM: z.number().positive(),
    teinte: couleurHexSchema, modele: modeleDePortailSchema.optional(), treuil: z.boolean().optional(), ouverteAuDepart: z.boolean().optional(),
  }), { type: { label: "type" }, modele: { label: "modèle" }, cote: { label: "côté" }, x: { label: "abscisse" }, largeurM: { label: "largeur", neuve: 2.84 }, hauteurM: { label: "hauteur", neuve: 2.85 }, teinte: { label: "teinte du bois", neuve: '#6a4930', texte: { regime: 'technique' } }, treuil: { label: "treuil" }, ouverteAuDepart: { label: "ouverte au départ" } })),
  fenetre: variante('Fenêtre', nommerChamps(z.strictObject({
    type: z.literal('fenetre'), cote: rangDeCoteSchema, x: z.number(), y: z.number(), z: z.number(), w: z.number().positive(), h: z.number().positive(),
    couleur: couleurHexSchema, graine: z.number().int().nonnegative(), volets: voletsDeFenetreSchema.optional(), cintree: z.boolean().optional(),
    vitrail: modeleDeVitrailSchema.optional(),
  }), { type: { label: "type" }, cote: { label: "côté" }, x: { label: "abscisse" }, y: { label: "hauteur de pose", neuve: 1.5 }, z: { label: "profondeur de pose", neuve: 0.06 }, w: { label: "largeur", neuve: 0.45 }, h: { label: "hauteur", neuve: 1.26 }, couleur: { label: "couleur", neuve: '#584333', texte: { regime: 'technique' } }, graine: { label: "graine" }, volets: { label: "volets" }, cintree: { label: "plein cintre" }, vitrail: { label: "vitrail" } })),
  mascaron: variante('Mascaron', nommerChamps(z.strictObject({
    type: z.literal('mascaron'), cote: rangDeCoteSchema, x: z.number(), y: z.number(), z: z.number(), w: z.number().positive(), h: z.number().positive(),
    couleur: couleurHexSchema, expression: enumNomme({ comedie: 'Comédie', tragedie: 'Tragédie', ancetre: 'Ancêtre nain, barbe tressée' }),
  }), { type: { label: "type" }, cote: { label: "côté" }, x: { label: "abscisse du centre" }, y: { label: "hauteur du centre", neuve: 3.1 }, z: { label: "profondeur de pose" }, w: { label: "largeur", neuve: 0.56 }, h: { label: "hauteur", neuve: 0.62 }, couleur: { label: "couleur de la pierre", neuve: '#ecd9b7', texte: { regime: 'technique' } }, expression: { label: "expression" } })),
  applique: variante('Applique', nommerChamps(z.strictObject({
    type: z.literal('applique'), modele: modeleDAppliqueSchema, cote: rangDeCoteSchema, x: z.number(), y: z.number(), z: z.number(),
    w: z.number().positive(), h: z.number().positive(), graine: z.number().int().nonnegative(),
  }), { type: { label: "type" }, modele: { label: "modèle" }, cote: { label: "côté" }, x: { label: "abscisse du centre" }, y: { label: "hauteur du centre", neuve: 2.8 }, z: { label: "profondeur de pose", neuve: 0.06 }, w: { label: "largeur", neuve: 0.6 }, h: { label: "hauteur", neuve: 0.8 }, graine: { label: "graine" } })),
  etai: variante('Étai', nommerChamps(z.strictObject({
    type: z.literal('etai'), cote: rangDeCoteSchema, x: z.number(), z: z.number(), hauteurM: z.number().min(1), portee: z.number().positive(), glissement: z.number().optional(),
  }), { type: { label: "type" }, cote: { label: "côté" }, x: { label: "abscisse" }, z: { label: "profondeur de pose" }, hauteurM: { label: "hauteur d’appui", neuve: 3 }, portee: { label: "écart du pied au mur", neuve: 1.1 }, glissement: { label: "écart du pied le long du mur" } })),
  traverse: variante('En travers de la rue', nommerChamps(z.strictObject({
    type: z.literal('traverse'), modele: modeleDeTraverseSchema, cote: rangDeCoteSchema, x: z.number(), y: z.number(), z: z.number(), portee: z.number().min(0.5),
    graine: z.number().int().nonnegative(),
  }), { type: { label: "type" }, modele: { label: "modèle" }, cote: { label: "côté" }, x: { label: "abscisse" }, y: { label: "hauteur", neuve: 4.5 }, z: { label: "profondeur de pose" }, portee: { label: "distance au mur d’en face", neuve: 3 }, graine: { label: "graine" } })),
  oriel: variante('Oriel', nommerChamps(z.strictObject({
    type: z.literal('oriel'), cote: rangDeCoteSchema, x: z.number(), niveau: z.number().int().min(1), niveaux: z.number().int().min(1), w: z.number().min(1.6), d: z.number().min(0.6), couleur: couleurHexSchema,
  }), { type: { label: "type" }, cote: { label: "côté" }, x: { label: "abscisse du centre" }, niveau: { label: "premier étage" }, niveaux: { label: "étages" }, w: { label: "largeur", neuve: 2.4 }, d: { label: "avancée", neuve: 0.9 }, couleur: { label: "couleur de la charpente", neuve: '#2f4a40' } })),
  galerie: variante('Galerie ouverte', nommerChamps(z.strictObject({
    type: z.literal('galerie'), cote: rangDeCoteSchema, x: z.number(), niveau: z.number().int().min(0), niveaux: z.number().int().min(1), w: z.number().min(1.4), couleur: couleurHexSchema,
  }), { type: { label: "type" }, cote: { label: "côté" }, x: { label: "abscisse du centre" }, niveau: { label: "premier niveau ouvert (0 pour le rez-de-chaussée)", neuve: 1 }, niveaux: { label: "niveaux" }, w: { label: "largeur", neuve: 4 }, couleur: { label: "couleur du bois", neuve: '#6d5038', texte: { regime: 'technique' } } })),
  portique: variante('Portique de devanture', nommerChamps(z.strictObject({
    type: z.literal('portique'), cote: rangDeCoteSchema, x: z.number(), w: z.number().min(2).max(24), d: z.number().min(0.9).max(3.5), hauteurM: z.number().min(1.9).max(3.6),
    piliers: enumNomme({ nain: 'Pierre des Nains, taillée de losanges', bois: 'Bois, sur un dé de pierre' }), couleur: couleurHexSchema,
  }), { type: { label: "type" }, cote: { label: "côté" }, x: { label: "abscisse du centre" }, w: { label: "largeur", neuve: 5.6 }, d: { label: "avancée des piliers", neuve: 1.5 }, hauteurM: { label: "hauteur sous la poutre", neuve: 2.4 }, piliers: { label: "piliers" }, couleur: { label: "couleur de la charpente", neuve: '#6a2a22' } })),
  cabane: variante('Cabane accrochée', nommerChamps(z.strictObject({
    type: z.literal('cabane'), cote: rangDeCoteSchema, x: z.number(), y: z.number(), z: z.number(), w: z.number().min(1), h: z.number().min(2), d: z.number().min(0.9),
    graine: z.number().int().nonnegative(),
  }), { type: { label: "type" }, cote: { label: "côté" }, x: { label: "abscisse du centre" }, y: { label: "hauteur du plancher", neuve: 3.4 }, z: { label: "profondeur de pose" }, w: { label: "largeur", neuve: 2.2 }, h: { label: "hauteur du mur", neuve: 2 }, d: { label: "avancée", neuve: 1.3 }, graine: { label: "graine" } })),
  passageCouvert: variante('Logis sur passage voûté', nommerChamps(z.strictObject({
    type: z.literal('passageCouvert'), cote: rangDeCoteSchema, x: z.number(), portee: z.number().min(1.8).max(9), profondeur: z.number().min(2).max(12),
    hauteurM: z.number().min(2.6), logis: z.number().min(2.2), graine: z.number().int().nonnegative(),
  }), { type: { label: "type" }, cote: { label: "côté" }, x: { label: "abscisse du centre" }, portee: { label: "distance au mur d’en face", neuve: 3 }, profondeur: { label: "longueur du passage", neuve: 4 }, hauteurM: { label: "hauteur sous la voûte", neuve: 3.1 }, logis: { label: "hauteur du logis", neuve: 2.8 }, graine: { label: "graine" } })),
  passerelle: variante('Passerelle, palier ou perron', nommerChamps(z.strictObject({
    type: z.literal('passerelle'), cote: rangDeCoteSchema, x: z.number(), niveau: z.number().int().nonnegative(), sureleveM: z.number().min(0.3).max(1.2).optional(), portee: z.number().min(1.2).max(12), largeurM: z.number().min(1.1).max(3),
    escalier: enumNomme({ gauche: 'Montant de la gauche', droite: 'Montant de la droite' }).optional(), palier: z.literal(true).optional(), matiere: enumNomme({ ashlar: 'Pierre de taille' }).optional(), graine: z.number().int().nonnegative(),
  }), { type: { label: "type" }, cote: { label: "côté" }, x: { label: "abscisse du centre" }, niveau: { label: "étage", neuve: 1 }, sureleveM: { label: "hauteur de sa porte au-dessus de l’étage", neuve: 0.6 }, portee: { label: "distance au mur d’en face, ou profondeur du palier", neuve: 4 }, largeurM: { label: "largeur", neuve: 1.4 }, escalier: { label: "escalier de la rue, le long du mur" }, palier: { label: "palier sur ses poteaux, sans maison en face, sa porte sous un petit toit" }, matiere: { label: "perron de pierre, plein, sa porte sous un arc" }, graine: { label: "graine" } })),
  abri: variante('Abri sans mur, sous un drap', nommerChamps(z.strictObject({
    type: z.literal('abri'), cote: rangDeCoteSchema, x: z.number(), largeurM: z.number().min(1.4).max(6), profondeur: z.number().min(0.9).max(3), hauteurM: z.number().min(1.7).max(3.4),
    drap: enumNomme({ gauche: 'Tombe à gauche', droite: 'Tombe à droite' }), sansToit: z.literal(true).optional(), graine: z.number().int().nonnegative(),
  }), { type: { label: "type" }, cote: { label: "côté" }, x: { label: "abscisse du centre" }, largeurM: { label: "largeur", neuve: 2.6 }, profondeur: { label: "profondeur", neuve: 1.5 }, hauteurM: { label: "hauteur du devant", neuve: 2.1 }, drap: { label: "drap" }, sansToit: { label: "sous une avancée, sans appentis" }, graine: { label: "graine" } })),
  echafaudage: variante('Échafaudage', nommerChamps(z.strictObject({
    type: z.literal('echafaudage'), cote: rangDeCoteSchema, x: z.number(), largeurM: z.number().min(2), hauteurM: z.number().min(2), graine: z.number().int().nonnegative(),
  }), { type: { label: "type" }, cote: { label: "côté" }, x: { label: "abscisse du centre" }, largeurM: { label: "largeur", neuve: 6.9 }, hauteurM: { label: "hauteur du dernier plancher", neuve: 4.4 }, graine: { label: "graine" } })),
  porteDeCharge: variante('Porte de charge', nommerChamps(z.strictObject({
    type: z.literal('porteDeCharge'), cote: rangDeCoteSchema, x: z.number(), y: z.number().positive(), largeurM: z.number().min(0.8).max(2.4), hauteurM: z.number().min(1.5).max(2.6), teinte: couleurHexSchema,
  }), { type: { label: "type" }, cote: { label: "côté" }, x: { label: "abscisse" }, y: { label: "hauteur du seuil", neuve: 3.35 }, largeurM: { label: "largeur", neuve: 1.2 }, hauteurM: { label: "hauteur", neuve: 2 }, teinte: { label: "teinte du bois", neuve: '#6a4930', texte: { regime: 'technique' } } })),
  guichet: variante('Guichet de vente', nommerChamps(z.strictObject({
    type: z.literal('guichet'), cote: rangDeCoteSchema, x: z.number(), y: z.number().min(0.7), largeurM: z.number().min(0.8).max(3), hauteurM: z.number().min(0.9).max(1.6), teinte: couleurHexSchema,
  }), { type: { label: "type" }, cote: { label: "côté" }, x: { label: "abscisse" }, y: { label: "hauteur du comptoir", neuve: 1 }, largeurM: { label: "largeur", neuve: 1.6 }, hauteurM: { label: "hauteur", neuve: 1.2 }, teinte: { label: "teinte du bois", neuve: '#6a4930', texte: { regime: 'technique' } } })),
  lanterne: variante('Lanterne', nommerChamps(z.strictObject({
    type: z.literal('lanterne'), modele: modeleDeLanterneSchema.optional(), cote: rangDeCoteSchema, x: z.number(), y: z.number(), z: z.number(),
  }), { type: { label: "type" }, modele: { label: "modèle" }, cote: { label: "côté" }, x: { label: "abscisse" }, y: { label: "hauteur de pose", neuve: 2.2 }, z: { label: "profondeur de pose", neuve: 0.1 } })),
  volet: variante('Volet', nommerChamps(z.strictObject({
    type: z.literal('volet'), cote: rangDeCoteSchema.optional(), x: z.number(), y: z.number(), z: z.number(), w: z.number().positive(), h: z.number().positive(),
  }), { type: { label: "type" }, cote: { label: "côté" }, x: { label: "abscisse" }, y: { label: "hauteur de pose", neuve: 1.5 }, z: { label: "profondeur de pose", neuve: 0.06 }, w: { label: "largeur", neuve: 0.45 }, h: { label: "hauteur", neuve: 1.26 } })),
  auvent: variante('Auvent', nommerChamps(z.strictObject({
    type: z.literal('auvent'), cote: rangDeCoteSchema.optional(), x: z.number(), y: z.number(), z: z.number(), w: z.number().positive(), couleur: couleurHexSchema,
  }), { type: { label: "type" }, cote: { label: "côté" }, x: { label: "abscisse" }, y: { label: "hauteur de pose", neuve: 2.75 }, z: { label: "profondeur de pose", neuve: 0.12 }, w: { label: "largeur", neuve: 3.04 }, couleur: { label: "couleur", neuve: '#674131', texte: { regime: 'technique' } } })),
  enseignePeinte: variante('Enseigne peinte', nommerChamps(z.strictObject({
    type: z.literal('enseignePeinte'), cote: rangDeCoteSchema.optional(), x: z.number(), y: z.number(), z: z.number(), w: z.number().positive(), h: z.number().positive(),
    texte: z.string().min(1), couleur: couleurHexSchema, cadre: modeleDeCadreSchema.optional(),
  }), { type: { label: "type" }, cote: { label: "côté" }, x: { label: "abscisse" }, y: { label: "hauteur de pose", neuve: 3.26 }, z: { label: "profondeur de pose", neuve: 0.18 }, w: { label: "largeur", neuve: 1.32 }, h: { label: "hauteur", neuve: 0.54 }, texte: { label: "inscription", neuve: 'À LA FEUILLE D’OR', texte: { regime: "designation" } }, couleur: { label: "couleur", neuve: '#583522', texte: { regime: 'technique' } }, cadre: { label: "cadre" } })),
  enseigneSuspendue: variante('Enseigne suspendue', nommerChamps(z.strictObject({
    type: z.literal('enseigneSuspendue'), cote: rangDeCoteSchema, x: z.number(), y: z.number(), z: z.number(), w: z.number().positive(), h: z.number().positive(),
    image: fichierEnseigneSchema,
    montage: enumNomme({ potence: 'Potence en fer', applique: 'En applique' }).optional(),
  }), { type: { label: "type" }, cote: { label: "côté" }, x: { label: "abscisse" }, y: { label: "bas de l’enseigne", neuve: 3.55 }, z: { label: "écart de l’attache au mur", neuve: 0.72 }, w: { label: "largeur de l’image", neuve: 1.41 }, h: { label: "hauteur", neuve: 0.615 }, image: { label: "fichier WebP ou SVG", neuve: 'chat-de-cuivre.svg', texte: { regime: "technique" } }, montage: { label: "montage" } })),
  banniereMurale: variante('Bannière murale', nommerChamps(z.strictObject({
    type: z.literal('banniereMurale'), cote: rangDeCoteSchema.optional(), ...champsDuDrap,
  }), { type: { label: "type" }, cote: { label: "côté" }, ...libellesDuDrap })),
  partiesDuChantier: variante('Parties du chantier', nommerChamps(z.strictObject({
    type: z.literal('partiesDuChantier'), cote: rangDeCoteSchema.optional(),
    parties: z.array(enumNomme({ etude: 'Étude', accesGauche: 'Accès gauche', accesDroit: 'Accès droit', etageNeuf: 'Étage neuf', echafaudage: 'Échafaudage' })).min(1),
    x: z.number(), longueurM: z.number().positive(),
  }), { type: { label: "type" }, cote: { label: "côté" }, parties: { label: "parties", neuve: ['accesGauche', 'etude', 'accesDroit', 'etageNeuf', 'echafaudage'] }, x: { label: "milieu de la longueur utile" }, longueurM: { label: "longueur utile", neuve: 11.42 } })),
};
type VarianteDAjout = (typeof variantesDAjout)[keyof typeof variantesDAjout];
/** Les types d'ajout `types`, énumérés « a, b ou c » par le refus d'un ajout hors de leur liste. */
const enumererLesTypesDAjout = (types: readonly string[]): string => `${types.slice(0, -1).join(', ')} ou ${types[types.length - 1]}`;
export const ajoutDEmpriseSchema = z.discriminatedUnion('type', Object.values(variantesDAjout) as [VarianteDAjout, ...VarianteDAjout[]], { error: (faute) => `ajout inconnu « ${String((faute.input as { type?: unknown } | undefined)?.type)} » : ${enumererLesTypesDAjout(Object.keys(variantesDAjout))}` });

const NOMS_DES_HABILLAGES: Readonly<Record<HabillageDeMur['type'], string>> = {
  porteDeFacade: 'une porte', portail: 'un portail', fenetre: 'une fenêtre', volet: 'un volet', lanterne: 'une lanterne', auvent: 'un auvent',
  enseignePeinte: 'une enseigne', enseigneSuspendue: 'une enseigne', banniereMurale: 'une bannière', mascaron: 'un mascaron', applique: 'une applique',
  etai: 'un étai', cabane: 'une cabane', oriel: 'un oriel', galerie: 'une galerie', traverse: 'une traverse', passageCouvert: 'un logis sur passage',
  porteDeCharge: 'une porte de charge', guichet: 'un guichet', portique: 'un portique',
};
/** EMPRISE d'une scène : un volume bâti clos, polygonal, qu'on ne parcourt pas (son intérieur est une autre scène). Son
 *  `contour` est en cases, fractionnaire, dans le repère de la scène (case (x, y) centrée sur (x·mpc, y·mpc)) ; son `style`,
 *  le type de bâtiment qui porte sa recette ; sa `graine`, le tirage des variantes de la recette. Les surcharges, absentes
 *  par défaut, prennent les noms de `BuildingMass` (`niveaux`, `pitchDeg` borné par `PENTE_TOIT_DEG`) ; `ridgeDeg` est
 *  l'angle du faîte au repère de la scène, `hauteurDEtageM` la hauteur d'un étage. `pansOuverts`, quand il est posé, dit
 *  les rangs des côtés ouverts du contour (le côté de rang i joint ses sommets i et i + 1), chacun une fois, à la place
 *  de la mitoyenneté dérivée ; `label` et `lieu`, ce que l'emprise figure. `repere`, `batisseur`, `cotesAveugles`,
 *  `devantsLibres` (côtés dont le devant est libre aux rayons de `narrow` et de `bay`), `sansAuvent` et `ajouts` sont
 *  relevés sur le POC ; le bâtisseur lit le repère. */
export const formeDEmprise = nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string().optional(),
  lieu: ref('location').optional(),
  style: typeDeBatimentSchema,
  contour: contourSimpleSchema,
  graine: z.number().int().nonnegative(),
  niveaux: z.number().int().min(1).optional(),
  pitchDeg: penteDeToitSchema.optional(),
  ridgeDeg: z.number().optional(),
  hauteurDEtageM: z.number().positive().optional(),
  pansOuverts: rangsDeCotesSchema.optional(),
  repere: repereDEmpriseSchema.optional(),
  batisseur: batisseurSchema.optional(),
  cotesAveugles: rangsDeCotesSchema.optional(),
  devantsLibres: nommerChamps(z.strictObject({ etroite: rangsDeCotesSchema, baie: rangsDeCotesSchema }), { etroite: { label: "façade étroite" }, baie: { label: "baie" } }).optional(),
  sansAuvent: rangsDeCotesSchema.optional(),
  ajouts: z.array(ajoutDEmpriseSchema).optional(),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, label: { label: "libellé" , texte: { regime: "designation"} }, lieu: { label: "lieu" }, style: { label: "style" , texte: { regime: "technique"} }, contour: { label: "contour" }, graine: { label: "graine" }, niveaux: { label: "niveaux" }, pitchDeg: { label: "pente en degrés" }, ridgeDeg: { label: "angle du faîte en degrés" }, hauteurDEtageM: { label: "hauteur d’étage en mètres" }, pansOuverts: { label: "pans ouverts" }, repere: { label: "repère" }, batisseur: { label: "bâtisseur" }, cotesAveugles: { label: "côtés aveugles" }, devantsLibres: { label: "devants libres" }, sansAuvent: { label: "côtés sans auvent" }, ajouts: { label: "ajouts" } });
const metaDEmprise = metaDesChamps(formeDEmprise, { exigees: true });
export const empriseSchema = formeDEmprise.superRefine((emprise, ctx) => {
  const cotes = emprise.contour.length;
  const { aile, talus } = emprise.batisseur?.type === 'maisonMarchande' ? emprise.batisseur : {};
  const listes: [string, readonly (string | number)[], readonly (number | undefined)[] | undefined][] = [
    ['pan ouvert', ['pansOuverts'], emprise.pansOuverts],
    ['côté aveugle', ['cotesAveugles'], emprise.cotesAveugles],
    ['devant libre de façade étroite', ['devantsLibres', 'etroite'], emprise.devantsLibres?.etroite],
    ['devant libre de baie', ['devantsLibres', 'baie'], emprise.devantsLibres?.baie],
    ['côté sans auvent', ['sansAuvent'], emprise.sansAuvent],
    ['côté ouvert d’aile', ['batisseur', 'aile', 'faces'], aile?.faces],
    ['côté taluté', ['batisseur', 'talus', 'cotes'], talus?.cotes],
    ['côté d’ajout', ['ajouts'], emprise.ajouts?.map((ajout) => ajout.cote)],
  ];
  for (const [nom, chemin, rangs] of listes) {
    (rangs ?? []).forEach((rang, i) => {
      if (rang !== undefined && rang >= cotes) ctx.addIssue({ code: 'custom', path: [...chemin, i], message: `${nom} ${rang} hors du contour, qui a ${cotes} côtés` });
    });
  }
  if (aile && aile.porte >= cotes) ctx.addIssue({ code: 'custom', path: ['batisseur', 'aile', 'porte'], message: `porte d’aile ${aile.porte} hors du contour, qui a ${cotes} côtés` });
  if (talus && emprise.ajouts?.some((a) => a.type === 'porteDeFacade' && talus.cotes.includes(a.cote ?? 0)))
    ctx.addIssue({ code: 'custom', path: ['batisseur', 'talus', 'cotes'], message: 'Un talus ne couvre pas une porte.' });
  const aveugles = new Set(emprise.cotesAveugles);
  const bati = emprise.batisseur;
  if (bati?.type === 'maisonMarchande' && bati.retraitsDeNiveau?.length) {
    const chemin = ['batisseur', 'retraitsDeNiveau'];
    if (bati.visExterieure)
      ctx.addIssue({ code: 'custom', path: chemin, message: 'Les retraits de façade sont incompatibles avec le profil de la tour à vis extérieure.' });
    const paires = new Set<string>();
    bati.retraitsDeNiveau.forEach(({ niveau, cote }, i) => {
      if (niveau >= bati.floors - 1)
        ctx.addIssue({ code: 'custom', path: [...chemin, i, 'niveau'], message: 'Le retrait doit se situer sous le dernier niveau, qui porte la toiture.' });
      if (cote >= cotes)
        ctx.addIssue({ code: 'custom', path: [...chemin, i, 'cote'], message: `Côté ${cote} hors du contour, qui a ${cotes} côtés.` });
      const paire = niveau + ':' + cote;
      if (paires.has(paire))
        ctx.addIssue({ code: 'custom', path: [...chemin, i, 'cote'], message: `Deux retraits sur le côté ${cote} au niveau ${niveau}.` });
      paires.add(paire);
    });
  }
  const courtines = bati?.type === 'maisonMarchande' ? bati.courtines ?? [] : [], passages = courtines.filter((c) => c.passageVoute);
  if (new Set(courtines.map((c) => c.vers)).size < courtines.length)
    ctx.addIssue({ code: 'custom', path: ['batisseur', 'courtines'], message: 'Deux courtines rejoignent la même tour.' });
  if (bati?.type === 'maisonMarchande' && passages.length && (passages.length > 1 || passages[0].coude || bati.tourDeTreuil))
    ctx.addIssue({ code: 'custom', path: ['batisseur', 'courtines'], message: 'Une tour porte un seul passage voûté, sous une courtine droite, et n’est pas une tour de treuil.' });
  if (courtines.some((c) => c.largeurDuPassageM && !c.passageVoute))
    ctx.addIssue({ code: 'custom', path: ['batisseur', 'courtines'], message: 'Seule une courtine à passage voûté dit la largeur de son arche.' });
  if (bati?.type === 'maisonMarchande' && bati.niveauDeRonde !== undefined && bati.niveauDeRonde >= bati.floors)
    ctx.addIssue({ code: 'custom', path: ['batisseur', 'niveauDeRonde'], message: 'Le chemin de ronde doit rejoindre un étage existant.' });
  if (bati?.type === 'maisonMarchande' && passages.length && (bati.niveauDeRonde ?? bati.floors - 1) * bati.story <= 6.85)
    ctx.addIssue({ code: 'custom', path: ['batisseur', 'courtines'], message: 'Le chemin de ronde doit être à plus de 6,85 m du sol pour couvrir un passage voûté.' });
  if (bati?.type === 'maisonMarchande' && bati.soubassementM !== undefined && (!bati.ossatureBois || bati.soubassementM > bati.h))
    ctx.addIssue({ code: 'custom', path: ['batisseur', 'soubassementM'], message: 'Le soubassement en pierre exige une ossature en bois et ne peut dépasser la hauteur du mur.' });
  if (bati?.type === 'maisonMarchande' && bati.motifDOssature && !bati.ossatureBois)
    ctx.addIssue({ code: 'custom', path: ['batisseur', 'motifDOssature'], message: 'Le motif de l’ossature exige une ossature en bois.' });
  if (bati?.type === 'maisonMarchande' && bati.mursDeNiveau) {
    const chemin = ['batisseur', 'mursDeNiveau'];
    bati.mursDeNiveau.forEach(({ niveau }, i, murs) => {
      if (niveau >= bati.floors) ctx.addIssue({ code: 'custom', path: [...chemin, i, 'niveau'], message: `Le niveau ${niveau} dépasse les ${bati.floors} niveaux de la maison.` });
      if (murs.findIndex((m) => m.niveau === niveau) < i) ctx.addIssue({ code: 'custom', path: [...chemin, i, 'niveau'], message: `Le niveau ${niveau} a déjà ses murs.` });
    });
  }
  if (bati?.type === 'maisonMarchande') bati.toitsDeRetrait?.forEach(({ niveau, hauteurM }, i, toits) => {
    const refuser = (message: string) => ctx.addIssue({ code: 'custom', path: ['batisseur', 'toitsDeRetrait', i], message });
    if (niveau >= bati.floors - 1 || (niveau + 1) * bati.story + hauteurM > bati.h) refuser('Le toit d’un décrochement s’appuie au mur d’un niveau supérieur.');
    if (toits.findIndex((t) => t.niveau === niveau) < i) refuser(`Le niveau ${niveau} a déjà son toit.`);
  });
  if (bati?.type === 'maisonMarchande' && bati.lucarnes && bati.sansFenetres)
    ctx.addIssue({ code: 'custom', path: ['batisseur', 'lucarnes'], message: 'Une maison sans fenêtres ne porte pas de lucarnes imposées.' });
  if (bati?.type === 'maisonMarchande' && bati.charpente && bati.rise === 0)
    ctx.addIssue({ code: 'custom', path: ['batisseur', 'charpente'], message: 'Une terrasse n’a pas de charpente à montrer.' });
  if (bati?.type === 'maisonMarchande' && bati.visExterieure) {
    const { niveau, cote, toursComplets } = bati.visExterieure;
    const refuser = (message: string) => ctx.addIssue({ code: 'custom', path: ['batisseur', 'visExterieure'], message });
    if (cote >= cotes || aveugles.has(cote)) refuser('Le palier doit rejoindre un côté existant et non aveugle.');
    const sens = Math.sign(aireOrientee(emprise.contour));
    if (emprise.contour.some((a, i, c) => sens * aireOrientee([a, c[(i + 1) % cotes], c[(i + 2) % cotes]]) < -1e-8))
      refuser('La vis extérieure exige un contour de tour convexe.');
    if (niveau >= bati.floors || bati.h < (bati.floors - 1) * bati.story + 2.35 || bati.story < 2.35)
      refuser('Le palier doit desservir un étage avec au moins 2,35 m de hauteur libre.');
    if (toursComplets * 2.55 > niveau * bati.story) refuser('Les tours de la vis se chevauchent en hauteur.');
    if (bati.aile || bati.gabarit || bati.ossatureBois || bati.tourelles?.length || bati.cheminee || !bati.sansFenetres
      || (bati.genre !== 'roc' && bati.genre !== 'bastion') || !bati.toit)
      refuser('La vis extérieure exige une tour en pierre sans fenêtre ni cheminée, avec un toit tracé.');
    if (emprise.ajouts?.some((p) => p.type === 'porteDeFacade' ? encombrementDePorte(p).haut > bati.story : p.type !== 'porteDeCharge' && !(p.type === 'applique' && p.modele === 'levage')))
      refuser('La tour ne porte que des portes comprises dans le rez-de-chaussée, des portes de charge et des potences de levage.');
  }
  if (bati?.type === 'maisonMarchande') {
    const poses = (emprise.ajouts ?? []).flatMap((a, i) => estHabillageDeMur(a) ? [{ a, i }] : []);
    poses.forEach(({ a, i }, k) => {
      for (const { a: b, i: rang } of poses.slice(0, k)) if (seRecouvrent(a, b, bati))
        ctx.addIssue({ code: 'custom', path: ['ajouts', i], message: `L’ajout ${i} (${NOMS_DES_HABILLAGES[a.type]}) recouvre l’ajout ${rang} (${NOMS_DES_HABILLAGES[b.type]}) sur le côté ${a.cote}.` });
    });
  }
  const chantierDuCote = new Map<number, number>(), ajoutDeLaPartie = new Map<string, number>();
  (emprise.ajouts ?? []).forEach((ajout, i) => {
    if (ajout.type === 'boite' && ajout.acces) {
      const { niveau, largeurM, hauteurM } = ajout.acces;
      const refuser = (message: string) => ctx.addIssue({ code: 'custom', path: ['ajouts', i, 'acces'], message });
      if (bati?.type !== 'maisonMarchande' || bati.aile || bati.gabarit || ajout.cote === undefined) {
        refuser('Le balcon exige un pan de maison marchande qui reçoit les dalles de façade.');
        return;
      }
      const sol = niveau * bati.story, plafond = niveau === bati.floors - 1 ? bati.h : Math.min(bati.h, sol + bati.story);
      if (niveau >= bati.floors || sol + hauteurM > plafond + 1e-8)
        refuser('La baie du balcon doit tenir entre le plancher d’un étage et son plafond.');
      if (Math.abs(ajout.y + ajout.h / 2 - sol) > 0.05 + 1e-8)
        refuser('Le dessus de la dalle doit affleurer le plancher à 5 cm près.');
      const avance = ajout.z * Math.sign(aireOrientee(emprise.contour));
      if (avance > ajout.d / 2 || avance + ajout.d / 2 < 1.21 || ajout.w < largeurM)
        refuser('La dalle doit toucher le mur, dépasser de 1,21 m au moins et couvrir toute la largeur de la baie.');
    }
    if (ajout.type === 'passerelle') {
      const refuser = (message: string) => ctx.addIssue({ code: 'custom', path: ['ajouts', i, 'niveau'], message });
      if (bati?.type !== 'maisonMarchande' || bati.aile || bati.gabarit) refuser('La passerelle exige un pan de maison marchande.');
      else if (!ajout.niveau && !ajout.sureleveM) refuser('Une passerelle du rez-de-chaussée est surélevée.');
      else if (ajout.niveau >= bati.floors || (ajout.sureleveM ?? 0) + porteDePasserelle(ajout).hauteurM > (ajout.niveau === bati.floors - 1 ? bati.h - ajout.niveau * bati.story : bati.story))
        refuser('La porte de la passerelle doit tenir entre le plancher d’un étage et son plafond.');
      else if (ajout.matiere && !ajout.palier) refuser('Un perron de pierre est un palier.');
      else if (ajout.matiere && ajout.portee < 2) refuser('Un perron de pierre avance de 2 m au moins, la largeur de son escalier.');
    }
    if (estUneGueriteDeMur(ajout) && bati?.type === 'maisonMarchande') {
      const { pied, tete } = corpsDEchauguette(ajout), sol = niveauDeLaGuerite(ajout, bati.story) * bati.story;
      if (Math.abs(pied - sol) > 0.05 + 1e-8 || tete < sol + PORTE_D_ECHAUGUETTE.hauteurM || sol + PORTE_D_ECHAUGUETTE.hauteurM > bati.h)
        ctx.addIssue({ code: 'custom', path: ['ajouts', i, 'y'], message: 'Le plancher de l’échauguette ou de la tourelle doit affleurer celui d’un étage à 5 cm près, sous un mur où sa porte tient.' });
    }
    if (ajout.type === 'oriel') {
      const etages = bati?.type === 'maisonMarchande' ? corpsDeLOriel(ajout, bati).etages : [];
      if (bati?.type !== 'maisonMarchande' || ajout.niveau + ajout.niveaux > bati.floors || etages.some(({ sol, plafond }) => plafond - sol < baieDeLOriel(ajout).hauteurM + 0.2))
        ctx.addIssue({ code: 'custom', path: ['ajouts', i, 'niveaux'], message: 'L’oriel tient sur les étages de sa maison, chacun assez haut pour sa baie sous sa coiffe.' });
    }
    if (ajout.type === 'galerie' && (bati?.type !== 'maisonMarchande' || ajout.niveau + ajout.niveaux > bati.floors || etagesDeLaGalerie(ajout, bati).some(({ bas, haut }) => haut - bas < APPUI_DE_GALERIE_M + 0.8)))
      ctx.addIssue({ code: 'custom', path: ['ajouts', i, 'niveaux'], message: 'La galerie s’ouvre sur les niveaux de sa maison, chacun assez haut pour qu’on y voie par-dessus son garde-corps.' });
    if (ajout.type === 'cabane') {
      const niveau = bati?.type === 'maisonMarchande' ? niveauDeLaCabane(ajout, bati.story) : 0;
      if (bati?.type !== 'maisonMarchande' || niveau < 1 || niveau >= bati.floors || Math.abs(ajout.y - niveau * bati.story) > ECART_DE_CABANE_M + 1e-8)
        ctx.addIssue({ code: 'custom', path: ['ajouts', i, 'y'], message: 'Le plancher de la cabane doit affleurer celui d’un étage de sa maison à 15 cm près.' });
    }
    if ((ajout.type === 'fenetre' || ajout.type === 'mascaron' || ajout.type === 'lanterne' || ajout.type === 'portail' || ajout.type === 'enseigneSuspendue') && emprise.batisseur?.type !== 'maisonMarchande') {
      ctx.addIssue({ code: 'custom', path: ['ajouts', i], message: `L’ajout ${i} (${ajout.type === 'fenetre' ? 'fenêtre' : ajout.type}) exige une maison marchande.` });
      return;
    }
    if (emprise.batisseur?.type === 'maisonMarchande') {
      if (ajout.type === 'mascaron') {
        if (emprise.batisseur.aile || emprise.batisseur.gabarit)
          ctx.addIssue({ code: 'custom', path: ['ajouts', i], message: 'Un mascaron exige une façade du bâtiment principal.' });
        if (ajout.y - ajout.h / 2 < -1e-8 || ajout.y + ajout.h / 2 > emprise.batisseur.h + 1e-8)
          ctx.addIssue({ code: 'custom', path: ['ajouts', i, 'y'], message: 'Le mascaron doit tenir entre le sol et le haut du mur.' });
      }
      if (emprise.batisseur.sansFenetres && (ajout.type === 'fenetre' || ajout.type === 'volet'))
        ctx.addIssue({ code: 'custom', path: ['ajouts', i], message: 'Une maison sans fenêtres ne peut recevoir ni fenêtre ni volet.' });
      if (ajout.type === 'portail' && ajout.hauteurM > emprise.batisseur.h)
        ctx.addIssue({ code: 'custom', path: ['ajouts', i, 'hauteurM'], message: 'Le portail dépasse la hauteur du mur.' });
    }
    if (ajout.type === 'porteDeFacade' && ajout.modele === 'cintree' && ajout.hauteurM <= ajout.largeurM / 2)
      ctx.addIssue({ code: 'custom', path: ['ajouts', i, 'hauteurM'], message: 'La hauteur d’une porte à arc de pierre doit dépasser la moitié de sa largeur.' });
    if (ajout.type === 'fenetre' && ajout.vitrail === 'lancette' && ajout.h <= ajout.w)
      ctx.addIssue({ code: 'custom', path: ['ajouts', i, 'h'], message: 'Une lancette de verre peint est plus haute que large.' });
    if (ajout.type === 'fenetre' && ajout.cintree && ajout.h <= ajout.w / 2) {
      ctx.addIssue({ code: 'custom', path: ['ajouts', i, 'h'], message: 'La hauteur d’une fenêtre cintrée doit dépasser la moitié de sa largeur.' });
    }
    if (ajout.cote === undefined) {
      if (emprise.batisseur?.type === 'maisonMarchande') ctx.addIssue({ code: 'custom', path: ['ajouts', i], message: `ajout ${i} (${ajout.type}) sans côté : une maison marchande pose ses ajouts au repère d’un côté` });
    } else if (aveugles.has(ajout.cote)) ctx.addIssue({ code: 'custom', path: ['ajouts', i, 'cote'], message: `ajout ${i} (${ajout.type}) au côté aveugle ${ajout.cote}` });
    if (ajout.type !== 'partiesDuChantier') return;
    if (ajout.cote !== undefined) {
      const autre = chantierDuCote.get(ajout.cote);
      if (autre === undefined) chantierDuCote.set(ajout.cote, i);
      else ctx.addIssue({ code: 'custom', path: ['ajouts', i, 'cote'], message: `parties du chantier ${i} au côté ${ajout.cote}, déjà garni par l’ajout ${autre}` });
    }
    ajout.parties.forEach((partie, k) => {
      const autre = ajoutDeLaPartie.get(partie);
      if (autre === undefined) ajoutDeLaPartie.set(partie, i);
      else ctx.addIssue({ code: 'custom', path: ['ajouts', i, 'parties', k], message: `partie ${partie} nommée deux fois, ${autre === i ? `dans l’ajout ${i}` : `aux ajouts ${autre} et ${i}`}` });
    });
  });
  if (emprise.batisseur?.type === 'maisonMarchande' && emprise.batisseur.rise === 0) {
    const { couronne, toit, lucarnes, cheminee } = emprise.batisseur;
    if (couronne !== 'parapet' && couronne !== 'machicoulis') ctx.addIssue({ code: 'custom', path: ['batisseur', 'couronne'], message: 'Une terrasse se borde d’un parapet ou de créneaux sur mâchicoulis.' });
    if (toit || lucarnes || cheminee) ctx.addIssue({ code: 'custom', path: ['batisseur', 'rise'], message: 'Une terrasse ne porte ni pans de toit, ni lucarnes, ni cheminée.' });
  }
  if (emprise.batisseur?.type === 'maisonMarchande' && emprise.batisseur.toit) {
    const { toit, rise } = emprise.batisseur;
    if (!toit.pans.some((pan) => pan.sommets.some((s) => s.t === 1))) ctx.addIssue({ code: 'custom', path: ['batisseur', 'toit', 'pans'], message: 'toit sans sommet au faîte (t = 1)' });
    toit.pans.forEach((pan, i) => {
      const plan = planDuPan(pan.sommets);
      if (!plan) return ctx.addIssue({ code: 'custom', path: ['batisseur', 'toit', 'pans', i], message: `pan ${i} sans aire au sol : ses sommets sont confondus ou alignés au plan` });
      const ecart = ecartAuPlan(pan.sommets, plan, rise);
      if (ecart > 1e-6) ctx.addIssue({ code: 'custom', path: ['batisseur', 'toit', 'pans', i], message: `pan ${i} non plan : un sommet s'écarte de ${ecart} m du plan des autres` });
    });
  }
  if (bati?.type === 'cloture') {
    if (bati.osier && (!bati.bois || bati.nature !== 'mur')) ctx.addIssue({ code: 'custom', path: ['batisseur', 'osier'], message: 'Une claie d’osier est un pan de palissade en bois.' });
    if (bati.bois) {
      if (bati.nature === 'muret')
        ctx.addIssue({ code: 'custom', path: ['batisseur', 'nature'], message: 'Une palissade en bois se compose de murs et de piliers.' });
      const points = emprise.contour;
      const sens = Math.sign(aireOrientee(points));
      if (points.length !== 4 || points.some((p, i) => sens * aireOrientee([p, points[(i + 1) % 4], points[(i + 2) % 4]]) <= 1e-8)) {
        ctx.addIssue({ code: 'custom', path: ['contour'], message: 'Une palissade exige un quadrilatère convexe sans angle plat.' });
      } else if (bati.nature === 'mur') {
        const longueurs = points.map((p, i) => Math.hypot(p.x - points[(i + 1) % 4].x, p.y - points[(i + 1) % 4].y));
        const [a, b, c, d] = longueurs;
        if (Math.min(a, c) <= Math.max(b, d) && Math.min(b, d) <= Math.max(a, c))
          ctx.addIssue({ code: 'custom', path: ['contour'], message: 'Un pan de palissade doit avoir deux côtés courts opposés.' });
      }
    }
    if (bati.creneaux && (bati.nature !== 'mur' || bati.bois))
      ctx.addIssue({ code: 'custom', path: ['batisseur', 'creneaux'], message: 'Seul un mur de pierre porte des créneaux.' });
    if (bati.portailVers && (bati.nature !== 'pilierDeCloture' || bati.portailVers.pilier === emprise.id))
      ctx.addIssue({ code: 'custom', path: ['batisseur', 'portailVers'], message: 'Le portail doit relier deux piliers distincts.' });
    if ((bati.couronnement || bati.blason) && (bati.nature !== 'pilierDeCloture' || bati.bois))
      ctx.addIssue({ code: 'custom', path: ['batisseur', bati.couronnement ? 'couronnement' : 'blason'], message: 'Seul un pilier de pierre porte un couronnement ou un écu.' });
    if (emprise.ajouts?.length) ctx.addIssue({ code: 'custom', path: ['ajouts'], message: 'Une clôture ne reçoit pas d’ajouts de façade.' });
  } else if (bati && !emprise.repere) ctx.addIssue({ code: 'custom', path: ['repere'], message: `repère absent : le bâtisseur « ${bati.type} » le lit` });
});

/** Les valeurs de maison d'un modèle, toutes exigées. */
export const valeursDuModeleSchema = nommerChamps(z.strictObject(champsDesValeursDeMaison), libellesDesValeursDeMaison);
/** Les valeurs de maison qu'une déclinaison change. */
const valeursDeDeclinaisonSchema = nommerChamps(valeursDuModeleSchema.partial(), libellesDesValeursDeMaison);

const { toit, tourelles, visExterieure, retraitsDeNiveau, fenetresManuelles, aile } = champsDuContour;
const batisseurDePieceSchema = nommerChamps(z.strictObject({ toit, tourelles, visExterieure, retraitsDeNiveau, fenetresManuelles, aile }), {
  toit: libellesDuContour.toit,
  tourelles: libellesDuContour.tourelles,
  visExterieure: libellesDuContour.visExterieure,
  retraitsDeNiveau: libellesDuContour.retraitsDeNiveau,
  fenetresManuelles: libellesDuContour.fenetresManuelles,
  aile: libellesDuContour.aile,
});

type TypeDAjout = keyof typeof variantesDAjout;
/** Chaque type d'ajout, admis ou non dans une pièce d'exemplaire : une enseigne appartient à un établissement, pas au
 *  modèle. Un type d'ajout neuf ne compile pas tant qu'il n'est pas rangé ici. */
const admisDansUnePiece = {
  boite: true,
  abri: true, portique: true,
  porte: true,
  portail: true,
  fenetre: true,
  mascaron: true,
  applique: true,
  etai: true,
  cabane: true,
  oriel: true,
  galerie: true,
  traverse: true,
  passageCouvert: false,
  passerelle: false,
  echafaudage: true,
  porteDeCharge: true,
  guichet: true,
  lanterne: true,
  volet: true,
  auvent: true,
  enseignePeinte: false,
  enseigneSuspendue: false,
  banniereMurale: true,
  partiesDuChantier: true,
} as const satisfies Record<TypeDAjout, boolean>;
type TypeDAjoutDePiece = { [T in TypeDAjout]: (typeof admisDansUnePiece)[T] extends true ? T : never }[TypeDAjout];
const typesDAjoutDePiece = (Object.keys(variantesDAjout) as TypeDAjout[]).filter((type): type is TypeDAjoutDePiece => admisDansUnePiece[type]);
type VarianteDAjoutDePiece = (typeof variantesDAjout)[TypeDAjoutDePiece];
const ajoutDePieceSchema = z.discriminatedUnion('type', typesDAjoutDePiece.map((type) => variantesDAjout[type]) as [VarianteDAjoutDePiece, ...VarianteDAjoutDePiece[]], {
  error: (faute) => `ajout « ${String((faute.input as { type?: unknown } | undefined)?.type)} » hors d’une pièce d’exemplaire : ${enumererLesTypesDAjout(typesDAjoutDePiece)}`,
});

/** Une clé ajoutée à l'emprise entre dans la pièce par cet `omit` ; la table des libellés, clé par clé, ne compile
 *  alors plus tant qu'elle n'y est pas nommée ou retirée ici. */
export const pieceDExemplaireSchema = nommerChamps(
  z.strictObject({
    ...formeDEmprise.omit({ id: true, label: true, lieu: true, style: true, graine: true, batisseur: true }).shape,
    repere: repereDEmpriseSchema,
    batisseur: batisseurDePieceSchema,
    ajouts: z.array(ajoutDePieceSchema).optional(),
  }),
  {
    contour: metaDEmprise.contour,
    niveaux: metaDEmprise.niveaux,
    pitchDeg: metaDEmprise.pitchDeg,
    ridgeDeg: metaDEmprise.ridgeDeg,
    hauteurDEtageM: metaDEmprise.hauteurDEtageM,
    pansOuverts: metaDEmprise.pansOuverts,
    repere: metaDEmprise.repere,
    batisseur: metaDEmprise.batisseur,
    cotesAveugles: metaDEmprise.cotesAveugles,
    devantsLibres: metaDEmprise.devantsLibres,
    sansAuvent: metaDEmprise.sansAuvent,
    ajouts: metaDEmprise.ajouts,
  },
);
export type PieceDExemplaire = z.infer<typeof pieceDExemplaireSchema>;

/** La façade désigne une pièce et un côté qui existent, comme les rangs de côtés d'une emprise. */
export const exemplaireSchema = nommerChamps(z.strictObject({
  pieces: z.array(pieceDExemplaireSchema).min(1),
  facade: nommerChamps(z.strictObject({ piece: z.number().int().nonnegative(), cote: rangDeCoteSchema }), {
    piece: { label: 'rang de la pièce' },
    cote: { label: 'côté' },
  }),
}).superRefine(({ pieces, facade }, ctx) => {
  const piece = pieces[facade.piece];
  if (!piece)
    ctx.addIssue({ code: 'custom', path: ['facade', 'piece'], message: `pièce de façade ${facade.piece} hors de l’exemplaire, qui a ${pieces.length} pièces` });
  else if (facade.cote >= piece.contour.length)
    ctx.addIssue({ code: 'custom', path: ['facade', 'cote'], message: `côté de façade ${facade.cote} hors du contour, qui a ${piece.contour.length} côtés` });
}), { pieces: { label: 'pièces' }, facade: { label: 'façade' } });
export type Exemplaire = z.infer<typeof exemplaireSchema>;

/** Une variante locale d'un modèle : ce qu'elle change, le reste venant du modèle. */
export const declinaisonDeModeleSchema = nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  source: sourceRefSchema,
  valeurs: valeursDeDeclinaisonSchema,
  fonction: ref('building').optional(),
  exemplaire: exemplaireSchema.optional(),
}), {
  id: { label: 'identifiant', texte: { regime: 'technique' } },
  label: { label: 'libellé', texte: { regime: 'designation' } },
  source: { label: 'source' },
  valeurs: { label: 'valeurs' },
  fonction: { label: 'fonction', hint: 'Absente, celle du modèle' },
  exemplaire: { label: 'exemplaire', hint: 'Absent, celui du modèle' },
});
