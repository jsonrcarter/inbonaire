import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { Printer, Wifi, WifiOff, DollarSign, CheckCircle, XCircle, AlertCircle, Save } from "lucide-react";
import { isWebSerialSupported, openCashDrawer, printFormattedReceipt } from "@/lib/pos-hardware";

const STORAGE_KEY = "inbonaire_pos_config";

interface PosConfig {
  printerName: string;
  printerAddress: string;
  drawerPort: string;
}

function loadConfig(): PosConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as PosConfig;
  } catch {}
  return { printerName: "", printerAddress: "", drawerPort: "" };
}

function saveConfig(cfg: PosConfig): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
}

interface PosHardwareSettingsProps {
  businessLogoUrl?: string | null;
  businessName?: string;
}

export function PosHardwareSettings({ businessLogoUrl, businessName }: PosHardwareSettingsProps = {}) {
  const { toast } = useToast();
  const [drawerStatus, setDrawerStatus] = useState<'idle' | 'opening' | 'success' | 'error'>('idle');
  const [printerStatus, setPrinterStatus] = useState<'idle' | 'printing' | 'success' | 'error'>('idle');
  const [config, setConfig] = useState<PosConfig>(() => loadConfig());
  const [dirty, setDirty] = useState(false);

  const serialSupported = isWebSerialSupported();

  useEffect(() => {
    setConfig(loadConfig());
  }, []);

  function handleConfigChange(field: keyof PosConfig, value: string) {
    setConfig((prev) => ({ ...prev, [field]: value }));
    setDirty(true);
  }

  function handleSaveConfig() {
    saveConfig(config);
    setDirty(false);
    toast({ title: "Settings saved", description: "POS hardware configuration has been saved." });
  }

  async function handleTestCashDrawer() {
    setDrawerStatus('opening');
    try {
      const result = await openCashDrawer();
      if (result.success) {
        setDrawerStatus('success');
        toast({ title: 'Cash drawer opened', description: `Method: ${result.method}` });
      } else {
        setDrawerStatus('error');
        toast({ title: 'Failed to open drawer', description: result.error || 'Unknown error', variant: 'destructive' });
      }
    } catch (err: any) {
      setDrawerStatus('error');
      toast({ title: 'Error', description: err.message || 'Could not open cash drawer', variant: 'destructive' });
    } finally {
      setTimeout(() => setDrawerStatus('idle'), 3000);
    }
  }

  async function handleTestReceipt() {
    setPrinterStatus('printing');
    try {
      printFormattedReceipt({
        businessName: businessName || config.printerName || 'inBonaire Test',
        orderId: 'TEST-001',
        date: new Date(),
        items: [
          { name: 'Test Item', quantity: 1, price: 9.99 },
        ],
        subtotal: 9.99,
        tax: 0.50,
        taxRate: 0.06,
        total: 10.49,
        paymentMethod: 'Cash',
        logoUrl: businessLogoUrl || undefined,
      });
      setPrinterStatus('success');
      toast({ title: 'Test receipt sent', description: 'Receipt printed successfully.' });
    } catch (err: any) {
      setPrinterStatus('error');
      toast({ title: 'Print failed', description: err.message || 'Could not print receipt', variant: 'destructive' });
    } finally {
      setTimeout(() => setPrinterStatus('idle'), 3000);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Printer className="h-5 w-5" />
          POS Hardware Settings
        </CardTitle>
        <CardDescription>
          Configure and test your point-of-sale peripherals — receipt printer and cash drawer.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm">
            {serialSupported
              ? <><Wifi className="h-4 w-4 text-green-500" /><span className="text-green-700 dark:text-green-400 font-medium">Web Serial API supported</span></>
              : <><WifiOff className="h-4 w-4 text-amber-500" /><span className="text-amber-700 dark:text-amber-400 font-medium">Web Serial not available</span></>
            }
          </div>
          <Badge variant={serialSupported ? 'default' : 'secondary'}>
            {serialSupported ? 'Ready' : 'Unavailable'}
          </Badge>
        </div>

        {!serialSupported && (
          <p className="text-xs text-muted-foreground bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-md px-3 py-2">
            Web Serial is only available in Chrome or Edge on desktop. Some features may fall back to alternative connection methods.
          </p>
        )}

        <Separator />

        {/* Configuration inputs */}
        <div className="space-y-4">
          <h4 className="text-sm font-medium">Hardware Configuration</h4>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pos-printer-name" className="text-xs">Printer / Device Name</Label>
              <Input
                id="pos-printer-name"
                placeholder="e.g. EPSON TM-T20"
                value={config.printerName}
                onChange={(e) => handleConfigChange('printerName', e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Shown on test receipts as the business name.</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pos-printer-address" className="text-xs">Network Address / Port (optional)</Label>
              <Input
                id="pos-printer-address"
                placeholder="e.g. 192.168.1.100:9100"
                value={config.printerAddress}
                onChange={(e) => handleConfigChange('printerAddress', e.target.value)}
              />
              <p className="text-xs text-muted-foreground">For network-connected printers over TCP/IP.</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pos-drawer-port" className="text-xs">Cash Drawer Port / ID (optional)</Label>
              <Input
                id="pos-drawer-port"
                placeholder="e.g. COM3 or /dev/ttyUSB0"
                value={config.drawerPort}
                onChange={(e) => handleConfigChange('drawerPort', e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Serial port for USB cash drawer (desktop only).</p>
            </div>
          </div>

          <Button
            size="sm"
            onClick={handleSaveConfig}
            disabled={!dirty}
            className="gap-2"
          >
            <Save className="h-4 w-4" />
            {dirty ? 'Save Configuration' : 'Configuration Saved'}
          </Button>
        </div>

        <Separator />

        <div className="space-y-3">
          <h4 className="text-sm font-medium">Receipt Printer</h4>
          <p className="text-xs text-muted-foreground">
            Prints an order receipt on your connected thermal printer via Web Serial or browser print dialog.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={handleTestReceipt}
            disabled={printerStatus === 'printing'}
            className="gap-2"
          >
            {printerStatus === 'printing' && <span className="animate-spin">⏳</span>}
            {printerStatus === 'success' && <CheckCircle className="h-4 w-4 text-green-500" />}
            {printerStatus === 'error' && <XCircle className="h-4 w-4 text-red-500" />}
            {printerStatus === 'idle' && <Printer className="h-4 w-4" />}
            {printerStatus === 'printing' ? 'Printing…' : 'Print Test Receipt'}
          </Button>
        </div>

        <Separator />

        <div className="space-y-3">
          <h4 className="text-sm font-medium">Cash Drawer</h4>
          <p className="text-xs text-muted-foreground">
            Opens the connected cash drawer. Requires a supported receipt printer or direct USB connection.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={handleTestCashDrawer}
            disabled={drawerStatus === 'opening'}
            className="gap-2"
          >
            {drawerStatus === 'opening' && <span className="animate-spin">⏳</span>}
            {drawerStatus === 'success' && <CheckCircle className="h-4 w-4 text-green-500" />}
            {drawerStatus === 'error' && <XCircle className="h-4 w-4 text-red-500" />}
            {drawerStatus === 'idle' && <DollarSign className="h-4 w-4" />}
            {drawerStatus === 'opening' ? 'Opening…' : 'Open Cash Drawer'}
          </Button>
        </div>

        <Separator />

        <div className="flex items-start gap-2 text-xs text-muted-foreground">
          <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
          <span>
            Configuration is saved in your browser. Web Serial connections must be re-established each browser session — Chrome or Edge on desktop is required. Settings here apply to this device only.
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
