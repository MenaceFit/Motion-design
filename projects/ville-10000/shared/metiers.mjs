// Métiers, couleurs et accessoires — données partagées entre comments-ingest (détection) et character-rig (rendu).
// Ajouter un métier = ajouter une entrée ici (synonymes + tenue + pièces d'accessoire). Aucun code à toucher.
//
// Pièce d'accessoire : {g: géométrie, at: point d'attache, p: position, r: rotation (rad), s: échelle, c: couleur, e?: émissif}
//   g ∈ box | sphere | half | cyl | cone | torus | arc | capsule     at ∈ head | body | handR | handL | root
//   Repère personnage : pieds y=0, centre tête y=0.90 (rayon 0.27), buste y=0.47, mains au bout des bras.

const toque = [
  {g: 'cyl', at: 'head', p: [0, 0.24, 0], s: [0.17, 0.16, 0.17], c: '#ffffff'},
  {g: 'sphere', at: 'head', p: [0, 0.37, 0], s: [0.22, 0.14, 0.22], c: '#ffffff'},
];
const glasses = [
  {g: 'torus', at: 'head', p: [-0.1, 0.03, 0.255], s: [0.065, 0.065, 0.065], c: '#1c1c28'},
  {g: 'torus', at: 'head', p: [0.1, 0.03, 0.255], s: [0.065, 0.065, 0.065], c: '#1c1c28'},
];
const headphones = (cup) => [
  {g: 'arc', at: 'head', p: [0, 0.02, 0], s: [0.29, 0.29, 0.29], c: '#23232f'},
  {g: 'cyl', at: 'head', p: [-0.28, 0.0, 0], r: [0, 0, Math.PI / 2], s: [0.1, 0.08, 0.1], c: cup, e: 0.5},
  {g: 'cyl', at: 'head', p: [0.28, 0.0, 0], r: [0, 0, Math.PI / 2], s: [0.1, 0.08, 0.1], c: cup, e: 0.5},
];

export const METIERS = {
  boulanger: {label: 'BOULANGER', emoji: '🥖', syn: ['boulanger', 'boulangère', 'boulangere', 'baker'],
    shirt: '#f4efe6', pants: '#6b5a4a', parts: [...toque,
      {g: 'capsule', at: 'handR', p: [0.02, 0.05, 0.08], r: [0.3, 0, 0.9], s: [0.05, 0.55, 0.05], c: '#d9a35b'}]},
  patissier: {label: 'PÂTISSIER', emoji: '🧁', syn: ['patissier', 'pâtissier', 'pâtissière', 'patissiere'],
    shirt: '#fbe3ec', pants: '#6b5a4a', parts: [...toque,
      {g: 'cyl', at: 'handR', p: [0, 0.02, 0.1], s: [0.12, 0.09, 0.12], c: '#f19ab5'},
      {g: 'sphere', at: 'handR', p: [0, 0.09, 0.1], s: [0.035, 0.035, 0.035], c: '#d62839'}]},
  cuisinier: {label: 'CUISINIER', emoji: '🍳', syn: ['cuisinier', 'cuisinière', 'cuisiniere', 'chef', 'cuistot'],
    shirt: '#ffffff', pants: '#2d2d3a', parts: [...toque,
      {g: 'cyl', at: 'handR', p: [0, 0, 0.12], r: [Math.PI / 2, 0, 0], s: [0.13, 0.025, 0.13], c: '#2f2f38'}]},
  dj: {label: 'DJ', emoji: '🎧', syn: ['dj', 'deejay', 'disc-jockey', 'mix'],
    shirt: '#7b5cff', pants: '#1c1c2e', parts: [...headphones('#ff4fd8'),
      {g: 'sphere', at: 'head', p: [-0.095, 0.035, 0.25], s: [0.07, 0.05, 0.025], c: '#101018'},
      {g: 'sphere', at: 'head', p: [0.095, 0.035, 0.25], s: [0.07, 0.05, 0.025], c: '#101018'},
      {g: 'box', at: 'head', p: [0, 0.05, 0.262], s: [0.08, 0.015, 0.015], c: '#101018'},
      {g: 'cyl', at: 'handR', p: [0, 0, 0.1], r: [Math.PI / 2, 0, 0], s: [0.17, 0.015, 0.17], c: '#111111'},
      {g: 'cyl', at: 'handR', p: [0, 0, 0.11], r: [Math.PI / 2, 0, 0], s: [0.05, 0.02, 0.05], c: '#ff4fd8', e: 0.6}]},
  pompier: {label: 'POMPIER', emoji: '🚒', syn: ['pompier', 'pompière', 'pompiere', 'sapeur', 'firefighter'],
    shirt: '#1f2b4d', pants: '#1f2b4d', parts: [
      {g: 'half', at: 'head', p: [0, 0.13, -0.03], s: [0.3, 0.24, 0.3], c: '#d8382c'},
      {g: 'cyl', at: 'head', p: [0, 0.13, -0.01], s: [0.34, 0.025, 0.35], c: '#b82a20'},
      {g: 'box', at: 'head', p: [0, 0.27, 0.22], r: [-0.5, 0, 0], s: [0.1, 0.09, 0.03], c: '#f2c230', e: 0.3},
      {g: 'capsule', at: 'head', p: [0, 0.37, -0.03], r: [Math.PI / 2, 0, 0], s: [0.03, 0.3, 0.03], c: '#b82a20'},
      {g: 'cyl', at: 'body', p: [0, -0.07, 0], s: [0.215, 0.045, 0.215], c: '#f2d23c', e: 0.25},
      {g: 'cyl', at: 'body', p: [0, 0.07, 0], s: [0.205, 0.035, 0.205], c: '#d0d4dc'}]},
  medecin: {label: 'MÉDECIN', emoji: '🩺', syn: ['medecin', 'médecin', 'docteur', 'doctor', 'toubib'],
    shirt: '#f7f7f7', pants: '#3b5998', parts: [
      {g: 'torus', at: 'body', p: [0, 0.06, 0.16], r: [0.4, 0, 0], s: [0.1, 0.1, 0.1], c: '#30303c'},
      {g: 'sphere', at: 'body', p: [0, -0.04, 0.2], s: [0.035, 0.035, 0.035], c: '#c0c4cc'}]},
  infirmier: {label: 'INFIRMIER', emoji: '💉', syn: ['infirmier', 'infirmière', 'infirmiere', 'nurse'],
    shirt: '#7fd1c7', pants: '#7fd1c7', parts: [
      {g: 'box', at: 'head', p: [0, 0.27, 0.02], s: [0.26, 0.08, 0.2], c: '#ffffff'},
      {g: 'box', at: 'head', p: [0, 0.28, 0.125], s: [0.08, 0.025, 0.012], c: '#e03a3a'},
      {g: 'box', at: 'head', p: [0, 0.28, 0.125], s: [0.025, 0.08, 0.012], c: '#e03a3a'}]},
  policier: {label: 'POLICIER', emoji: '👮', syn: ['policier', 'policière', 'policiere', 'police', 'flic', 'gendarme'],
    shirt: '#3a6fd0', pants: '#1f2b4d', parts: [
      {g: 'cyl', at: 'head', p: [0, 0.22, 0], s: [0.25, 0.12, 0.25], c: '#1f2b4d'},
      {g: 'box', at: 'head', p: [0, 0.17, 0.21], r: [0.25, 0, 0], s: [0.3, 0.03, 0.16], c: '#111522'},
      {g: 'box', at: 'head', p: [0, 0.24, 0.25], s: [0.07, 0.07, 0.02], c: '#f2c230'}]},
  artiste: {label: 'ARTISTE', emoji: '🎨', syn: ['artiste', 'peintre', 'artist', 'dessinateur', 'dessinatrice', 'illustrateur', 'illustratrice'],
    shirt: '#2c3e50', pants: '#3d3d4f', parts: [
      {g: 'cyl', at: 'head', p: [0.03, 0.24, 0], r: [0, 0, -0.25], s: [0.26, 0.06, 0.26], c: '#c0392b'},
      {g: 'sphere', at: 'head', p: [0.05, 0.29, 0], s: [0.04, 0.04, 0.04], c: '#c0392b'},
      {g: 'cyl', at: 'handR', p: [0, 0, 0.1], r: [Math.PI / 2, 0, 0], s: [0.14, 0.02, 0.11], c: '#d9b38c'},
      {g: 'sphere', at: 'handR', p: [-0.05, 0.03, 0.12], s: [0.03, 0.02, 0.03], c: '#e74c3c'},
      {g: 'sphere', at: 'handR', p: [0.04, 0.04, 0.12], s: [0.03, 0.02, 0.03], c: '#3498db'}]},
  jardinier: {label: 'JARDINIER', emoji: '🌻', syn: ['jardinier', 'jardinière', 'jardiniere', 'paysagiste', 'fleuriste', 'agriculteur', 'agricultrice', 'fermier', 'fermière'],
    shirt: '#5a8f3c', pants: '#4a6fa5', parts: [
      {g: 'cyl', at: 'head', p: [0, 0.18, 0], s: [0.44, 0.025, 0.44], c: '#e3c07a'},
      {g: 'cyl', at: 'head', p: [0, 0.25, 0], s: [0.22, 0.13, 0.22], c: '#e3c07a'},
      {g: 'sphere', at: 'handR', p: [0, 0.12, 0.06], s: [0.07, 0.07, 0.03], c: '#f5c518'},
      {g: 'capsule', at: 'handR', p: [0, 0.02, 0.06], s: [0.012, 0.16, 0.012], c: '#3f7d3a'}]},
  musicien: {label: 'MUSICIEN', emoji: '🎸', syn: ['musicien', 'musicienne', 'guitariste', 'pianiste', 'batteur', 'rockeur', 'rockeuse'],
    shirt: '#22222e', pants: '#3a3a4a', parts: [
      {g: 'sphere', at: 'body', p: [0.04, -0.06, 0.22], s: [0.17, 0.2, 0.06], c: '#c46a2e'},
      {g: 'box', at: 'body', p: [0.2, 0.13, 0.23], r: [0, 0, -0.9], s: [0.05, 0.34, 0.03], c: '#4a2e1a'}]},
  chanteur: {label: 'CHANTEUR', emoji: '🎤', syn: ['chanteur', 'chanteuse', 'rappeur', 'rappeuse', 'singer'],
    shirt: '#e84393', pants: '#22222e', parts: [
      {g: 'capsule', at: 'handR', p: [0, 0.06, 0.06], s: [0.025, 0.12, 0.025], c: '#2a2a35'},
      {g: 'sphere', at: 'handR', p: [0, 0.17, 0.06], s: [0.05, 0.05, 0.05], c: '#b8bcc8'}]},
  footballeur: {label: 'FOOTBALLEUR', emoji: '⚽', syn: ['footballeur', 'footballeuse', 'foot', 'football', 'footeux', 'sportif', 'sportive'],
    shirt: '#1e90ff', pants: '#ffffff', parts: [
      {g: 'sphere', at: 'root', p: [0.28, 0.1, 0.22], s: [0.1, 0.1, 0.1], c: '#f5f5f5'},
      {g: 'box', at: 'body', p: [0, 0.02, 0.2], s: [0.12, 0.12, 0.01], c: '#ffffff'}]},
  astronaute: {label: 'ASTRONAUTE', emoji: '🚀', syn: ['astronaute', 'cosmonaute', 'spationaute', 'astronaut'],
    shirt: '#e8e8f0', pants: '#e8e8f0', parts: [
      {g: 'sphere', at: 'head', p: [0, 0.01, 0], s: [0.36, 0.36, 0.36], c: '#9fd4ff', o: 0.35},
      {g: 'box', at: 'body', p: [0, 0.05, -0.2], s: [0.28, 0.3, 0.12], c: '#c8ccd8'}]},
  prof: {label: 'PROF', emoji: '📚', syn: ['prof', 'professeur', 'professeure', 'enseignant', 'enseignante', 'instit', 'maitresse', 'maîtresse', 'teacher'],
    shirt: '#8e6c4a', pants: '#3d3d4f', parts: [...glasses,
      {g: 'box', at: 'handR', p: [0, 0.02, 0.08], s: [0.16, 0.2, 0.05], c: '#c0392b'}]},
  developpeur: {label: 'DÉVELOPPEUR', emoji: '💻', syn: ['developpeur', 'développeur', 'développeuse', 'developpeuse', 'dev', 'codeur', 'codeuse', 'programmeur', 'informaticien', 'informaticienne'],
    shirt: '#34495e', pants: '#2c2c38', parts: [...glasses,
      {g: 'box', at: 'handR', p: [-0.05, 0.02, 0.1], r: [0.4, 0, 0], s: [0.3, 0.02, 0.2], c: '#b8bcc8'},
      {g: 'box', at: 'handR', p: [-0.05, 0.1, 0.0], r: [-0.3, 0, 0], s: [0.3, 0.2, 0.015], c: '#5fd3ff', e: 0.6}]},
  gamer: {label: 'GAMER', emoji: '🎮', syn: ['gamer', 'gameuse', 'joueur', 'joueuse', 'streamer', 'streameuse', 'esport'],
    shirt: '#1abc9c', pants: '#22222e', parts: [...headphones('#1abc9c'),
      {g: 'box', at: 'handR', p: [-0.06, 0.02, 0.1], s: [0.2, 0.06, 0.1], c: '#2a2a35'}]},
  mecanicien: {label: 'MÉCANICIEN', emoji: '🔧', syn: ['mecanicien', 'mécanicien', 'mécanicienne', 'mecanicienne', 'garagiste', 'plombier', 'plombière', 'électricien', 'electricien', 'bricoleur'],
    shirt: '#e67e22', pants: '#2f4f7f', parts: [
      {g: 'cyl', at: 'head', p: [0, 0.2, 0], s: [0.25, 0.11, 0.25], c: '#2f4f7f'},
      {g: 'box', at: 'head', p: [0, 0.16, -0.22], s: [0.24, 0.03, 0.14], c: '#2f4f7f'},
      {g: 'box', at: 'handR', p: [0, 0.08, 0.05], s: [0.04, 0.24, 0.02], c: '#aeb4c0'}]},
  coiffeur: {label: 'COIFFEUR', emoji: '💇', syn: ['coiffeur', 'coiffeuse', 'barbier', 'barber', 'esthéticienne', 'estheticienne'],
    shirt: '#22222e', pants: '#22222e', parts: [
      {g: 'box', at: 'handR', p: [0, 0.08, 0.06], s: [0.03, 0.2, 0.015], c: '#d0d4dc'},
      {g: 'torus', at: 'handR', p: [0, -0.02, 0.06], s: [0.035, 0.035, 0.035], c: '#e84393'}]},
  magicien: {label: 'MAGICIEN', emoji: '🎩', syn: ['magicien', 'magicienne', 'sorcier', 'sorcière', 'sorciere', 'magie'],
    shirt: '#4b2a6b', pants: '#1b1b28', parts: [
      {g: 'cyl', at: 'head', p: [0, 0.2, 0], s: [0.34, 0.03, 0.34], c: '#15151f'},
      {g: 'cyl', at: 'head', p: [0, 0.38, 0], s: [0.21, 0.34, 0.21], c: '#15151f'},
      {g: 'cyl', at: 'head', p: [0, 0.25, 0], s: [0.215, 0.05, 0.215], c: '#c0392b'},
      {g: 'capsule', at: 'handR', p: [0, 0.1, 0.06], r: [0.3, 0, 0.3], s: [0.02, 0.28, 0.02], c: '#15151f'}]},
  pirate: {label: 'PIRATE', emoji: '🏴‍☠️', syn: ['pirate', 'corsaire', 'marin', 'capitaine'],
    shirt: '#c0392b', pants: '#2c2c38', parts: [
      {g: 'half', at: 'head', p: [0, 0.12, 0], s: [0.3, 0.2, 0.3], c: '#15151f'},
      {g: 'cyl', at: 'head', p: [0, 0.13, 0], s: [0.4, 0.03, 0.3], c: '#15151f'},
      {g: 'box', at: 'head', p: [0.1, 0.04, 0.255], s: [0.09, 0.08, 0.02], c: '#0d0d12'}]},
  roi: {label: 'ROI', emoji: '👑', syn: ['roi', 'reine', 'prince', 'princesse', 'king', 'queen'],
    shirt: '#8e44ad', pants: '#2c2c38', parts: [
      {g: 'cyl', at: 'head', p: [0, 0.27, 0], s: [0.17, 0.09, 0.17], c: '#f2c230', e: 0.3},
      {g: 'cone', at: 'head', p: [0.11, 0.36, 0], s: [0.04, 0.09, 0.04], c: '#f2c230', e: 0.3},
      {g: 'cone', at: 'head', p: [-0.11, 0.36, 0], s: [0.04, 0.09, 0.04], c: '#f2c230', e: 0.3},
      {g: 'cone', at: 'head', p: [0, 0.37, 0.11], s: [0.04, 0.09, 0.04], c: '#f2c230', e: 0.3},
      {g: 'cone', at: 'head', p: [0, 0.37, -0.11], s: [0.04, 0.09, 0.04], c: '#f2c230', e: 0.3}]},
};

export const COULEURS = {
  rouge: '#e0493a', bleu: '#3a7be0', vert: '#3fae5a', jaune: '#f2c230', orange: '#f08a2c', violet: '#8e5cd6',
  rose: '#f07fb2', noir: '#2a2a33', blanc: '#f2f2f2', gris: '#8d93a3', marron: '#8a5a3c', turquoise: '#2ec4b6',
  'bleu ciel': '#7fc8f8', 'bleu marine': '#1f2b4d', 'vert pomme': '#8bd346', bordeaux: '#7a1f3d', doré: '#d4a83a',
  dore: '#d4a83a', or: '#d4a83a', argent: '#b8bcc8', beige: '#d9c3a0', kaki: '#6b7a3c', corail: '#ff7f6a',
  red: '#e0493a', blue: '#3a7be0', green: '#3fae5a', yellow: '#f2c230', purple: '#8e5cd6', pink: '#f07fb2',
  black: '#2a2a33', white: '#f2f2f2',
};
