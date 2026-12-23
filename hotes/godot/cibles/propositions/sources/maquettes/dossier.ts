/**
 * Le dossier d'une possession (#4411), au gabarit de la fiche : le navire et sa cale, la bête qu'on renomme et qu'on
 * embarque, le véhicule remisé qu'on abandonne (`../../voyage.md`, sections `dossier-*`), en zones de l'hôte : l'entité
 * `dossier/<uid>` de `fiche.objet` (`dossierDeLaFiche`, `src/hote/fiche.ts`), le groupe au bandeau. Registre et gestes :
 * `GesteDePossession` (`src/noyau/possessionsFlow.ts`) ; charge et place à bord : `possessionCapacity`, `canEmbark`,
 * `embarkedEnc`, `refusDEmbarquer` (`src/engine/possession.ts`), MDG 12 l.25-33 ; transfert de vrac : `planDeTransfert`
 * (`src/noyau/carriers.ts`). Cogue : `src/data/vehicles.json`, `src/data/naval-traits.json` (MDG 12),
 * Moral MDG 14 l.133-143 ; mule : `src/data/creatures.json` (EDOC 07), traits LDB 23 ; charrette :
 * `src/data/vehicles.json` (LDB 70). Abréviations du profil : bête `docs/raw/4e/combat.md:2707` ;
 * navire, Mer de Griffe 06 l.226 (M, Man, E, B) ; véhicule, EDOC 07 l.233 (Enc).
 */
import type { Bouton, Element, Entite, Formulaire, Jauge, Puce } from '../../../../../../src/hote/elements.ts';
import { groupeAuBandeau } from './compagnie.ts';
import { bouton, choix, entite, jauge, ligne, puce } from './elements.ts';
import type { Ecran, EtatDuKit } from './maquette.ts';

/** Les gestes de la fiche de Bjorn, qui ouvrent le bien `uid` à son volet `volet`, ou referment le dossier. */
const fiche = (objet?: string) => ({ fiche: { porteur: 'bjorn', ...(objet ? { objet } : {}) } });
/** Une figure de forme `forme`. */
const figure = (forme: string): Element => ({ type: 'icone', id: `figure/${forme}`, icone: forme === 'navire' ? 'voyage/navire-a-voile' : 'voyage/en-selle' });
/** Une puce de profil : son abréviation, sa valeur (`null` : la Caractéristique n'en a pas), son nom au survol. */
const carac = (ab: string, nom: string, valeur: string | null): Puce => puce(`profil/${ab}`, ab, valeur, nom);
/** La puce `p`, écrite en toutes lettres : sa rubrique et sa valeur. */
const ecrite = (p: Puce, rubrique: string, valeur: string): Puce => ({ ...p, couple: { rubrique, valeur } });
/** Un compteur nommé. */
const compteur = (id: string, nom: string, n: number): Puce => puce(id, nom, String(n));
/** Une jauge dont le texte est sa seule valeur. */
const seule = (j: Jauge): Jauge => ({ ...j, texte: String(j.courant) });
/** Un trait du bien : son pictogramme, son nom, son texte. */
const trait = (k: number, icone: string, nom: string, texte: string): Entite => ({ ...entite(`trait/${k}`, nom, [ligne('texte', texte)]), icone });
/** Un formulaire du noyau. */
const formulaire = (id: string, libelle: string, verbe: string, champs: Formulaire['champs'], page?: Entite): Formulaire => ({
  type: 'formulaire', id, libelle, verbe, focus: false, refus: null, champs, ...(page ? { page } : {}),
});
/** Le formulaire qui renomme le bien `nom` ; `enSaisie` : son nom est en saisie. */
const renommer = (nom: string, enSaisie = false): Formulaire => ({
  ...formulaire('renommer', 'Renommer', 'renommerLaPossession', [{ type: 'saisieTexte', id: 'nom', nom: 'label', libelle: 'Nom', valeur: nom, optionnel: false, ton: 'neutre' }]), focus: enSaisie,
});
/** Un porteur que vise un geste : son dessin, son modèle ou son propriétaire, sa charge. */
const porteur = (id: string, nom: string, forme: string, qui: Puce, charge: [number, number]): Entite => entite(id, nom, [figure(forme), qui, jauge('charge', 'Charge (Enc.)', ...charge)]);

/** Les volets du bien `uid`, `ouvert` pressé. */
const volets = (uid: string, noms: [string, string][], ouvert: string): Bouton[] => noms.map(([id, nom]) => bouton(`volet/${id}`, nom, fiche(`bien/${uid}/${id}`), id === ouvert));

/** Le dossier `uid` : son identité (`infos`, ses `compteurs`), son profil, ses volets, ses gestes, le volet ouvert. */
const dossier = (uid: string, nom: string, o: { infos: Element[]; compteurs: Puce[]; profil: [string, Puce[]]; volets: Bouton[]; gestes: Element[]; contenu: [string, Element[], Entite?] }): Entite =>
  entite(`dossier/${uid}`, nom, [
    { ...entite('identite', nom, o.infos), compteurs: o.compteurs }, entite('profil', o.profil[0], o.profil[1]),
    entite('volets', nom, o.volets), entite('gestes', nom, o.gestes), { ...entite('contenu', o.contenu[0], o.contenu[1]), ...(o.contenu[2] ? { page: o.contenu[2] } : {}) },
    bouton('retour', 'Retour à la fiche', fiche(), false),
  ]);

/** L'état `nom` du dossier `d` au gabarit de la fiche, le groupe au bandeau ; `pressee` : l'élément que la page tient
 *  pressé ; `survol` : l'élément survolé. */
const etat = (nom: string, d: Entite, pressee?: string, survol?: string): EtatDuKit<'fiche'> => ({
  nom, gabarit: 'fiche', kit: 'fiche', ...(pressee ? { tenue: { pressee } } : {}), ...(survol ? { survol } : {}),
  zones: { 'fiche.porteur': [], 'fiche.profil': [], 'fiche.sections': [], 'fiche.objet': [d], 'fiche.gestes': [], 'fiche.source': [], 'groupe.heros': groupeAuBandeau() },
});

/** La Sterne, son volet `ouvert` et ce qu'il montre. */
const sterne = (ouvert: string, contenu: [string, Element[]]) => dossier('sterne', 'La Sterne', {
  infos: [figure('navire'), ecrite(puce('nature', 'Navire', null), 'Navire à voile', ''), puce('modele', 'Modèle', 'Cogue'), ligne('groupe', 'Avec le groupe'),
    jauge('blessures', 'Coque', 50, 50), seule(jauge('moral', 'Moral', 75, 100)), jauge('charge', 'Cale', 130, 300), puce('prix', 'Prix', '300 CO'), puce('longueur', '25 mètres', null)],
  compteurs: [compteur('equipage', 'Équipage', 15), compteur('voiles', 'Aux voiles', 8), compteur('postes', 'Héros à un poste', 4)],
  profil: ['Profil du navire', [carac('M', 'Mouvement', '5'), carac('E', 'Endurance', '45'), carac('B', 'Blessures', '50'), carac('Man', 'Manœuvrabilité', '−1'), carac('Éq', 'Équipage', '15'), carac('Cap', 'Capacité', '300')]],
  volets: volets('sterne', [['etat', 'État'], ['equipage', 'Équipage'], ['charge', 'Cargaison'], ['ameliorations', 'Améliorations']], ouvert),
  gestes: [renommer('La Sterne')], contenu,
});
/** La charrette de Bjorn, là où le sel peut aller. */
const charrette = porteur('destination', 'Charrette', 'vehicule', puce('proprietaire', 'Propriétaire', 'Bjorn'), [0, 25]);
/** Un lot de la cale : son Enc, son transfert vers la charrette (`k`, son rang). */
const lot = (k: number, nom: string, enc: number): Entite => entite(`lot/${k}`, nom, [puce('enc', 'Encombrement', String(enc)),
  formulaire(`transfert/${k}/0`, 'Déplacer vers Charrette', 'deplacerLaCargaison', [{ type: 'saisieNombre', id: 'enc', nom: 'enc', libelle: 'Quantité (Enc.)', ton: 'neutre', optionnel: false, min: 1, max: Math.min(enc, 25), pas: 1, valeur: Math.min(enc, 25) }], charrette)]);

export default {
  etats: [
    etat('dossier-du-navire', sterne('etat', ['État', [
      entite('traits', 'Traits', [
        trait(0, 'action/tenir-la-barre', 'Peu maniable', 'Chaque niveau impose une pénalité de –1 DR sur tous les Tests de Ramer et de Voile.'),
        trait(1, 'nautique/coque', 'Robuste', 'Un navire Robuste reçoit +2 DR sur ses Tests d’équipage d’Affaler les voiles.')]),
      ecrite(puce('eau', 'Eau (L)', '2900'), 'Eau douce', '2 900 L'), ecrite(puce('vivres', 'Vivres (rations)', '735'), 'Vivres', '735 rations'),
      ecrite(puce('salissures', 'Salissures', '0'), 'Salissures', 'aucune'), ecrite(puce('avaries', 'Avaries', '0'), 'Avaries', 'aucune')]])),
    etat('dossier-du-navire-cargaison', sterne('charge', ['Cargaison', [
      lot(0, 'Laine', 60), lot(1, 'Sel', 40), lot(2, 'Métaux', 30),
      entite('abord', 'À bord', [{ ...entite('bien/0', 'Marguerite', [puce('place', 'Place à bord (Enc.)', '15'), bouton('debarquement/0', 'Débarquer', { type: 'debarquer', args: ['marguerite'] })]),
        page: entite('bien', 'Marguerite', [figure('bete'), puce('modele', 'Modèle', 'Mule'), puce('proprietaire', 'Propriétaire', 'Bjorn')]) }])]]), 'transfert/1/0'),
    etat('dossier-de-la-bete', dossier('marguerite', 'Marguerite', {
      infos: [figure('bete'), puce('nature', 'Bête', null), puce('modele', 'Modèle', 'Mule'), puce('proprietaire', 'Propriétaire', 'Bjorn'), puce('lieu', 'Lieu', 'Avec le groupe · Salzenmund'),
        jauge('blessures', 'Blessures', 12, 12), jauge('charge', 'Charge', 9, 14), puce('prix', 'Prix', '5 CO'), puce('place', 'Place à bord (Enc.)', '15')],
      compteurs: [compteur('capacite', 'Enc de charge', 14), compteur('enc', 'Enc de place à bord', 6), compteur('mouvement', 'Mouvement', 4)],
      profil: ['Profil de la bête', [carac('M', 'Mouvement', '4'), carac('CC', 'Capacité de Combat', '25'), carac('CT', 'Capacité de Tir', null), carac('F', 'Force', '30'),
        carac('E', 'Endurance', '45'), carac('I', 'Initiative', '20'), carac('Ag', 'Agilité', '30'), carac('Dex', 'Dextérité', null), carac('Int', 'Intelligence', '10'),
        carac('FM', 'Force Mentale', '10'), carac('Soc', 'Sociabilité', '10'), carac('B', 'Blessures', '12')]],
      volets: volets('marguerite', [['etat', 'État'], ['charge', 'Charge']], 'etat'),
      gestes: [renommer('Marguerite', true), bouton('laisser', 'Laisser ici', { type: 'laisser', args: ['marguerite'] }),
        choix('embarquement', 'Embarquer', [{ ...bouton('embarquement/0', 'La Sterne', { type: 'embarquer', args: ['marguerite', 'sterne'] }), page: porteur('navire', 'La Sterne', 'navire', puce('modele', 'Modèle', 'Cogue'), [0, 300]) }], 'liste'),
        bouton('volet/abandon', 'Abandonner', fiche('bien/marguerite/abandon'))],
      contenu: ['État', [entite('traits', 'Traits', [
        trait(0, 'voyage/dresse', 'Dressé (Trait)', 'L’animal est entraîné à tirer un carrosse, un chariot, une charrue, une carriole ou similaire.'),
        trait(1, 'voyage/nerveux', 'Nerveux', 'La créature est facilement effrayée par la magie ou les bruits forts. Si cela se produit, elle gagne +3 État Brisé.')])]],
    }), 'embarquement'),
    etat('dossier-du-vehicule', dossier('charrette', 'Charrette', {
      infos: [figure('vehicule'), puce('nature', 'Véhicule', null), puce('modele', 'Modèle', 'Charrette'), puce('proprietaire', 'Propriétaire', 'Bjorn'), puce('lieu', 'Lieu', 'À l’écurie · Salzenmund'),
        jauge('charge', 'Chargement', 0, 25), puce('prix', 'Prix', '20 CO')],
      compteurs: [compteur('capacite', 'Enc de chargement', 25), compteur('enc', 'Enc du véhicule', 10), compteur('attelage', 'Bête de trait', 1)],
      profil: ['Profil du véhicule', [carac('Enc', 'Encombrement', '10'), carac('Ch', 'Chargement', '25'), carac('Att', 'Attelage : 1 bête', '1')]],
      volets: volets('charrette', [['etat', 'État'], ['charge', 'Chargement']], ''),
      gestes: [renommer('Charrette'), bouton('reprendre', 'Reprendre', { type: 'reprendre', args: ['charrette'] }),
        { ...choix('embarquement', 'Embarquer', [], 'liste'), refus: 'Cette possession doit être avec le groupe pour embarquer.' },
        bouton('volet/abandon', 'Abandonner', fiche('bien/charrette/abandon'), true)],
      contenu: ['Abandonner', [{ ...ligne('perte', 'L’abandon est définitif. Le chargement sera perdu.'), ton: 'alerte' }, bouton('confirmer', 'Confirmer l’abandon', { type: 'cederLaPossession', args: ['charrette'] })],
        entite('etat', 'État', [ligne('livre', 'Les charrettes sont de petits véhicules à deux roues de toutes sortes, y compris les charrettes à âne, les chars et les cabriolets. Les charrettes de passagers comprennent une banquette pouvant accueillir jusqu’à deux personnes, tandis que celles qui transportent des marchandises ont un siège plus petit avec un côté ouvert pour le chargement. Les charrettes sont tirées par un seul animal. Des bras dépassent de chaque côté du châssis, auxquels est attaché un harnais, ou un collier.')])],
    }), undefined, 'embarquement'),
  ],
} satisfies Ecran;
