# Les hommes d'un gang, d'une bande et d'un fief

Ticket: #7728

Demande de laurent, 2026-12-23 : « un gang est actif, il fait des méfaits, c est la base de nos gangs à Ubersreik » ; et
« un lieu doit pouvoir gérer ses hommes qui sont sur places ». Règles : DSLF 058 à 061 (gang), DSLF 099 et 100 (bande, fief).

## Au repaire

- Le muscle est un poste (`MarqueDeSorte.poste`) de la sorte : `gros-bras` au gang, `hors-la-loi` à la bande. Chaque niveau
  dit combien il en compte (`niveaux[].personnel`, valeur maison) : le plus que donne le dé du livre (2, 10, 20, 40), plus les
  hommes de ses équipes ; quatre pour une bande, huit pour un fief (deux bandes, DSLF 100 l.5).
- L'appel aux gros bras garde le dé du livre (DSLF 059 l.33), moins un par homme qui manque au repaire : l'op `summon`
  désigne le poste (`poste`), et un homme appelé qui meurt quitte ce poste. L'Événement « deux gros bras de moins à la
  prochaine fois » (DSLF 060 l.49) retire deux hommes, sans marque à part.
- À la clôture d'un interlude où le chef a entretenu son bien, les manquants sont remplacés, présents à l'interlude suivant :
  une perte se paie donc à l'appel qui suit, et à lui seul, comme au livre.

## En ville et sur les routes

- Le réglage du tour déclare, par sorte, l'équipe qu'elle envoie (`ReglageDuTour.equipes` : profil, nom, faction). À la
  clôture de chaque tour, chaque repaire en envoie une par niveau, tant qu'il garde au moins autant d'hommes qu'il en donne.
- Une équipe est une compagnie de l'IA comme une autre : elle sévit ou détrousse, se fait arrêter, juger, battre. À chaque
  clôture, elle remet à son chef la moitié de sa bourse (maison). Un membre mort ou perdu manque au repaire. Une équipe de trop, ou dont le
  repaire a disparu, se défait, et ses hommes rentrent.
- Ubersreik et Chroniques déclarent les deux équipes ; leurs factions sont celles des héros, distinctes de celles du monde.

## Contre un concurrent

- Une Activité envoie les gros bras chez le concurrent d'une Entreprise (op `rivalite`, geste `frapper`) : un cinquième de ses
  gens par DR s'en va. Le chef répond d'un délit Grave ; manqué, au grand jour, et un gros bras n'en revient pas.
