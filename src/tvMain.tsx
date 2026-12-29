import React from 'react';
import ReactDOM from 'react-dom/client';
import '../index.css';
import { TvDisplayApp } from './components/tv/TvDisplayApp';

const params = new URLSearchParams(window.location.search);
const initialDemo = params.get('demo') === '1' || params.get('demo') === 'true';

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <TvDisplayApp initialDemo={initialDemo} />
    </React.StrictMode>
);
