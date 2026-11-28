import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Landmark, CreditCard, ShieldCheck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { outstandingFine, payableFine } from '../../lib/selectors';
import { closeAlert, errorAlert, showLoading, success, warnAlert } from '../../lib/alert';

// Daftar e-wallet. img = nama file di public/images/wallets/
const WALLETS = [
  { id: 'tng', name: "Touch 'n Go eWallet", img: 'touchngo' },
  { id: 'shopee', name: 'ShopeePay', img: 'shopeepay' },
  { id: 'alipay', name: 'Alipay', img: 'alipay' },
  { id: 'grab', name: 'GrabPay', img: 'grabpay' },
  { id: 'mae', name: 'MAE by Maybank2u', img: 'mae' },
];
const BANKS = ['Maybank', 'CIMB Bank', 'Public Bank', 'Bank Islam', 'RHB Bank'];
const COUNTRIES = ['Malaysia', 'Indonesia', 'Singapore', 'Brunei', 'Other'];

// Hapus semua karakter yang bukan angka. Contoh: "12a3-4" → "1234"
function onlyDigits(text: string) {
  return text.replace(/\D/g, '');
}

// "1234567812345678" → "1234 5678 1234 5678" (maksimal 16 angka)
function formatCardNumber(text: string) {
  const digits = onlyDigits(text).slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 '); // sisipkan spasi setiap 4 angka
}

// "1226" → "12 / 26" (maksimal 4 angka)
function formatExpiry(text: string) {
  const digits = onlyDigits(text).slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)} / ${digits.slice(2)}`;
}

export default function Payment() {
  const navigate = useNavigate();
  const { currentUser, borrowings, payMyFines } = useStore();

  // Tab besar di atas: 'card' (Pay by Card) atau 'ewallet' (Pay by E-Wallet)
  const [tab, setTab] = useState<'card' | 'ewallet'>('card');
  // Di dalam tab card: 'bank' (Bank Transfer) atau 'debit' (Debit Card)
  const [cardMethod, setCardMethod] = useState<'bank' | 'debit'>('debit');

  const [selectedWallet, setSelectedWallet] = useState('');
  const [selectedBank, setSelectedBank] = useState('');

  // Isi form debit card
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [zip, setZip] = useState('');

  if (!currentUser) return null;
  // Yang bisa dibayar sekarang = denda buku yang sudah dikembalikan.
  // Denda buku yang masih dipinjam (terlambat) dibayar nanti setelah bukunya kembali.
  const amount = payableFine(borrowings, currentUser.id);
  const runningFine = outstandingFine(borrowings, currentUser.id) - amount;

  // Tidak ada denda → tidak ada yang perlu dibayar
  if (amount <= 0) {
    return (
      <div className="panel center narrow">
        <h2>No fine to pay right now</h2>
        {runningFine > 0 && (
          <p className="muted">You have overdue books (RM {runningFine} so far). Please return them first — the fine can be paid after the return.</p>
        )}
        {runningFine <= 0 && <p className="muted">You're all settled. Thank you!</p>}
        <Link to="/profile" className="btn btn-primary">Back to profile</Link>
      </div>
    );
  }

  // Cek isi form. Kembalikan pesan error, atau null kalau semuanya benar.
  function findError(): string | null {
    if (tab === 'ewallet') {
      if (selectedWallet === '') return 'Please choose an e-wallet.';
      return null;
    }

    if (cardMethod === 'bank') {
      if (selectedBank === '') return 'Please choose a bank.';
      return null;
    }

    // Debit card
    if (onlyDigits(cardNumber).length !== 16) return 'Card number must be 16 digits.';
    if (!/^(0[1-9]|1[0-2]) \/ \d{2}$/.test(expiry)) return 'Expiry date must be in MM / YY format.'; // bulan 01-12
    if (!/^\d{3,4}$/.test(cvv)) return 'CVV must be 3 or 4 digits.';
    if (country === '' || city.trim() === '' || state.trim() === '' || zip.trim() === '') {
      return 'Please complete your billing address.';
    }
    return null;
  }

  async function handlePay() {
    if (!currentUser) return;

    const error = findError();
    if (error) {
      warnAlert('Check your payment details', error);
      return;
    }

    // Ini DEMO: tidak ada payment gateway sungguhan (data kartu TIDAK dikirim ke mana-mana).
    // Backend hanya mencatat denda sebagai PAID + metode pembayarannya.
    let method: 'CARD' | 'E_WALLET' = 'CARD';
    if (tab === 'ewallet') {
      method = 'E_WALLET';
    }

    showLoading('Processing payment…');
    const result = await payMyFines(method);
    closeAlert();

    if (!result.ok) {
      errorAlert('Payment failed', result.message);
      return;
    }
    await success('Payment received', `RM ${result.data} paid. Thank you!`);
    navigate('/profile');
  }

  return (
    <div className="pay">
      <div className="pay-photo">
        <img src="/images/payment-reading.jpg" alt="Friends reading books around a wooden table" />
      </div>

      <section className="pay-panel">
        <h1>Fine Payment</h1>
        <p className="pay-amount">Amount due <strong>RM {amount}</strong></p>

        {/* ===== Tab besar: Card / E-Wallet ===== */}
        <div className="segmented" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'card'} className={tab === 'card' ? 'on' : ''} onClick={() => setTab('card')}>
            Pay by Card
          </button>
          <button type="button" role="tab" aria-selected={tab === 'ewallet'} className={tab === 'ewallet' ? 'on' : ''} onClick={() => setTab('ewallet')}>
            Pay by E-Wallet
          </button>
        </div>

        {/* ===== Isi tab CARD ===== */}
        {tab === 'card' && (
          <>
            <h2>Payment Details</h2>
            <div className="method-row">
              <button type="button" aria-pressed={cardMethod === 'bank'} className={cardMethod === 'bank' ? 'method on' : 'method'} onClick={() => setCardMethod('bank')}>
                <Landmark size={22} />Bank Transfer
              </button>
              <button type="button" aria-pressed={cardMethod === 'debit'} className={cardMethod === 'debit' ? 'method on' : 'method'} onClick={() => setCardMethod('debit')}>
                <CreditCard size={22} />Debit Card
              </button>
            </div>

            {/* Debit card: form kartu + alamat */}
            {cardMethod === 'debit' && (
              <div className="card-form">
                <input
                  aria-label="Card number" inputMode="numeric" autoComplete="cc-number" placeholder="1234 5667 1277 9876"
                  value={cardNumber}
                  onChange={(event) => setCardNumber(formatCardNumber(event.target.value))}
                />
                <div className="row2">
                  <input
                    aria-label="Expiry date" inputMode="numeric" autoComplete="cc-exp" placeholder="MM / YY"
                    value={expiry}
                    onChange={(event) => setExpiry(formatExpiry(event.target.value))}
                  />
                  <input
                    aria-label="CVV" inputMode="numeric" autoComplete="cc-csc" placeholder="CVV"
                    value={cvv}
                    onChange={(event) => setCvv(onlyDigits(event.target.value).slice(0, 4))}
                  />
                </div>
                <select aria-label="Country" value={country} onChange={(event) => setCountry(event.target.value)}>
                  <option value="">Choose Country</option>
                  {COUNTRIES.map((name) => <option key={name}>{name}</option>)}
                </select>
                <div className="row3">
                  <input aria-label="City" placeholder="Enter City" value={city} onChange={(event) => setCity(event.target.value)} />
                  <input aria-label="State" placeholder="Enter State" value={state} onChange={(event) => setState(event.target.value)} />
                  <input aria-label="Zip code" inputMode="numeric" placeholder="Enter Zip Code" value={zip} onChange={(event) => setZip(event.target.value)} />
                </div>
              </div>
            )}

            {/* Bank transfer: cukup pilih bank */}
            {cardMethod === 'bank' && (
              <div className="card-form">
                <select aria-label="Bank" value={selectedBank} onChange={(event) => setSelectedBank(event.target.value)}>
                  <option value="">Choose your bank</option>
                  {BANKS.map((name) => <option key={name}>{name}</option>)}
                </select>
                <p className="muted tiny">You'll be redirected to your bank's secure page to approve the transfer.</p>
              </div>
            )}
          </>
        )}

        {/* ===== Isi tab E-WALLET ===== */}
        {tab === 'ewallet' && (
          <>
            <h2>Choose E-Wallet</h2>
            <div className="wallets">
              {WALLETS.map((wallet) => (
                <button
                  key={wallet.id}
                  type="button"
                  aria-pressed={selectedWallet === wallet.id}
                  aria-label={wallet.name}
                  className={selectedWallet === wallet.id ? 'wallet on' : 'wallet'}
                  onClick={() => setSelectedWallet(wallet.id)}
                >
                  <img src={`/images/wallets/${wallet.img}.jpg`} alt="" />
                </button>
              ))}
            </div>
          </>
        )}

        <p className="secure tiny muted">
          <ShieldCheck size={14} aria-hidden /> Demo only – no real payment is processed and card details are never stored.
        </p>

        <div className="form-actions">
          <button type="button" className="btn btn-primary" onClick={handlePay}>Confirm Payment</button>
          <button type="button" className="btn btn-gray" onClick={() => navigate(-1)}>Cancel</button>
        </div>
      </section>
    </div>
  );
}
