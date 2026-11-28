import { useState } from 'react';
import { api, session } from '../api';
import { Err } from '../ui.jsx';

export default function Login({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setErr('');
    try {
      const body = mode === 'login' ? { email: f.email, password: f.password } : f;
      const { token, user } = await api(`/auth/${mode}`, { method: 'POST', body });
      session.save(token, user);
      onAuth(user);
    } catch (e2) { setErr(e2.message); }
  }

  return (
    <div className="login">
      <div className="login-art">
        <h1>Know what to order before the shelf is empty.</h1>
        <p>Stockroom tracks every sale, forecasts demand, and tells you what to reorder and how much.</p>
      </div>
      <form onSubmit={submit} className="login-form">
        <h2>{mode === 'login' ? 'Sign in' : 'Create your account'}</h2>
        <Err msg={err} />
        {mode === 'register' && (
          <label>Name<input className="form-control" value={f.name} onChange={set('name')} required /></label>
        )}
        <label>Email<input className="form-control" type="email" value={f.email} onChange={set('email')} required /></label>
        <label>Password<input className="form-control" type="password" minLength={6} value={f.password} onChange={set('password')} required /></label>
        <button className="btn btn-primary w-100">{mode === 'login' ? 'Sign in' : 'Create account'}</button>
        <button type="button" className="link mt-3" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErr(''); }}>
          {mode === 'login' ? 'New here? Create an account' : 'Have an account? Sign in'}
        </button>
        <small className="text-muted d-block mt-3">Demo: admin@demo.com / admin123 · user@demo.com / user123</small>
      </form>
    </div>
  );
}
