import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';

export default function UnauthorizedPage() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-rose-700">
        <ShieldAlert className="h-8 w-8" aria-hidden="true" />
      </div>
      <h1 className="mt-5 text-3xl font-extrabold text-navy">Access Restricted (403)</h1>
      <p className="mt-2 text-sm text-ink/75">
        Your current role does not have permission to view this page. Permissions are verified server-side.
      </p>
      <div className="mt-6 flex gap-3">
        <Link to="/dashboard" className="btn-primary">Return to Dashboard</Link>
        <Link to="/" className="btn-outline">Home</Link>
      </div>
    </div>
  );
}
