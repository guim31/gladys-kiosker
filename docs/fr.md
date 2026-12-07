# Kiosker

Pilotez vos kiosques iPad [Kiosker](https://kiosker.io) depuis Gladys grâce à l'API locale de l'application : batterie, écran de veille, écran noir, page à ouvrir, messages à l'écran.

> Développée sans le matériel : vos retours sont les bienvenus.

## Ce que fait l'intégration

- Un appareil Gladys par iPad, avec sa batterie, sa charge, son écran de veille, son écran noir, le mouvement devant l'écran et le temps depuis le dernier toucher.
- Des boutons pour recharger la page, revenir à la page d'accueil et sortir l'iPad de veille.
- Des actions de scène : ouvrir une page web, recharger, revenir à l'accueil, sortir de veille, afficher un message, masquer le message.
- Un déclencheur de scène quand un kiosque passe hors ligne ou revient.
- Un widget de tableau de bord avec l'état d'un kiosque et ses boutons.

## Prérequis

- Un iPad avec **Kiosker Pro** (ou un abonnement Kiosker) : l'API n'est pas dans la version gratuite.
- L'iPad et Gladys sur le même réseau local. Tout reste en local : pas de cloud, pas de compte.

## Installation

1. Dans Kiosker, ouvrez **Réglages, API** et activez **l'accès à l'API**.
2. Touchez **Générer un jeton d'accès** et copiez le jeton.
3. Dans Gladys, ouvrez la configuration de l'intégration et saisissez, pour **iPad 1**, l'adresse IP de l'iPad et le jeton. Jusqu'à quatre iPad.
4. L'adresse accepte un port (`192.168.1.40:8081`, 8081 par défaut) et `https://` quand **TLS** est activé dans Kiosker (le certificat auto-signé est accepté).
5. Si le **filtre IP** est activé dans Kiosker, ajoutez l'adresse du serveur Gladys à la liste blanche.
6. Cliquez sur **Tester la connexion**, puis ajoutez les iPad depuis l'onglet **Découverte**.

L'**intervalle de rafraîchissement** règle la fréquence de lecture de chaque iPad (30 secondes par défaut, de 10 secondes à une heure). Le réglage **Langue** nomme les fonctionnalités des nouveaux appareils et le bouton Fermer des messages.

## Appareils et fonctionnalités

| Fonctionnalité                       | Signification                                                                                                                                                                                        |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Batterie                             | Niveau de batterie, en %                                                                                                                                                                             |
| En charge                            | Branché (en charge ou chargé)                                                                                                                                                                        |
| Écran de veille                      | Activé : l'écran de veille peut apparaître selon les réglages de Kiosker. Désactivé : Kiosker l'empêche                                                                                              |
| Écran noir                           | Couvre la page d'un écran noir ; désactivé, il disparaît (avec un éventuel message) ; il dure 24 heures au plus                                                                                      |
| Mouvement devant l'écran             | Mouvement vu par la caméra frontale récemment (la dernière minute, ou les deux dernières lectures si l'intervalle est plus long) (demande **Activer le capteur caméra** dans Kiosker, Réglages, API) |
| Temps depuis le dernier toucher      | Minutes depuis le dernier toucher de l'écran                                                                                                                                                         |
| Recharger, Accueil, Sortir de veille | Boutons                                                                                                                                                                                              |

L'appareil affiche un badge **local** tant que l'iPad répond, et **injoignable** après deux lectures manquées.

## Scènes

- **Ouvrir une page web sur un kiosque** : une adresse complète commençant par `http://` ou `https://`.
- **Afficher un message sur un kiosque** : le texte couvre la page pendant la durée choisie (60 minutes par défaut), avec un bouton Fermer sauf si vous le désactivez. **Masquer le message** le retire.
- **Recharger**, **Revenir à l'accueil**, **Sortir un kiosque de veille**.
- Déclencheur **Kiosque en ligne / hors ligne** : par exemple, être prévenu quand l'iPad de l'entrée ne répond plus.
- Idée : quand le **temps depuis le dernier toucher** dépasse 15, revenir à la page d'accueil.

## Widget de tableau de bord

Le widget **iPad Kiosker** affiche la connexion, l'alimentation, l'écran de veille, l'écran noir, le dernier toucher et la version de l'application d'un kiosque, avec les boutons Recharger, Accueil et Réveiller. Chaque bouton peut être masqué dans les réglages du widget.

## Limites

- L'API Kiosker ne donne ni la page affichée ni la luminosité de l'écran, et iPadOS ne permet pas à une application d'éteindre l'écran : ces fonctions ne sont pas disponibles.
- Gladys lit l'iPad ; l'iPad ne prévient pas Gladys. Un changement apparaît à la lecture suivante.
- Kiosker doit être ouvert sur l'iPad pour que l'API réponde.
- Sans TLS, le jeton circule en clair sur le réseau local : activez TLS dans Kiosker si votre réseau est partagé.
- Sans lien avec Kiosker ni Top North AB.

## Dépannage

- **Pas de réponse** : vérifiez que l'iPad est allumé, que Kiosker est ouvert et que l'accès à l'API est activé ; vérifiez l'adresse et le port.
- **Jeton refusé** : un nouveau jeton a été généré dans Kiosker ; recopiez-le dans Gladys.
- **Adresse refusée** : le filtre IP est activé ; ajoutez l'adresse du serveur Gladys à la liste blanche.
- La fonctionnalité de mouvement reste vide : activez le capteur caméra dans Kiosker, Réglages, API.
