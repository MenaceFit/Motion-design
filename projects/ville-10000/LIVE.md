# La Grande Place — live TikTok interactif (étude de conception)

> **Construit et testé** (2026-11-29) : démarrage `LISEZ-MOI.txt` (lanceurs double-clic), mode d'emploi `live/README-LIVE.md`, rapport de tests `live/TESTS.md`, skill `tiktok-live`.
> Concept final : le graffeur **peint la photo de profil** sur un mur, l'efface, passe au suivant (le texte ci-dessous est l'étude initiale).

**Le concept** : en live, une grande place au centre de la ville. Chaque personne qui **s'abonne pendant le live**
entre dans une file d'attente visible à l'écran. Un graffeur (un robot peintre) « peint » son personnage d'après
sa photo de profil, puis le personnage court jusqu'à sa maison. Un compteur affiche « abonnés → 10 000 ».
C'est le moteur d'abonnement le plus direct possible : le spectateur voit en direct la récompense de son abonnement.

---

## 1. Ce qui est faisable aujourd'hui (et ce qui ne l'est pas)

| Besoin | Solution | Statut |
|---|---|---|
| Recevoir en temps réel les abonnements, commentaires, likes et cadeaux d'un live | Bibliothèque **non officielle** `tiktok-live-connector` (Node.js) ou `TikTokLive` (Python). Elles lisent le flux interne « Webcast » de TikTok à partir du nom du compte en live. Leurs docs annoncent les événements chat, gift, like, **follow** et viewer, avec le pseudo, le nom et l'URL de la photo de profil. | Fonctionne, mais **pas d'API officielle** : ça peut casser à chaque mise à jour de TikTok. La connexion passe par un service de signature tiers (Euler Stream) qui a ses propres limites et clés. C'est une zone grise vis-à-vis des conditions de TikTok. |
| Diffuser la scène 3D | Scène 3D temps réel dans un navigateur, capturée par **TikTok LIVE Studio** ou **OBS** comme « source navigateur » | Standard, fiable |
| Créer le personnage d'après la photo | **Claude (vision)** analyse la photo et renvoie des paramètres de personnage (JSON validé), que le moteur `character-rig` construit | Faisable : réutilise directement les 22 métiers et le rig existants |
| Mémoriser les habitants | Même registre que les vidéos : `data/residents.json` | Le live alimente aussi les épisodes vidéo |

**Limite importante** : l'événement « follow » ne se déclenche que pour un abonnement fait pendant le live. Les
abonnés plus anciens ne déclenchent rien. Solution : ils écrivent **`!moi`** dans le chat pour entrer dans la file
(et un abonné récent passe en priorité).

---

## 2. Architecture

```
 TikTok LIVE ──(tiktok-live-connector)──► BRIDGE (Node.js, sur ton PC)
                                           ├─ dédoublonnage + modération du pseudo (shared/ingest.mjs, déjà écrit)
                                           ├─ file d'attente (abonnés du live d'abord, puis !moi)
                                           ├─ télécharge la photo (256 px, en mémoire, jamais stockée)
                                           ├─ Claude vision ─► paramètres du personnage (JSON)
                                           ├─ registre data/residents.json (numéro d'habitant définitif)
                                           └─ WebSocket ─► SCÈNE 3D temps réel (navigateur, GPU, 60 fps)
                                                              ├─ réutilise City.tsx / Character.tsx / Label.tsx
                                                              └─ capture TikTok LIVE Studio / OBS ─► TikTok
```

- **Réutilisation** : les composants actuels sont des fonctions de la frame. En live, la frame vient d'une horloge
  (`requestAnimationFrame`) au lieu de Remotion. La ville, les personnages et les étiquettes sont repris tels quels.
  Avec une carte graphique, on passe de ~2,5 s/image (rendu logiciel ici) à du 60 fps.
- **Débit** : une séquence graffeur dure environ 6 s. Si la file dépasse 10 personnes, on passe en mode « rafale »
  (3 personnages peints en même temps, 3 s chacun). Claude prépare les personnages suivants pendant l'animation en
  cours, donc son temps de réponse (quelques secondes) ne se voit pas à l'écran.
- **Mode secours** : si TikTok coupe le connecteur, le bridge bascule sur une saisie manuelle (tu tapes un pseudo,
  le personnage est créé) et le live continue.

---

## 3. Le rôle de Claude : le graffeur

Claude ne génère pas d'image. Il lit la photo de profil et choisit des paramètres dans le vocabulaire du rig, ce
qui garantit un style cohérent et un rendu instantané :

```ts
// bridge/graffeur.ts — esquisse (SDK officiel @anthropic-ai/sdk + zod)
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";

const Personnage = z.object({
  tenue: z.string().describe("couleur hex du haut, tirée des couleurs dominantes de la photo"),
  accent: z.string().describe("couleur hex secondaire"),
  cheveux: z.enum(["noir", "brun", "chatain", "blond", "roux", "colore", "aucun"]),
  accessoires: z.array(z.enum(["lunettes", "casquette", "bonnet", "casque_audio", "couronne", "oreilles_chat"])),
  metier: z.enum(["boulanger", "dj", "pompier", "gamer", "artiste", "musicien", "footballeur", "astronaute"]).nullable(),
  compagnon: z.enum(["chat", "chien", "aucun"]),
  photo_ok: z.boolean().describe("false si la photo est inappropriée : personnage par défaut"),
});

const client = new Anthropic();
export async function peindre(photoPng: Buffer, pseudo: string) {
  const r = await client.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 2000,
    output_config: { effort: "low", format: zodOutputFormat(Personnage) },
    system: "Tu es le graffeur d'une ville low-poly. Tu traduis une photo de profil en un petit personnage stylisé : " +
      "couleurs, coiffure, accessoires, ambiance (une photo de chat donne un compagnon chat, un logo de jeu donne gamer). " +
      "Tu ne cherches jamais à reproduire un visage et tu ne déduis rien sur l'origine, l'âge ou le genre.",
    messages: [{ role: "user", content: [
      { type: "image", source: { type: "base64", media_type: "image/png", data: photoPng.toString("base64") } },
      { type: "text", text: `Pseudo : ${pseudo}. Choisis les paramètres de son personnage.` },
    ] }],
  });
  return r.parsed_output; // null si la sortie n'a pas pu être validée -> personnage par défaut
}
```

- **Modèle** : `claude-opus-5-5`, avec un effort `low` pour la vitesse. Avant la mise en production, ajoute les
  fallbacks côté serveur (`fallbacks: "default"`, bêta `server-side-fallback-2026-07-01`) et vérifie leur
  syntaxe exacte avec `parse` dans le SDK. Je ne l'ai pas encore testé.
- **Coût estimé** (pas mesuré) : une photo de 256 px fait environ 90 tokens. Avec ~1 000 tokens d'entrée et
  ~150 de sortie par personne, on arrive à moins d'un centime avec Opus 5.5, soit ~70 $ pour 10 000 habitants.
  Haiku 5.5 coûterait environ 40 fois moins, au prix d'une interprétation moins fine. C'est ton choix.
- **Ce que Claude ne fait pas** : il ne reproduit pas de visage. Il ne déduit ni couleur de peau, ni âge, ni
  origine (la peau reste tirée du hash du pseudo, comme aujourd'hui). Il ne stocke aucune photo.

---

## 4. Règles et risques à valider avant de lancer

1. **Incitation à s'abonner** : TikTok exclut du fil Pour toi les « fausses incitations » à suivre ou à offrir
   des cadeaux (guide FYF cité par post2all.com ; je n'ai pas pu ouvrir la page officielle de TikTok, à vérifier
   de ton côté). Ici la récompense est réelle et donnée immédiatement, mais :
   - tiens toujours la promesse : tous les abonnés du live sont peints, sans exception ni tirage au sort ;
   - ne vends pas de coupe-file contre des cadeaux. Les cadeaux peuvent déclencher un effet visuel (feu
     d'artifice), mais jamais une priorité dans la file.
2. **Connecteur non officiel** : prévois que ça casse. Mets à jour la bibliothèque avant chaque live et garde le
   mode secours manuel.
3. **Photos de profil** : elles sont publiques, mais n'affiche pas la photo elle-même à l'écran, seulement le
   personnage peint. Si la photo est inappropriée, on crée un personnage par défaut.
4. **Mineurs** : beaucoup de comptes TikTok sont des mineurs. Il n'y a ni collecte de données au-delà du pseudo
   public, ni photo stockée, ni message privé.
5. **Pseudos** : la modération de `comments-ingest` s'applique aussi au live, avec une « liste noire » éditable
   pendant le live.

---

## 5. Plan de construction proposé

| Étape | Livrable | Test possible ici ? |
|---|---|---|
| 1 | Scène « Grande Place » temps réel (Vite + react-three-fiber) qui réutilise la ville et les personnages, plus un graffeur animé et une file d'attente | Oui, en images fixes |
| 2 | Bridge Node avec une **source simulée** (faux événements de test, jamais enregistrés dans le registre) + WebSocket | Oui |
| 3 | Graffeur Claude (vision → JSON) + intégration au rig | Oui, si une clé API Anthropic est configurée dans l'environnement |
| 4 | Connecteur TikTok réel | **Non** : il faut un compte en live et le réseau vers TikTok. À tester chez toi. |
| 5 | Répétition générale dans TikTok LIVE Studio / OBS, mode secours, liste noire | Chez toi |
