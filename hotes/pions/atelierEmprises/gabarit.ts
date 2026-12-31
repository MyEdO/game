/** Le HTML de la page de l'Atelier du bâti. */
import { esc } from '../../kit/kit';
import type { Coiffe, Figure, OptionsAtelier, Outil, VoletsDeFenetre } from './contrat';
import { CONSIGNES_D_INTERIEUR, VOLET_DE_L_INTERIEUR } from '../atelierInterieur';
import type { OperationsDuTrace } from '../../../src/hote/traceDeVille';
import { entreeDuSignalement } from '../signalement';

const optionsDeModele = (modeles: Readonly<Record<string, string>>) =>
  Object.entries(modeles).map(([id, nom]) => `<option value="${id}">${esc(nom)}</option>`).join('');

export const FUT_PAR_DEFAUT_M = 4.7;
export const consignes: Record<Outil, string> = {
  choisir: 'Cliquez pour sélectionner, glissez pour déplacer la vue. Tirez un sommet pour le déplacer, avec le sommet commun d’un voisin mitoyen, ou un milieu pour diviser le mur.',
  murs: 'Posez les angles du contour. Cliquez sur le premier point ou appuyez sur Entrée pour fermer.',
  rectangle: 'Cliquez deux angles d’une façade, puis la profondeur : le rectangle se ferme. Maintenez P au deuxième angle pour suivre la référence ou le bâtiment choisi.',
  couper: 'Cliquez deux murs de la maison choisie : le trait la coupe en deux mitoyennes. Celle à gauche du trait prend l’id du prochain tracé. Maintenez R au second clic pour couper d’équerre au premier mur.',
  courbe: 'Posez les points de la courbe et cliquez sur le premier pour la fermer. Tirez un point de la courbe choisie pour le déplacer, ou un milieu pour en ajouter un.',
  terrasse: 'Posez les points de la terrasse et cliquez sur le premier pour la fermer. Son mur se dresse seul où le terrain est plus bas ou plus haut.',
  montee: 'Quatre clics : les deux coins d’un bout, puis ceux de l’autre bout, en tournant. Chaque bout prend le niveau qu’il touche.',
  sol: 'Posez les points du sol et cliquez sur le premier pour le fermer. Tirez un point du sol choisi pour le déplacer, ou un milieu pour en ajouter un.',
  ponton: 'Posez les points du ponton, de la rive au large, et cliquez de nouveau sur le dernier pour finir. Tirez un point du ponton choisi pour le déplacer, ou un milieu pour en ajouter un.',
  pignon: 'Tracez le faîte en deux clics, d’un pignon à l’autre.',
  croupes: 'Sur un quadrilatère convexe, placez les deux extrémités du faîte à l’intérieur.',
  pans: 'Choisissez la hauteur avant chaque point. Fermez chaque pan puis validez le toit entier.',
  tourelle: 'Cliquez sur le centre de la tourelle, puis sur son bord pour définir le rayon.',
  vis: 'Cliquez sur le mur du palier, puis sur le plan pour orienter le départ de la vis.',
  caler: 'Faites glisser le fond pour le caler. Réglez son échelle dans le volet.',
  porte: 'Choisissez le modèle et les dimensions, puis cliquez sur le mur au centre de la porte.',
  portail: 'Réglez les dimensions puis cliquez sur le mur au centre du portail.',
  fenetre: 'Choisissez le niveau et cliquez sur le mur au centre de la fenêtre.',
  enseigne: 'Choisissez le niveau et cliquez sur le mur au point de fixation de l’enseigne.',
  retrait: 'Choisissez le niveau et cliquez sur une ouverture en surbrillance pour la retirer.',
  decaler: 'Choisissez le niveau et le décalage. Survolez un mur pour voir le résultat puis cliquez pour appliquer.',
  facade: 'Survolez un mur pour lire son réglage. Cliquez pour appliquer le nouveau.',
  ...CONSIGNES_D_INTERIEUR,
};
/** `sansTeinte` : ce que porte la coiffe dont la couleur n'est pas choisie ; `figure` : une figure tient à son sommet. */
export const COIFFES: Record<Coiffe, { nom: string; legende: string; sansTeinte: string; figure?: true }> = {
  poivriere: { nom: 'Poivrière', legende: 'Flèche du toit (m)', sansTeinte: 'Reprendre la couleur du toit', figure: true },
  coupole: { nom: 'Coupole', legende: 'Hauteur du dôme (m)', sansTeinte: 'Cuivre verdi', figure: true },
  cheminee: { nom: 'Grande cheminée ronde', legende: 'Hauteur du conduit (m)', sansTeinte: 'Sans jupe de métal' },
};
/** Les volets d'une fenêtre neuve ; les premiers sont choisis d'avance. */
const VOLETS: Record<VoletsDeFenetre, string> = { ouverts: 'Ouverts', clos: 'Clos' };
const FIGURES: Record<Figure, string> = { boule: 'Boule dorée', griffon: 'Griffon doré' };

const outil = (id: Outil, texte: string) => `<button type="button" data-outil="${id}" title="${esc(consignes[id])}">${texte}</button>`;
/** La page de l'Atelier du bâti : ses outils, son plan et ses volets. */
export function gabarit({ MODELES_DE_PORTAIL, MODELES_DE_PORTE, MODELES_DE_VITRAIL }: OperationsDuTrace, { fortifications }: OptionsAtelier['fond']): string {
  const signalement = entreeDuSignalement();
  return `<section class="atelier-emprises en-scene gs-commandes">
    <header>
      <strong>Atelier du bâti</strong>
      <div class="ae-outils">${outil('choisir', 'Sélection')}${outil('murs', 'Tracer les murs')}${outil('rectangle', 'Rectangle orienté')}${outil('couper', 'Couper en deux')}${outil('courbe', 'Courbe de niveau')}${outil('terrasse', 'Terrasse')}${outil('montee', 'Montée')}${outil('sol', 'Sol')}${outil('ponton', 'Ponton')}<button data-toiture>Toiture</button></div>
      <div class="ae-outils">
        <button data-annuler title="Annuler (Ctrl + Z)">Annuler</button>
        <button data-retablir title="Rétablir (Ctrl + Maj + Z)">Rétablir</button>
      </div>
      <button type="button" data-voir>Voir en 3D</button>
      <button type="button" data-geste="${esc(signalement.id)}">${esc(signalement.libelle)}</button>
    </header>
    <div class="ae-plan" tabindex="0" aria-label="Plan de tracé">
      <svg class="ae-sol" xmlns="http://www.w3.org/2000/svg"><g class="ae-bati"></g></svg>
      <svg class="ae-dessin" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"></svg>
      <div class="ae-zoom"><button data-moins aria-label="Éloigner">−</button><button data-cadrer>Recadrer</button><button data-entier>Tout le plan</button><button data-plus aria-label="Rapprocher">+</button></div>
      <div class="ae-regle"></div>
    </div>
    <aside>
      <section>
        <h3>Plan de référence</h3>
        <label class="ae-ligne">Opacité <output data-opacite>85 %</output></label>
        <input aria-label="Opacité du plan" data-alpha type="range" min="0" max="100" value="85">
        <div class="ae-ligne"><label title="Le contour sous le toit est doré. Les niveaux décalés apparaissent en bleu clair, en trait continu au rez-de-chaussée et en pointillé aux étages intermédiaires."><input data-murs type="checkbox" checked> Contours</label><label><input data-toits type="checkbox" checked> Toits</label></div>
        ${fortifications?.length ? `<details data-fortifications><summary>Fortifications</summary>
          <label class="ae-ligne"><span><input data-ouvrages type="checkbox"> Afficher les tracés</span></label>
          <select data-zone-fortifiee aria-label="Cadrer une fortification">
            <option value="">Cadrer une zone…</option>
            <option value="*">Tout le tracé</option>
            ${fortifications.map((zone) => `<option value="${esc(zone.id)}">${esc(zone.nom)}</option>`).join('')}
          </select>
          <output data-mesures-forts></output>
          <small class="ae-legende-forts">
            <span>Tours</span><span class="ae-tour-de-treuil">Tours de treuil</span>
            <span class="ae-corps-de-garde">Corps de garde</span>
            <span class="ae-voie">Passages, chenaux et accès</span>
            <span class="ae-ronde">Chemin de ronde</span><span class="ae-barrage">Herses et chaînes</span>
          </small>
        </details>` : ''}
        <details data-habitants hidden><summary>Habitants</summary></details>
        <details><summary>Image et calage</summary>
          <div class="ae-ligne"><button data-image>Charger…</button><button data-original>Plan initial</button></div>
          <input type="file" data-fond accept="image/*" hidden>
          <div class="ae-ligne">${outil('caler', 'Caler l’image')}<button data-reduire>− 5 %</button><button data-agrandir>+ 5 %</button></div>
        </details>
      </section>
      <section>
        <h3 data-total></h3>
        <select data-choix aria-label="Bâtiment ou clôture à sélectionner"></select>
        <div data-mesures></div>
        <details data-valeurs open><summary>Valeurs</summary><fieldset class="ae-formulaire gs-chrome" data-formulaire><button type="button" data-catalogue>Choisir en images</button><div data-formulaire-valeurs></div><ol class="ae-ajouts" data-ajouts></ol><div data-formulaire-ajout></div></fieldset></details>
        <details data-identite><summary>Façades</summary>
          <div class="ae-acces" data-acces-facade hidden>
            ${outil('porte', 'Porte')}
            <div class="ae-dimensions" data-options-porte hidden>
              <label class="ae-modele">Modèle<select data-modele-porte>${optionsDeModele(MODELES_DE_PORTE)}</select></label>
              <label>Largeur (m)<input data-largeur-porte type="number" step="any" min="0.01" value="1.3" required></label>
              <label>Hauteur totale (m)<input data-hauteur-porte type="number" step="any" min="0.01" value="2.2" required></label>
            </div>
            ${outil('portail', 'Portail à deux vantaux')}
            <div class="ae-dimensions" data-options-portail hidden>
              <label class="ae-modele">Modèle<select data-modele-portail>${optionsDeModele(MODELES_DE_PORTAIL)}</select></label>
              <label>Largeur (m)<input data-largeur-portail type="number" step="any" min="0.01" value="2.6" required></label>
              <label>Hauteur (m)<input data-hauteur-portail type="number" step="any" min="0.01" value="2.8" required></label>
              <label>Treuil<input type="checkbox" data-treuil></label>
            </div>
            <div class="ae-ligne">${outil('fenetre', 'Fenêtre')}${outil('retrait', 'Retirer une ouverture')}</div>
            ${outil('enseigne', 'Enseigne')}
            <div class="ae-acces" data-options-enseigne hidden>
              <label class="ae-modele">Type d’enseigne<select data-type-enseigne>
                <option value="enseignePeinte">Peinte</option><option value="enseigneSuspendue">Suspendue</option>
              </select></label>
              <div class="ae-acces" data-peinte>
                <label class="ae-modele">Inscription<input type="text" data-texte-enseigne required></label>
                <label>Couleur <input type="color" data-couleur-enseigne value="#674633"></label>
              </div>
              <div class="ae-acces" data-suspendue hidden>
                <label class="ae-modele">Nom du fichier WebP ou SVG<input type="text" data-image-enseigne required></label>
                <div data-miniature-enseigne></div>
                <small data-etat-enseigne aria-live="polite"></small>
                <label class="ae-modele">Montage<select data-montage-enseigne>
                  <option value="">Attache dessinée</option><option value="applique">En applique</option><option value="potence">Potence en fer</option>
                </select></label>
              </div>
              <div class="ae-dimensions">
                <label>Largeur (m)<input data-largeur-enseigne type="number" step="any" min="0.01" value="1.2" required></label>
                <label>Hauteur (m)<input data-hauteur-enseigne type="number" step="any" min="0.01" value="0.5" required></label>
                <label><span data-legende-enseigne>Centre au-dessus du sol du niveau (m)</span><input data-y-enseigne type="number" step="any" min="0" value="2" required></label>
                <label>Écart au mur (m)<input data-z-enseigne type="number" step="any" min="0" value="0.15" required></label>
              </div>
              <div class="ae-acces" data-enseignes-posees hidden>
                <label class="ae-modele">Enseignes posées<select data-enseignes></select></label>
                <button data-retirer-enseigne>Retirer et reprendre les réglages</button>
              </div>
            </div>
            ${outil('decaler', 'Décaler un mur')}
            <label class="ae-modele" data-etage hidden>Niveau<select data-niveau></select></label>
            <div class="ae-dimensions" data-options-decaler hidden>
              <label>Décalage (m)<input data-decalage type="number" step="any" value="0" required></label>
              <small>Par rapport au mur du dernier niveau sous le toit, qui reste fixe. Un nombre positif rentre le mur, un nombre négatif le fait ressortir. Saisissez 0 pour le réaligner.</small>
            </div>
            <div class="ae-dimensions" data-options-fenetre hidden>
              <label>Largeur (m)<input data-largeur-fenetre type="number" step="any" min="0.01" value="1.15" required></label>
              <label>Hauteur (m)<input data-hauteur-fenetre type="number" step="any" min="0.01" value="1.35" required></label>
              <label>Allège (m)<input data-allege type="number" step="any" min="0" value="1" required></label>
              <label>Volets<select data-volets><option value="">Aucun</option>${Object.entries(VOLETS).map(([id, nom], rang) => `<option value="${id}"${rang === 0 ? ' selected' : ''}>${nom}</option>`).join('')}</select></label>
              <label>Haut cintré<input type="checkbox" data-cintree></label>
              <label>Vitrail<select data-vitrail><option value="">Aucun</option>${optionsDeModele(MODELES_DE_VITRAIL)}</select></label>
            </div>
            ${outil('facade', 'Régler une façade')}
            <div class="ae-dimensions" data-options-facade hidden>
              <select data-facade aria-label="Traitement du mur">
                <option value="normal">Façade normale</option>
                <option value="aveugle">Mur aveugle</option>
                <option value="devanture">Devanture</option>
              </select>
              <label hidden>Sans auvent (baie large)<input type="checkbox" data-sans-auvent></label>
            </div>
            <small>Une porte ou un portail désactive la devanture automatique du mur. Sans accès explicite, des ornements automatiques peuvent subsister.</small>
          </div>
          <div class="ae-acces" data-portail-cour hidden>
            <b>Portail entre piliers</b>
            <label class="ae-modele">Pilier opposé<select data-pilier-oppose required></select></label>
            <div class="ae-dimensions">
              <label>Hauteur (m)<input data-hauteur-cour type="number" step="any" min="0.01" value="2.4" required></label>
              <label>Teinte des vantaux<input data-teinte-cour type="color" value="#765138"></label>
              <label>Vantaux<select data-grille-cour><option value="">Pleins</option><option value="droite">En grille droite</option><option value="arquee">En grille montant vers le milieu</option></select></label>
              <label>Ouvert au début de la visite<input data-ouvert-cour type="checkbox"></label>
              <label>Pavés côté rue (m)<input data-paves-rue type="number" step="any" min="0" value="0" required></label>
              <label>Pavés côté cour (m)<input data-paves-cour type="number" step="any" min="0" value="0" required></label>
            </div>
            <small>En regardant vers le pilier opposé, les vantaux s’ouvrent à droite. Pour inverser le sens, retirez le portail puis posez-le depuis l’autre pilier.</small>
            <button data-poser-cour>Poser le portail</button>
            <button data-retirer-cour>Retirer le portail</button>
          </div>
        </details>
        ${VOLET_DE_L_INTERIEUR(outil)}
        <div class="ae-ligne"><button data-centrer>Centrer</button><button data-sommet>Retirer le sommet</button></div>
        <button data-supprimer>Supprimer le bâtiment</button>
        <button data-devant title="Les objets que l’habillage a posés devant la maison choisie cèdent la place à ceux que son métier tient dehors, sa pièce maîtresse d’abord.">Refaire le devant de la maison</button>
        <button data-vers-secteur>Vers le secteur ouvert</button>
        <button data-desencombrer title="Dans toute la ville : cordes à linge, poutres, enseignes et fenêtres qui tombent dans la maison d’à côté.">Retirer les ajouts logés chez un voisin</button>
        <label class="ae-modele">Secteur ouvert<input data-secteur-ouvert list="ae-secteurs" autocomplete="off"></label>
        <datalist id="ae-secteurs"></datalist>
        <button data-habiller title="Chaque maison ordinaire du secteur ouvert prend le métier que dit son nom : son enseigne, une lanterne et des objets devant la porte. Un logis dont le nom dit un métier prend ce métier et garde son devant. Une maison d’un autre métier, ou dont le dedans est tracé, reste comme elle est.">Habiller les maisons du secteur ouvert</button>
        <button data-maconner title="Chaque maison de pierre du secteur ouvert qui n’en porte pas reçoit ses renforts : des contreforts entre les fenêtres d’un mur appareillé, un soubassement et des chaînes d’angle sur un mur lisse.">Renforcer les maisons de pierre du secteur ouvert</button>
        <button data-niveler title="Chaque maison du secteur ouvert dont le bord du toit monte de biais le long d’un mur reçoit un toit à pente égale : ses égouts de niveau, un pignon au bout de chaque faîte. Un appentis et une maison délabrée gardent leur pente.">Mettre les toits du secteur ouvert de niveau</button>
        <button data-degager title="Chaque décor du dehors du secteur ouvert que traverse le bord d’une terrasse, une clôture ou une façade s’en écarte de ce qu’il faut, du même côté du mur. Un arbre se juge à son tronc.">Dégager des murs les décors du secteur ouvert</button>
        <button data-garnir title="Au milieu de chaque rue large, cour ou pré vide que bordent les maisons du secteur ouvert : un puits, un charroi, un étal, un jardin ou un terrain d’exercice, selon le genre de la maison la plus proche. Le passage reste libre le long des murs.">Garnir les places du secteur ouvert</button>
        <label class="ae-modele">Modèle des nouveaux murs<select data-modele></select></label>
        <label class="ae-modele">Id du prochain tracé<input data-id-neuf autocomplete="off" placeholder="Id libre du secteur"></label>
      </section>
      <section class="ae-dimensions" data-options-courbe hidden>
        <h3>Relief</h3>
        <select data-courbes aria-label="Courbe de niveau à modifier"></select>
        <label>Altitude (m)<input data-altitude type="number" step="any" min="0" required value="4"></label>
        <div class="ae-ligne"><button data-regler-courbe>Appliquer l’altitude</button><button data-retirer-courbe>Retirer la courbe</button></div>
        <small>Le sol monte d’une courbe à celle qu’elle contient et reste plat hors de toutes. Deux courbes ne se croisent pas. Une courbe neuve naît au secteur ouvert.</small>
      </section>
      <section class="ae-dimensions" data-options-terrasse hidden>
        <h3>Terrasse</h3>
        <select data-terrasses aria-label="Terrasse à modifier"></select>
        <label>Altitude (m)<input data-niveau-de-terrasse type="number" step="0.1" min="0" required value="0"></label>
        <div class="ae-ligne"><button data-regler-terrasse>Appliquer l’altitude</button><button data-retirer-terrasse>Retirer la terrasse</button></div>
        <small>Un sol à niveau, que tiennent ses murs ; ses maisons s’y posent de plain-pied. Une terrasse couvre celles tracées avant elle, et naît au secteur ouvert.</small>
      </section>
      <section class="ae-dimensions" data-options-montee hidden>
        <h3>Montée</h3>
        <select data-montees aria-label="Montée à modifier"></select>
        <label><input data-marches type="checkbox" checked>En escalier</label>
        <div class="ae-ligne"><button data-regler-montee>Appliquer</button><button data-retirer-montee>Retirer la montée</button></div>
        <small>Un escalier de rue, ou une rampe pour les voitures. Une montée neuve naît au secteur ouvert.</small>
      </section>
      <section class="ae-dimensions" data-options-sol hidden>
        <h3>Sol</h3>
        <select data-sols aria-label="Sol à modifier"></select>
        <label>Terrain<select data-terrain></select></label>
        <label>Usure (%)<input data-usure type="number" step="5" min="0" max="100" required value="50"></label>
        <div class="ae-ligne"><button data-regler-sol>Appliquer le terrain et l’usure</button><button data-retirer-sol>Retirer le sol</button></div>
        <small>Un sol couvre ceux tracés avant lui. Usé, il perd ses pavés, garde ses ornières et la paille ; neuf, il montre sa bordure. Un sol neuf naît au secteur ouvert.</small>
        <label>Décor à planter<select data-decor-a-planter></select></label>
        <label>Où<select data-disposition></select></label>
        <label>D’un pied au suivant (m)<input data-pas-des-pieds type="number" step="any" min="0.3" required value="2"></label>
        <label>Du bord, ou entre les rangs (m)<input data-ecart-des-pieds type="number" step="any" min="0" required value="0.3"></label>
        <button data-planter title="Le décor se répète au bord du sol choisi ou en rangs dessus. Dehors, il suit le terrain qui longe le plus ce sol et laisse libres les chemins qui en partent ; il laisse aussi les maisons, les portes et les décors déjà là.">Planter le sol choisi</button>
      </section>
      <section class="ae-dimensions" data-options-ponton hidden>
        <h3>Ponton</h3>
        <select data-pontons aria-label="Ponton à modifier"></select>
        <label>Largeur (m)<input data-largeur-du-ponton type="number" step="any" min="0.5" required value="2.4"></label>
        <label>Hauteur au-dessus de la rue (m)<input data-hauteur-du-ponton type="number" step="any" min="0" required value="0"></label>
        <label>Abri au bout (m)<input data-abri-du-ponton type="number" step="any" min="0" required value="0"></label>
        <label>Estacade sur pieux croisés<select data-estacade-du-ponton><option value="">Non</option><option value="legere">De vieux bois</option><option value="forte">Aux planches rompues</option></select></label>
        <label>Escalier vers la rue<select data-marches-du-ponton><option value="">Aucun</option><option value="depart">À son départ</option><option value="arrivee">À son bout libre</option><option value="deux">À ses deux bouts</option></select></label>
        <div class="ae-ligne"><button data-regler-ponton>Appliquer</button><button data-retirer-ponton>Retirer le ponton</button></div>
        <small>Une jetée de planches sur ses pieux. L’abri couvre la fin d’un ponton droit. Une estacade a son garde-corps, ouvert où elle en rejoint une autre ; son escalier court 1,3 m par mètre de haut. Un ponton neuf naît au secteur ouvert.</small>
      </section>
      <section>
        <h3 data-section-toit>Toiture</h3>
        <div class="ae-ligne">${outil('pignon', 'Pignons')}${outil('croupes', 'Croupes')}</div>
        ${outil('tourelle', 'Tourelle, coupole, cheminée')}
        <div class="ae-tourelle" hidden>
          <select data-tours aria-label="Tourelle à tracer ou modifier"></select>
          <label>Coiffe<select data-coiffe>${Object.entries(COIFFES).map(([id, { nom }]) => `<option value="${id}">${nom}</option>`).join('')}</select></label>
          <label>Fût au-dessus de l’égout (m)<input data-fut type="number" step="any" min="1.5" required value="${FUT_PAR_DEFAUT_M}"></label>
          <label><span data-legende-coiffe>Flèche du toit (m)</span><input data-fleche type="number" step="any" min="0.5" required value="4"></label>
          <label><span data-heritage-legende></span><input data-heritage-coiffe type="checkbox" checked></label>
          <label>Couleur de la coiffe<input data-teinte-coiffe type="color"></label>
          <div data-figure>
            <label>Figure dorée au sommet<select data-couronnement><option value="">Aucune</option>${Object.entries(FIGURES).map(([id, nom]) => `<option value="${id}">${nom}</option>`).join('')}</select></label>
            <label data-vers>Elle regarde à (° : 0 au nord, 90 à l’est)<input data-lacet-de-la-figure type="number" step="any" min="0" max="360" required value="180"></label>
          </div>
          <div data-bardeaux>
            <label>Pointe recourbée<input data-recourbee type="checkbox"></label>
          </div>
          <label data-dome>Ouverte sur la salle<input data-ouverte type="checkbox"></label>
          <label>Fût tortueux<input data-tortueuse type="checkbox"></label>
          <div class="ae-ligne" data-editer-tour><button data-hauteur-tour>Appliquer</button><button data-retirer-tour>Retirer</button></div>
          <small>Placez le centre en façade ou au milieu du toit. Le fût se mesure depuis le haut des murs et la coiffe depuis le haut du fût.</small>
          <small>Pour un étage accessible depuis les combles, prévoyez environ 2 m de rayon et ${FUT_PAR_DEFAUT_M.toLocaleString('fr-FR')} m de fût. L’escalier doit aussi avoir un passage libre sous le toit.</small>
        </div>
        ${outil('vis', 'Escalier extérieur en vis')}
        <div class="ae-vis ae-dimensions" hidden>
          <label>Étage desservi<input data-vis-niveau type="number" min="1" required></label>
          <label>Largeur (m)<input data-vis-largeur type="number" min="0" step="any" required></label>
          <label>Sommet / base<input data-vis-rapport type="number" min="0" max="1" step="any" required></label>
          <label>Tours complets<input data-vis-tours type="number" min="0" required></label>
          <div class="ae-ligne" data-editer-vis><button data-appliquer-vis>Appliquer</button><button data-retirer-vis>Retirer</button></div>
          <small data-aide-vis></small>
        </div>
        <div class="ae-ligne" data-pente-egale><button data-egale-pignon title="Tous les pans à la même pente, deux pignons au bout.">Pignons égaux</button><button data-egale-croupes title="Tous les pans à la même pente, un par mur.">Croupes égales</button></div>
        <button data-auto>Toit automatique</button>
        <details data-avance><summary>Pans libres</summary>
          ${outil('pans', 'Tracer les pans')}
          <div data-hauteurs class="ae-ligne">
            <label><input type="radio" name="ae-hauteur" value="0" checked> Égout</label>
            <label><input type="radio" name="ae-hauteur" value="1"> Faîte</label>
          </div>
          <button data-valider>Valider le toit</button>
        </details>
      </section>
      <section class="ae-actions">
        <div class="ae-ligne"><button data-fermer>Fermer</button><button data-stop>Échap</button></div>
        <button data-rectangle>Compléter le dernier angle · B</button>
        <button data-oublier>Effacer la référence</button>
        <details><summary>Gestes et raccourcis</summary>
          <p>En mode Sélection, cliquez sur un bâtiment pour le choisir ou dans le vide pour le désélectionner. Glissez avec le bouton gauche, même sur un bâtiment, pour déplacer la vue sans changer la sélection.</p>
          <p>Molette pour zoomer. Espace + glisser ou bouton du milieu pour déplacer le plan.</p>
          <p>Maintenez Maj pour un axe horizontal ou vertical du plan. Maintenez P pour une parallèle, R pour 90° ou D pour 45°. Ajoutez A pour aimanter les sommets, et pour les murs un point d’une arête quand aucun sommet n’est proche.</p>
          <p>Les angles suivent le dernier segment tracé. Au deuxième point, ils suivent le premier mur du bâtiment choisi. Alt + clic sur une arête fixe une autre référence pour P, R et D, jusqu’à la fermeture du bâtiment.</p>
          <p>Rectangle orienté : deux angles d’une façade, puis la profondeur. L’outil reste actif et le rectangle fermé devient le bâtiment choisi : le suivant d’une rangée part de son angle (A) et suit sa façade (P).</p>
          <p>Couper en deux : sur la maison choisie, deux clics d’un mur à un autre. L’outil reste actif et la maison à droite du trait reste choisie : tracez un îlot entier, puis coupez-en les maisons une à une, leur mur commun est le même.</p>
          <p>Courbe de niveau : tracez-la point à point, altitude réglée d’avance. Choisie dans la liste, elle se retouche comme un contour : tirer un point, tirer un milieu, Suppr.</p>
          <p>Terrasse : tracez-la de même, altitude réglée d’avance. Montée : quatre points, un bout puis l’autre, en escalier ou en rampe.</p>
          <p>Sol : tracez-le de même, terrain et usure réglés d’avance.</p>
          <p>Après trois points, B termine le parallélogramme. Au-delà, B ajoute l’angle droit en pointillé selon le premier mur ou la référence choisie. Entrée ferme directement.</p>
          <p>Un clic sur D · 45° active le guide pour le prochain point seulement. Cliquez à nouveau pour le désactiver.</p>
          <p>Tirer un sommet déplace aussi le sommet confondu d’un voisin. Un sommet posé en T sur un mur qui bouge glisse sur le nouveau mur, et entraîne à son tour les T posés sur ses propres murs : chaque mur commun reste fermé, en une seule annulation. Si un voisin refuse le nouveau contour, rien ne change et le message nomme ce voisin.</p>
          <p>Retour arrière retire le dernier point. Suppr retire le sommet choisi. Échap abandonne le tracé.</p>
        </details>
      </section>
    </aside>
    <footer><b data-guide></b><span role="status"></span><span data-texte-ecriture></span><small data-aide>Maj · H/V　P · parallèle　R · 90°　<button data-diagonale aria-pressed="false" title="45° pour le prochain point">D · 45°</button>　A · aimant</small></footer>
  </section>`;
}
