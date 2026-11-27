import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { appliquerMarque } from './config/brand.js';
import './index.css';

// La marque est appliquée avant le premier rendu : couleurs, titre, description.
appliquerMarque();

createRoot(document.getElementById('racine')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
