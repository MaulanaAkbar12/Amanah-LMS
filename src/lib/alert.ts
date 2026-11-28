import Swal from 'sweetalert2';

// Colours come from the proposal palette (see src/styles/global.css)
const SAGE_DARK = '#626953';
const DANGER = '#b3453d';
const MINT_DARK = '#3f8a5a';
const KHAKI_DARK = '#a8934f';

const base = Swal.mixin({
  confirmButtonColor: SAGE_DARK,
  cancelButtonColor: DANGER,
  background: '#fffdf9',
  color: '#292426',
  customClass: { popup: 'amanah-swal', confirmButton: 'amanah-swal-btn', cancelButton: 'amanah-swal-btn' },
});

const toastMixin = Swal.mixin({
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  timer: 2600,
  timerProgressBar: true,
  background: '#fffdf9',
  color: '#292426',
  customClass: { popup: 'amanah-toast' },
});

/** "Are you sure?" dialog → resolves true when confirmed */
export async function confirmDialog(title: string, text = '', confirmText = 'Yes', cancelText = 'No') {
  const r = await base.fire({
    icon: 'question',
    iconColor: KHAKI_DARK,
    title,
    text,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    reverseButtons: true,
    focusCancel: true,
  });
  return r.isConfirmed;
}

export const success = (title: string, text = '') =>
  base.fire({ icon: 'success', iconColor: MINT_DARK, title, text, confirmButtonText: 'OK' });

export const errorAlert = (title: string, text = '') =>
  base.fire({ icon: 'error', iconColor: DANGER, title, text, confirmButtonText: 'OK' });

export const warnAlert = (title: string, text = '') =>
  base.fire({ icon: 'warning', iconColor: KHAKI_DARK, title, text, confirmButtonText: 'OK' });

export const toast = (title: string, icon: 'success' | 'error' | 'info' | 'warning' = 'success') =>
  toastMixin.fire({ icon, title });

/** Single-line prompt → resolves the trimmed text, or null when cancelled */
export async function promptText(title: string, label: string, type: 'text' | 'email' = 'text') {
  const r = await base.fire({
    title,
    input: type,
    inputLabel: label,
    showCancelButton: true,
    confirmButtonText: 'Submit',
    reverseButtons: true,
    inputValidator: (v) => (!String(v ?? '').trim() ? 'This field is required' : null),
  });
  return r.isConfirmed ? String(r.value).trim() : null;
}

/** Demo e-mail verification – swap for a real OTP flow later */
export async function verifyEmailDialog(email: string, demoCode = '123456') {
  const r = await base.fire({
    title: 'Verify your email',
    html: `We sent a 6-digit code to <b>${email.replace(/[<>&]/g, '')}</b>.<br/><small>(Demo: use code ${demoCode})</small>`,
    input: 'text',
    inputAttributes: { inputmode: 'numeric', maxlength: '6', autocomplete: 'one-time-code' },
    showCancelButton: true,
    confirmButtonText: 'Verify',
    reverseButtons: true,
    inputValidator: (v) => (String(v).trim() === demoCode ? null : 'The code is incorrect'),
  });
  return r.isConfirmed;
}

/** Loading spinner while a (fake) request is running */
export function showLoading(title: string) {
  base.fire({ title, allowOutsideClick: false, allowEscapeKey: false, showConfirmButton: false, didOpen: () => Swal.showLoading() });
}
export const closeAlert = () => Swal.close();
