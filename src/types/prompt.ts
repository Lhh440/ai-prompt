export interface PromptVersion {
  id: string;
  timestamp: string;
  content: string;
  note?: string;
}

export interface PromptItem {
  id: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  content: string;
  isPinned: boolean;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
  versions: PromptVersion[];
}

export type VariableKind = 'clipboard' | 'select' | 'multiline' | 'text';

export interface TemplateVariable {
  /** Exact raw token inside {{...}}, e.g. "lang:ts|py|go" */
  raw: string;
  /** Variable display/key name, e.g. "lang" */
  name: string;
  kind: VariableKind;
  options?: string[];
  defaultValue?: string;
}

export interface GitSyncConfig {
  vaultPath: string;
  remoteUrl: string;
  branch: string;
  autoCommit: boolean;
  lastSyncedAt?: string;
}

export interface AppSettings {
  globalShortcut: string;
  autoSyncVault: boolean;
}
