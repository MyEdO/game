/* La page des soins, images d'intention (#3935, #4411) : le patient, son mal, les actes ; ce que l'acte coûte au pied
   du corps (`pied`, `colonne`), le geste qui le lance au pied fixe. Le médecin du lieu et les soins entre héros (`../rendu.js`, écran `soins`)
   la posent. Se charge après `commun.js`. Maquette hors du jeu. */
/* un acte de soin : son Test, son prix, ce qu'il fait (ou la raison qui le ferme) dans la bulle du survol (fiche
   `user-doctrine-icone-identifie-survol-detaille`) ; `prix` chez un médecin payant, `ferme` quand personne ne peut le tenter */
const acteDeSoin = (icone, nomme, competence, texte, { pris = false, prix = '', ferme = false } = {}) => Kit.ligneDeListe({ marque: Kit.picto(dessin(icone), 19), nom: Kit.nom({ texte: nomme, taille: 'petit' }), precision: competence, choisie: pris, refus: ferme ? 'Fermé' : null,
  fin: `${prix ? `<em class="chiffres">${prix}</em>` : ''}${raison(texte, { survolee: false })}` });
const pageDesSoins = ({ ruban: intitule, patient, blessures, max, mal = '', actes, paie = '', geste, note = '' }) => Kit.cadre(`${colonneAuxPlaces('page', {
  tete: `<div class="patient"><div class="etat"><div class="l">${Kit.titre({ texte: patient, cle: 'patient' })}${Kit.sousTitre({ texte: `Blessures <span class="chiffres">${blessures} / ${max}</span>` })}</div>${Kit.jauge(blessures / max, { taille: 'forte' })}</div></div>`,
  corps: `${mal ? `<div class="mal">${Kit.sceau(dessin('goutte'), 'menu')}<span>${mal}</span></div>` : ''}${Kit.filet()}${actes}`,
  pied: paie && `<div class="paie">${paie}</div>`, geste, note })}`, { fond: 'parchemin', ruban: intitule, classe: 'page', attrs: pose('soins', { piece: 'page' }) });
// Partagé avec les scripts de page chargés après celui-ci.
Object.assign(globalThis, { acteDeSoin, pageDesSoins });
