import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock } from 'lucide-react';
import AuthShell from '../../components/AuthShell';
import { Field } from '../../components/ui';
import { errorAlert, success } from '../../lib/alert';
import { ApiError, resetPasswordRequest } from '../../lib/api';

// Halaman yang dibuka dari link di email "lupa password".
// Contoh alamat: /reset-password?token=3f9a...  (bagian setelah ? disebut "query string")
export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? ''; // Python: request.args.get("token", "")
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    // 1. Cek di browser dulu (backend juga mengecek panjangnya)
    if (password.length < 8) {
      setError('Use at least 8 characters');
      return;
    }
    if (password !== confirmPassword) {
      setError('The two passwords do not match');
      return;
    }
    setError('');

    // 2. Kirim token + password baru ke backend
    setIsSaving(true);
    try {
      const response = await resetPasswordRequest(token, password);
      await success('Password changed', response.message);
      navigate('/login');
    } catch (error) {
      let message = 'Something went wrong. Please try again.';
      if (error instanceof ApiError) {
        message = error.message; // contoh: link sudah kedaluwarsa
      }
      errorAlert('Could not reset password', message);
    }
    setIsSaving(false);
  }

  // Link tanpa token (misalnya diketik manual) → tidak ada yang bisa direset
  if (token === '') {
    return (
      <AuthShell eyebrow="Reset password" title="INVALID" highlight="LINK" subtitle="This reset link is incomplete.">
        <p className="auth-switch">
          Go back to <Link to="/login">Sign in</Link> and use "Forgot password?" again.
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell eyebrow="Reset password" title="NEW" highlight="PASSWORD" subtitle="Choose a new password for your account">
      <form onSubmit={handleSubmit} noValidate>
        <Field
          id="new-password" label="New password" icon={Lock} type="password" placeholder="At least 8 characters"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Field
          id="confirm-password" label="Confirm new password" icon={Lock} type="password" placeholder="Type it again"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          error={error}
        />

        <button type="submit" className="btn btn-primary btn-block" disabled={password === '' || isSaving}>
          {isSaving ? 'Saving…' : 'Save new password'}
        </button>
      </form>

      <p className="auth-switch">Remembered it? <Link to="/login">Sign in</Link></p>
    </AuthShell>
  );
}
