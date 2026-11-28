import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { Err } from '../ui.jsx';

export default function Suppliers({ user }) {
  const isAdmin = user.role === 'admin';
  const [list, setList] = useState([]);
  const [f, setF] = useState({ name: '', email: '', phone: '' });
  const [err, setErr] = useState('');
  const load = useCallback(() => { api('/suppliers').then(setList).catch((e) => setErr(e.message)); }, []);
  useEffect(load, [load]);

  async function add(e) {
    e.preventDefault(); setErr('');
    try { await api('/suppliers', { method: 'POST', body: f }); setF({ name: '', email: '', phone: '' }); load(); }
    catch (e2) { setErr(e2.message); }
  }
  async function remove(s) {
    if (!confirm(`Delete ${s.name}? Products keep working but lose this supplier.`)) return;
    try { await api(`/suppliers/${s.id}`, { method: 'DELETE' }); load(); } catch (e) { setErr(e.message); }
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <>
      <h1>Suppliers</h1>
      <Err msg={err} />
      {isAdmin && (
        <form className="editor" onSubmit={add}>
          <h2>Add a supplier</h2>
          <div className="grid">
            <label>Name<input className="form-control" value={f.name} onChange={set('name')} required /></label>
            <label>Email<input className="form-control" type="email" value={f.email} onChange={set('email')} /></label>
            <label>Phone<input className="form-control" value={f.phone} onChange={set('phone')} /></label>
          </div>
          <button className="btn btn-primary btn-sm mt-3">Add supplier</button>
        </form>
      )}
      <table className="table">
        <thead><tr><th>Name</th><th>Email</th><th>Phone</th>{isAdmin && <th />}</tr></thead>
        <tbody>
          {list.length === 0 && <tr><td colSpan={4} className="muted">No suppliers yet.</td></tr>}
          {list.map((s) => (
            <tr key={s.id}><td>{s.name}</td><td>{s.email}</td><td>{s.phone}</td>
              {isAdmin && <td className="text-end"><button className="btn btn-link btn-sm text-danger" onClick={() => remove(s)}>Delete</button></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
