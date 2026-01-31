import { useState } from 'react';
import { Database, Key, Clock, Link2, TestTube, Save, Trash2, ExternalLink, Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { JsonBinConfig } from '@/types/semboyan';
import { useToast } from '@/hooks/use-toast';

interface ConfigPageProps {
  config: JsonBinConfig | null;
  onSave: (config: JsonBinConfig) => void;
  onClear: () => void;
  onTestConnection: (binId: string, apiKey: string) => Promise<{ success: boolean; error?: string }>;
  onClose: () => void;
}

export function ConfigPage({ config, onSave, onClear, onTestConnection, onClose }: ConfigPageProps) {
  const { toast } = useToast();
  const [binId, setBinId] = useState(config?.binId || '');
  const [apiKey, setApiKey] = useState(config?.apiKey || '');
  const [autoRefreshInterval, setAutoRefreshInterval] = useState(config?.autoRefreshInterval || 10);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; error?: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleTestConnection = async () => {
    if (!binId || !apiKey) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Bin ID dan API Key harus diisi',
      });
      return;
    }

    setIsTesting(true);
    setTestResult(null);

    const result = await onTestConnection(binId, apiKey);
    setTestResult(result);
    setIsTesting(false);

    toast({
      variant: result.success ? 'default' : 'destructive',
      title: result.success ? 'Koneksi berhasil!' : 'Koneksi gagal',
      description: result.success ? 'JSONBin.io terhubung dengan baik' : result.error,
    });
  };

  const handleSave = () => {
    if (!binId || !apiKey) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Bin ID dan API Key harus diisi',
      });
      return;
    }

    onSave({
      binId,
      apiKey,
      autoRefreshInterval,
    });

    toast({
      title: 'Konfigurasi tersimpan',
      description: 'Pengaturan JSONBin.io berhasil disimpan',
    });

    onClose();
  };

  const handleCopyBinUrl = () => {
    if (binId) {
      navigator.clipboard.writeText(`https://jsonbin.io/b/${binId}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({
        title: 'Link disalin!',
        description: 'URL Bin telah disalin ke clipboard',
      });
    }
  };

  const handleClear = () => {
    if (confirm('Apakah Anda yakin ingin menghapus konfigurasi? Data lokal akan dihapus.')) {
      onClear();
      setBinId('');
      setApiKey('');
      setAutoRefreshInterval(10);
      setTestResult(null);
      toast({
        title: 'Konfigurasi dihapus',
        description: 'Semua pengaturan telah direset',
      });
    }
  };

  return (
    <div className="min-h-screen bg-background p-4 sm:p-8">
      <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex p-3 bg-primary/10 rounded-2xl mb-4">
            <Database className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Konfigurasi JSONBin.io</h1>
          <p className="text-muted-foreground mt-2">
            Hubungkan ke JSONBin.io untuk menyimpan dan sinkronisasi data
          </p>
        </div>

        {/* Setup Guide */}
        <Card className="bg-primary/5 border-primary/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <ExternalLink className="w-4 h-4" />
              Cara Mendapatkan Credentials
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <ol className="list-decimal list-inside space-y-1">
              <li>Buka <a href="https://jsonbin.io" target="_blank" rel="noopener" className="text-primary hover:underline">jsonbin.io</a> dan buat akun gratis</li>
              <li>Klik "Create Bin" dan paste data JSON awal</li>
              <li>Copy <strong>Bin ID</strong> dari URL setelah bin dibuat</li>
              <li>Ambil <strong>API Key</strong> dari Dashboard → API Keys</li>
            </ol>
          </CardContent>
        </Card>

        {/* Configuration Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Key className="w-5 h-5" />
              Credentials
            </CardTitle>
            <CardDescription>
              Masukkan Bin ID dan API Key dari JSONBin.io
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Bin ID */}
            <div className="space-y-2">
              <Label htmlFor="binId" className="flex items-center gap-2">
                <Database className="w-4 h-4" />
                Bin ID
              </Label>
              <div className="flex gap-2">
                <Input
                  id="binId"
                  value={binId}
                  onChange={(e) => setBinId(e.target.value)}
                  placeholder="Contoh: 6123456789abcdef01234567"
                  className="font-mono text-sm"
                />
                {binId && (
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={handleCopyBinUrl}
                    title="Copy Bin URL"
                  >
                    {copied ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
                  </Button>
                )}
              </div>
            </div>

            {/* API Key */}
            <div className="space-y-2">
              <Label htmlFor="apiKey" className="flex items-center gap-2">
                <Key className="w-4 h-4" />
                API Key (Master Key)
              </Label>
              <Input
                id="apiKey"
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="$2b$10$..."
                className="font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">
                API Key akan dienkripsi sebelum disimpan di localStorage
              </p>
            </div>

            {/* Auto Refresh Interval */}
            <div className="space-y-2">
              <Label htmlFor="interval" className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Auto-Refresh Interval (detik)
              </Label>
              <Input
                id="interval"
                type="number"
                min={5}
                max={60}
                value={autoRefreshInterval}
                onChange={(e) => setAutoRefreshInterval(Number(e.target.value))}
              />
              <p className="text-xs text-muted-foreground">
                Data akan otomatis di-refresh setiap {autoRefreshInterval} detik
              </p>
            </div>

            {/* Test Result */}
            {testResult && (
              <div className={`p-3 rounded-lg ${testResult.success ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'}`}>
                {testResult.success ? (
                  <span className="flex items-center gap-2">
                    <Check className="w-4 h-4" /> Koneksi berhasil!
                  </span>
                ) : (
                  <span>{testResult.error}</span>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Share Info */}
        {binId && (
          <Card className="border-dashed">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Link2 className="w-4 h-4" />
                Kolaborasi Tim
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-3">
                Bagikan credentials ini ke anggota tim untuk kolaborasi:
              </p>
              <div className="flex gap-2">
                <Input
                  readOnly
                  value={`https://jsonbin.io/b/${binId}`}
                  className="font-mono text-xs bg-muted"
                />
                <Button variant="outline" size="sm" onClick={handleCopyBinUrl}>
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          <Button
            variant="outline"
            onClick={handleTestConnection}
            disabled={isTesting || !binId || !apiKey}
            className="flex-1"
          >
            <TestTube className={`w-4 h-4 mr-2 ${isTesting ? 'animate-spin' : ''}`} />
            {isTesting ? 'Menguji...' : 'Test Koneksi'}
          </Button>
          
          <Button onClick={handleSave} className="flex-1">
            <Save className="w-4 h-4 mr-2" />
            Simpan Konfigurasi
          </Button>
        </div>

        {config && (
          <Button
            variant="ghost"
            onClick={handleClear}
            className="w-full text-destructive hover:text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="w-4 h-4 mr-2" />
            Hapus Konfigurasi
          </Button>
        )}

        {/* Back Button */}
        {config && (
          <Button variant="link" onClick={onClose} className="w-full">
            Kembali ke Data
          </Button>
        )}
      </div>
    </div>
  );
}
