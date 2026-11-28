import React from 'react';
import {createRoot} from 'react-dom/client';
import '@fontsource/archivo-black/400.css';
import {LiveApp} from './LiveApp';

// Le canvas fait toujours 1080×1920 (format live vertical) ; on l'adapte à la fenêtre si elle est plus petite (aperçu).
const root = document.getElementById('root')!;
const fit = () => {const k = Math.min(innerWidth / 1080, innerHeight / 1920); root.style.transform = `scale(${k})`;};
addEventListener('resize', fit); fit();

Promise.all([
  document.fonts.load('100px "Archivo Black"', 'AÉ0'),
  document.fonts.load('100px "Noto Color Emoji"', '🎨').catch(() => null),
]).finally(() => createRoot(root).render(<LiveApp />));
