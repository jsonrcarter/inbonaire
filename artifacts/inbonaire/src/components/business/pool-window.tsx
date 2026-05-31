import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Users, 
  Clock, 
  DollarSign, 
  CreditCard, 
  Plus, 
  Minus, 
  Trash2, 
  QrCode,
  Receipt,
  Percent,
  UserPlus,
  CheckCircle,
  AlertCircle,
  Download,
  Split,
  Calculator
} from "lucide-react";
import { OpenTab, useOpenTabsStore } from "@/lib/open-tabs-store";
import { formatCurrency } from "@/lib/utils/formatting";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { jsPDF } from "jspdf";

interface PoolWindowProps {
  open: boolean;
  onClose: () => void;
  tableNumber: string;
  tableCapacity: number;
  tableStatus?: 'available' | 'reserved' | 'active' | 'needs_cleaning';
  occupancy?: number;
  tab: OpenTab | null;
  onAddItems?: () => void;
  onCloseTab?: () => void;
  onStatusChange?: (status: 'available' | 'reserved' | 'active' | 'needs_cleaning') => void;
}

export function PoolWindow({
  open,
  onClose,
  tableNumber,
  tableCapacity,
  tableStatus = 'available',
  occupancy,
  tab,
  onAddItems,
  onCloseTab,
  onStatusChange
}: PoolWindowProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const openTabsStore = useOpenTabsStore();
  const [tipPercent, setTipPercent] = useState<number>(() => {
    if (tab?.tipAmount && tab.total > 0) {
      return Math.round((tab.tipAmount / tab.total) * 100);
    }
    return 18;
  });
  const [customTip, setCustomTip] = useState<string>("");
  const [newParticipantName, setNewParticipantName] = useState("");
  const [splitMode, setSplitMode] = useState<'none' | 'even' | 'by_item'>('none');

  const subtotal = tab?.total || 0;
  const tipAmount = customTip ? parseFloat(customTip) || 0 : (subtotal * tipPercent / 100);
  const processingFeeRate = 0.029;
  const processingFeeFixed = 0.30;
  const processingFee = subtotal > 0 ? (subtotal + tipAmount) * processingFeeRate + processingFeeFixed : 0;
  const grandTotal = subtotal + tipAmount;

  const participantCount = tab?.participants?.length || 1;
  const evenSplitAmount = grandTotal / participantCount;

  const handleUpdateQuantity = (itemId: string, delta: number) => {
    if (!tab) return;
    const item = tab.items.find(i => i.id === itemId);
    if (!item) return;
    const newQty = item.quantity + delta;
    if (newQty <= 0) {
      openTabsStore.removeItemFromTab(tab.id, itemId);
    } else {
      openTabsStore.updateItemQuantity(tab.id, itemId, newQty);
    }
  };

  const handleRemoveItem = (itemId: string) => {
    if (!tab) return;
    openTabsStore.removeItemFromTab(tab.id, itemId);
    toast({ title: t('business.pool.itemRemoved', 'Item removed from tab') });
  };

  const handleAddParticipant = () => {
    if (!tab || !newParticipantName.trim()) return;
    openTabsStore.addParticipant(tab.id, {
      id: `P-${Date.now()}`,
      name: newParticipantName.trim()
    });
    setNewParticipantName("");
    toast({ title: t('business.pool.participantAdded', 'Participant added'), description: `${newParticipantName} ${t('business.pool.joinedThePool', 'joined the pool')}` });
  };

  const handleSetTip = (percent: number) => {
    setTipPercent(percent);
    setCustomTip("");
    if (tab) {
      openTabsStore.setTip(tab.id, subtotal * percent / 100);
    }
  };

  const handleCloseAndPay = () => {
    if (tab) {
      openTabsStore.closeTab(tab.id);
    }
    toast({ 
      title: t('business.pool.tabClosed', 'Tab Closed'), 
      description: `${t('business.pool.paymentOf', 'Payment of')} ${formatCurrency(grandTotal)} ${t('business.pool.processedForTable', 'processed for Table')} ${tableNumber}` 
    });
    onCloseTab?.();
    onClose();
  };

  const handleSplitEvenly = () => {
    setSplitMode('even');
    toast({ title: t('business.pool.splitEvenly', 'Split Evenly'), description: `${t('business.pool.eachPersonOwes', 'Each person owes')} ${formatCurrency(evenSplitAmount)}` });
  };

  const handleSplitByItem = () => {
    setSplitMode('by_item');
    toast({ title: t('business.pool.splitByItem', 'Split by Item'), description: t('business.pool.tapItemsToAssign', 'Tap items to assign to participants') });
  };

  const handleDownloadReceipt = () => {
    if (!tab) return;
    
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    let yPos = 20;
    const lineHeight = 7;
    const margin = 20;
    
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('POOL SHARE RECEIPT', pageWidth / 2, yPos, { align: 'center' });
    yPos += lineHeight * 2;
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Table: ${tableNumber}`, margin, yPos);
    yPos += lineHeight;
    doc.text(`Date: ${new Date().toLocaleDateString()}`, margin, yPos);
    yPos += lineHeight;
    doc.text(`Time: ${new Date().toLocaleTimeString()}`, margin, yPos);
    yPos += lineHeight;
    doc.text(`Pool Code: ${tab.poolCode || 'N/A'}`, margin, yPos);
    yPos += lineHeight * 2;
    
    doc.setFont('helvetica', 'bold');
    doc.text('ITEMS', margin, yPos);
    yPos += lineHeight;
    doc.setDrawColor(200);
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += lineHeight;
    
    doc.setFont('helvetica', 'normal');
    tab.items.forEach(item => {
      const itemText = `${item.quantity}x ${item.name}${item.modifiers?.length ? ` (${item.modifiers.join(', ')})` : ''}`;
      const priceText = formatCurrency(item.price * item.quantity);
      doc.text(itemText, margin, yPos);
      doc.text(priceText, pageWidth - margin, yPos, { align: 'right' });
      yPos += lineHeight;
    });
    
    yPos += lineHeight;
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += lineHeight;
    
    doc.setFont('helvetica', 'bold');
    doc.text('SUMMARY', margin, yPos);
    yPos += lineHeight * 1.5;
    
    doc.setFont('helvetica', 'normal');
    doc.text('Subtotal:', margin, yPos);
    doc.text(formatCurrency(subtotal), pageWidth - margin, yPos, { align: 'right' });
    yPos += lineHeight;
    
    doc.text(`Tip (${tipPercent}%):`, margin, yPos);
    doc.text(formatCurrency(tipAmount), pageWidth - margin, yPos, { align: 'right' });
    yPos += lineHeight;
    
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += lineHeight;
    
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('TOTAL:', margin, yPos);
    doc.text(formatCurrency(grandTotal), pageWidth - margin, yPos, { align: 'right' });
    yPos += lineHeight * 2;
    
    if (tab.participants && tab.participants.length > 0) {
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('PARTICIPANTS', margin, yPos);
      yPos += lineHeight;
      doc.line(margin, yPos, pageWidth - margin, yPos);
      yPos += lineHeight;
      
      doc.setFont('helvetica', 'normal');
      tab.participants.forEach(p => {
        doc.text(p.name, margin, yPos);
        doc.text(formatCurrency(p.contributedAmount || evenSplitAmount), pageWidth - margin, yPos, { align: 'right' });
        yPos += lineHeight;
      });
      yPos += lineHeight;
    }
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'italic');
    doc.text('Thank you for dining with us!', pageWidth / 2, yPos, { align: 'center' });
    
    doc.save(`receipt-table-${tableNumber}-${Date.now()}.pdf`);
    toast({ title: t('business.pool.receiptDownloaded', 'Receipt Downloaded') });
  };

  const getPaymentStatus = () => {
    if (!tab) return { status: 'no_tab', label: t('business.pool.noActiveTab', 'No Active Tab'), color: 'bg-gray-100 text-gray-700' };
    if (tab.status === 'closed') return { status: 'paid', label: t('business.pool.paid', 'Paid'), color: 'bg-green-100 text-green-700' };
    if (tab.total > 0) return { status: 'pending', label: t('business.pool.paymentPending', 'Payment Pending'), color: 'bg-yellow-100 text-yellow-700' };
    return { status: 'active', label: t('business.pool.tabOpen', 'Tab Open'), color: 'bg-blue-100 text-blue-700' };
  };

  const paymentStatus = getPaymentStatus();

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[calc(100%-2rem)] sm:w-auto max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl flex items-center gap-2">
              <Users className="h-5 w-5" />
              {t('business.pool.poolWindow', 'Pool Window')} - {t('business.pool.table', 'Table')} {tableNumber}
            </DialogTitle>
            <Badge className={paymentStatus.color}>
              {paymentStatus.status === 'pending' && <AlertCircle className="h-3 w-3 mr-1" />}
              {paymentStatus.status === 'paid' && <CheckCircle className="h-3 w-3 mr-1" />}
              {paymentStatus.label}
            </Badge>
          </div>
        </DialogHeader>

        <ScrollArea className="flex-1 -mx-6 px-6">
          <div className="space-y-4 pb-4">
            {/* Pool Code & Table Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30 rounded-lg border border-green-200 dark:border-green-800">
                <Label className="text-green-700 dark:text-green-300 flex items-center gap-1 mb-2">
                  <QrCode className="h-4 w-4" />
                  {t('business.pool.poolCode', 'Pool Code')}
                </Label>
                <p className="text-2xl font-mono font-bold text-green-600 dark:text-green-400 tracking-wider">
                  {tab?.poolCode || 'N/A'}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {t('business.pool.shareCodeWithGuests', 'Share this code with guests to join the pool')}
                </p>
              </div>

              <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-lg border space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <Users className="h-3 w-3" /> {t('business.pool.capacity', 'Capacity')}
                  </span>
                  <span className="font-medium">{tableCapacity} {t('business.pool.guests', 'guests')}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <Users className="h-3 w-3" /> {t('business.pool.seated', 'Seated')}
                  </span>
                  <span className="font-medium">{occupancy || 0} {t('business.pool.guests', 'guests')}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <Clock className="h-3 w-3" /> {t('business.pool.opened', 'Opened')}
                  </span>
                  <span className="font-medium">
                    {tab?.openedAt ? new Date(tab.openedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'}
                  </span>
                </div>
              </div>
            </div>

            {/* Table Status Control */}
            <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg border">
              <Label className="text-sm text-muted-foreground mb-2 block">{t('business.pool.tableStatus', 'Table Status')}</Label>
              <div className="flex gap-2">
                {(['available', 'reserved', 'active', 'needs_cleaning'] as const).map((status) => (
                  <Button
                    key={status}
                    size="sm"
                    variant={tableStatus === status ? "default" : "outline"}
                    className={`flex-1 text-xs ${
                      status === 'available' ? 'data-[active=true]:bg-green-600' :
                      status === 'reserved' ? 'data-[active=true]:bg-blue-600' :
                      status === 'active' ? 'data-[active=true]:bg-orange-600' :
                      'data-[active=true]:bg-yellow-600'
                    }`}
                    data-active={tableStatus === status}
                    onClick={() => onStatusChange?.(status)}
                  >
                    {status === 'needs_cleaning' ? t('business.pool.cleaning', 'Cleaning') : status === 'available' ? t('business.pool.available', 'Available') : status === 'reserved' ? t('business.pool.reserved', 'Reserved') : t('business.pool.active', 'Active')}
                  </Button>
                ))}
              </div>
            </div>

            {/* Participants */}
            {tab?.isPoolPayment && (
              <div className="p-4 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-800">
                <Label className="text-blue-700 dark:text-blue-300 flex items-center gap-1 mb-3">
                  <UserPlus className="h-4 w-4" />
                  {t('business.pool.poolParticipants', 'Pool Participants')} ({tab.participants?.length || 0})
                </Label>
                <div className="flex flex-wrap gap-2 mb-3">
                  {tab.participants?.map((p) => (
                    <Badge key={p.id} variant="secondary" className="px-3 py-1">
                      {p.name}
                      {p.contributedAmount > 0 && (
                        <span className="ml-1 text-green-600">({formatCurrency(p.contributedAmount)})</span>
                      )}
                    </Badge>
                  ))}
                  {(!tab.participants || tab.participants.length === 0) && (
                    <span className="text-sm text-muted-foreground">{t('business.pool.noParticipantsYet', 'No participants added yet')}</span>
                  )}
                </div>
                <div className="flex gap-2">
                  <Input 
                    placeholder={t('business.pool.addParticipantName', 'Add participant name...')}
                    value={newParticipantName}
                    onChange={(e) => setNewParticipantName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddParticipant()}
                    className="flex-1"
                  />
                  <Button size="sm" onClick={handleAddParticipant} disabled={!newParticipantName.trim()}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>

                {tab.participants && tab.participants.length > 1 && (
                  <div className="mt-4 pt-3 border-t border-blue-200 dark:border-blue-700">
                    <Label className="text-sm text-blue-600 dark:text-blue-400 mb-2 block">{t('business.pool.splitBill', 'Split Bill')}</Label>
                    <div className="flex gap-2">
                      <Button 
                        size="sm" 
                        variant={splitMode === 'even' ? "default" : "outline"}
                        onClick={handleSplitEvenly}
                        className="flex-1"
                      >
                        <Calculator className="h-3 w-3 mr-1" />
                        {t('business.pool.splitEvenly', 'Split Evenly')}
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline"
                        disabled
                        title={t('common.comingSoon', 'Coming soon')}
                        className="flex-1 opacity-50"
                      >
                        <Split className="h-3 w-3 mr-1" />
                        {t('business.pool.byItem', 'By Item')}
                      </Button>
                    </div>
                    {splitMode === 'even' && (
                      <p className="text-xs text-center text-blue-600 mt-2">
                        {formatCurrency(evenSplitAmount)} {t('business.pool.perPerson', 'per person')}
                      </p>
                    )}
                  </div>
                )}

                {splitMode !== 'none' && tab.participants && tab.participants.length > 0 && (
                  <div className="mt-3 space-y-1">
                    {tab.participants.map((p) => {
                      const owes = splitMode === 'even' ? evenSplitAmount : evenSplitAmount;
                      const paid = p.contributedAmount || 0;
                      const remaining = Math.max(0, owes - paid);
                      return (
                        <div key={p.id} className="flex items-center justify-between text-xs p-2 bg-white dark:bg-gray-800 rounded border">
                          <span className="font-medium">{p.name}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-muted-foreground">{t('business.pool.owes', 'Owes')}: {formatCurrency(owes)}</span>
                            {remaining > 0 ? (
                              <Badge variant="outline" className="text-orange-600 border-orange-300">
                                {formatCurrency(remaining)} {t('business.pool.left', 'left')}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-green-600 border-green-300">
                                <CheckCircle className="h-3 w-3 mr-1" /> {t('business.pool.paid', 'Paid')}
                              </Badge>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <Separator />

            {/* Order Items */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <Label className="text-lg flex items-center gap-2">
                  <Receipt className="h-4 w-4" />
                  {t('business.pool.orderItems', 'Order Items')} ({tab?.items?.length || 0})
                </Label>
                <Button size="sm" variant="outline" onClick={onAddItems}>
                  <Plus className="h-4 w-4 mr-1" /> {t('business.pool.addItems', 'Add Items')}
                </Button>
              </div>

              {tab?.items && tab.items.length > 0 ? (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {tab.items.map((item) => (
                    <div 
                      key={item.id} 
                      className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-lg border"
                    >
                      <div className="flex-1">
                        <p className="font-medium">{item.name}</p>
                        {item.modifiers && item.modifiers.length > 0 && (
                          <p className="text-xs text-muted-foreground">
                            {item.modifiers.join(', ')}
                          </p>
                        )}
                        <p className="text-sm text-muted-foreground">
                          {formatCurrency(item.price)} {t('business.pool.each', 'each')}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1">
                          <Button 
                            size="icon" 
                            variant="outline" 
                            className="h-7 w-7"
                            onClick={() => handleUpdateQuantity(item.id, -1)}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-8 text-center font-medium">{item.quantity}</span>
                          <Button 
                            size="icon" 
                            variant="outline" 
                            className="h-7 w-7"
                            onClick={() => handleUpdateQuantity(item.id, 1)}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                        <p className="font-bold w-20 text-right">
                          {formatCurrency(item.price * item.quantity)}
                        </p>
                        <Button 
                          size="icon" 
                          variant="ghost" 
                          className="h-7 w-7 text-red-500 hover:text-red-700"
                          onClick={() => handleRemoveItem(item.id)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center text-muted-foreground bg-gray-50 dark:bg-gray-900 rounded-lg border border-dashed">
                  <Receipt className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>{t('business.pool.noItemsOrdered', 'No items ordered yet')}</p>
                  <Button size="sm" variant="link" onClick={onAddItems}>
                    {t('business.pool.addItemsFromMenu', 'Add items from the menu')}
                  </Button>
                </div>
              )}
            </div>

            <Separator />

            {/* Tip Selection */}
            <div className="p-4 bg-amber-50 dark:bg-amber-950/20 rounded-lg border border-amber-200 dark:border-amber-800">
              <Label className="text-amber-700 dark:text-amber-300 flex items-center gap-1 mb-3">
                <Percent className="h-4 w-4" />
                {t('business.pool.tip', 'Tip')}
              </Label>
              <div className="flex gap-2 mb-3">
                {[15, 18, 20, 25].map((pct) => (
                  <Button 
                    key={pct}
                    size="sm"
                    variant={tipPercent === pct && !customTip ? "default" : "outline"}
                    onClick={() => handleSetTip(pct)}
                    className="flex-1"
                  >
                    {pct}%
                  </Button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">{t('business.pool.custom', 'Custom')}:</span>
                <div className="relative flex-1">
                  <DollarSign className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input 
                    type="number"
                    placeholder="0.00"
                    value={customTip}
                    onChange={(e) => {
                      setCustomTip(e.target.value);
                      if (tab && e.target.value) {
                        openTabsStore.setTip(tab.id, parseFloat(e.target.value) || 0);
                      }
                    }}
                    className="pl-7"
                  />
                </div>
                <span className="text-sm font-medium w-24 text-right">
                  = {formatCurrency(tipAmount)}
                </span>
              </div>
            </div>

            {/* Payment Summary */}
            <div className="p-4 bg-gradient-to-br from-gray-100 to-gray-50 dark:from-gray-800 dark:to-gray-900 rounded-lg border-2 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t('business.pool.subtotal', 'Subtotal')}</span>
                <span className="font-medium">{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t('business.pool.tip', 'Tip')} ({tipPercent}%)</span>
                <span className="font-medium">{formatCurrency(tipAmount)}</span>
              </div>
              <Separator />
              <div className="flex justify-between text-lg">
                <span className="font-bold">{t('business.pool.grandTotal', 'Grand Total')}</span>
                <span className="font-bold text-green-600">{formatCurrency(grandTotal)}</span>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{t('business.pool.estProcessingFee', 'Est. processing fee at checkout')}</span>
                <span>{formatCurrency(processingFee)}</span>
              </div>
              {tab?.participants && tab.participants.length > 1 && splitMode === 'even' && (
                <div className="flex justify-between text-sm pt-1 border-t border-dashed">
                  <span className="text-muted-foreground">Per Person ({participantCount})</span>
                  <span className="font-medium text-blue-600">{formatCurrency(evenSplitAmount)}</span>
                </div>
              )}
            </div>
          </div>
        </ScrollArea>

        {/* Actions */}
        <div className="flex-shrink-0 pt-4 border-t space-y-2">
          <div className="grid grid-cols-3 gap-2">
            <Button variant="secondary" className="w-full" onClick={onClose}>
              {t('business.pool.closeWindow', 'Close Window')}
            </Button>
            <Button 
              variant="outline"
              className="w-full" 
              onClick={handleDownloadReceipt}
              disabled={!tab || subtotal === 0}
            >
              <Download className="h-4 w-4 mr-1" />
              {t('business.pool.receipt', 'Receipt')}
            </Button>
            <Button 
              className="w-full bg-green-600 hover:bg-green-700" 
              onClick={handleCloseAndPay}
              disabled={!tab || subtotal === 0}
            >
              <CreditCard className="h-4 w-4 mr-1" />
              {t('business.pool.pay', 'Pay')} {formatCurrency(grandTotal)}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
