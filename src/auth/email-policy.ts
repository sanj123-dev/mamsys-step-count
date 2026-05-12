const ORG_DOMAIN = '@mamsys.com';

export function isOrganizationEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith(ORG_DOMAIN);
}

export const ORG_EMAIL_ERROR_MESSAGE = 'Use organization email id (@mamsys.com).';
