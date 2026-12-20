import React, { useState } from 'react';
import { AlertCircle, Lock, LogIn, Mail, Navigation } from 'lucide-react';
import { CommonButton, CommonCard, CommonTextInput } from '../components/common';
import { useAuth } from '../context/AuthContext';

interface AuthPageProps {
  onSuccess: (message: string) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onSuccess }) => {
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      onSuccess(`Signed in as ${email.trim()}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10 text-text-primary">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-white">
            <Navigation className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-text-primary">
            RouteOps Optimizer
          </h1>
          <p className="text-xs text-text-muted">Sign in to access the dashboard</p>
        </div>

        <CommonCard>
          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-md border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs text-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <CommonTextInput
              label="Email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              leftIcon={<Mail className="h-4 w-4" />}
              autoComplete="email"
            />

            <CommonTextInput
              label="Password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              leftIcon={<Lock className="h-4 w-4" />}
              autoComplete="current-password"
            />

            <CommonButton
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={submitting}
              leftIcon={<LogIn className="h-4 w-4" />}
            >
              Sign In
            </CommonButton>
          </form>
        </CommonCard>
      </div>
    </div>
  );
};
