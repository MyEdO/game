/** L'ENTRÉE DU PONT DU PROJET CHRONIQUES (#5631) : le pont démarré (`demarrerLePont`) sur son contenu, celle que passent
 *  les scripts `chroniques:*` de `package.json` (`hotes/godot/construire.mjs --entree`). */
import { demarrerLePont } from '../../hotes/godot/pont/entree';
import { contenu } from './contenu';

demarrerLePont(contenu);
