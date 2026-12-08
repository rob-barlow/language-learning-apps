import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../src/style.css';
import './home.css';
import Home from './Home.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Home />
  </StrictMode>,
);
