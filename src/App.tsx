import { useCallback, useEffect, useState } from 'react';
import type { AppSettings, GitSyncConfig, PromptItem } from './types/prompt';
import {
  loadAppSettings,
  loadGitConfig,
  loadPrompts,
  saveAppSettings,
  saveGitConfig,
  savePrompts,
} from './utils/markdownStore';
import {
  loadPromptsFromVault,
  savePromptsToVaultSilent,
  subscribeSpotlightOpened,
  updateGlobalShortcut,
} from './utils/tauriBridge';
import { Workbench } from './components/Workbench';
import { SpotlightModal } from './components/SpotlightModal';
import { SponsorModal } from './components/SponsorModal';
import { GitSyncModal } from './components/GitSyncModal';
import { CommunityPacksModal } from './components/CommunityPacksModal';
import { SettingsModal } from './components/SettingsModal';

export function App() {
  const isSpotlightMode =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('mode') === 'spotlight';

  const [prompts, setPrompts] = useState<PromptItem[]>(() => loadPrompts());
  const [gitConfig, setGitConfig] = useState<GitSyncConfig>(() => loadGitConfig());
  const [settings, setSettings] = useState<AppSettings>(() => loadAppSettings());
  const [spotlightOpen, setSpotlightOpen] = useState(isSpotlightMode);
  const [packsOpen, setPacksOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sponsorOpen, setSponsorOpen] = useState(false);
  const [gitSyncOpen, setGitSyncOpen] = useState(false);

  // On Tauri startup, restore custom shortcut and optionally load prompts from local Vault
  useEffect(() => {
    if (!isSpotlightMode && settings.globalShortcut && settings.globalShortcut !== 'Alt+Space') {
      updateGlobalShortcut(settings.globalShortcut);
    }
    if (settings.autoSyncVault) {
      loadPromptsFromVault(gitConfig.vaultPath).then((vaultPrompts) => {
        if (vaultPrompts && vaultPrompts.length > 0) {
          setPrompts(vaultPrompts);
          savePrompts(vaultPrompts);
        }
      });
    }
  }, []);

  // Keep Spotlight standalone window synced with main window changes
  useEffect(() => {
    if (!isSpotlightMode) return;
    return subscribeSpotlightOpened(() => {
      setPrompts(loadPrompts());
    });
  }, [isSpotlightMode]);

  const handleUpdatePrompts = useCallback(
    (next: PromptItem[]) => {
      setPrompts(next);
      savePrompts(next);
      if (settings.autoSyncVault) {
        savePromptsToVaultSilent(next, gitConfig.vaultPath);
      }
    },
    [settings.autoSyncVault, gitConfig.vaultPath],
  );

  const handleSaveGitConfig = useCallback((next: GitSyncConfig) => {
    setGitConfig(next);
    saveGitConfig(next);
  }, []);

  const handleSaveSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    saveAppSettings(next);
  }, []);

  const handleUsePrompt = useCallback((id: string) => {
    setPrompts((prev) => {
      const next = prev.map((p) =>
        p.id === id ? { ...p, usageCount: p.usageCount + 1 } : p,
      );
      savePrompts(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (isSpotlightMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSpotlightOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSpotlightMode]);

  if (isSpotlightMode) {
    return (
      <SpotlightModal
        open
        standalone
        prompts={prompts}
        onClose={() => {}}
        onUsePrompt={handleUsePrompt}
      />
    );
  }

  return (
    <>
      <Workbench
        prompts={prompts}
        gitConfig={gitConfig}
        onUpdatePrompts={handleUpdatePrompts}
        onOpenSpotlight={() => setSpotlightOpen(true)}
        onOpenCommunityPacks={() => setPacksOpen(true)}
        onOpenGitSync={() => setGitSyncOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenSponsor={() => setSponsorOpen(true)}
        onUsePrompt={handleUsePrompt}
      />

      <SpotlightModal
        open={spotlightOpen}
        prompts={prompts}
        onClose={() => setSpotlightOpen(false)}
        onUsePrompt={handleUsePrompt}
      />

      <GitSyncModal
        open={gitSyncOpen}
        onClose={() => setGitSyncOpen(false)}
        prompts={prompts}
        config={gitConfig}
        onSaveConfig={handleSaveGitConfig}
      />

      <CommunityPacksModal
        open={packsOpen}
        existingIds={new Set(prompts.map((p) => p.id))}
        onClose={() => setPacksOpen(false)}
        onImportPack={(items) => {
          handleUpdatePrompts([...items, ...prompts]);
        }}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        gitConfig={gitConfig}
        onClose={() => setSettingsOpen(false)}
        onSaveSettings={handleSaveSettings}
        onSaveGitConfig={handleSaveGitConfig}
      />

      <SponsorModal open={sponsorOpen} onClose={() => setSponsorOpen(false)} />
    </>
  );
}

export default App;
