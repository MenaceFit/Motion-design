// Vidéo n°1 « La ville est vide » — SOURCE UNIQUE DE VÉRITÉ du minutage.
// Lue par Remotion (animation) ET par scripts/audio.py (SFX calés à la frame).
// Toutes les valeurs sont en frames à 30 fps. Durée 600 f = 20,0 s, boucle 599 -> 0.

export const FPS = 30;
export const DURATION = 600;

export const V1 = {
  // Lampadaire du héros : éteint -> grésille -> allumé ... -> grésille -> éteint (raccord boucle)
  lampFlickerOn: [[0, 0], [6, 0], [7, 0.55], [8, 0.05], [10, 0.8], [11, 0.1], [13, 0], [16, 0.35], [17, 0.9], [18, 0.2], [21, 0.6], [22, 0.15], [25, 1], [26, 0.7], [28, 1]],
  lampFlickerOff: [[570, 1], [572, 0.25], [573, 0.8], [575, 0.1], [577, 0.6], [578, 0.05], [581, 0.35], [584, 0]],

  // Caméra : clés {f, target[x,y,z] | 'lamp' | 'slot' | 'house', dist, az(deg), el(deg), fov, ease}
  // ease = courbe utilisée pour aller de la clé précédente à celle-ci.
  camera: [
    {f: 0, at: 'lamp', dist: 4.5, az: 74, el: 7, fov: 32},
    {f: 34, at: 'lamp', dist: 4.8, az: 70, el: 8, fov: 32, ease: 'sine'},
    {f: 104, at: 'wide', dist: 64, az: 38, el: 40, fov: 26, ease: 'reveal'},
    {f: 138, at: 'ghost', dist: 9.6, az: 24, el: 17, fov: 27, ease: 'expoInOut'},
    {f: 208, at: 'ghost', dist: 9.0, az: 19, el: 16, fov: 27, ease: 'linear'},
    {f: 290, at: 'house', dist: 7.6, az: 14, el: 14, fov: 27, ease: 'push'},
    {f: 328, at: 'house', dist: 7.3, az: 12, el: 14, fov: 27, ease: 'linear'},
    {f: 346, at: 'swap', dist: 8.4, az: 8, el: 14, fov: 27, ease: 'expoInOut'},
    {f: 440, at: 'swap', dist: 7.9, az: 3, el: 13, fov: 27, ease: 'linear'},
    {f: 492, at: 'wide2', dist: 50, az: 34, el: 36, fov: 26, ease: 'reveal'},
    {f: 540, at: 'wide2', dist: 48, az: 33, el: 36, fov: 26, ease: 'linear'},
    {f: 568, at: 'lamp', dist: 4.8, az: 70, el: 8, fov: 32, ease: 'push'},
    {f: 600, at: 'lamp', dist: 4.5, az: 74, el: 7, fov: 32, ease: 'sine'},
  ],
  shake: [{f: 0, amp: 0.05, decay: 18}, {f: 28, amp: 0.035, decay: 10}, {f: 584, amp: 0.02, decay: 10}],

  // Fondu : noir partiel au début (réveil) et à la fin (raccord) — même valeur aux deux bouts
  fade: [[0, 0.5], [10, 0], [578, 0], [599, 0.5]],

  slotBlink: [104, 136],  // anneau qui clignote devant la maison n°1
  ghostPop: 132,          // apparition du fantôme
  labelPop: 141,          // étiquette TON PSEUDO
  ghostOut: 324,
  windowOn: 222,          // la fenêtre s'allume
  wave: [234, 300],       // salut de la main
  // Swap rapide de tenues sur le même personnage (lisible en vertical) : boulanger -> DJ -> pompier
  swaps: [
    {job: 'boulanger', at: 334},
    {job: 'dj', at: 368},
    {job: 'pompier', at: 402},
  ],
  swapsOut: 444,
  halo: [460, 545],       // halo qui pulse devant la maison n°1
  counter: {in: 44, ticks: [60, 72, 84], out: 548, hide: [322, 456]}, // masqué pendant le swap des métiers

  captions: [
    {id: 'hook', from: 0, to: 40, lines: ['CETTE VILLE', 'EST VIDE.'], y: 300, size: 132, mode: 'punch'},
    {id: 'comment', from: 110, to: 206, lines: ['COMMENTE', 'TON PSEUDO'], y: 1236, size: 118, mode: 'words', accent: 1},
    {id: 'live', from: 214, to: 326, lines: ['ABONNE-TOI…', '…ET TU VIS ICI.'], y: 1140, size: 116, mode: 'words', accent: 1},
    {id: 'metier', from: 334, to: 448, lines: ['PSEUDO + MÉTIER', '= TON PERSONNAGE'], y: 1262, size: 96, mode: 'words', accent: 1},
    {id: 'first', from: 458, to: 540, lines: ['LE 1^ER COMMENTAIRE', '= HABITANT N°1'], y: 1180, size: 94, mode: 'words', accent: 1},
    {id: 'cta', from: 546, to: 594, lines: ['ABONNE-TOI', 'POUR TE VOIR', 'DEMAIN'], y: 330, size: 112, mode: 'words', accent: 0},
  ],

  // Bouton « S'ABONNER » (générique, pas la charte TikTok) : pop, tap, devient « ABONNÉ »
  follow: [
    {at: 222, tap: 262, out: 326, y: 1418},
    {at: 552, tap: 564, out: 594, y: 720},
  ],

  // Voix off (ElevenLabs, 1 fichier par réplique dans voix/video-01/<id>.mp3|wav) — voir voix/video-01/SCRIPT-ELEVENLABS.md
  // f = frame où la réplique commence ; max = durée max (s) avant le plan suivant.
  voice: [
    {id: 'v1', f: 3, max: 1.5, text: 'Cette ville est vide.'},
    {id: 'v2', f: 42, max: 2.1, text: 'Zéro habitant… sur dix mille.'},
    {id: 'v3', f: 112, max: 3.0, text: 'Commente ton pseudo… et ton personnage apparaît ici.'},
    {id: 'v4', f: 216, max: 3.4, text: 'Abonne-toi… ta fenêtre s\'allume. Tu vis ici.'},
    {id: 'v5', f: 334, max: 3.6, text: 'Ajoute ton métier : boulanger… DJ… pompier.'},
    {id: 'v6', f: 458, max: 2.9, text: 'Le premier qui commente devient l\'habitant numéro un.'},
    {id: 'v7', f: 548, max: 1.7, text: 'Abonne-toi pour te voir demain.'},
  ],

  // SFX : {f, sfx, gain(dB)} — chaque son a une fonction (voir SOUND_CUES.md)
  sfx: [
    {f: 0, sfx: 'thump', gain: -6, why: 'punch du hook'},
    {f: 6, sfx: 'sizzle', gain: -8, why: 'lampadaire qui grésille'},
    {f: 28, sfx: 'lamp_on', gain: -7, why: 'le lampadaire s\'allume'},
    {f: 34, sfx: 'whoosh_long', gain: -11, why: 'dolly arrière (révélation)'},
    {f: 60, sfx: 'tick', gain: -9, why: 'compteur tick sur 0'},
    {f: 72, sfx: 'tick', gain: -9, why: 'compteur tick sur 0'},
    {f: 84, sfx: 'tick', gain: -8, why: 'compteur tick sur 0'},
    {f: 106, sfx: 'blip', gain: -14, why: 'emplacement vide clignote'},
    {f: 116, sfx: 'blip', gain: -14, why: 'emplacement vide clignote'},
    {f: 126, sfx: 'blip', gain: -14, why: 'emplacement vide clignote'},
    {f: 132, sfx: 'pop', gain: -6, why: 'pop du personnage fantôme'},
    {f: 141, sfx: 'boing', gain: -10, why: 'étiquette qui rebondit'},
    {f: 208, sfx: 'swish', gain: -14, why: 'push-in sur la maison'},
    {f: 222, sfx: 'switch', gain: -8, why: 'interrupteur de la fenêtre'},
    {f: 224, sfx: 'warm_glow', gain: -10, why: 'lumière chaude qui s\'étend'},
    {f: 236, sfx: 'chime', gain: -15, why: 'salut de la main'},
    {f: 262, sfx: 'click', gain: -9, why: 'tap sur S\'ABONNER'},
    {f: 265, sfx: 'blip', gain: -12, why: 'devient ABONNÉ'},
    {f: 326, sfx: 'swish', gain: -13, why: 'le fantôme laisse place aux variantes'},
    {f: 334, sfx: 'pop', gain: -6, why: 'boulanger pop'},
    {f: 339, sfx: 'pop_hi', gain: -10, why: 'accessoire (toque) pop'},
    {f: 348, sfx: 'hop', gain: -13, why: 'petit saut de joie'},
    {f: 365, sfx: 'swish', gain: -13, why: 'swap de tenue'},
    {f: 368, sfx: 'pop', gain: -6, why: 'DJ pop'},
    {f: 373, sfx: 'pop_hi', gain: -10, why: 'accessoire (casque) pop'},
    {f: 382, sfx: 'hop', gain: -13, why: 'petit saut de joie'},
    {f: 399, sfx: 'swish', gain: -13, why: 'swap de tenue'},
    {f: 402, sfx: 'pop', gain: -6, why: 'pompier pop'},
    {f: 407, sfx: 'pop_hi', gain: -10, why: 'accessoire (casque) pop'},
    {f: 416, sfx: 'hop', gain: -12, why: 'saut de joie'},
    {f: 444, sfx: 'whoosh_long', gain: -13, why: 'retour plan large'},
    {f: 470, sfx: 'shimmer', gain: -15, why: 'halo qui pulse'},
    {f: 500, sfx: 'shimmer', gain: -16, why: 'halo qui pulse'},
    {f: 530, sfx: 'shimmer', gain: -17, why: 'halo qui pulse'},
    {f: 542, sfx: 'whoosh_long', gain: -12, why: 'retour au lampadaire'},
    {f: 564, sfx: 'click', gain: -9, why: 'tap sur S\'ABONNER'},
    {f: 567, sfx: 'blip', gain: -12, why: 'devient ABONNÉ'},
    {f: 570, sfx: 'sizzle', gain: -9, why: 'le lampadaire grésille'},
    {f: 584, sfx: 'power_down', gain: -9, why: 'le lampadaire s\'éteint'},
  ],
  // Musique : boucle originale de 20 s (8 mesures à 96 BPM), mixée plus bas aux extrémités
  music: {bpm: 96, bars: 8, duck: [[0, -9], [30, 0], [560, 0], [600, -9]]},
};
