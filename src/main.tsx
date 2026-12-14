import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import 'swiper/css';
import 'swiper/css/a11y';
import './styles.css';
import './components/architectural-preloader.css';
import './soleira.css';
import './components/property-footer.css';
import './components/hero-catalog-spotlight.css';

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);

import './admin.css';
