import { useEffect, useState } from 'react';
import { KeyRound, Save } from 'lucide-react';
import { authApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import FeedbackAlert from '../components/FeedbackAlert';
import { RoleBadge } from '../components/StatusBadge';

export default function ProfilePage() {
  const { user, refreshProfile } = useAuth();

  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    institution: '',
    department: '',
    bio: '',
    linkedin_url: '',
    github_url: '',
    skills: '',
    research_interests: '',
    academic_year: '',
    mentor_specialization: '',
  });
  const [saving, setSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState(null);

  const [pwForm, setPwForm] = useState({
    current_password: '',
    new_password: '',
    new_password_confirm: '',
  });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState(null);

  useEffect(() => {
    if (!user) return;
    const p = user.profile || {};
    setForm({
      full_name: user.full_name || '',
      phone: user.phone || '',
      institution: user.institution || '',
      department: user.department || '',
      bio: p.bio || '',
      linkedin_url: p.linkedin_url || '',
      github_url: p.github_url || '',
      skills: Array.isArray(p.skills) ? p.skills.join(', ') : '',
      research_interests: Array.isArray(p.research_interests) ? p.research_interests.join(', ') : '',
      academic_year: p.academic_year || '',
      mentor_specialization: p.mentor_specialization || '',
    });
  }, [user]);

  const toList = (csv) =>
    csv
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setProfileMsg(null);
    try {
      await authApi.updateMe({
        full_name: form.full_name.trim(),
        phone: form.phone.trim(),
        institution: form.institution.trim(),
        department: form.department.trim(),
        profile: {
          bio: form.bio.trim(),
          linkedin_url: form.linkedin_url.trim(),
          github_url: form.github_url.trim(),
          skills: toList(form.skills),
          research_interests: toList(form.research_interests),
          academic_year: form.academic_year.trim(),
          mentor_specialization: form.mentor_specialization.trim(),
        },
      });
      await refreshProfile();
      setProfileMsg({ type: 'success', message: 'Profile saved successfully.' });
    } catch (err) {
      setProfileMsg({
        type: 'error',
        message: err.message || 'Could not update profile.',
        details: err.details,
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwSaving(true);
    setPwMsg(null);
    if (pwForm.new_password !== pwForm.new_password_confirm) {
      setPwMsg({ type: 'error', message: 'New passwords do not match.' });
      setPwSaving(false);
      return;
    }
    try {
      await authApi.changePassword(pwForm);
      setPwForm({ current_password: '', new_password: '', new_password_confirm: '' });
      setPwMsg({ type: 'success', message: 'Password updated successfully.' });
    } catch (err) {
      setPwMsg({
        type: 'error',
        message: err.message || 'Could not update password.',
        details: err.details,
      });
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy sm:text-3xl">Profile & Security</h1>
          <p className="mt-1 text-sm text-ink/70">{user.email}</p>
        </div>
        <RoleBadge role={user.role} />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <form onSubmit={handleProfileSave} className="card space-y-4 lg:col-span-7">
          <h2 className="text-lg font-bold text-navy">Personal & Academic Details</h2>

          {profileMsg && (
            <FeedbackAlert
              type={profileMsg.type}
              message={profileMsg.message}
              details={profileMsg.details}
            />
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="prof-name" className="mb-1.5 block text-sm font-semibold text-navy">
                Full name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="prof-phone" className="mb-1.5 block text-sm font-semibold text-navy">
                Phone
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="prof-year" className="mb-1.5 block text-sm font-semibold text-navy">
                {user.role === 'mentor' ? 'Specialization' : 'Academic year'}
              </label>
              {user.role === 'mentor' ? (
                <input
                  id="prof-year"
                  type="text"
                  value={form.mentor_specialization}
                  onChange={(e) => setForm((f) => ({ ...f, mentor_specialization: e.target.value }))}
                  placeholder="e.g., Applied AI & NLP"
                  className="input-field"
                />
              ) : (
                <input
                  id="prof-year"
                  type="text"
                  value={form.academic_year}
                  onChange={(e) => setForm((f) => ({ ...f, academic_year: e.target.value }))}
                  placeholder="e.g., 3rd Year B.Tech"
                  className="input-field"
                />
              )}
            </div>

            <div>
              <label htmlFor="prof-inst" className="mb-1.5 block text-sm font-semibold text-navy">
                Institution
              </label>
              <input
                id="prof-inst"
                type="text"
                value={form.institution}
                onChange={(e) => setForm((f) => ({ ...f, institution: e.target.value }))}
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="prof-dept" className="mb-1.5 block text-sm font-semibold text-navy">
                Department
              </label>
              <input
                id="prof-dept"
                type="text"
                value={form.department}
                onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))}
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prof-bio" className="mb-1.5 block text-sm font-semibold text-navy">
                Bio
              </label>
              <textarea
                id="prof-bio"
                rows={3}
                maxLength={1000}
                value={form.bio}
                onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
                placeholder="Briefly describe your goals, projects, or research background."
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="prof-github" className="mb-1.5 block text-sm font-semibold text-navy">
                GitHub URL
              </label>
              <input
                id="prof-github"
                type="url"
                value={form.github_url}
                onChange={(e) => setForm((f) => ({ ...f, github_url: e.target.value }))}
                placeholder="https://github.com/username"
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="prof-linkedin" className="mb-1.5 block text-sm font-semibold text-navy">
                LinkedIn URL
              </label>
              <input
                id="prof-linkedin"
                type="url"
                value={form.linkedin_url}
                onChange={(e) => setForm((f) => ({ ...f, linkedin_url: e.target.value }))}
                placeholder="https://linkedin.com/in/username"
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prof-skills" className="mb-1.5 block text-sm font-semibold text-navy">
                Skills <span className="font-normal text-ink/50">(comma-separated)</span>
              </label>
              <input
                id="prof-skills"
                type="text"
                value={form.skills}
                onChange={(e) => setForm((f) => ({ ...f, skills: e.target.value }))}
                placeholder="Python, React, MongoDB, PyTorch"
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prof-interests" className="mb-1.5 block text-sm font-semibold text-navy">
                Research interests <span className="font-normal text-ink/50">(comma-separated)</span>
              </label>
              <input
                id="prof-interests"
                type="text"
                value={form.research_interests}
                onChange={(e) => setForm((f) => ({ ...f, research_interests: e.target.value }))}
                placeholder="LLMs, Computer Vision, Edge AI"
                className="input-field"
              />
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" aria-hidden="true" />
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        <form onSubmit={handlePasswordChange} className="card h-fit space-y-4 lg:col-span-5">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-gold-dark" aria-hidden="true" />
            <h2 className="text-lg font-bold text-navy">Change Password</h2>
          </div>

          {pwMsg && (
            <FeedbackAlert type={pwMsg.type} message={pwMsg.message} details={pwMsg.details} />
          )}

          <div>
            <label htmlFor="pw-current" className="mb-1.5 block text-sm font-semibold text-navy">
              Current password
            </label>
            <input
              id="pw-current"
              type="password"
              required
              autoComplete="current-password"
              value={pwForm.current_password}
              onChange={(e) => setPwForm((f) => ({ ...f, current_password: e.target.value }))}
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="pw-new" className="mb-1.5 block text-sm font-semibold text-navy">
              New password
            </label>
            <input
              id="pw-new"
              type="password"
              required
              minLength={10}
              autoComplete="new-password"
              value={pwForm.new_password}
              onChange={(e) => setPwForm((f) => ({ ...f, new_password: e.target.value }))}
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="pw-confirm" className="mb-1.5 block text-sm font-semibold text-navy">
              Confirm new password
            </label>
            <input
              id="pw-confirm"
              type="password"
              required
              minLength={10}
              autoComplete="new-password"
              value={pwForm.new_password_confirm}
              onChange={(e) => setPwForm((f) => ({ ...f, new_password_confirm: e.target.value }))}
              className="input-field"
            />
          </div>

          <button type="submit" disabled={pwSaving} className="btn-gold w-full">
            {pwSaving ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
