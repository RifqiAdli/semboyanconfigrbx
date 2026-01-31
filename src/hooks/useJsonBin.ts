import { useState, useEffect, useCallback, useRef } from 'react';
import { Semboyan, JsonBinConfig, ConnectionStatus, RobloxSyncConfig } from '@/types/semboyan';
import { jsonbinService, generateId } from '@/services/jsonbin';
import { githubService } from '@/services/github';
import { pastebinService } from '@/services/pastebin';
import { useToast } from '@/hooks/use-toast';

const CONFIG_STORAGE_KEY = 'jsonbin_config';
const ROBLOX_SYNC_STORAGE_KEY = 'roblox_sync_config';
const DEFAULT_REFRESH_INTERVAL = 10; // seconds

export function useJsonBin() {
  const { toast } = useToast();
  const [config, setConfig] = useState<JsonBinConfig | null>(null);
  const [robloxSyncConfig, setRobloxSyncConfig] = useState<RobloxSyncConfig | null>(null);
  const [data, setData] = useState<Semboyan[]>([]);
  const [status, setStatus] = useState<ConnectionStatus>({
    isConnected: false,
    lastSynced: null,
    isLoading: false,
    error: null,
  });
  
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef(true);

  // Load config from localStorage on mount
  useEffect(() => {
    const savedConfig = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (savedConfig) {
      try {
        const parsed = JSON.parse(savedConfig);
        // Decrypt API key (simple base64 for demo - use proper encryption in production)
        if (parsed.apiKey) {
          parsed.apiKey = atob(parsed.apiKey);
        }
        setConfig(parsed);
      } catch (e) {
        console.error('Failed to parse saved config:', e);
      }
    }

    // Load Roblox sync config
    const savedRobloxConfig = localStorage.getItem(ROBLOX_SYNC_STORAGE_KEY);
    if (savedRobloxConfig) {
      try {
        const parsed = JSON.parse(savedRobloxConfig);
        // Decrypt tokens
        if (parsed.github?.token) {
          parsed.github.token = atob(parsed.github.token);
        }
        if (parsed.pastebin?.apiKey) {
          parsed.pastebin.apiKey = atob(parsed.pastebin.apiKey);
        }
        setRobloxSyncConfig(parsed);
      } catch (e) {
        console.error('Failed to parse saved Roblox sync config:', e);
      }
    }

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Save config to localStorage
  const saveConfig = useCallback((newConfig: JsonBinConfig) => {
    const configToSave = {
      ...newConfig,
      // Encrypt API key (simple base64 for demo)
      apiKey: btoa(newConfig.apiKey),
    };
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(configToSave));
    setConfig(newConfig);
  }, []);

  // Clear config
  const clearConfig = useCallback(() => {
    localStorage.removeItem(CONFIG_STORAGE_KEY);
    setConfig(null);
    setData([]);
    setStatus({
      isConnected: false,
      lastSynced: null,
      isLoading: false,
      error: null,
    });
  }, []);

  // Save Roblox sync config to localStorage
  const saveRobloxSyncConfig = useCallback((newConfig: RobloxSyncConfig) => {
    const configToSave = {
      ...newConfig,
      github: newConfig.github ? {
        ...newConfig.github,
        token: btoa(newConfig.github.token),
      } : undefined,
      pastebin: newConfig.pastebin ? {
        ...newConfig.pastebin,
        apiKey: btoa(newConfig.pastebin.apiKey),
      } : undefined,
    };
    localStorage.setItem(ROBLOX_SYNC_STORAGE_KEY, JSON.stringify(configToSave));
    setRobloxSyncConfig(newConfig);
  }, []);

  // Sync data to Roblox storage (GitHub or Pastebin)
  const syncToRoblox = useCallback(async (dataToSync: Semboyan[]) => {
    if (!robloxSyncConfig?.enabled) return;

    try {
      if (robloxSyncConfig.type === 'github' && robloxSyncConfig.github) {
        await githubService.updateData(
          robloxSyncConfig.github,
          dataToSync,
          `Update semboyan data - ${new Date().toISOString()}`
        );
        
        toast({
          title: 'Sync ke GitHub berhasil',
          description: 'Data akan tersedia di GitHub Pages dalam 1-2 menit',
        });
      } else if (robloxSyncConfig.type === 'pastebin' && robloxSyncConfig.pastebin) {
        const newPasteId = await pastebinService.updateData(
          robloxSyncConfig.pastebin,
          dataToSync,
          'Semboyan Data'
        );
        
        // Update config with new paste ID
        const updatedConfig: RobloxSyncConfig = {
          ...robloxSyncConfig,
          pastebin: {
            ...robloxSyncConfig.pastebin,
            currentPasteId: newPasteId,
          },
          publicUrl: pastebinService.getPublicUrl(newPasteId),
        };
        saveRobloxSyncConfig(updatedConfig);
        
        toast({
          title: 'Sync ke Pastebin berhasil',
          description: `URL baru: ${pastebinService.getPublicUrl(newPasteId)}`,
        });
      }
    } catch (error) {
      console.error('Roblox sync error:', error);
      toast({
        variant: 'destructive',
        title: 'Gagal sync ke Roblox storage',
        description: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }, [robloxSyncConfig, saveRobloxSyncConfig, toast]);

  // Fetch data from JSONBin
  const fetchData = useCallback(async (showToast = false) => {
    if (!config) return;

    setStatus(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      const fetchedData = await jsonbinService.fetchData(config.binId, config.apiKey);
      
      if (isMountedRef.current) {
        setData(fetchedData);
        setStatus({
          isConnected: true,
          lastSynced: new Date(),
          isLoading: false,
          error: null,
        });

        if (showToast) {
          toast({
            title: 'Data berhasil dimuat',
            description: `${fetchedData.length} semboyan ditemukan`,
          });
        }
      }
    } catch (error) {
      if (isMountedRef.current) {
        const errorMessage = error instanceof Error ? error.message : 'Gagal mengambil data';
        setStatus(prev => ({
          ...prev,
          isConnected: false,
          isLoading: false,
          error: errorMessage,
        }));

        if (showToast) {
          toast({
            variant: 'destructive',
            title: 'Gagal memuat data',
            description: errorMessage,
          });
        }
      }
    }
  }, [config, toast]);

  // Update data to JSONBin
  const updateData = useCallback(async (newData: Semboyan[]) => {
    if (!config) return;

    setStatus(prev => ({ ...prev, isLoading: true }));

    try {
      await jsonbinService.updateData(config.binId, config.apiKey, newData);
      
      if (isMountedRef.current) {
        setData(newData);
        setStatus(prev => ({
          ...prev,
          lastSynced: new Date(),
          isLoading: false,
        }));

        // Sync to Roblox storage in background
        syncToRoblox(newData);
      }
    } catch (error) {
      if (isMountedRef.current) {
        const errorMessage = error instanceof Error ? error.message : 'Gagal menyimpan data';
        setStatus(prev => ({
          ...prev,
          isLoading: false,
          error: errorMessage,
        }));

        toast({
          variant: 'destructive',
          title: 'Gagal menyimpan',
          description: errorMessage,
        });

        throw error;
      }
    }
  }, [config, toast, syncToRoblox]);

  // Add new semboyan
  const addSemboyan = useCallback(async (newItem: Omit<Semboyan, 'id'>) => {
    const itemWithId: Semboyan = {
      ...newItem,
      id: generateId(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const updatedData = [...data, itemWithId];
    await updateData(updatedData);

    toast({
      title: 'Berhasil ditambahkan',
      description: `Semboyan "${newItem.Nama}" telah ditambahkan`,
    });

    return itemWithId;
  }, [data, updateData, toast]);

  // Edit semboyan
  const editSemboyan = useCallback(async (id: string, updatedItem: Omit<Semboyan, 'id'>) => {
    const updatedData = data.map(item =>
      item.id === id
        ? { ...item, ...updatedItem, updatedAt: new Date().toISOString() }
        : item
    );

    await updateData(updatedData);

    toast({
      title: 'Berhasil diperbarui',
      description: `Semboyan "${updatedItem.Nama}" telah diperbarui`,
    });
  }, [data, updateData, toast]);

  // Delete semboyan
  const deleteSemboyan = useCallback(async (id: string) => {
    const itemToDelete = data.find(item => item.id === id);
    const updatedData = data.filter(item => item.id !== id);
    
    await updateData(updatedData);

    toast({
      title: 'Berhasil dihapus',
      description: itemToDelete ? `Semboyan "${itemToDelete.Nama}" telah dihapus` : 'Data telah dihapus',
    });
  }, [data, updateData, toast]);

  // Test connection
  const testConnection = useCallback(async (binId: string, apiKey: string) => {
    return await jsonbinService.testConnection(binId, apiKey);
  }, []);

  // Setup auto-refresh
  useEffect(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    if (config && status.isConnected) {
      const interval = (config.autoRefreshInterval || DEFAULT_REFRESH_INTERVAL) * 1000;
      intervalRef.current = setInterval(() => {
        fetchData(false);
      }, interval);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [config, status.isConnected, fetchData]);

  // Initial fetch when config is set
  useEffect(() => {
    if (config) {
      fetchData(true);
    }
  }, [config?.binId, config?.apiKey]); // Only re-fetch when credentials change

  return {
    config,
    data,
    status,
    saveConfig,
    clearConfig,
    fetchData,
    addSemboyan,
    editSemboyan,
    deleteSemboyan,
    testConnection,
    isConfigured: !!config,
    robloxSyncConfig,
    saveRobloxSyncConfig,
    syncToRoblox,
  };
}
