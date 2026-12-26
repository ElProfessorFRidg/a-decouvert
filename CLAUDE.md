# Budget perso

- Chaque mise à jour de l'app a sa note de version : une entrée en tête de `src/notes.json`, avec la même `version` dans `package.json`. Une phrase courte par nouveauté, écrite pour l'utilisateur. `tests/notes.test.js` échoue si l'app change sans note.
- Les scripts de `src/app` partagent la même portée et sont mis bout à bout par `build.mjs` : l'ordre compte.
- Ni secret, ni vrai relevé bancaire dans le dépôt, les tests ou les captures.
- Commentaires seulement pour expliquer un choix.
