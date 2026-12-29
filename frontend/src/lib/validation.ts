export type RegistrationInput = {
  email: string;
  password: string;
  username: string;
  displayName: string;
};

export function validateRegistration(
  input: RegistrationInput,
): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  const add = (field: string, message: string) => {
    errors[field] = [...(errors[field] ?? []), message];
  };
  if (!input.displayName.trim()) add('displayName', 'Enter your display name');
  const username = input.username.trim();
  if (username.length < 3 || username.length > 32) {
    add('username', 'Username must be 3–32 characters');
  }
  if (username && !/^[a-zA-Z0-9_.-]+$/.test(username)) {
    add('username', 'Use only letters, numbers, dots, hyphens, or underscores');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    add('email', 'Enter a valid email address');
  }
  for (const message of validatePassword(input.password)) add('password', message);
  return errors;
}

export function validatePassword(password: string): string[] {
  const errors: string[] = [];
  if (password.length < 8) errors.push('Password must be at least 8 characters');
  if (password.length > 72) errors.push('Password must be at most 72 characters');
  if (!/[a-zA-Z]/.test(password)) errors.push('Password must include at least one letter');
  if (!/[0-9]/.test(password)) errors.push('Password must include at least one number');
  return errors;
}
