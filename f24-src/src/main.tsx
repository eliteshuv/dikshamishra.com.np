import {linkThemes} from './utils/navigation'
linkThemes('danfeTheme','https://danfe-club.cinemawatch.workers.dev')

import { createRoot } from 'react-dom/client';
import './index.css';
import './danfe.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  
    <App />
  
);
