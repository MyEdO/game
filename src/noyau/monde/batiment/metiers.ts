/** Les métiers des maisons d'une ville : le nom qui les dit, leur enseigne, ce qu'ils tiennent devant leur porte et ce qui meuble leur rez-de-chaussée. MyEdO/game#7949 */
import type { MetierDeMaison } from '../../../data/schemas/grammaire/bati';
import type { TrainDeVieId } from './trainsDeVie';

/** Un métier : ce que son nom en `dits`, son enseigne, ce qu'il tient `devant` sa porte, ce qui meuble son atelier ou sa boutique, `dedans`, ou de la cave au comble, son `train`, là où personne ne tient ménage, et le `dallage` de celui qui travaille au feu ou à l'eau. */
export type Metier = { dits: RegExp; enseigne?: string; devant: readonly string[]; dallage?: true } & ({ dedans: readonly string[]; train?: undefined } | { train: TrainDeVieId; dedans?: undefined })

/** Les métiers, dans l'ordre où un nom de maison s'y lit. */
export const METIERS: Readonly<Record<Exclude<MetierDeMaison, 'logis'>, Metier>> = {
  dispensaire: { dits: /^(dispensaire|infirmerie|hospice|hôpital|lazaret)(?!\p{L})/iu, devant: ['banc', 'seaux-et-balai', 'jardiniere-de-simples'], train: 'dispensaire', dallage: true },
  tribunal: { dits: /^(tribunal|prétoire|cour de justice)(?!\p{L})|hôtel de ville/iu, devant: ['banc-de-pierre', 'barre-aux-menottes'], dedans: ['bureau-aux-registres', 'barre-aux-menottes', 'banc-a-dossier', 'casier-a-plis', 'etendard', 'banc-a-dossier'], dallage: true },
  bains: { dits: /^(bains|étuves)(?!\p{L})/iu, devant: ['banc', 'tas-de-bois', 'seaux-et-balai'], dedans: ['baignoire-au-drap', 'rayonnage-a-linge', 'baignoire-au-drap', 'banc', 'seaux-et-balai'], dallage: true },
  chenil: { dits: /^chenil(?!\p{L})/iu, devant: ['auge', 'chien'], dedans: ['couchettes-de-paille', 'chien', 'auge', 'couchettes-de-paille', 'chien', 'outils-muraux'], dallage: true },
  musee: { dits: /^(musée|cabinet de curiosités|collections?)(?!\p{L})/iu, devant: ['banc-de-pierre'], train: 'musee' },
  grenier: { dits: /^(grands? |vieux )?(greniers?|silo)(?!\p{L})/iu, devant: ['pile-de-sacs', 'sacs-de-grain', 'diable-de-debardeur'], train: 'grenier' },
  ecurie: { dits: /écurie|calèche|voitures|montures|charrette|charretier|roulage|atelier du palefrenier/i, devant: ['tas-foin', 'abreuvoir', 'brouette-a-fumier'], train: 'ecurie', dallage: true },
  remise: { dits: /^(remise|réserve|resserre|appentis|bûcher|abri|hangar|séchoir|cellier|chai|grange|galerie|passage|porche|annexe|dépendance|porte)(?!\p{L})|^(magasin|dépôt) (du|de la|de l’)(?!\p{L})/iu, devant: ['caisse', 'tonneau', 'tas-de-bois'], train: 'remise' },
  logeur: { dits: /^pension(?!\p{L})|(?<!\p{L})logeu|auberg|(hôte|hoste)llerie/iu, enseigne: 'metier-lit.svg', devant: ['banc-a-dossier', 'tonneau', 'jardiniere-de-simples'], dedans: ['comptoir-droit', 'table-ronde-4-tabourets', 'lits-superposes', 'tableau-de-cles'] },
  boutonnier: { dits: /bouton/i, enseigne: 'metier-bouton.svg', devant: ['panier-de-rouleaux', 'banc', 'caisse'], dedans: ['comptoir-de-marchand', 'meuble-a-tiroirs', 'table-de-copiste'] },
  gantier: { dits: /(?<!\p{L})gant/iu, enseigne: 'metier-gant.svg', devant: ['peaux-en-rouleaux', 'banc', 'tonneau'], dedans: ['etabli-de-savetier', 'cuirs-pendus', 'comptoir-de-marchand'] },
  vitrier: { dits: /vitri|verri|miroit|vitrail/i, enseigne: 'metier-vitre.svg', devant: ['caisse-a-claire-voie', 'caisse', 'tas-de-charbon'], dedans: ['etabli', 'caisse-a-claire-voie', 'etagere-a-fioles'] },
  tuilier: { dits: /tuili|couvreu/i, enseigne: 'metier-tuile.svg', devant: ['caisse-a-claire-voie', 'brouette-du-fossoyeur'], dedans: ['etabli-de-charpentier', 'caisse-a-claire-voie', 'outils-muraux'] },
  chaudronnier: { dits: /chaudronn|ferblant|plombi|étain|dinand/i, enseigne: 'metier-chaudron.svg', devant: ['enclume', 'caisse', 'brasero'], dedans: ['foyer-de-forge', 'enclume', 'soufflet-de-forge', 'outils-muraux'], dallage: true },
  relieur: { dits: /parchemin|papet|reli(eu|ur)|librair|imprim|presses|estampe|almanach/i, enseigne: 'metier-livre.svg', devant: ['caisse-de-livres', 'caisse', 'banc'], dedans: ['presse-a-relier', 'cousoir', 'caisse-de-livres'] },
  ecrivain: { dits: /écrivain|notaire|greff|précept|enlumin|cartograph|courtier|juge|conseiller|copiste|encrier|des encres|écritoire/i, enseigne: 'metier-plume.svg', devant: ['banc-a-dossier', 'jardiniere-de-simples'], dedans: ['pupitre-de-copiste', 'casier-a-plis', 'table-de-copiste', 'modeles-d-ecriture'] },
  potier: { dits: /potier|potière|poterie/i, enseigne: 'metier-pot.svg', devant: ['planche-de-pots', 'tour-de-potier', 'etal-de-potier', 'caisse-a-claire-voie'], dedans: ['tour-de-potier', 'planche-de-pots', 'four-de-potier', 'etabli'], dallage: true },
  teinturier: { dits: /teintur/i, enseigne: 'metier-echeveau.svg', devant: ['perche-aux-echeveaux', 'cuve-de-teinturier', 'tonneau-ouvert'], dedans: ['cuve-de-teinturier', 'perche-aux-echeveaux', 'rayonnage-a-linge'], dallage: true },
  sabotier: { dits: /sabot/i, enseigne: 'metier-sabot.svg', devant: ['banc-de-rondin', 'tas-de-bois', 'billot-de-charcutier'], dedans: ['etabli-de-charpentier', 'outils-muraux', 'tas-de-bois'] },
  cordonnier: { dits: /cordonn|saveti|botti/i, enseigne: 'metier-botte.svg', devant: ['banc', 'corde-de-souliers', 'caisse'], dedans: ['etabli-de-savetier', 'corde-de-souliers', 'cuirs-pendus'] },
  bourrelier: { dits: /bourrel|selli|harnach|seller|licou|maroquin/i, enseigne: 'metier-collier.svg', devant: ['tonneau', 'banc', 'ballots-de-hardes'], dedans: ['etabli-de-savetier', 'porte-selles', 'harnais-au-mur'] },
  ramoneur: { dits: /ramoneu/i, enseigne: 'metier-herisson.svg', devant: ['caisse', 'tas-de-charbon', 'seaux-et-balai'], dedans: ['seaux-et-balai', 'caisse', 'outils-muraux'] },
  tanneur: { dits: /corroyeu|tann|mégiss|pellet/i, enseigne: 'metier-peau.svg', devant: ['cadre-a-peau', 'cuve-de-tanneur', 'peaux-en-rouleaux', 'chevalet-de-corroyeur'], dedans: ['cuve-de-tanneur', 'chevalet-de-corroyeur', 'cuirs-pendus'], dallage: true },
  vannier: { dits: /vanni|panier|boissel/i, enseigne: 'metier-panier.svg', devant: ['paniers-empiles', 'ballots-de-hardes', 'banc'], dedans: ['etabli-de-tresseuse', 'paniers-empiles', 'ballots-de-hardes'] },
  tisserand: { dits: /dentell|brodeu|ling[eè]r|merci|fileu|tisser|foulon|draps|draper|drapi|laine|brocart|lissier|étoffe|aux toiles|tresse/i, enseigne: 'metier-fuseau.svg', devant: ['panier-de-rouleaux', 'etal-de-drapier', 'perche-aux-echeveaux', 'ballots-sous-scelles'], dedans: ['etagere-a-tissus', 'cousoir', 'panier-de-rouleaux'] },
  tailleur: { dits: /coutur|tailleu|tapissi|friper|fripi|costum/i, enseigne: 'metier-ciseaux.svg', devant: ['mannequin-couturier', 'panier-de-rouleaux', 'banc'], dedans: ['table-de-copiste', 'mannequin-couturier', 'etagere-a-tissus'] },
  ravaudeur: { dits: /ravaud|repris|chiffonn/i, enseigne: 'metier-aiguille.svg', devant: ['ballots-de-hardes', 'banc-de-rondin', 'panier-de-rouleaux'], dedans: ['cousoir', 'ballots-de-hardes', 'etagere-a-tissus'] },
  macon: { dits: /plâtr|maçon|sculpt|paveu|carrier/i, enseigne: 'metier-truelle.svg', devant: ['tambours-de-colonne', 'brouette-du-fossoyeur', 'caisse-a-claire-voie'], dedans: ['table-a-dessin', 'outils-muraux', 'tambours-de-colonne'] },
  armurier: { dits: /armuri|fourbiss|armes/i, enseigne: 'metier-ecu.svg', devant: ['enclume', 'caisse', 'meule-de-remouleur'], dedans: ['foyer-de-forge', 'soufflet-de-forge', 'enclume', 'presentoir-de-lames', 'outils-muraux'], dallage: true },
  blanchisseur: { dits: /blanchiss|lavand/i, enseigne: 'metier-cuve.svg', devant: ['tonneau-ouvert', 'panier-de-rouleaux', 'seaux-et-balai'], dedans: ['cuve-d-eaux-grasses', 'rayonnage-a-linge', 'seaux-et-balai'], dallage: true },
  menuisier: { dits: /ébénist|menuis|tourneu|charpent|coffret|encadreu|quilles|bancs de nage|membrure|bordage|tasseau|espars|\bmâts/i, enseigne: 'metier-equerre.svg', devant: ['tas-de-bois', 'banc-de-tonnelier', 'caisse'], dedans: ['etabli-de-charpentier', 'outils-muraux', 'tas-de-bois', 'scie-chevalet'] },
  charron: { dits: /charron|voituri|loueu|\bcochers?\b/i, enseigne: 'metier-roue.svg', devant: ['charrette', 'tas-de-bois', 'abreuvoir'], dedans: ['etabli-de-charpentier', 'roue-dentee', 'outils-muraux'] },
  fondeur: { dits: /fondeu|crieur de métal/i, enseigne: 'metier-creuset.svg', devant: ['tas-de-charbon', 'caisse-a-claire-voie', 'brasero'], dedans: ['bas-fourneau', 'bac-de-trempe', 'tas-de-charbon'], dallage: true },
  chapelier: { dits: /chapel(ier|ler)|coiffes|plumes/i, enseigne: 'metier-chapeau.svg', devant: ['caisse', 'banc'], dedans: ['comptoir-de-marchand', 'etagere-a-tissus', 'table-de-copiste'] },
  orfevre: { dits: /graveu|gravure|doreu|dorure|brunissage|orfèv|joaill|batteur|changeu|de change|usur|prêteur|bijou/i, enseigne: 'metier-bague.svg', devant: ['banc-a-dossier', 'caisse'], dedans: ['etabli-de-serrurier', 'comptoir-a-balance', 'coffre'] },
  serrurier: { dits: /serrur/i, enseigne: 'metier-cle.svg', devant: ['enclume', 'caisse'], dedans: ['etabli-de-serrurier', 'mur-de-serrures', 'panneau-d-outils-de-serrurier'] },
  chandelier: { dits: /cierg|cirier|chandel/i, enseigne: 'metier-chandelle.svg', devant: ['caisse', 'tonneau', 'chandelles-au-sechoir'], dedans: ['atre-a-chaudron', 'etabli', 'chandelles-au-sechoir'], dallage: true },
  forgeron: { dits: /forger|clouti|maréchal|ferrure/i, enseigne: 'metier-fer-a-cheval.svg', devant: ['enclume', 'bac-de-trempe', 'tas-de-charbon', 'abreuvoir'], dedans: ['foyer-de-forge', 'soufflet-de-forge', 'enclume', 'bac-de-trempe', 'outils-muraux'], dallage: true },
  brossier: { dits: /bross/i, enseigne: 'metier-brosse.svg', devant: ['caisse', 'banc'], dedans: ['etabli', 'etagere', 'caisse'] },
  savonnier: { dits: /savonn|parfum/i, enseigne: 'metier-savon.svg', devant: ['caisse', 'tonneau', 'jardiniere-de-simples'], dedans: ['atre-a-chaudron', 'etagere-a-fioles', 'comptoir-de-marchand'] },
  herboriste: { dits: /herbor|apothi|guériss|rebout|sage-femme|droguist|aux simples|bocaux/i, enseigne: 'metier-herbes.svg', devant: ['jardiniere-de-simples', 'plante-pot', 'banc'], dedans: ['comptoir-d-apothicaire', 'rayonnage-de-simples', 'sechoir-a-simples'] },
  fleuriste: { dits: /fleur/i, enseigne: 'metier-fleur.svg', devant: ['jardiniere-de-simples', 'plante-pot', 'etal-de-primeurs'], dedans: ['gradins-de-bouquets', 'comptoir-de-marchand', 'mur-de-couronnes'] },
  coutelier: { dits: /coutel|lames|rémoul/i, enseigne: 'metier-couteau.svg', devant: ['meule-de-remouleur', 'caisse'], dedans: ['meule-de-remouleur', 'presentoir-de-lames', 'etabli'] },
  tonnelier: { dits: /tonnel/i, enseigne: 'metier-tonneau.svg', devant: ['tonneaux-pile', 'banc-de-tonnelier', 'tonneau-en-chauffe'], dedans: ['banc-de-tonnelier', 'barils-en-chantier', 'tonneaux-pile', 'outils-muraux'] },
  batelier: { dits: /passeur|rameu|bateli/i, enseigne: 'metier-rame.svg', devant: ['rouleau-de-cordage', 'banc-de-rondin', 'tonneau'], dedans: ['etagere-d-accastillage', 'rouleau-de-cordage', 'filet'] },
  cordier: { dits: /cord(i|er|age)|haleu|poulie|palans|accastill|gréement|filin|aviron|\brames\b|gaffes/i, enseigne: 'metier-cordage.svg', devant: ['rouleau-de-cordage', 'bitte-d-amarrage', 'tonneau'], dedans: ['rouleau-de-cordage', 'etabli', 'etagere-d-accastillage'] },
  poissonnier: { dits: /saleu|poisson|pêcheu|fumeu/i, enseigne: 'metier-poisson.svg', devant: ['tonneau-ouvert', 'filet', 'caisse-a-claire-voie'], dedans: ['comptoir-de-pierre', 'saloir', 'caque-de-brochets'], dallage: true },
  voilier: { dits: /voil(i|er)|à voiles/i, enseigne: 'metier-voile.svg', devant: ['ballots-sous-scelles', 'rouleau-de-cordage'], dedans: ['table-de-copiste', 'ballots-sous-scelles', 'etagere-a-tissus'] },
  calfat: { dits: /calfat|radoub|poissier|à poix|goudron|étoupe/i, enseigne: 'metier-maillet.svg', devant: ['tas-de-bois', 'tonneau-en-chauffe', 'rouleau-de-cordage'], dedans: ['etabli-de-charpentier', 'outils-muraux', 'tonneau-en-chauffe'] },
  debardeur: { dits: /débard|portefaix|sacqui/i, enseigne: 'metier-crochet.svg', devant: ['diable-de-debardeur', 'pile-de-sacs', 'caisse'], dedans: ['crochets-de-debardeur', 'diable-de-debardeur', 'pile-de-sacs'] },
  marin: { dits: /\bmarins?\b|naut/i, enseigne: 'metier-ancre.svg', devant: ['rouleau-de-cordage', 'banc', 'tonneau'], dedans: ['hamac', 'coffre', 'rouleau-de-cordage'] },
  traiteur: { dits: /cuisin|cantin|traiteur|tavern|cabaret|brasseu|réfectoire|marron chaud/i, enseigne: 'metier-marmite.svg', devant: ['table-ronde-2-bancs', 'tonneaux-pile', 'banc'], dedans: ['atre-a-chaudron', 'comptoir-de-soupe', 'table-ronde-2-bancs', 'etagere-de-taverne'] },
  charcutier: { dits: /(?<!dé)bouch|charcut/i, enseigne: 'metier-saucisse.svg', devant: ['etal-de-charcutier', 'billot-de-charcutier', 'tonneau'], dedans: ['comptoir-du-charcutier', 'billot-de-charcutier', 'barre-a-salaisons', 'saloir'], dallage: true },
  fromager: { dits: /fromag/i, enseigne: 'metier-fromage.svg', devant: ['etal-nappe', 'caisse'], dedans: ['etagere-aux-fromages', 'comptoir-de-boutique', 'tonneau'] },
  boulanger: { dits: /boulang|pâtiss|confis|meuni|fournil|de farine/i, enseigne: 'metier-bretzel.svg', devant: ['etal-nappe', 'sacs-de-farine', 'banc'], dedans: ['four-a-pain', 'etageres-de-pains', 'comptoir-de-boutique', 'sacs-de-farine'], dallage: true },
  epicier: { dits: /épic|fruit(ier|erie)|vinaigr|graineti|huile|poivre|du sel$/i, enseigne: 'metier-mortier.svg', devant: ['etal-de-primeurs', 'sacs-de-grain', 'tonneau'], dedans: ['comptoir-a-balance', 'rayonnage-de-simples', 'sacs-de-grain'] },
  luthier: { dits: /luthi|orgue|musici|musique|archets|viole/i, enseigne: 'metier-luth.svg', devant: ['banc', 'caisse'], dedans: ['etabli-de-charpentier', 'outils-muraux', 'tabouret'] },
  horloger: { dits: /horlog/i, enseigne: 'metier-sablier.svg', devant: ['banc-a-dossier', 'caisse'], dedans: ['etabli-de-serrurier', 'piece-en-revision', 'meuble-a-tiroirs'] },
  barbier: { dits: /barbi|chirurg|médecin|bandagist|infirmier/i, enseigne: 'metier-caducee.svg', devant: ['banc', 'tonneau'], dedans: ['table-de-chirurgien', 'etagere-a-fioles', 'chaise'] },
  tambourineur: { dits: /tambour/i, enseigne: 'metier-tambour.svg', devant: ['banc', 'caisse'], dedans: ['etabli', 'cuirs-pendus', 'outils-muraux'] },
  veilleur: { dits: /veilleu|guet|lanterni/i, enseigne: 'metier-lanterne.svg', devant: ['banc', 'tonneau'], dedans: ['table', 'ratelier-de-hallebardes', 'banc'] },
  garde: { dits: /corps de garde|^(tour|tourelle|quartier|baraquement|guérite|chambrée|courtine)(?!\p{L})|tour du front|gardes(?!\p{L})|caserne|régiment|hallebardiers|arsenal|officiers|arbalétriers|armurerie|poudrière|poste de garde|treuils/iu, devant: ['banc', 'tonneau', 'tas-de-bois'], train: 'garde', dallage: true },
  bureau: { dits: /chancellerie|état-major|intendance|archives|registres|scribes|clercs|commis(?!\p{L})|crieu|messager|jaugeu|peseu|de pesée|pesons|balances|tarifs|poids et mesures|bourse aux|^bureau/iu, devant: ['banc-a-dossier', 'jardiniere-de-simples'], train: 'bureau' },
  negociant: { dits: /marchand|négoc|comptoir|magasin|entrepôt|grenier|dépôt|boutique|échoppe|commerce|brocant|halle/i, devant: ['caisse', 'pile-de-sacs', 'tonneaux-pile', 'ballots-sous-scelles', 'etal-marche'], dedans: ['comptoir-de-marchand', 'rayonnage-a-echelle', 'ballots-sous-scelles', 'pile-de-sacs'] },
};

/** Le nom d'une maison où l'on habite, quel que soit le métier de qui y loge. */
const DOMICILE = /^(logis|logements?|masure|meublé|taudis|bicoque|étage|demeure|résidence|hôtel|communs|chambres?)(?!\p{L})|^(maison|pavillon|pignon|aile) (du|de la|de l’|d’une?)(?!\p{L})/iu;
/** Le métier que dit le nom `nom` d'une maison, ou logis ; un logis de gens en armes est à la garde. */
export function metierDuNom(nom = ''): MetierDeMaison {
  const metier = (Object.keys(METIERS) as (keyof typeof METIERS)[]).find((id) => METIERS[id].dits.test(nom));
  return !metier || (metier !== 'garde' && metier !== 'tribunal' && DOMICILE.test(nom)) ? 'logis' : metier;
}
