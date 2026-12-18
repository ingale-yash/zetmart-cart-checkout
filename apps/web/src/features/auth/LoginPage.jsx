import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema } from '@zetmart/shared';
import { useCurrentUser, useLogin } from '../../hooks/useAuth.js';
import { Button } from '../../components/ui/Button.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { useDocumentTitle } from '../../lib/useDocumentTitle.js';
import { Field } from '../checkout/Field.jsx';
import { AuthLayout, authStyles as styles } from './AuthLayout.jsx';
import { redirectTarget } from './RequireAuth.jsx';
import { firstName } from '../../lib/names.js';

export default function LoginPage() {
  useDocumentTitle('Sign in');
  const location = useLocation();
  const toast = useToast();
  const { user } = useCurrentUser();
  const login = useLogin();
  const [formError, setFormError] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  });

  // Signed in (already, or just now): continue to where the customer was going.
  if (user) return <Navigate to={redirectTarget(location)} replace />;

  const onSubmit = (values) => {
    setFormError(null);
    return login
      .mutateAsync(values)
      .then(({ user: signedIn }) => toast.success(`Welcome back, ${firstName(signedIn.name)}!`))
      .catch((error) =>
        setFormError(
          error.code === 'INVALID_CREDENTIALS' ? 'Incorrect email or password.' : error.message,
        ),
      );
  };

  const busy = isSubmitting || login.isPending;

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Welcome back. Sign in to check out and see your orders."
      formError={formError}
      switchPrompt="New to ZetMart?"
      switchLabel="Create an account"
      switchTo="/register"
    >
      <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          registration={register('email')}
          error={errors.email?.message}
          disabled={busy}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          registration={register('password')}
          error={errors.password?.message}
          disabled={busy}
        />
        <Button type="submit" size="lg" block loading={busy} data-testid="login-submit">
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </AuthLayout>
  );
}
