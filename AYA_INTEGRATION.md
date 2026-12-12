# Intégration des stages Aya

Base : branche main du dépôt doriangirard9/musical-multiverse-vr, travail local sur Aya. Périmètre demandé par M. Buffa le 20 novembre : chargement d’une stage JSON, bibliothèque partagée, catégorie Stages dans le shop, réutilisation des manipulations existantes. La sauvegarde des sessions et la validation casque sont des étapes distinctes.

## Démarrer sur ordinateur

1. Installer Node.js récent (Node 24 est utilisé pour les vérifications).
2. Cloner aussi l’atelier, avec son dossier packages/stage-kit, à côté de ce dépôt sous le nom hyppolite-publication-aya (ou ajuster le chemin file: du package.json).
3. npm install ; puis npm --prefix server-config install.
4. Si node_modules/wam3dgenerator/dist/index.js manque : aller dans node_modules/wam3dgenerator et lancer node ../vite/bin/vite.js build -c vite_lib.config.js --configLoader runner. Il s’agit du build de la dépendance existante, pas d’une copie du Stage Kit.
5. npm run dev:desktop. Le script démarre le serveur API s’il n’est pas déjà actif et le client sur http://127.0.0.1:5190/.
6. Continue as Guest → Temporary Session → touche A → Open/Close shop menu → Stages → choisir un modèle.

Une stage est créée horizontalement sur GROUND_HEIGHT (-1,5 m). Elle utilise les poignées Node3D existantes pour position, rotation et taille. Le petit cadre peut être difficile à viser sur un écran peu puissant : maintenir brièvement le clic permet de distinguer appui et relâchement.

## Ajouter sa stage

Dans l’atelier, choisir le nom et les options musiciens/public, puis Exporter la stage pour WAM. Tester le JSON dans stage-viewer.html. Le déposer dans public/assets/stages avec un nom simple (par exemple ma-stage.json), lancer npm run stages:catalog puis actualiser WAM. Le catalogue index.json est généré ; ne pas le maintenir manuellement. Les deux exemples sont des exports réels de l’atelier. L’imagette représente les éléments exportés.

Les champs inconnus, types de décor et transformations invalides sont refusés par le Stage Kit. Les versions non reconnues sont refusées. La taille limite est 2,2 Mo par fichier dans le visualiseur et l’atelier ; 100 décors par stage.

## Architecture et correction nécessaire

src/stages gère le catalogue et l’adaptateur Node3D. Le rendu vient uniquement de @aya/stage-kit. Node3DBuilder référence les modèles stage:<id> et leurs imagettes ; ShopMenu les classe dans Stages/Stages. Les instruments existants conservent leurs catégories.

La reconstruction d’un hitbox Node3D détruisait récursivement son modèle avant de le détacher. Node3DInstance détache maintenant le modèle avant la destruction de l’ancienne boîte. La recette vérifie plusieurs reconstructions et la libération finale.

## Vérifications

npm run build : vérification TypeScript et build Vite.
npm run test:stages:browser : recette Chromium réelle avec le client/API démarrés ; WAM_TEST_URL permet de choisir une autre adresse. Le test utilise Playwright installé dans l’atelier, ferme son navigateur et ne crée qu’une session temporaire. AYA_CHROME peut indiquer le chemin de Chrome.

Sur les comptes sandbox Windows où esbuild ne peut pas lire le dossier utilisateur parent, exécuter le serveur depuis un lecteur temporaire pointant vers le dossier de travail, dans le même terminal : subst Q: <dossier-parent-des-deux-projets>, puis cd /d Q:\musical-multiverse-vr. Cette particularité de sandbox n’impose aucune modification du moteur ou de la sécurité du navigateur. Le lancement normal depuis un compte Windows propriétaire n’a pas cette contrainte.

## Limites explicites

Pas de validation Meta Quest réalisée ; les contrôleurs réutilisent l’infrastructure XR existante. Pas de nouvelle persistance, publication serveur, synchronisation d’un nouveau catalogue à distance, diffusion vidéo sur les écrans, moteur audio des instruments décoratifs ni visuels réactifs au son. Les autres participants doivent disposer du même catalogue et de la même version du Stage Kit. Les modèles et imagettes sont procéduraux/capturés dans le projet ; aucun modèle 3D tiers ajouté.
