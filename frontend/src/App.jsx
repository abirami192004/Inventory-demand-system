import { useState } from 'react';
import { session } from './api';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Products from './pages/Products.jsx';
import Movements from './pages/Movements.jsx';
import Reorder from './pages/Reorder.jsx';
import Suppliers from './pages/Suppliers.jsx';

const PAGES = { Dashboard, Products, 'Stock log': Movements, Reorder, Suppliers };

export default function App() {
  const [user, setUser] = useState(session.user());
  const [page, setPage] = useState('Dashboard');
  if (!user) return <Login onAuth={setUser} />;
  const Page = PAGES[page];
  const signOut = () => { session.clear(); setUser(null); };

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">Stockroom</div>
        <nav>
          {Object.keys(PAGES).map((p) => (
            <button key={p} className={p === page ? 'active' : ''} onClick={() => setPage(p)}>{p}</button>
          ))}
        </nav>
        <div className="me">
          <div>{user.name}</div>
          <small>{user.role === 'admin' ? 'Administrator' : 'Staff'}</small>
          <button className="link" onClick={signOut}>Sign out</button>
        </div>
      </aside>
      <main><Page user={user} /></main>
    </div>
  );
}
