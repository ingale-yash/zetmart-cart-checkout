import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerSchema } from '@zetmart/shared';
import { useCurrentUser, useRegister } from '../../hooks/useAuth.js';
import { Button } from '../../components/ui/Button.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { useDocumentTitle } from '../../lib/useDocumentTitle.js';
import { Field } from '../checkout/Field.jsx';
import { AuthLayout, authStyles as styles } from './AuthLayout.jsx';
import { redirectTarget } from './RequireAuth.jsx';
import { firstName } from '../../lib/names.js';

export default function RegisterPage() {
  useDocumentTitle('Create account');
  const location = useLocation();
  const toast = useToast();
  const { user } = useCurrentUser();
  const signUp = useRegister();
  const [formError, setFormError] = useState(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: { name: '', email: '', password: '' },
  });

  if (user) return <Navigate to={redirectTarget(location)} replace />;

  const onSubmit = (values) => {
    setFormError(null);
    return signUp
      .mutateAsync(values)
      .then(({ user: created }) => toast.success(`Welcome to ZetMart, ${firstName(created.name)}!`))
      .catch((error) => {
        if (error.code === 'EMAIL_TAKEN') {
          setError('email', {
            type: 'server',
            message: 'An account with this email already exists. Sign in instead.',
          });
          return;
        }
        if (error.code === 'VALIDATION_ERROR' && Array.isArray(error.details)) {
          for (const d of error.details) {
            if (d.field) setError(d.field, { type: 'server', message: d.message });
          }
          return;
        }
        setFormError(error.message);
      });
  };

  const busy = isSubmitting || signUp.isPending;

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Track your orders and keep your cart on every device."
      formError={formError}
      switchPrompt="Already have an account?"
      switchLabel="Sign in"
      switchTo="/login"
    >
      <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
        <Field
          label="Full name"
          autoComplete="name"
          registration={register('name')}
          error={errors.name?.message}
          disabled={busy}
        />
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
          autoComplete="new-password"
          registration={register('password')}
          error={errors.password?.message}
          hint="At least 8 characters, with a letter and a number."
          disabled={busy}
        />
        <Button type="submit" size="lg" block loading={busy} data-testid="register-submit">
          {busy ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthLayout>
  );
}
