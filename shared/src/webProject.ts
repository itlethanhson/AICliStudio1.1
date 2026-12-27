export interface HostSite {
  id: string;
  name: string;
  folder: string;
  host: string;
  port: number;
  protocol: 'FTP' | 'FTPS' | 'FTPS implicit' | 'SFTP' | 'other';
  supported: boolean;
}

export interface HostMapping {
  local: string;
  remote: string;
}

export interface HostComparison extends HostMapping {
  status: 'same' | 'different' | 'local' | 'remote' | 'unknown';
  reason?: 'missing' | 'access' | 'timeout' | 'connection' | 'unsupported' | 'unsafe' | 'localError';
  localText?: string;
  remoteText?: string;
}

export interface HostEntry {
  name: string;
  directory: boolean;
  size: number;
}

export interface GmailStatus {
  configured: boolean;
  connected: boolean;
  pending: boolean;
}

export interface MailLink {
  account: string;
  threadId: string;
}

export interface WebIssue {
  id: string;
  revision: number;
  title: string;
  archived: boolean;
  done: number[];
  pin: { id: string; dir: string };
  cli: string;
  sessionId: string;
  paths: string[];
  commit: string;
  result: '' | 'passed' | 'failed';
  mail?: MailLink;
}

export interface MailHeader extends MailLink {
  id: string;
  subject: string;
  from: string;
  date: string;
}

export interface MailContent extends MailHeader {
  text: string;
  truncated: boolean;
}
