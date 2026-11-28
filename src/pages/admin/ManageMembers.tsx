import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Eye, Search } from 'lucide-react';
import { EmptyState, StatusBadge } from '../../components/ui';
import { useStore } from '../../context/StoreContext';
import { outstandingFine, payableFine } from '../../lib/selectors';
import { confirmDialog, errorAlert, toast } from '../../lib/alert';
import type { User } from '../../types';

// Tulisan saat mouse diarahkan ke tombol ✓
function getPayTitle(fine: number, payable: number) {
  if (payable > 0) return `Mark RM ${payable} as paid`;
  if (fine > 0) return 'Book not returned yet — fine can be paid after the return';
  return 'No outstanding fine';
}

export default function ManageMembers() {
  const { users, borrowings, markFinesPaid } = useStore();
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'inactive'

  const keyword = searchText.trim().toLowerCase();

  // Hanya member (librarian tidak ditampilkan), disaring status & kata pencarian
  const shownMembers = users.filter((user) => {
    if (user.role !== 'member') return false;

    const statusMatch = statusFilter === 'all' || user.status === statusFilter;
    const textMatch =
      keyword === '' ||
      user.name.toLowerCase().includes(keyword) ||
      user.email.toLowerCase().includes(keyword) ||
      user.studentId.toLowerCase().includes(keyword);

    return statusMatch && textMatch;
  });

  // Tombol centang: member membayar denda langsung di perpustakaan (tunai)
  // Member membayar TUNAI di meja → librarian menekan ✓
  async function handleMarkPaid(member: User, fine: number) {
    const userSaidYes = await confirmDialog('Mark this fine as paid (cash)?', `${member.name} · RM ${fine}`, 'Yes', 'No');
    if (!userSaidYes) return;

    const result = await markFinesPaid(member);
    if (!result.ok) {
      errorAlert('Cannot update', result.message);
      return;
    }
    toast(`RM ${result.data} marked as paid`);
  }

  return (
    <>
      <h1 className="page-title">Manage Member</h1>

      {/* ===== Pencarian + filter status ===== */}
      <div className="toolbar">
        <label className="grow">
          Search
          <span className="input-icon">
            <input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Name, email or student ID" />
            <Search size={18} aria-hidden />
          </span>
        </label>
        <label>
          Status
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
      </div>

      {/* ===== Tabel member ===== */}
      <section className="panel flush">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>No</th><th>Name</th><th>Phone</th><th>Email</th><th>Fine</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              {shownMembers.map((member, index) => {
                const fine = outstandingFine(borrowings, member.id); // total, termasuk buku terlambat yang belum kembali
                const hasFine = fine > 0;
                const payable = payableFine(borrowings, member.id); // yang bisa dilunasi sekarang

                return (
                  <tr key={member.id}>
                    <td>{index + 1}</td>
                    <td>{member.name}</td>
                    <td>{member.phone}</td>
                    <td>{member.email}</td>
                    {/* bad-text = tulisan merah kalau ada denda */}
                    <td className={hasFine ? 'bad-text' : ''}>RM {fine}</td>
                    <td><StatusBadge status={member.status} /></td>
                    <td>
                      <div className="row-actions">
                        {/* Ikon mata: buka halaman detail member */}
                        <Link to={`/admin/members/${member.id}`} className="icon-btn" aria-label={`View ${member.name}`} title="View detail">
                          <Eye size={18} />
                        </Link>
                        <button
                          type="button"
                          className="icon-btn ok"
                          disabled={payable === 0}
                          onClick={() => handleMarkPaid(member, payable)}
                          aria-label={`Mark ${member.name}'s fine as paid`}
                          title={getPayTitle(fine, payable)}
                        >
                          <Check size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {shownMembers.length === 0 && <EmptyState title="No members found" />}
        </div>
      </section>
    </>
  );
}
