/* Un acte de soin des services d'un lieu (#3935, #4411) : son Test, son prix, ce qu'il fait (ou la raison qui le ferme) dans
   la bulle du survol (fiche `user-doctrine-icone-identifie-survol-detaille`) ; `prix` chez un médecin payant, `ferme` quand
   personne ne peut le tenter. La page des soins est au kit (`hotes/kit/soins.ts`). Se charge après `commun.js`. Maquette hors
   du jeu. */
const acteDeSoin = (icone, nomme, competence, texte, { pris = false, prix = '', ferme = false } = {}) => Kit.ligneDeListe({ marque: Kit.picto(dessin(icone), 19), nom: Kit.nom({ texte: nomme, taille: 'petit' }), precision: competence, choisie: pris, refus: ferme ? 'Fermé' : null,
  fin: `${prix ? `<em class="chiffres">${prix}</em>` : ''}${raison(texte, { survolee: false })}` });
// Partagé avec les scripts de page chargés après celui-ci.
Object.assign(globalThis, { acteDeSoin });
