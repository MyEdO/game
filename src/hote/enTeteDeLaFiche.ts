/** L’en-tête de la fiche : profil, état, carrière et progression. */
import {
  advancementLabel,
  argentEnMots,
  autresCarrieres,
  buildAdvancementView,
  catalogueDu,
  changementVers,
  composantsOfferts,
  conditionsDuNiveau,
  libelleDeLaCondition,
  codexLookupById,
  conditionLabel,
  DESIGNATIONS,
  entreeDuCritiqueDeNavire,
  estRafistole,
  offresDesGestesOfferts,
  membreParId,
  meneurDuMonde,
  modeleDe,
  niveauSuivant,
  nomEnVue,
  acteursEnJeu,
  chanceDisponible,
  porteurParId,
  offresDeCarac,
  offresDeCompetence,
  offresDeSort,
  offresDeTalent,
  penaliteDeMainSecondaire,
  montantAffiche,
  placeDuHeros,
  porteurDeLaFiche,
  renvoyable,
  rangsDeLaBande,
  sansCommandement,
  refKey,
  refusDeDesignerLeMeneur,
  refusDeNommer,
  refusDeRevoquer,
  humanizeOp,
  isVehicle,
  humanizeRefus,
  ligneDuHeros,
  type Catalogue,
  type CodexRow,
  type CatalogueDeLaPartie,
  type ChampDeReserve,
  type Combatant,
  type RangDuMembre,
  type FicheDuPorteur,
  type GesteFermable,
  type Jeu,
  type Renvoyable,
  type OffreDeTalent,
  designationsOffertes,
  niveauxDeLaCarriere,
  mauxDe,
} from '../noyau/index';
import { bibliothequeDe, entreeDe } from '../data/schemas/catalogue/catalogue';
import { careerLabelFor, refLabel } from '../data/schemas/catalogue/libelles';
import { NOM_DE_VERBE } from './verbes.generated';
import { renvoiDe, terme, termeDuCodex } from './ficheDePnj';
import { t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import { valeurOuTiret } from '../lib/valeurOuTiret';
import { RESERVES } from './journal';
import {
  avecCout,
  boutonDeGeste,
  choix,
  entite,
  formulaireDuNoyau,
  jauge,
  ligne,
  puce,
  puceDeBourse,
  type Bouton,
  type Choix,
  type Element,
  type Entite,
  type FicheOuverte,
  type Icone,
  type Puce,
  puceDuPret,
} from './elements';

/** Le bouton d'un geste de la fiche : il montre `fiche` (`null` : la ferme), pressé quand il la montre déjà. */
export const boutonDeFiche = (id: string, libelle: string, fiche: FicheOuverte | null, presse: boolean): Bouton => ({
  type: 'bouton', id, libelle, jeu: { fiche }, presse, focus: false, detail: null, touche: null, refus: null,
});

/** Le bouton qui ouvre le Compendium sur l'entrée que désigne `r`, s'il en désigne une : celui d'une entité (une arme,
 *  une possession, la chose ouverte au volet), qui la nomme déjà. */
export const boutonDuRenvoi = (r: Renvoyable): Bouton[] => {
  const jeu = renvoiDe(r);
  return jeu ? [{ type: 'bouton', id: 'renvoi', libelle: t('ecran.fiche.compendium'), jeu, presse: false, focus: false, detail: null, touche: null, refus: null }] : [];
};

/** Ce qui ouvre une chose de la fiche au volet (`fiche.objet`) : la puce `p`, son `volet` bâti à la demande, sous
 *  l'id `objet` (celui de la puce sans lui). */
export type Ouvrir = (p: Puce, volet: () => Entite, objet?: string) => Puce;

/** L'ouverture des choses de la fiche `ouverte` : chaque chose ouvrable y inscrit son volet (`volets`) ; pressée, sa
 *  puce ouvre la fiche sur elle (`{ fiche }` portant son `objet`) ; l'ouverte, au ton `reussite`, la referme. */
export function ouverture(ouverte: FicheOuverte): { ouvrir: Ouvrir; volets: Map<string, () => Entite> } {
  const volets = new Map<string, () => Entite>();
  return {
    volets,
    ouvrir: (p, volet, objet = p.id) => {
      volets.set(objet, volet);
      const choisie = ouverte.objet === objet;
      return { ...p, ton: choisie ? 'reussite' : p.ton, jeu: { fiche: { porteur: ouverte.porteur, ...(choisie ? {} : { objet }) } } };
    },
  };
}

/** Le dessin d'une chose de règle ouverte au volet (Compétence, Talent, Trait, Caractéristique, État, carrière), d'un
 *  sort ou d'une prière, d'une localisation. */
export const ICONE_DE_REGLE = 'interface/etoile';
export const ICONE_DE_SORT = 'navigation/compendium';
export const ICONE_DE_LOCALISATION = 'objet/armure';

/** Le volet de la chose `id` que nomme `r` sous le catalogue `cat` : sa page, son dessin `icone`, ce qu'elle est
 *  (`sous`, la nature de son terme au Compendium sans lui), ses `faits` (`fait/<k>`), le texte du livre, ou `texte` à sa place, et sa
 *  `source` (`termeDuCodex`), puis ses `parts` (les listes à choisir) ; ses `gestes`, puis son renvoi au Compendium
 *  (`boutonDuRenvoi`). */
export function voletDuTerme(id: string, r: Renvoyable, icone: string, cat: Catalogue, o: { sous?: string; texte?: string; faits?: [string, string | null][]; gestes?: Element[]; parts?: Element[] } = {}): Entite {
  const lu = termeDuCodex(r.renvoi, cat);
  const sous = o.sous ?? lu?.nature;
  const texte = o.texte ?? lu?.texte;
  return {
    ...entite(id, r.libelle, [...(o.gestes ?? []), ...boutonDuRenvoi(r)]),
    page: entite(id, r.libelle, [
      iconeDe(icone),
      ...(sous ? [ligne('sous', sous)] : []),
      ...(o.faits ?? []).map(([libelle, valeur], k) => puce(`fait/${k}`, libelle, valeur)),
      ...(texte ? [ligne('texte', texte)] : []),
      ...(lu?.source ? [ligne('source', lu.source)] : []),
      ...(o.parts ?? []),
    ]),
  };
}

/** Ce que le porteur d'avancement `id` (`IdDePorteurDAvancement` : un membre de la compagnie du groupe, sa bête née en
 *  Personnage) peut acheter, lu de sa vue
 *  d'avancement (`buildAdvancementView`) : ses Caractéristiques (`offresDeCarac`), ses Compétences
 *  (`offresDeCompetence`) et ses Talents (`offresDeTalent`) par id et Spécialisation (`refKey`), ce qu'il a déjà et
 *  qu'un emplacement à choix peut tenir (`designationsOffertes`), ses sorts (`offresDeSort`) et les composants des
 *  siens (`composantsOfferts`), ce que son niveau demande encore (`conditionsDuNiveau`), le niveau suivant de sa
 *  carrière (`niveauSuivant`), les autres carrières par Classe (`autresCarrieres`), le pas de son modèle ; `null` pour
 *  un autre porteur. */
export function achatsDuHeros(etat: Jeu & Partial<CatalogueDeLaPartie>, id: string) {
  const heros = DESIGNATIONS.IdDePorteurDAvancement.lire(etat).includes(id) ? porteurDeLaFiche(etat, id) : undefined;
  if (!heros) return null;
  const vue = buildAdvancementView(etat, heros);
  const parRef = <T extends { ref: { id: string; spec?: string } }>(offres: readonly T[]) => new Map(offres.map((o) => [refKey(o.ref.id, o.ref.spec), o]));
  return {
    heros, vue, suivant: niveauSuivant(vue), conditions: conditionsDuNiveau(heros, vue, catalogueDu(etat)), pas: modeleDe(heros).pas,
    caracs: new Map(offresDeCarac(vue).map((o) => [o.id, o])),
    competences: parRef(offresDeCompetence(vue)),
    talents: parRef(offresDeTalent(vue)),
    designations: designationsOffertes(vue, heros.id),
    sorts: offresDeSort(etat, heros),
    composants: new Map(composantsOfferts(heros, catalogueDu(etat)).map((o) => [o.id, o])),
    classes: autresCarrieres(etat, heros, vue),
  };
}
export type AchatsDuHeros = NonNullable<ReturnType<typeof achatsDuHeros>>;

/** Une offre de la vue d'avancement : son geste, son coût en PX (`null` : non chiffré), son refus. */
export type Offre = GesteFermable & { cout: number | null };
/** Une offre à apprendre : d'un Talent, les niveaux que le héros en possède (`possede`) et son Maxi atteint (`auMaxi`). */
export type OffreDApprendre = Offre & Partial<Pick<OffreDeTalent, 'possede' | 'auMaxi'>>;
/** Le geste `id` qui achète l'offre `o` au bout de sa ligne : `libelle`, ce qu'elle coûte au détail, refusé avec sa
 *  raison. */
export const achatSurLaLigne = (libelle: string, o: Offre, cat: Catalogue): Bouton =>
  ({ ...boutonDeGeste('acheter', libelle, o.geste, humanizeRefus(o.refus, cat)), detail: o.cout === null ? null : t('ecran.px', { px: o.cout }) });
/** Le geste `id` qui achète l'offre `o` au volet : `libelle` dit avec ce qu'elle coûte (`avecCout`), refusé avec sa
 *  raison. */
export const achatAuVolet = (id: string, libelle: string, o: Offre, cat: Catalogue): Bouton =>
  boutonDeGeste(id, avecCout(libelle, o.cout === null ? null : { px: o.cout }), o.geste, humanizeRefus(o.refus, cat));

/** Des Augmentations `n` comme la feuille de l'édition de pas `pas` les écrit (leur nombre au pas de 1, ce qu'elles
 *  ajoutent sinon), `null` sans Augmentation. LDB 07 l.47 ; CRB 015 l.7 */
export const augmentationsEcrites = (n: number, pas: number): string | null => (n === 0 ? null : pas === 1 ? String(n) : `+${n}`);

/** Un nombre d'exemplaires, dit quand il y en a plusieurs. */
export const nombre = (n: number): string | null => (n > 1 ? t('ecran.fiche.nombre', { nombre: n }) : null);

/** Où se tient un corps hors du sol, à `altitude` pieds : en vol, ou sous la surface. DPG 30 l.115 */
export const libelleDAltitude = (altitude: number) => (altitude > 0 ? t('ecran.enVol', { altitude }) : t('ecran.enPlongee', { profondeur: -altitude }));

/** Chaque État de `c` en puce, en `alerte`, à son dessin au catalogue `cat` s'il en a un, qui ouvre le Compendium sur lui
 *  (`terme`) ; d'une coque (`isVehicle`), sa hauteur en vol, puis chacun de ses Critiques à son emplacement, une puce par
 *  rangée, sa valeur au nombre de fois qu'il l'a frappée. EER 014 l.45-103 ; MDG 70 l.5-51 */
export function etatsEnPuces(c: Pick<Combatant, 'conditions' | 'bodyShape' | 'altitude' | 'critEntriesSuffered'>, cat: Catalogue): Puce[] {
  const etats = c.conditions.map((e) => {
    const libelle = conditionLabel(e.id);
    const icone = entreeDe('etats', e.id, cat)?.icon;
    return terme({ ...puce(`etat/${e.id}`, libelle, String(e.value), null, 'alerte'), ...(icone ? { icone } : {}) }, renvoyable('etats', e.id, libelle, cat), cat);
  });
  if (!isVehicle(c)) return etats;
  const critiques = (c.critEntriesSuffered ?? []).map((cle) => ({ ...entreeDuCritiqueDeNavire(cle, cat), rafistole: estRafistole(cle) }));
  const memeCritique = (a: (typeof critiques)[number], b: (typeof critiques)[number]) => a.entree.id === b.entree.id && a.rafistole === b.rafistole;
  return [
    ...etats,
    ...(c.altitude ? [{ ...puce('etat/altitude', libelleDAltitude(c.altitude), null), icone: c.altitude > 0 ? 'nautique/vent' : 'voyage/vague' }] : []),
    ...critiques.filter((c, i) => critiques.findIndex((x) => memeCritique(x, c)) === i).map((c) => {
      const { entree, localisation, rafistole } = c;
      const critique = t('shipCrit.line', { loc: refLabel('localisationsDeCoque', { id: localisation }, undefined, cat), label: entree.label });
      const libelle = rafistole ? t('shipCrit.rafistole', { critique }) : critique;
      return terme({ ...puce(`etat/critique/${entree.id}${rafistole ? '/rafistole' : ''}`, libelle, String(critiques.filter((x) => memeCritique(x, c)).length), null, rafistole ? 'neutre' : 'alerte'), icone: 'journal/critique' }, renvoyable('rangeesDeCritiqueDeCoque', entree.id, libelle, cat), cat);
    }),
  ];
}

/** Les réserves de Points de `c`, une puce par champ (`reserve/<champ>`, `RESERVES`), sans double, celles qu'il a : sur
 *  un Test (`test`), la Chance et les champs que son modèle lit pour la Résilience et la Détermination ; sur sa fiche, le
 *  Destin en tête ; `commune`, la Chance dont il dispose, réserve commune comprise (`chanceDisponible`), dite quand elle
 *  passe la sienne. LDB 48 l.157 ; LDB 17 l.23-24, l.29-32, l.57-68 ; CRB 025 l.30-32 ; CRB 116 l.35 */
export function reservesDuPorteur(c: Pick<Combatant, 'progression' | ChampDeReserve>, sur: 'test' | 'fiche', commune = 0): Puce[] {
  const { resilience, determination } = modeleDe(c).reserves;
  const champs = new Set<ChampDeReserve>([...(sur === 'fiche' ? ['fate' as const] : []), 'fortune', resilience, determination]);
  return [...champs].flatMap((champ) => {
    const valeur = c[champ];
    const { libelle, icone } = RESERVES[champ];
    return valeur === undefined ? [] : [{ ...puce(`reserve/${champ}`, t(libelle), String(valeur)), ...(champ === 'fortune' && commune > valeur ? { detail: t('ecran.fiche.reserveCommune', { n: commune }) } : {}), ...(icone ? { icone } : {}) }];
  });
}

/** Ce que le niveau tenu demande pour s'achever : chaque condition en puce, où le héros en est, au ton `reussite` une
 *  fois remplie ; l'entité au même ton quand le niveau est achevé. */
export const passageDuNiveau = ({ vue, conditions }: AchatsDuHeros, cat: Catalogue): Entite =>
  entite('passage', t(vue.completed ? 'ecran.progression.acheve' : 'ecran.progression.pourAchever', { niveau: vue.levelLabel }),
    conditions.map((c) => puce(`condition/${c.genre}`, libelleDeLaCondition(c, cat), t('ecran.jauge', { courant: c.n, max: c.sur }), null, c.n >= c.sur ? 'reussite' : 'neutre')), vue.completed ? 'reussite' : 'neutre');

/** Une entrée de Niveau de carrière (`niveauxDeLaCarriere`). */
type NiveauOffert = ReturnType<typeof niveauxDeLaCarriere>[number];
/** L'id au volet du niveau `n` de la carrière `career` : son rang, et l'entrée d'un alternatif. */
export const NIVEAU = 'niveau/';
const objetDuNiveau = (career: string, n: NiveauOffert) => `${NIVEAU}${career}/${n.level}${n.alternatif ? `/${n.id}` : ''}`;
/** Le héros tient-il le niveau `n` de la carrière `career` ? */
const tientLeNiveau = ({ heros, vue }: AchatsDuHeros, career: string, n: NiveauOffert, cat: Catalogue) =>
  career === vue.career && n.level === vue.careerLevel && ligneDuHeros(heros, career, cat).find((l) => l.niveau === n.level)?.id === n.id;

/** Le genre des choses d'une catégorie du Compendium que donne un niveau de carrière, en tête de l'id de leur puce. */
const GENRE_DE_L_APPORT: Readonly<Record<string, string>> = { characteristics: 'attribut', skills: 'competence', talents: 'talent' };

/** Ce qu'un niveau de carrière (`id`, son entrée au Compendium) ouvre et donne : une entité par section de sa fiche
 *  (Caractéristiques, Compétences, Talents, Possessions), chaque chose en puce, son aperçu au survol. */
export function apportsDuNiveau(id: string, cat: Catalogue): Entite[] {
  const enPuce = (r: CodexRow, cle: string): Puce[] => {
    switch (r.t) {
      case 'ref': return [terme(puce(`${GENRE_DE_L_APPORT[r.category] ?? 'objet'}/${cle}`, r.show, r.badge ?? null), renvoyable(r.category, r.id, r.show, cat), cat)];
      case 'chip': return [puce(`objet/${cle}`, r.label, r.badge ?? null)];
      case 'choice': return [puce(`${GENRE_DE_L_APPORT[r.category]}/${cle}`, advancementLabel(r.category, r.advancement), null)];
      default: return [];
    }
  };
  return (codexLookupById('careerLevels', id, bibliothequeDe(cat), cat)?.sections ?? [])
    .map((s, k) => entite(`apport/${k}`, s.title, s.rows.flatMap((r, i) => enPuce(r, `${k}/${i}`))));
}

/** Les niveaux de la carrière `career` en liste : chacun s'ouvre au volet (`voletDuNiveau`), son Statut au détail, ce
 *  qu'il donne au survol ; celui que le héros tient, pressé. */
function parcoursDe(achats: AchatsDuHeros, career: string, cat: Catalogue): Choix {
  const { heros } = achats;
  return choix('parcours', t('ecran.progression.parcours'), niveauxDeLaCarriere(heros, career, cat).map((n) =>
    niveauAOuvrir(heros.id, career, n, n.label, n.statut, cat, tientLeNiveau(achats, career, n, cat))), 'liste');
}

/** Le bouton qui ouvre au volet le niveau `n` de la carrière `career`, sous `libelle`, `detail` au bout de sa ligne. */
const niveauAOuvrir = (porteur: string, career: string, n: NiveauOffert, libelle: string, detail: string, cat: Catalogue, tenu = false): Bouton => ({
  ...boutonDeFiche(objetDuNiveau(career, n), libelle, { porteur, objet: objetDuNiveau(career, n) }, tenu), detail,
  apercu: { nom: n.label, nature: n.statut, lignes: apportsDuNiveau(n.id, cat).map((a) => ({ nom: a.nom, valeur: a.elements.map((e) => (e.type === 'puce' ? e.libelle : '')).join(', ') })) },
});

/** Le volet du niveau de carrière `objet` (`objetDuNiveau`) : sa carrière, son rang et son Statut, ce qu'il ouvre et
 *  donne (`apportsDuNiveau`), les niveaux de sa carrière (`parcoursDe`) ; le geste qui y passe (`changementVers`), à son
 *  coût, refusé avec sa raison, hors de celui que le héros tient ; celui qui revient à sa carrière. LDB 07 l.118-148 ;
 *  CRB 048 l.45, l.72 */
export function voletDuNiveau(etat: Jeu & Partial<CatalogueDeLaPartie>, achats: AchatsDuHeros, objet: string, cat: Catalogue): Entite | undefined {
  const { heros, vue } = achats;
  const [career] = objet.slice(NIVEAU.length).split('/');
  const niveau = niveauxDeLaCarriere(heros, career, cat).find((n) => objetDuNiveau(career, n) === objet);
  if (!niveau) return undefined;
  const tenu = tientLeNiveau(achats, career, niveau, cat);
  return voletDuTerme(objet, renvoyable('careerLevels', niveau.id, niveau.label, cat), ICONE_DE_REGLE, cat, {
    sous: t('ecran.progression.niveauDe', { carriere: careerLabelFor({ career, appearance: heros.appearance }, cat), niveau: niveau.level, statut: niveau.statut }),
    gestes: [
      ...(tenu ? [] : [achatAuVolet('devenir', heros.career === career ? t('ecran.progression.monter', { niveau: niveau.level, nom: niveau.label }) : t('ecran.progression.devenir', { niveau: niveau.label }), changementVers(etat, heros, vue, career, niveau.level, niveau.alternatif ? niveau.id : undefined), cat)]),
      boutonDeFiche('carriere', t('ecran.progression.saCarriere'), { porteur: heros.id, objet: 'carriere' }, false),
    ],
    parts: [...apportsDuNiveau(niveau.id, cat), parcoursDe(achats, career, cat)],
  });
}

/** Le volet de la carrière de `f` (`carriere`, `r`) : son niveau et son Statut ; pour un héros de la compagnie
 *  (`achats`), ce que son niveau demande encore (`passageDuNiveau`), le geste qui passe au suivant, celui qui rééduque
 *  la main secondaire (`mainSecondaire`), ceux qui le défont d'un Talent (`aQuitter`), puis les niveaux de sa carrière (`parcoursDe`) et les autres carrières de
 *  chaque Classe en listes, au coût de leur premier niveau, chacun ouvert au volet avant d'y passer (`voletDuNiveau`).
 *  LDB 07 l.118-144 ; LDB 18 l.261 ; CRB 048 l.45, l.72 ; CRB 021 l.171 ; CRB 038 l.280 */
function voletDeLaCarriere(r: Renvoyable, achats: AchatsDuHeros | null, cat: Catalogue): Entite {
  if (!achats) return voletDuTerme('carriere', r, ICONE_DE_REGLE, cat);
  const { heros, vue, suivant, classes, conditions } = achats;
  const malus = vue.mainSecondaire && penaliteDeMainSecondaire(heros, cat);
  return voletDuTerme('carriere', r, ICONE_DE_REGLE, cat, {
    faits: [[t('ecran.progression.niveau'), vue.levelLabel], [t('ecran.progression.statut'), vue.status]],
    gestes: [
      ...(suivant ? [achatAuVolet('niveau', t('ecran.progression.passer', { niveau: suivant.label }), { ...suivant, cout: suivant.cost }, cat)] : []),
      ...(vue.mainSecondaire && malus ? [achatAuVolet('main-secondaire', t('ecran.progression.mainSecondaire', { rang: vue.mainSecondaire.rang, malus: montantAffiche(malus) }), vue.mainSecondaire, cat)] : []),
      ...vue.aQuitter.map((q) => achatAuVolet(`quitter/${q.cle}`, t(q.colere ? 'ecran.progression.seDefaireSousLaColere' : 'ecran.progression.seDefaire', { talent: q.label }), q, cat)),
    ],
    parts: [
      ...(conditions.length ? [passageDuNiveau(achats, cat)] : []),
      parcoursDe(achats, vue.career, cat),
      ...classes.map((c) => choix(`classe/${c.id}`, t('ecran.progression.changer', { classe: c.label }), c.offres.flatMap((o) => {
        const premier = niveauxDeLaCarriere(heros, o.id, cat).find((n) => n.level === o.niveau);
        return premier ? [niveauAOuvrir(heros.id, o.id, premier, o.label, t('ecran.px', { px: o.cout }), cat)] : [];
      }), 'liste')),
    ],
  });
}

/** Le don de PX que reçoit la possession `f` de son propriétaire : lui, en puce qui ouvre sa fiche, ses PX, et le
 *  formulaire du montant (`donnerDesPx`), de 1 à tous ceux qu'il a, refusé comme toute dépense du propriétaire
 *  (`refusPx`) ; rien pour un porteur que nul ne possède. ADE3 68 l.12 ; VDM 82 l.108 */
function donDePx(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur): Element[] {
  const possession = etat.possessions.find((p) => p.uid === f.id);
  const maitre = possession && placeDuHeros(etat, possession.ownerId)?.heros;
  if (!maitre) return [];
  const { xp, refusPx } = buildAdvancementView(etat, maitre);
  const refus = refusPx(1);
  return [
    { ...puce('proprietaire', t('ecran.bien.proprietaire'), nomEnVue(etat, maitre.id) ?? maitre.label), jeu: { fiche: { porteur: maitre.id } } },
    puce('proprietaire/px', t('ecran.progression.pxDuProprietaire'), String(xp)),
    formulaireDuNoyau('donner-des-px', t('ecran.progression.donner'), { geste: { verbe: NOM_DE_VERBE.donnerDesPx, args: [f.id] }, refus }, refus ? [] : [{
      type: 'saisieNombre', id: 'montant', nom: 'montant', libelle: t('ecran.progression.montant'), ton: 'neutre', optionnel: false,
      min: 1, max: xp, pas: 1, valeur: 1,
    }], catalogueDu(etat)),
  ];
}

/** Le porteur de la fiche, la tête de son statbloc : son nom ; son espèce, tue quand son nom ou sa carrière
 *  dit déjà la créature qu'elle nomme (`refChar`), et sa carrière (`voletDeLaCarriere`), chacune en puce qui s'ouvre au volet (`ouvrir`) ; sa Conscience professionnelle, pour le MJ ; ses Blessures en jauge ; ses réserves de Points (`reservesDuPorteur`) ;
 *  sa bourse s'il est un héros du groupe, ses PX s'il les dépense (`achats`) ; chacun de ses États, chaque séquelle et chaque maladie déclarée d'un héros du groupe, chaque garde qu'un dieu pose sur ses gestes, ce qu'il porte jusqu'à la fin de l'aventure
 *  (`FicheDuPorteur.aventure`), puis chacune de ses jauges, en puce qui s'ouvre au volet ; d'une coque, ses Critiques et ses pièces ;
 *  puis chacun des gestes que ses effets lui offrent (`offresDesGestesOfferts`), son
 *  geste au volet ; le bouton qui ouvre le Compendium sur la créature du bestiaire qu'il désigne ; les PX que
 *  son propriétaire lui donne (`donDePx`). */
export function teteDeLaFiche(etat: Jeu & Partial<CatalogueDeLaPartie>, f: FicheDuPorteur, achats: AchatsDuHeros | null, ouvrir: Ouvrir): Entite {
  const cat = catalogueDu(etat);
  const { carriere } = f;
  const porteur = porteurParId(etat, f.id), du = etat.party.find((h) => h.id === f.id);
  const naissance = f.espece?.renvoi && entreeDe('creatures', entreeDe('species', f.espece.renvoi.id, cat)?.refChar.id, cat)?.label;
  const espece = naissance && [f.nom, carriere?.libelle].some((x) => x === naissance) ? null : f.espece;
  return {
    type: 'entite', id: f.id, ton: 'neutre', nom: f.nom,
    elements: [
      ...(espece === null ? [] : [ouvrir(terme(puce('espece', espece.libelle, null), espece, cat), () => voletDuTerme('espece', espece, ICONE_DE_REGLE, cat))]),
      ...(carriere === null ? [] : [ouvrir(terme(puce('carriere', carriere.libelle, null), carriere, cat), () => voletDeLaCarriere(carriere, achats, cat))]),
      ...(f.conscience ? [ouvrir(terme(puce('conscience', t('ecran.fiche.conscience'), f.conscience.libelle), f.conscience, cat), () => voletDuTerme('conscience', f.conscience!, ICONE_DE_REGLE, cat))] : []),
      ...(f.tire === undefined ? [] : [puce('tire', t('ecran.fiche.tire'), f.tire)]),
      jauge('blessures', t('ecran.jauge.blessures'), f.blessures),
      ...reservesDuPorteur(f.reserves, 'fiche', porteur ? chanceDisponible(porteur, acteursEnJeu(etat)) : undefined),
      ...(du ? [{ ...puceDeBourse(f.bourse), valeur: argentEnMots(f.bourse) }] : []),
      ...(du && f.pret ? [puceDuPret(f.pret)] : []),
      ...(achats ? [puce('experience', t('ecran.experience'), String(achats.vue.xp))] : []),
      ...etatsEnPuces(porteurDeLaFiche(etat, f.id)!, cat).map((p, i) => (i < f.etats.length ? ouvrir(p, () => voletDuTerme(p.id, renvoyable('etats', f.etats[i].id, p.libelle, cat), ICONE_DE_REGLE, cat)) : p)),
      ...(du ? mauxDe(du, cat).map(([id, x]) => ouvrir(terme(puce(id, x.libelle, null, null, 'alerte'), x, cat), () => voletDuTerme(id, x, ICONE_DE_REGLE, cat))) : []),
      ...(f.pieces ?? []).map((p, i) => puce(`piece/${i}`, p.libelle, nombre(p.nombre), p.horsService ? t('ecran.piece.horsService') : null, p.horsService ? 'alerte' : 'neutre')),
      ...f.gardes.map((g, i) => {
        const p = terme(puce(`garde/${i}`, g.libelle, g.dieu, g.detail), g, cat);
        return ouvrir({ ...p, ...(p.apercu ? { apercu: { ...p.apercu, texte: g.detail } } : {}) }, () => voletDuTerme(p.id, g, ICONE_DE_REGLE, cat, { sous: g.dieu, texte: g.detail }));
      }),
      ...f.aventure.map((x, i) => {
        const duree = t('ecran.fiche.aventure');
        const valeur = [x.cible, nombre(x.fois)].filter((v) => v !== null).join(' ') || null;
        return ouvrir(terme(puce(`aventure/${i}`, x.libelle, valeur, duree), x, cat),
          () => voletDuTerme(`aventure/${i}`, x, ICONE_DE_REGLE, cat, { sous: duree, faits: x.cible === null ? [] : [[t('ecran.fiche.contre'), x.cible]] }));
      }),
      ...f.jauges.map((j) => {
        const r = renvoyable('jauges', j.id, j.libelle, cat);
        return ouvrir(terme(puce(`jauge/${j.id}`, j.libelle, String(j.score), j.palier), r, cat), () => voletDuTerme(`jauge/${j.id}`, r, ICONE_DE_REGLE, cat, { parts: j.effets.map((op, k) => ligne(`effet/${k}`, humanizeOp(op, cat))) }));
      }),
      ...offresDesGestesOfferts(etat, f.id).map((r) => {
        const objet = renvoyable(r.ref.category, r.ref.id, r.libelle, cat);
        const id = ['effet', ...r.geste.args.slice(1)].join('/');
        return ouvrir(terme(puce(id, r.libelle, null, null, 'alerte'), objet, cat), () => voletDuTerme(id, objet, ICONE_DE_REGLE, cat, {
          gestes: [boutonDeGeste('geste-offert', t('ecran.offre.geste-offert'), r.geste, humanizeRefus(r.refus, cat))],
        }));
      }),
      ...(f.profil === null ? [] : boutonDuRenvoi(f.profil)),
      ...(achats ? donDePx(etat, f) : []),
      ...placeDansLaBande(etat, f.id),
    ],
  };
}

/** Ce que la bande décide entre deux batailles du tour de campagne pour son membre vivant `id` : qu'il la mène
 *  (`designerLeMeneur`), son rang au départ de la prochaine (`affecterAuRang`), et qu'il en soit lieutenant (`lieutenance`) ; vide pour tout
 *  autre porteur.
 *  MyEdO/game#7160 */
function placeDansLaBande(etat: Jeu & Partial<CatalogueDeLaPartie>, id: string): Element[] {
  const h = etat.party.find((x) => x.id === id && !x.dead);
  if (!h || !etat.tourDeCampagne || etat.battle) return [];
  const mene = meneurDuMonde(etat) === h;
  return [
    {
      ...boutonDeGeste('mener', t(mene ? 'exploration.mene' : 'exploration.mener'), { verbe: NOM_DE_VERBE.designerLeMeneur, args: [id] },
        humanizeRefus(refusDeDesignerLeMeneur(etat, id), catalogueDu(etat)), mene),
      detail: t('exploration.mener.detail'),
    },
    choix('rang', t('formation.rang'), (['devant', 'derriere'] as const).map((rang) =>
      boutonDeGeste(`rang/${rang}`, t(`formation.${rang}`), { verbe: NOM_DE_VERBE.affecterAuRang, args: [id, rang] }, null, rang === (h.rangDeCombat ?? 'devant')))),
    ...lieutenance(etat, id),
  ];
}

/** Le rang `rang` d'un membre et ce qu'il vaut, `homme` sans rang. MyEdO/game#7875 */
export const puceDuRang = (rang: RangDuMembre | 'homme'): Puce => puce(`rang-de-bande/${rang}`, t(`ecran.bande.${rang}`), null, t(`ecran.bande.${rang}.detail`));

/** Le rang du membre `id` dans la bande du groupe (`rangsDeLaBande`), et le geste qui le nomme lieutenant ou le lui retire ; vide sans
 *  lieutenants au jeu (`ReglageDuTour.lieutenants`), et à qui ne commande personne (`sansCommandement`). MyEdO/game#7875 */
export function lieutenance(etat: Jeu & Partial<CatalogueDeLaPartie>, id: string): Element[] {
  if (!etat.reglageDuTour?.lieutenants) return [];
  const cat = catalogueDu(etat);
  const rang = rangsDeLaBande(etat, etat.compagnieDuGroupe)(id);
  const h = membreParId(etat, id);
  if (!h || (!rang && sansCommandement(h, cat))) return [];
  return [
    puceDuRang(rang ?? 'homme'),
    ...(rang === 'chef' ? [] : [rang
      ? boutonDeGeste('lieutenant', t('ecran.bande.retirer'), { verbe: NOM_DE_VERBE.retirerLeLieutenant, args: [id] }, humanizeRefus(refusDeRevoquer(etat, id), cat))
      : boutonDeGeste('lieutenant', t('ecran.bande.nommer'), { verbe: NOM_DE_VERBE.designerLeLieutenant, args: [id] }, humanizeRefus(refusDeNommer(etat, id), cat))]),
  ];
}

/** Les colonnes du profil de `f`, chacune son id, son abréviation, sa valeur, son nom et sa règle au Compendium, et sa
 *  Caractéristique quand elle en est une : le Mouvement, hors d'une coque, chaque Caractéristique, les Blessures à leur maximum. */
const colonnesDuProfil = (f: FicheDuPorteur) => [
  ...(f.pieces ? [] : [{ id: 'profil/m', abrege: t('ecran.statbloc.m'), valeur: f.mouvement, nom: t('ecran.jauge.mouvement'), regle: 'mouvement', faits: [
    [t('ecran.fiche.sansCharge'), String(f.mouvementSansCharge)],
    ...(f.chargeSurLeMouvement ? [[t('ecran.bien.encombrement'), avecSigne(f.chargeSurLeMouvement)]] : []),
    [t('ecran.fiche.actuel'), String(f.mouvement)],
  ] as [string, string][] }]),
  ...f.caracteristiques.map((c) => ({ id: `carac/${c.cle}`, abrege: c.abrege, valeur: c.valeur, nom: c.libelle, regle: c.cle as string, carac: c })),
  { id: 'profil/b', abrege: t('ecran.statbloc.b'), valeur: f.blessures[1], nom: t('ecran.jauge.blessures'), regle: 'blessure' },
];
/** La règle d'une colonne du profil, l'entrée de son nom aux Caractéristiques du catalogue `cat`. */
const regleDeLaColonne = (x: { nom: string; regle: string }, cat: Catalogue): Renvoyable => renvoyable('characteristics', x.regle, x.nom, cat);

/** Le profil du statbloc de `f` sous le catalogue `cat`, une puce par colonne (`colonnesDuProfil`), son nom au détail,
 *  qui ouvre le Compendium sur sa règle (`terme`). */
export const profilDeLaFiche = (f: FicheDuPorteur, cat: Catalogue): Puce[] =>
  colonnesDuProfil(f).map((x) => terme(puce(x.id, x.abrege, valeurOuTiret(x.valeur), x.nom), regleDeLaColonne(x, cat), cat));

/** Le profil de la fiche de `f` : chaque colonne (`colonnesDuProfil`) qui s'ouvre au volet (`ouvrir`) ; une
 *  Caractéristique porte en `page` son `initiale` et ses `augmentations` (ce qu'elles ajoutent), et son volet son
 *  initiale, ses Augmentations et sa valeur, puis le geste qui en achète une quand la carrière du héros l'offre
 *  (`achats`). LDB 07 l.45 ; CRB 045 l.15 */
export function profilOuvrable(f: FicheDuPorteur, achats: AchatsDuHeros | null, cat: Catalogue, ouvrir: Ouvrir): Puce[] {
  return colonnesDuProfil(f).map((x) => {
    const r = regleDeLaColonne(x, cat);
    const p = terme(puce(x.id, x.abrege, valeurOuTiret(x.valeur), x.nom), r, cat);
    const c = 'carac' in x ? x.carac : undefined;
    if (!c) {
      const faits: [string, string][] = ('faits' in x && x.faits) || [];
      return {
        ...ouvrir(p, () => voletDuTerme(x.id, r, ICONE_DE_REGLE, cat, { faits })),
        ...(faits.length ? { page: entite(x.id, x.nom, faits.map(([libelle, valeur], k) => puce(`fait/${k}`, libelle, valeur))) } : {}),
      };
    }
    if (c.valeur === null) return ouvrir(p, () => voletDuTerme(x.id, r, ICONE_DE_REGLE, cat));
    const offre = achats?.caracs.get(c.cle);
    const augmentations = c.augmentations ? `+${c.augmentations}` : null;
    return {
      ...ouvrir(p, () => voletDuTerme(x.id, r, ICONE_DE_REGLE, cat, {
        faits: [[t('ecran.progression.initiale'), String(c.initiale)], [t('ecran.progression.augmentations'), augmentations ?? '0'],
          ...c.modificateurs.map((m): [string, string] => [m.libelle, avecSigne(m.valeur)]), [t('ecran.progression.actuelle'), String(c.valeur)]],
        gestes: offre ? [achatAuVolet('augmenter', t('ecran.progression.augmenter'), offre, cat)] : [],
      })),
      page: entite(c.cle, c.libelle, [puce('initiale', t('ecran.progression.initiale'), String(c.initiale)), puce('augmentations', t('ecran.progression.augmentations'), augmentations), ...c.modificateurs.map((m, k) => puce(`modificateur/${k}`, m.libelle, avecSigne(m.valeur)))]),
    };
  });
}

/** Le dessin d'un objet, sur sa page. */
export const iconeDe = (icone: string): Icone => ({ type: 'icone', id: 'icone', icone });
