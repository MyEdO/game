---
paths:
  - "src/scenes/peuplements/**"
  - "src/data/journees-types.json"
  - "src/noyau/monde/ville/**"
  - "src/noyau/habitantsDeVille.ts"
  - "projets/ubersreik/releve/**"
  - "hotes/immersion/habitants/**"
---

# Habitants d'une ville

Une personne porte des liens (logis, emploi, ménage, journées, habitudes) vers des locaux, des adresses ou des places. Ni coordonnée, ni horaire dans une fiche. #8162

- **Combien et de quel métier** : `src/scenes/peuplements/<ville>.json`. `metiers` et `situations` disent, par quartier, leur nombre, où ils exercent (`ou`), leur journée et leurs répliques. Une ville neuve vit dès qu'elle a le sien et des maisons décrites.
- **La population d'un livre** compte ses citoyens adultes ; enfants, indigents et garnison s'y ajoutent (#8166).
- **Commerces du quotidien** : chaque quartier habité a les siens (pain, souliers, viande, taverne, barbier), à moins que le livre n'en dise le nombre. Il en manque un : renomme une maison d'après son métier, « Habiller » la refait, et compte son maître au peuplement. Chaque atelier ouvre avant qu'un autre se remplisse.
- **Qui loge où** : l'aisé au large, le pauvre serré dans un taudis partagé (LDB 58 l.30-34).
- **Carrières** : chaque métier nomme sa `career` et, s'il y a lieu, sa `specialite`. Une carrière du jeu qu'aucun métier ne tient est dite dans `carrieresAbsentes`, avec son motif.
- **Qui n'a pas d'emploi** reste un habitant : enfant, mendiant, sans-logis ont leur situation ; la sortie `aumone` dit où ils mangent.
- **Une personne nommée** : sa fiche au relevé du projet (`releve/habitants.json`) ne dit que ce qui la distingue, `vie` et `quartier` compris ; `peupler.ts` déduit le reste. Elle compte pour un dans son métier. Un poste que ses fiches tiennent à deux relèves reçoit la troisième ; dites d'une seule journée, il ne se tient que là.
- **À quelle heure** : `src/data/journees-types.json`, une journée par situation, de 5 h à 5 h, sans trou.
- **Où l'on dort, s'assoit, travaille** : l'usage des places d'un décor au catalogue, les points nommés de `releve/places.json` dehors. Une maison dont le nom ne dit pas le métier reçoit `metier` sur son bâtisseur ; sans lit, c'est une `remise`.
- **Publier** refuse une ville où quelqu'un n'a ni toit, ni lit, ni relève, ou nomme une adresse inconnue.
- **Ce que la partie change** : `changerUnHabitant` et l'op du même nom, jamais une fiche. Qui était en armes dit son `poste` : l'effectif y perd un homme.
- **Marcher** : les rues et les ponts par la trame publiée (`rues.ts`, en mètres du relevé, comme les places ; l'`Espace` est en cases) ; un pont qui ne mène à aucune rue fait refuser la ville ; dans une maison, l'étage et la volée par l'espace de la scène, portes ouvertes à qui y habite (`habitants/allure.ts`). Qui n'est pas vu saute à sa place.
- **Lanternes** : une façade brûle quand quelqu'un est dans la maison, une maison vide reste noire ; un lampadaire ou un bâtiment sans local attend l'allumeur, à l'arrêt de sa tournée le plus proche. Une rue passante trop noire reçoit un `lampadaire-a-deux-lanternes`.
- **Vérifier** : `npm run villes:interieurs` (ne rejuge que les secteurs touchés). Le calcul de toute la ville (`scripts/web/releves-du-bati.mjs`) se lance seul : il prend la machine. Un test qui bâtit la ville la réduit par `reduireAuxAbords`.
