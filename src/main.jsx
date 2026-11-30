import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as api from './data.js';
import Login from './components/Login.jsx';
import Dashboard from './components/Dashboard.jsx';
import { Brand, ErrorMessage } from './components/UI.jsx';
import { getTheme, applyTheme } from './theme.js';
import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/responsive.css';
import './styles/motion.css';
function App() {
    const [user, U] = useState(null), [loading, L] = useState(true), [error, E] = useState('');
    useEffect(() => { const theme = getTheme(); applyTheme(theme.mode, theme.color); api.current().then(U).catch(e => E(e.message)).finally(() => L(false)); }, []);
    if (loading)
        return <div className="startup" role="status"><Brand /><span>Loading workspace…</span></div>;
    return <>{error && <div className="startup-error"><ErrorMessage message={error}/></div>}{user ? <Dashboard user={user} onLogout={async () => { try {
        await api.logout();
        U(null);
        E('');
    }
    catch (e) {
        E(e.message);
    } }}/> : <Login onLogin={u => { U(u); E(''); }}/>}</>;
}
createRoot(document.getElementById('root')).render(<App />);
