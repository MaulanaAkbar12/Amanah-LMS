import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BadgeCheck, GraduationCap, Lock, Mail, Phone, User } from 'lucide-react';
import AuthShell from '../../components/AuthShell';
import { Field } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { errorAlert, success, verifyEmailDialog } from '../../lib/alert';

// Pola teks (regex) untuk validasi
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; // teks@teks.teks
const PHONE_PATTERN = /^\+?\d{9,14}$/; // boleh diawali +, lalu 9–14 angka

// Hapus spasi dan tanda strip dari nomor HP. "+60 12-345" → "+6012345"
function cleanPhone(phone: string) {
  return phone.replace(/[\s-]/g, '');
}

// Pesan error per kotak input. Kotak yang tidak ada error-nya tidak perlu diisi (tanda ?).
interface FormErrors {
  name?: string;
  studentId?: string;
  email?: string;
  password?: string;
  phone?: string;
}

export default function Register() {
  const { register } = useStore();
  const navigate = useNavigate();

  // Isi form
  const [name, setName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');

  // Apakah email sudah diverifikasi (lewat tombol Verify)?
  const [isEmailVerified, setIsEmailVerified] = useState(false);

  // Pesan error yang tampil di bawah tiap kotak. Mirip dict di Python: { "email": "Enter a valid email" }
  const [errors, setErrors] = useState<FormErrors>({});

  function handleEmailChange(newEmail: string) {
    setEmail(newEmail);
    setIsEmailVerified(false); // email diganti → harus verifikasi ulang
  }

  async function handleVerifyEmail() {
    if (!EMAIL_PATTERN.test(email)) {
      setErrors({ ...errors, email: 'Enter a valid email first' });
      return;
    }
    setErrors({ ...errors, email: undefined }); // hapus error email

    // Popup "kode verifikasi" (simulasi, belum kirim email sungguhan)
    const passed = await verifyEmailDialog(email);
    if (passed) {
      setIsEmailVerified(true);
    }
  }

  // Cek semua kotak, kumpulkan pesan error-nya
  function validate(): FormErrors {
    const newErrors: FormErrors = {};

    if (name.trim().length < 2) newErrors.name = 'Please enter your full name';
    if (studentId.trim() === '') newErrors.studentId = 'Student ID is required';

    if (!EMAIL_PATTERN.test(email)) {
      newErrors.email = 'Enter a valid email';
    } else if (!isEmailVerified) {
      newErrors.email = 'Please verify your email';
    }

    if (password.length < 8) newErrors.password = 'Use at least 8 characters';
    if (!PHONE_PATTERN.test(cleanPhone(phone))) newErrors.phone = 'Enter a valid phone number, e.g. +60123456789';

    return newErrors;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    // 1. Validasi. Kalau ada error, tampilkan dan berhenti.
    const newErrors = validate();
    setErrors(newErrors);
    const hasErrors = Object.keys(newErrors).length > 0; // Python: len(new_errors) > 0
    if (hasErrors) return;

    // 2. Kirim ke backend & tunggu jawabannya
    const result = await register({
      name: name.trim(),
      studentId: studentId.trim(),
      email: email,
      password: password,
      phone: cleanPhone(phone),
    });
    if (!result.ok) {
      // contoh: email atau student ID sudah terdaftar
      errorAlert('Registration failed', result.message);
      return;
    }

    // 3. Berhasil → ke halaman login
    await success('Account created', 'You can now sign in.');
    navigate('/login');
  }

  // Bagian kanan kotak email: tombol "Verify", atau tanda "Verified" kalau sudah
  let emailRightSide = (
    <button type="button" className="inline-btn" onClick={handleVerifyEmail}>Verify</button>
  );
  if (isEmailVerified) {
    emailRightSide = (
      <span className="verified"><BadgeCheck size={16} aria-hidden /> Verified</span>
    );
  }

  return (
    <AuthShell eyebrow="Make your Account" title="REGISTER YOUR" highlight="ACCOUNT!" subtitle="Fill your account details">
      <form onSubmit={handleSubmit} noValidate>
        <Field
          id="name" label="Name" icon={User} placeholder="Enter your name here" autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={errors.name}
        />
        <Field
          id="studentId" label="Student ID" icon={GraduationCap} placeholder="Enter your student ID here"
          value={studentId}
          onChange={(event) => setStudentId(event.target.value)}
          error={errors.studentId}
        />
        <Field
          id="email" label="Email address" icon={Mail} type="email" placeholder="Example@Gmail.com" autoComplete="email"
          value={email}
          onChange={(event) => handleEmailChange(event.target.value)}
          error={errors.email}
          right={emailRightSide}
        />
        <Field
          id="password" label="Password" icon={Lock} type="password" placeholder="Enter your password here" autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
        />
        <Field
          id="phone" label="Phone Number" icon={Phone} type="tel" placeholder="Enter your phone number here" autoComplete="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          error={errors.phone}
        />

        <button type="submit" className="btn btn-primary btn-block">Create Account</button>
      </form>

      <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
    </AuthShell>
  );
}
