import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail } from 'lucide-react';
import AuthShell from '../../components/AuthShell';
import { Field } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { errorAlert, promptText, success, toast } from '../../lib/alert';
import { DEMO_ADMIN, DEMO_MEMBER, DEMO_PASSWORD } from '../../data/config';
import { ApiError, forgotPasswordRequest } from '../../lib/api';

export default function Login() {
  const { login, currentUser } = useStore();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // true selama menunggu jawaban backend → tombol dimatikan supaya tidak diklik 2x
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Setiap kali currentUser berubah: kalau sudah ada yang login, pindahkan ke halamannya.
  // Ini juga berlaku kalau user yang SUDAH login membuka /login lagi.
  useEffect(() => {
    if (!currentUser) return;

    if (currentUser.role === 'admin') {
      navigate('/admin', { replace: true });
    } else {
      navigate('/catalogue', { replace: true });
    }
  }, [currentUser, navigate]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault(); // cegah browser reload halaman

    setIsSubmitting(true);
    const result = await login(email, password); // tunggu jawaban backend
    setIsSubmitting(false);

    if (!result.ok) {
      errorAlert('Sign in failed', result.message);
      return;
    }
    toast('Welcome back!');
    // Tidak perlu navigate di sini: login() mengisi currentUser → useEffect di atas yang memindahkan halaman
  }

  async function handleForgotPassword() {
    const typedEmail = await promptText('Reset your password', 'Enter your registered email', 'email');
    if (!typedEmail) return; // user menekan Cancel

    // Backend mengirim email berisi link reset (kalau email-nya terdaftar)
    try {
      const response = await forgotPasswordRequest(typedEmail);
      await success('Check your email', response.message);
    } catch (error) {
      let message = 'Something went wrong. Please try again.';
      if (error instanceof ApiError) {
        message = error.message;
      }
      errorAlert('Could not send the link', message);
    }
  }

  // Tombol akun demo: isi email & password otomatis
  function fillDemoAccount(demoEmail: string) {
    setEmail(demoEmail);
    setPassword(DEMO_PASSWORD);
  }

  return (
    <AuthShell eyebrow="Login to your account" title="WELCOME" highlight="BACK!" subtitle="Enter your email and password">
      {/* noValidate = matikan validasi bawaan browser, kita cek sendiri */}
      <form onSubmit={handleSubmit} noValidate>
        <Field
          id="email" label="Email address" icon={Mail} type="email" placeholder="Example@Gmail.com" autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Field
          id="password" label="Password" icon={Lock} type="password" placeholder="Enter your password here" autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        <button type="button" className="link-btn" onClick={handleForgotPassword}>Forgot password?</button>

        {/* Tombol mati selama email atau password masih kosong */}
        <button type="submit" className="btn btn-primary btn-block" disabled={email === '' || password === '' || isSubmitting}>
          {isSubmitting ? 'Signing in…' : 'Sign In'}
        </button>
      </form>

      <p className="auth-switch">New here? <Link to="/register">Register your account</Link></p>

      {/* Kotak akun demo: akun-akun ini dibuat oleh backend/prisma/seed.ts. Hapus kotak ini sebelum dipakai sungguhan. */}
      <div className="demo-box">
        <strong>Demo accounts</strong> (password <code>{DEMO_PASSWORD}</code>)
        <ul>
          <li>Member: <button type="button" onClick={() => fillDemoAccount(DEMO_MEMBER)}>{DEMO_MEMBER}</button></li>
          <li>Librarian: <button type="button" onClick={() => fillDemoAccount(DEMO_ADMIN)}>{DEMO_ADMIN}</button></li>
        </ul>
      </div>
    </AuthShell>
  );
}
