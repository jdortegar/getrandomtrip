export interface SocialImportCopy {
  slackRecovery: SlackRecoveryCopy;
  check: string;
  checking: string;
  checked: string;
  checkDescription: string;
  checkError: string;
  checkBaseline: string;
  title: string;
  description: string;
  url: string;
  assignment: string;
  unlocked: string;
  reviewed: string;
  caption: string;
  headline: string;
  submit: string;
  pending: string;
  queued: string;
  error: string;
  errors: Record<string, string>;
}

export interface SlackRecoveryCopy {
  title: string;
  description: string;
  jobs: string;
  jobId: string;
  confirm: string;
  pending: string;
  delivered: string;
  unconfirmed: string;
  conflict: string;
  disabled: string;
}
