import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-navy/10 text-navy">
        <Compass className="h-8 w-8" aria-hidden="true" />
      </div>
      <h1 className="mt-5 text-3xl font-extrabold text-navy">Page Not Found (404)</h1>
      <p className="mt-2 text-sm text-ink/75">
        The link you followed does not exist or has moved.
      </p>
      <div className="mt-6 flex gap-3">
        <Link to="/" className="btn-primary">Back to Home</Link>
        <Link to="/dashboard" className="btn-outline">Open Dashboard</Link>
      </div>
    </div>
  );
}
