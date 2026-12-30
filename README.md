# THED SERVICE, site 3D immersif

Site vitrine pour un transitaire et commissionnaire en douane à Douala (Cameroun).
Au défilement, on suit un conteneur du navire jusqu'à la livraison : port, grue, contrôle en douane, avion, route, entrepôt.

![Première vue du site](assets/reel/premiere-vue.webp)

## Technique

- HTML, CSS et JavaScript, sans framework ni étape de build
- Three.js pour la 3D, Lenis pour le défilement
- Ombres et lumière précalculées dans Blender, puis appliquées dans la page
- Image fixe à l'ouverture, remplacée par la 3D dès qu'elle est prête
- Version allégée sur téléphone, et version sans 3D : `index.html?sans3d`

## Lancer en local

```
python -m http.server 8000
```

Puis ouvrir http://localhost:8000.

## À savoir

- Version de démonstration : l'envoi des formulaires par e-mail n'est pas actif ici.
- Les images sont des illustrations, pas des photos de l'activité de la société.
- Matières : Poly Haven (CC0) et illustrations générées.
- Le nom, le logo et les textes appartiennent à THED SERVICE.
