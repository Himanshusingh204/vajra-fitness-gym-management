import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { KeyRound, Trash2, UserCircle } from 'lucide-react';
import { changePassword, deleteAccount } from '../api/auth.api';
import { useAuthStore } from '../store/useAuthStore';

function DeleteAccount({ isOwner }: { isOwner: boolean }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [requested, setRequested] = useState('');

  const remove = useMutation({
    mutationFn: () => deleteAccount(password),
    onSuccess: ({ status, message }) => {
      if (status === 'REQUESTED') {
        setRequested(message);
        setOpen(false);
        return;
      }
      useAuthStore.getState().logout();
      window.location.href = '/';
    },
  });

  return (
    <div className="bg-[var(--color-surface)] p-6 rounded-lg border border-[var(--color-border)]">
      <h3 className="font-bold dark:text-white mb-2 flex items-center gap-2"><Trash2 className="w-4 h-4" /> Delete account</h3>
      <p className="text-sm text-gray-500">
        {isOwner
          ? 'Your members and staff depend on your gym, so our team contacts you before closing it.'
          : 'Removes your personal details and signs you out everywhere. Payment records are kept without your name. This cannot be undone.'}
      </p>
      {requested ? (
        <p role="status" className="mt-4 text-sm font-semibold text-green-600">{requested}</p>
      ) : open ? (
        <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); remove.mutate(); }}>
          <div>
            <label htmlFor="delete-password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Enter your password to confirm</label>
            <input id="delete-password" type="password" autoComplete="current-password" required autoFocus className="input-field" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="btn-primary" disabled={remove.isPending}>{remove.isPending ? 'Please wait…' : isOwner ? 'Send request' : 'Delete my account'}</button>
            <button type="button" className="btn-outline" onClick={() => { setOpen(false); setPassword(''); }}>Keep my account</button>
          </div>
        </form>
      ) : (
        <button type="button" className="mt-4 min-h-11 text-sm font-semibold text-red-600 hover:underline" onClick={() => setOpen(true)}>
          {isOwner ? 'Request account deletion' : 'Delete my account'}
        </button>
      )}
    </div>
  );
}

const AccountSettings = () => {
  const user = useAuthStore(state => state.user);
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [newPasswordError, setNewPasswordError] = useState('');
  const [confirmPasswordError, setConfirmPasswordError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const newPasswordRef = useRef<HTMLInputElement>(null);
  const confirmPasswordRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setSuccess(''); setNewPasswordError(''); setConfirmPasswordError('');
    if (form.newPassword.length < 8) {
      setNewPasswordError('New password must be at least 8 characters');
      newPasswordRef.current?.focus();
      return;
    }
    if (form.newPassword !== form.confirmPassword) {
      setConfirmPasswordError('Passwords do not match');
      confirmPasswordRef.current?.focus();
      return;
    }
    setLoading(true);
    try {
      await changePassword(form.currentPassword, form.newPassword);
      setSuccess('Password changed successfully.');
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to change password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-lg bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center">
          <UserCircle className="w-5 h-5" />
        </div>
        <h2 className="text-2xl font-bold dark:text-white">Account Settings</h2>
      </div>

      <div className="bg-[var(--color-surface)] p-6 rounded-lg border border-[var(--color-border)]">
        <h3 className="font-bold dark:text-white mb-4">Profile</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-gray-400 uppercase tracking-wider text-xs font-bold mb-1">Username</p>
            <p className="font-semibold dark:text-white">{user?.username}</p>
          </div>
          <div>
            <p className="text-gray-400 uppercase tracking-wider text-xs font-bold mb-1">Email</p>
            <p className="font-semibold dark:text-white">{user?.email}</p>
          </div>
        </div>
      </div>

      <div className="bg-[var(--color-surface)] p-6 rounded-lg border border-[var(--color-border)]">
        <h3 className="font-bold dark:text-white mb-4 flex items-center gap-2"><KeyRound className="w-4 h-4" /> Change Password</h3>
        {error && <div className="text-red-500 mb-4 bg-red-50 dark:bg-red-900/20 p-3 rounded text-sm">{error}</div>}
        {success && <div className="text-green-500 mb-4 bg-green-50 dark:bg-green-900/20 p-3 rounded text-sm">{success}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="password-current" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Current Password</label>
            <input
              id="password-current"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
              className="input-field"
              value={form.currentPassword}
              onChange={(e) => setForm({...form, currentPassword: e.target.value})}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="password-new" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">New Password</label>
              <input
                id="password-new"
                name="newPassword"
                ref={newPasswordRef}
                type="password"
                autoComplete="new-password"
                required
                className="input-field"
                value={form.newPassword}
                onChange={(e) => setForm({...form, newPassword: e.target.value})}
                placeholder="At least 8 characters"
                aria-invalid={!!newPasswordError}
                aria-describedby={newPasswordError ? 'password-new-error' : undefined}
              />
              {newPasswordError && <p id="password-new-error" className="mt-1 text-sm text-red-500">{newPasswordError}</p>}
            </div>
            <div>
              <label htmlFor="password-confirm" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Confirm New Password</label>
              <input
                id="password-confirm"
                name="confirmPassword"
                ref={confirmPasswordRef}
                type="password"
                autoComplete="new-password"
                required
                className="input-field"
                value={form.confirmPassword}
                onChange={(e) => setForm({...form, confirmPassword: e.target.value})}
                aria-invalid={!!confirmPasswordError}
                aria-describedby={confirmPasswordError ? 'password-confirm-error' : undefined}
              />
              {confirmPasswordError && <p id="password-confirm-error" className="mt-1 text-sm text-red-500">{confirmPasswordError}</p>}
            </div>
          </div>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Updating…' : 'Update Password'}
          </button>
        </form>
      </div>
      {user?.role !== 'SUPER_ADMIN' && <DeleteAccount isOwner={user?.role === 'GYM_ADMIN'} />}
    </div>
  );
};

export default AccountSettings;
