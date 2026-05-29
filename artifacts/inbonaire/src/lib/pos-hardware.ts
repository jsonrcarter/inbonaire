interface ReceiptItem {
  name: string;
  quantity: number;
  price: number;
  isWeighted?: boolean;
  weight?: number;
  unit?: string;
  unitPrice?: number;
}

interface ReceiptData {
  businessName: string;
  orderId: string | number;
  items: ReceiptItem[];
  subtotal: number;
  tax: number;
  taxRate: number;
  taxLabel?: string;
  discount?: number;
  total: number;
  paymentMethod: string;
  amountReceived?: number;
  change?: number;
  customerName?: string;
  date?: Date;
  logoUrl?: string;
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function printFormattedReceipt(data: ReceiptData) {
  const receiptDate = data.date || new Date();
  const printWindow = window.open('', '_blank', 'width=302,height=600');
  if (!printWindow) {
    window.print();
    return;
  }

  const itemRows = data.items.map(item => {
    const itemTotal = (item.price * item.quantity).toFixed(2);
    const name = escapeHtml(item.name);
    if (item.isWeighted && item.weight && item.unitPrice) {
      return `
        <tr>
          <td colspan="4" style="padding:2px 0 0;">${name}</td>
        </tr>
        <tr>
          <td style="padding:0 0 2px;color:#555;">&nbsp;&nbsp;${item.weight} ${escapeHtml(item.unit || '')} @ $${item.unitPrice.toFixed(2)}/${escapeHtml(item.unit || '')}</td>
          <td></td>
          <td></td>
          <td style="text-align:right;padding:0 0 2px;">$${itemTotal}</td>
        </tr>`;
    }
    return `
      <tr>
        <td style="padding:2px 0;">${name}</td>
        <td style="text-align:center;padding:2px 4px;">${item.quantity}</td>
        <td style="text-align:right;padding:2px 4px;">$${item.price.toFixed(2)}</td>
        <td style="text-align:right;padding:2px 0;">$${itemTotal}</td>
      </tr>`;
  }).join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <title>Receipt #${data.orderId}</title>
  <style>
    @page { margin: 0; size: 80mm auto; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Courier New', monospace;
      font-size: 12px;
      width: 80mm;
      padding: 4mm;
      color: #000;
    }
    .center { text-align: center; }
    .bold { font-weight: bold; }
    .divider {
      border-top: 1px dashed #000;
      margin: 6px 0;
    }
    table { width: 100%; border-collapse: collapse; }
    .total-row td {
      font-weight: bold;
      font-size: 14px;
      padding-top: 4px;
    }
    .footer { margin-top: 12px; font-size: 10px; text-align: center; color: #555; }
  </style>
</head>
<body>
  <div class="center">
    ${data.logoUrl ? `<div style="margin-bottom:6px;"><img src="${escapeHtml(data.logoUrl)}" alt="logo" style="width:64px;height:64px;object-fit:contain;border-radius:8px;" crossorigin="anonymous" /></div>` : ''}
    <div class="bold" style="font-size:16px;margin-bottom:2px;">${escapeHtml(data.businessName)}</div>
    <div style="font-size:10px;color:#555;">SALES RECEIPT</div>
  </div>

  <div class="divider"></div>

  <div style="font-size:11px;">
    <div>Order #${escapeHtml(String(data.orderId))}</div>
    <div>${escapeHtml(receiptDate.toLocaleDateString())} ${escapeHtml(receiptDate.toLocaleTimeString())}</div>
    ${data.customerName ? `<div>Customer: ${escapeHtml(data.customerName)}</div>` : ''}
  </div>

  <div class="divider"></div>

  <table>
    <thead>
      <tr style="border-bottom:1px solid #000;">
        <th style="text-align:left;padding:2px 0;font-size:11px;">Item</th>
        <th style="text-align:center;padding:2px 4px;font-size:11px;">Qty</th>
        <th style="text-align:right;padding:2px 4px;font-size:11px;">Price</th>
        <th style="text-align:right;padding:2px 0;font-size:11px;">Total</th>
      </tr>
    </thead>
    <tbody>
      ${itemRows}
    </tbody>
  </table>

  <div class="divider"></div>

  <table>
    <tr>
      <td>Subtotal</td>
      <td style="text-align:right;">$${data.subtotal.toFixed(2)}</td>
    </tr>
    ${data.discount && data.discount > 0 ? `
    <tr style="color:green;">
      <td>Discount</td>
      <td style="text-align:right;">-$${data.discount.toFixed(2)}</td>
    </tr>` : ''}
    ${data.tax > 0 ? `
    <tr>
      <td>${data.taxLabel ? escapeHtml(data.taxLabel) : (data.taxRate > 0 ? `Tax (${(data.taxRate * 100).toFixed(1)}%)` : 'Tax')}</td>
      <td style="text-align:right;">$${data.tax.toFixed(2)}</td>
    </tr>` : ''}
    <tr class="total-row">
      <td style="border-top:1px solid #000;">TOTAL</td>
      <td style="text-align:right;border-top:1px solid #000;">$${data.total.toFixed(2)}</td>
    </tr>
  </table>

  <div class="divider"></div>

  <div style="font-size:11px;">
    <div>Payment: ${data.paymentMethod.toUpperCase()}</div>
    ${data.paymentMethod === 'cash' && data.amountReceived ? `
    <div>Tendered: $${data.amountReceived.toFixed(2)}</div>
    <div class="bold">Change: $${(data.change || 0).toFixed(2)}</div>` : ''}
  </div>

  <div class="footer">
    <div class="divider"></div>
    <div>Thank you for your purchase!</div>
    <div style="margin-top:4px;">Powered by InBusiness POS</div>
  </div>

  <script>
    window.onload = function() {
      window.print();
      window.onafterprint = function() { window.close(); };
      setTimeout(function() { window.close(); }, 10000);
    };
  </script>
</body>
</html>`;

  printWindow.document.write(html);
  printWindow.document.close();
}

let serialPort: any = null;

type StatusListener = (connected: boolean) => void;
const statusListeners = new Set<StatusListener>();

function notifyStatusListeners(): void {
  const connected = serialPort !== null;
  statusListeners.forEach(fn => fn(connected));
}

export function subscribeCashDrawerStatus(fn: StatusListener): () => void {
  statusListeners.add(fn);
  return () => statusListeners.delete(fn);
}

export function getCashDrawerConnected(): boolean {
  return serialPort !== null;
}

export async function autoConnectCashDrawer(): Promise<boolean> {
  if (!('serial' in navigator)) return false;
  try {
    const ports = await (navigator as any).serial.getPorts();
    if (ports.length === 0) return false;
    const port = ports[0];
    if (!port.readable) {
      await port.open({ baudRate: 9600 });
    }
    serialPort = port;
    notifyStatusListeners();
    return true;
  } catch {
    serialPort = null;
    notifyStatusListeners();
    return false;
  }
}

export async function connectCashDrawer(): Promise<{ success: boolean; error?: string }> {
  if (!('serial' in navigator)) {
    return { success: false, error: 'Web Serial API not supported in this browser. Use Chrome or Edge.' };
  }
  try {
    if (!serialPort) {
      serialPort = await (navigator as any).serial.requestPort();
      await serialPort.open({ baudRate: 9600 });
    }
    notifyStatusListeners();
    return { success: true };
  } catch (err: any) {
    serialPort = null;
    notifyStatusListeners();
    if (err.name === 'NotFoundError') {
      return { success: false, error: 'No serial device selected' };
    }
    return { success: false, error: err.message || 'Connection failed' };
  }
}

export async function openCashDrawer(): Promise<{ success: boolean; method: string; error?: string }> {
  if ('serial' in navigator) {
    try {
      if (!serialPort) {
        serialPort = await (navigator as any).serial.requestPort();
        await serialPort.open({ baudRate: 9600 });
        notifyStatusListeners();
      }

      const writer = serialPort.writable.getWriter();
      const kickCommand = new Uint8Array([0x1B, 0x70, 0x00, 0x19, 0xFA]);
      await writer.write(kickCommand);
      writer.releaseLock();

      return { success: true, method: 'serial' };
    } catch (err: any) {
      serialPort = null;
      notifyStatusListeners();
      if (err.name === 'NotFoundError') {
        return { success: false, method: 'serial', error: 'No serial device selected' };
      }
      return { success: false, method: 'serial', error: err.message || 'Serial connection failed' };
    }
  }

  return { success: false, method: 'none', error: 'Web Serial API not supported in this browser. Use Chrome or Edge.' };
}

export async function disconnectSerialPort() {
  if (serialPort) {
    try {
      await serialPort.close();
    } catch {}
    serialPort = null;
    notifyStatusListeners();
  }
}

export function isWebSerialSupported(): boolean {
  return 'serial' in navigator;
}
